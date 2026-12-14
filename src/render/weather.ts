import * as THREE from 'three';
import { CELL } from '../config';
import { STORM_RADIUS, STORM_TIME } from '../data/economy';
import type { OceanSystem, Storm } from '../sim/ocean';

const RAIN = 1400;
const CLOUD_Y = 34;

/**
 * Storm visuals: a forecast ring on the water where the next storm will hit,
 * then a rolling cloud bank with rain and lightning while it rages.
 */
export class WeatherRenderer {
  readonly group = new THREE.Group();
  private readonly ring: THREE.Mesh;
  private readonly clouds = new THREE.Group();
  private readonly rain: THREE.LineSegments;
  private readonly rainPos: Float32Array;
  private readonly bolt: THREE.Line;
  private readonly cloudMat = new THREE.MeshStandardMaterial({ color: 0x3a4148, roughness: 1, transparent: true, opacity: 0.9, depthWrite: false });
  private flashTimer = 0;
  private nextFlash = 2;
  /** Lightning brightness right now (0–1), for the environment. */
  flash = 0;

  constructor() {
    const ringMat = new THREE.MeshBasicMaterial({ color: 0xb9a3ff, transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide });
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.96, 1, 96, 1).rotateX(-Math.PI / 2), ringMat);
    this.ring.renderOrder = 3;
    this.group.add(this.ring);

    const puff = new THREE.SphereGeometry(1, 14, 10);
    for (let i = 0; i < 22; i++) {
      const m = new THREE.Mesh(puff, this.cloudMat);
      const a = (i / 22) * Math.PI * 2 + Math.random();
      const d = Math.sqrt(Math.random()) * 0.75;
      m.position.set(Math.cos(a) * d, (Math.random() - 0.5) * 0.08, Math.sin(a) * d);
      m.scale.set(0.22 + Math.random() * 0.15, 0.07 + Math.random() * 0.05, 0.22 + Math.random() * 0.15);
      this.clouds.add(m);
    }
    this.group.add(this.clouds);

    this.rainPos = new Float32Array(RAIN * 6);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.rainPos, 3));
    this.rain = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0xaab8c4, transparent: true, opacity: 0.45, depthWrite: false }));
    this.rain.frustumCulled = false;
    this.group.add(this.rain);
    for (let i = 0; i < RAIN; i++) this.resetDrop(i, Math.random() * CLOUD_Y);

    this.bolt = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0xe8e0ff }));
    this.bolt.visible = false;
    this.group.add(this.bolt);
  }

  private resetDrop(i: number, y: number) {
    const a = Math.random() * Math.PI * 2, d = Math.sqrt(Math.random()) * STORM_RADIUS * CELL * 0.85;
    const x = Math.cos(a) * d, z = Math.sin(a) * d;
    this.rainPos.set([x, y, z, x - 0.4, y + 1.6, z - 0.2], i * 6);
  }

  update(ocean: OceanSystem, time: number, dt: number, oceanUniform: THREE.Vector4, camY = 200) {
    const active = ocean.activeStorm();
    const next = ocean.storms.filter((s) => !s.struck).sort((a, b) => a.at - b.at)[0] as Storm | undefined;

    // Forecast ring, for the storm about to hit (or the one raging).
    const shown = active ?? (next && next.at - ocean.time < 360 ? next : undefined);
    this.ring.visible = !!shown;
    if (shown) {
      this.ring.position.set(shown.x * CELL, 0.5, shown.z * CELL);
      this.ring.scale.setScalar(STORM_RADIUS * CELL);
      (this.ring.material as THREE.MeshBasicMaterial).opacity = active ? 0.2 : 0.35 + Math.sin(time * 3) * 0.2;
    }

    // Storm strength rises over 10 s and fades over the last 15 s.
    let k = 0;
    if (active) {
      const t = ocean.time - active.at;
      k = Math.min(1, t / 10, (STORM_TIME - t) / 15);
      k = Math.max(0, k);
    }
    this.clouds.visible = this.rain.visible = k > 0.01;
    this.flash = 0;
    if (!active || k <= 0.01) {
      this.bolt.visible = false;
      oceanUniform.set(0, 0, 1, 0);
      return;
    }
    const cx = active.x * CELL, cz = active.z * CELL, R = STORM_RADIUS * CELL;
    oceanUniform.set(cx, cz, R, k);

    this.clouds.position.set(cx, CLOUD_Y, cz);
    this.clouds.scale.setScalar(R * 1.1);
    this.clouds.rotation.y = time * 0.03;
    // Thin the clouds out when the camera is low, so they never hide the city.
    this.cloudMat.opacity = 0.8 * k * Math.min(1, Math.max(0.08, (camY - CLOUD_Y - 15) / 60));

    // Rain falls fast and slanted.
    this.rain.position.set(cx, 0, cz);
    const fall = 42 * dt;
    for (let i = 0; i < RAIN; i++) {
      const y = this.rainPos[i * 6 + 1] - fall;
      if (y < 0) this.resetDrop(i, CLOUD_Y - Math.random() * 4);
      else {
        this.rainPos[i * 6 + 1] = y;
        this.rainPos[i * 6 + 4] = y + 1.6;
        this.rainPos[i * 6] -= fall * 0.2;
        this.rainPos[i * 6 + 3] -= fall * 0.2;
      }
    }
    (this.rain.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (this.rain.material as THREE.LineBasicMaterial).opacity = 0.45 * k;

    // Lightning: a jagged bolt and a flash every few seconds.
    this.nextFlash -= dt;
    if (this.nextFlash <= 0 && k > 0.5) {
      this.nextFlash = 1.5 + Math.random() * 4;
      this.flashTimer = 0.18;
      const a = Math.random() * Math.PI * 2, d = Math.random() * R * 0.7;
      let x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d;
      const pts: THREE.Vector3[] = [];
      for (let y = CLOUD_Y; y > 0; y -= 3) {
        pts.push(new THREE.Vector3(x, y, z));
        x += (Math.random() - 0.5) * 3;
        z += (Math.random() - 0.5) * 3;
      }
      pts.push(new THREE.Vector3(x, 0, z));
      this.bolt.geometry.dispose();
      this.bolt.geometry = new THREE.BufferGeometry().setFromPoints(pts);
    }
    if (this.flashTimer > 0) {
      this.flashTimer -= dt;
      this.bolt.visible = this.flashTimer > 0.06;
      this.flash = Math.max(0, this.flashTimer / 0.18);
    } else this.bolt.visible = false;
  }

  /** How stormy it is at a world point (0–1), for lighting near the camera. */
  stormAt(ocean: OceanSystem, wx: number, wz: number) {
    const s = ocean.activeStorm();
    if (!s) return 0;
    const t = ocean.time - s.at;
    const k = Math.max(0, Math.min(1, t / 10, (STORM_TIME - t) / 15));
    const d = Math.hypot(wx - s.x * CELL, wz - s.z * CELL) / (STORM_RADIUS * CELL);
    return k * (1 - Math.min(1, Math.max(0, (d - 0.8) / 1.2)));
  }
}
