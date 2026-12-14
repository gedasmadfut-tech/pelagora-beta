import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import type { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import type { Ocean } from './ocean';
import { setGlow } from './materials';
import { setBuildingGlow } from '../models';
import { SHARED_UNIFORMS } from './shading';

export type TimeOfDay = 'dawn' | 'day' | 'dusk' | 'night';

interface Preset {
  sunElev: number; // degrees
  sunAzim: number; // degrees
  lightColor: number;
  lightIntensity: number;
  /** Where the key light comes from, if not the sun (the moon at night). */
  keyElev?: number;
  keyAzim?: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  fog: number;
  waterSky: number;
  deep: number;
  shallow: number;
  /** Turquoise over sand banks. */
  lagoon: number;
  /** Strength of drifting cloud shadows. */
  clouds: number;
  fogNear: number;
  fogFar: number;
  glow: number;
  exposure: number;
  envIntensity: number;
  bloom: number;
  turbidity: number;
  rayleigh: number;
}

const PRESETS: Record<TimeOfDay, Preset> = {
  dawn: {
    sunElev: 9, sunAzim: 110, lightColor: 0xffc48f, lightIntensity: 1.6,
    hemiSky: 0xffd8b8, hemiGround: 0x3a4a30, hemiIntensity: 0.8,
    fog: 0xd8c0aa, waterSky: 0xe0bfa6, deep: 0x174a62, shallow: 0x2b8a92, lagoon: 0x4aa8a0, clouds: 0.6,
    fogNear: 240, fogFar: 1300,
    glow: 1.25, exposure: 0.66, envIntensity: 0.3, bloom: 0.15, turbidity: 6, rayleigh: 2.2,
  },
  day: {
    sunElev: 44, sunAzim: 145, lightColor: 0xfff0d6, lightIntensity: 2.05,
    hemiSky: 0xc4e0ff, hemiGround: 0x4a5a34, hemiIntensity: 0.6,
    fog: 0xbcd6e8, waterSky: 0x9fcbe4, deep: 0x13557c, shallow: 0x2a93ac, lagoon: 0x3cc8c0, clouds: 1,
    fogNear: 260, fogFar: 1500,
    glow: 0.8, exposure: 0.62, envIntensity: 0.35, bloom: 0.1, turbidity: 3.2, rayleigh: 1.2,
  },
  dusk: {
    sunElev: 4.5, sunAzim: 245, lightColor: 0xffa060, lightIntensity: 1.7,
    hemiSky: 0xf0a888, hemiGround: 0x2a2c28, hemiIntensity: 0.8,
    fog: 0xd29e86, waterSky: 0xe0987a, deep: 0x153c50, shallow: 0x26707e, lagoon: 0x3a8c88, clouds: 0.5,
    fogNear: 220, fogFar: 1200,
    glow: 1.35, exposure: 0.72, envIntensity: 0.25, bloom: 0.18, turbidity: 8, rayleigh: 3,
  },
  night: {
    sunElev: -9, sunAzim: 245, keyElev: 38, keyAzim: 60, lightColor: 0x8fb0ff, lightIntensity: 1.25,
    hemiSky: 0x5a78b0, hemiGround: 0x1a2430, hemiIntensity: 1.25,
    fog: 0x0b1622, waterSky: 0x14243a, deep: 0x07192a, shallow: 0x14445a, lagoon: 0x1a5262, clouds: 0,
    fogNear: 180, fogFar: 900,
    glow: 1.5, exposure: 0.95, envIntensity: 0.16, bloom: 0.2, turbidity: 2, rayleigh: 0.6,
  },
};

const STORM_FOG = new THREE.Color(0x3c464e);

/** One full day and night, in game seconds. */
export const DAY_LENGTH = 16 * 60;
/** Phase where the sun sets. Daylight (dawn to sunset) is about 70% of the cycle. */
const SUNSET = 0.7;
/** Keyframes through the cycle: long days, short nights. */
const KEYS: [number, TimeOfDay][] = [
  [0.0, 'dawn'], [0.07, 'day'], [0.6, 'day'], [0.69, 'dusk'], [0.76, 'night'], [0.94, 'night'], [1.0, 'dawn'],
];
const PHASE_OF: Record<TimeOfDay, number> = { dawn: 0.01, day: 0.2, dusk: 0.68, night: 0.82 };

const smoothstep01 = (x: number) => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
};
const ca = new THREE.Color(), cb = new THREE.Color();
const COLOR_KEYS = new Set(['lightColor', 'hemiSky', 'hemiGround', 'fog', 'waterSky', 'deep', 'shallow', 'lagoon']);

/** The presets blended for a point in the cycle, written into `out`. */
function blendAt(phase: number, out: Preset): Preset {
  let i = 0;
  while (i < KEYS.length - 2 && phase >= KEYS[i + 1][0]) i++;
  const [t0, a] = KEYS[i], [t1, b] = KEYS[i + 1];
  const k = smoothstep01((phase - t0) / Math.max(1e-6, t1 - t0));
  const pa = PRESETS[a] as unknown as Record<string, number>, pb = PRESETS[b] as unknown as Record<string, number>;
  const o = out as unknown as Record<string, number>;
  for (const key of Object.keys(pa)) {
    if (pb[key] === undefined) continue;
    if (COLOR_KEYS.has(key)) o[key] = ca.setHex(pa[key]).lerp(cb.setHex(pb[key]), k).getHex();
    else o[key] = pa[key] + (pb[key] - pa[key]) * k;
  }
  return out;
}

function nearestPreset(phase: number): TimeOfDay {
  if (phase < 0.05 || phase > 0.97) return 'dawn';
  if (phase < 0.64) return 'day';
  if (phase < 0.73) return 'dusk';
  return 'night';
}

const dirFrom = (elevDeg: number, azimDeg: number) => {
  const v = new THREE.Vector3();
  v.setFromSphericalCoords(1, THREE.MathUtils.degToRad(90 - elevDeg), THREE.MathUtils.degToRad(azimDeg));
  return v;
};

/** Sky, lights, fog, reflections and glow, switchable by time of day. */
export class Environment {
  readonly sky = new Sky();
  private readonly envSky = new Sky();
  private readonly envScene = new THREE.Scene();
  readonly sun = new THREE.DirectionalLight(0xffffff, 3);
  readonly hemi = new THREE.HemisphereLight(0xffffff, 0x223344, 1);
  private readonly pmrem: THREE.PMREMGenerator;
  private envTarget: THREE.WebGLRenderTarget | null = null;
  private keyDir = new THREE.Vector3(0, 1, 0);
  current: TimeOfDay = 'day';
  private storm = 0;
  private flash = 0;

  constructor(
    private readonly renderer: THREE.WebGLRenderer,
    private readonly scene: THREE.Scene,
    private readonly ocean: Ocean,
    private readonly bloom: UnrealBloomPass,
  ) {
    this.sky.scale.setScalar(10000);
    scene.add(this.sky);
    this.envScene.add(this.envSky);
    this.envSky.scale.setScalar(1000);

    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    const s = this.sun.shadow.camera;
    s.left = -60; s.right = 60; s.top = 60; s.bottom = -60; s.near = 1; s.far = 700;
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.03;
    scene.add(this.sun, this.sun.target, this.hemi);

    scene.fog = new THREE.Fog(0xb4d0dc, 260, 1500);
    this.pmrem = new THREE.PMREMGenerator(renderer);
  }

  /** Jump straight to a time of day (the cycle carries on from there). */
  set(tod: TimeOfDay) {
    this.phase = PHASE_OF[tod];
    this.apply(true);
  }

  /** Where in the day/night cycle we are, 0 to 1 (0 = dawn). */
  phase = PHASE_OF.day;
  private envAge = Infinity;
  private blended: Preset = { ...PRESETS.day };

  /** Advance the day/night cycle by `dt` game seconds. */
  advance(dt: number) {
    this.phase = (this.phase + dt / DAY_LENGTH) % 1;
    this.envAge += dt;
    // Reflections are rebuilt from the sky now and then, not every frame.
    this.apply(this.envAge > 6);
  }

  /** Blend the presets for the current phase and push them to the scene. */
  private apply(rebuildEnv: boolean) {
    const p = blendAt(this.phase, this.blended);
    this.current = nearestPreset(this.phase);
    // The sun arcs across the sky through the day and sets below the horizon at night.
    const dayT = this.phase / SUNSET;
    // Peaks around 42 degrees, so buildings throw shadows long enough to read even at noon.
    const sunElev = dayT <= 1 ? -4 + 46 * Math.sin(Math.PI * Math.min(1, dayT)) : -14;
    const sunAzim = dayT <= 1 ? 100 + 160 * dayT : 260;
    const sunDir = dirFrom(sunElev, sunAzim);
    // The key light follows the sun by day and the moon by night, crossfading at twilight.
    const moonDir = dirFrom(38, 60);
    const toNight = smoothstep01((-sunElev + 1) / 6);
    this.keyDir.copy(dirFrom(Math.max(sunElev, 3), sunAzim)).lerp(moonDir, toNight).normalize();

    for (const sky of [this.sky, this.envSky]) {
      const u = sky.material.uniforms;
      u.sunPosition.value.copy(sunDir);
      u.turbidity.value = p.turbidity;
      u.rayleigh.value = p.rayleigh;
      u.mieCoefficient.value = 0.005;
      u.mieDirectionalG.value = 0.8;
    }

    const fog = this.scene.fog as THREE.Fog;
    this.ocean.uniforms.uSunDir.value.copy(this.keyDir);
    this.ocean.uniforms.uSunColor.value.setHex(p.lightColor);
    this.ocean.uniforms.uDeep.value.setHex(p.deep);
    this.ocean.uniforms.uShallow.value.setHex(p.shallow);
    this.ocean.uniforms.uLagoon.value.setHex(p.lagoon);
    this.sun.color.setHex(p.lightColor);
    this.hemi.color.setHex(p.hemiSky);
    this.hemi.groundColor.setHex(p.hemiGround);
    setGlow(p.glow);
    setBuildingGlow(p.glow);
    this.renderer.toneMappingExposure = p.exposure;
    this.bloom.strength = p.bloom;
    this.scene.environmentIntensity = p.envIntensity;
    // Weather-dependent parts (light strength, fog, clouds).
    this.applyWeather(p, fog);

    if (rebuildEnv) {
      this.envAge = 0;
      this.envTarget?.dispose();
      this.envTarget = this.pmrem.fromScene(this.envScene, 0, 0.1, 5000);
      this.scene.environment = this.envTarget.texture;
    }
  }

  private applyWeather(p: Preset, fog: THREE.Fog) {
    const storm = this.storm, flash = this.flash;
    this.sun.intensity = p.lightIntensity * (1 - 0.65 * storm) + flash * 3;
    this.hemi.intensity = p.hemiIntensity * (1 - 0.3 * storm) + flash * 1.5;
    fog.color.setHex(p.fog).lerp(STORM_FOG, storm * 0.6);
    fog.near = p.fogNear * (1 - 0.6 * storm);
    fog.far = p.fogFar * (1 - 0.65 * storm);
    SHARED_UNIFORMS.uCloudAmt.value = Math.min(1, p.clouds + storm);
    this.ocean.uniforms.uSky.value.setHex(p.waterSky).lerp(STORM_FOG, storm * 0.7);
  }

  /**
   * Storm weather near the camera: 0 = clear, 1 = in the storm. Dims the sun,
   * greys the fog and adds lightning flashes (0–1).
   */
  setWeather(storm: number, flash: number) {
    this.storm = storm;
    this.flash = flash;
    this.applyWeather(this.blended, this.scene.fog as THREE.Fog);
  }

  private shadowHalf = 60;
  /**
   * Keep the shadow camera centred on what the player is looking at, and
   * widen it as the camera zooms out so distant hills still cast shadows.
   */
  follow(focus: THREE.Vector3, camDist = 70) {
    const half = Math.round(THREE.MathUtils.clamp(camDist * 0.95, 55, 230) / 5) * 5;
    if (half !== this.shadowHalf) {
      this.shadowHalf = half;
      const s = this.sun.shadow.camera;
      s.left = -half; s.right = half; s.top = half; s.bottom = -half;
      s.updateProjectionMatrix();
    }
    // Snap to shadow texels so edges do not shimmer while panning.
    const texel = (half * 2) / this.sun.shadow.mapSize.x;
    const fx = Math.round(focus.x / texel) * texel, fz = Math.round(focus.z / texel) * texel;
    this.sun.target.position.set(fx, 0, fz);
    this.sun.position.set(fx, 0, fz).addScaledVector(this.keyDir, 320);
  }
}
