import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PLATFORM_TOP } from '../config';
import { SHARED_UNIFORMS } from '../render/shading';

/**
 * Wind sway done on the GPU: vertices sway by their height above the
 * platform, so swaying plants stay static meshes that merge with the rest of
 * the building (a kelp farm is one draw call, not dozens).
 */
function swayPatch(shader: THREE.WebGLProgramParametersWithUniforms) {
  shader.uniforms.uTime = SHARED_UNIFORMS.uTime;
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nuniform float uTime;')
    .replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
  vec4 swW = modelMatrix * vec4(position, 1.0);
  float swH = clamp(swW.y - ${(PLATFORM_TOP + 0.35).toFixed(2)}, 0.0, 1.8);
  float swP = swW.x * 0.9 + swW.z * 0.7;
  transformed.x += sin(uTime * 1.3 + swP) * 0.11 * swH * swH;
  transformed.z += cos(uTime * 1.1 + swP * 1.3) * 0.06 * swH * swH;`,
    );
}
const swayMats = new Map<THREE.Material, THREE.MeshStandardMaterial>();
/** A swaying copy of a material (shared per source material). */
export function swayMat(src: THREE.Material) {
  let m = swayMats.get(src);
  if (!m) {
    m = (src as THREE.MeshStandardMaterial).clone();
    m.onBeforeCompile = swayPatch;
    m.customProgramCacheKey = () => 'sway';
    m.name = `${src.name}:sway`;
    swayMats.set(src, m);
  }
  return m;
}

/**
 * The building kit: a material palette and a set of parts (rounded volumes,
 * windows, pipes, tanks, railings, props) that every building is made of, so
 * the whole sector shares one look.
 *
 * Shading: every static part is merged per material, and its vertices get a
 * baked occlusion colour, darker near the ground and at the foot of each part.
 * That grounds buildings and separates stacked volumes without extra lights.
 */

const std = (color: number, roughness: number, metalness = 0, extra: THREE.MeshStandardMaterialParameters = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness, vertexColors: true, ...extra });
const glow = (color: number, emissive: number, extra: THREE.MeshStandardMaterialParameters = {}) =>
  std(color, 0.4, 0, { emissive, emissiveIntensity: 1, ...extra });

/** Building materials. Accents are tinted per building with `accent()`. */
export const M = {
  // Structure
  hull: std(0xe4e7e4, 0.55, 0.04),
  hullWarm: std(0xddd3c1, 0.65, 0.02),
  panel: std(0xc3cbcd, 0.5, 0.15),
  trim: std(0x2b3742, 0.45, 0.55),
  steel: std(0x95a2ac, 0.35, 0.75),
  darkSteel: std(0x4a5560, 0.4, 0.7),
  concrete: std(0x9a968e, 0.95),
  concreteDark: std(0x6b6863, 0.95),
  paver: std(0x7f8487, 0.85, 0.05),
  deck: std(0x7a5f46, 0.8),
  copper: std(0xc07a44, 0.35, 0.75),
  brass: std(0xc9a25a, 0.3, 0.8),
  rust: std(0x8d5435, 0.9, 0.2),
  hazard: std(0xe8a630, 0.5, 0.25),
  hazardDark: std(0x2a2a2a, 0.6, 0.2),
  rubber: std(0x1d2226, 0.9),
  solar: std(0x1a2b52, 0.2, 0.75),
  solarFrame: std(0xb8c2c8, 0.35, 0.8),
  // Glass and water
  glass: std(0x2c7f8f, 0.06, 0.35, { emissive: 0x08303a, emissiveIntensity: 0.6 }),
  glassDark: std(0x1c3a46, 0.08, 0.5),
  dome: new THREE.MeshStandardMaterial({ color: 0x9fe0e6, roughness: 0.05, metalness: 0.15, transparent: true, opacity: 0.38, depthWrite: false }),
  water: std(0x2a93a3, 0.08, 0.15),
  waterDeep: std(0x1a6375, 0.1, 0.15),
  // Living
  leaf: std(0x4f9a46, 0.85),
  leafDark: std(0x356f38, 0.85),
  leafLight: std(0x8cbf55, 0.85),
  kelp: std(0x5d7d2c, 0.8),
  soil: std(0x5c4430, 1),
  coral: std(0xe8795d, 0.7),
  coralPink: std(0xe36aa6, 0.7),
  coralPurple: std(0x9a6cd8, 0.7),
  // Ember Reach
  basalt: std(0x3b3532, 0.95),
  basaltLight: std(0x5a524c, 0.95),
  clay: std(0xb86d4b, 0.85),
  clayLight: std(0xd49a72, 0.85),
  thatch: std(0xc7a266, 0.95),
  wood: std(0x7b5536, 0.85),
  cloth: std(0xd9cdb2, 0.9),
  // Light (scaled by time of day)
  window: glow(0x4a5c66, 0xffb85e, { roughness: 0.18, metalness: 0.35 }),
  windowCool: glow(0x35525c, 0x9fe8ff, { roughness: 0.15, metalness: 0.4 }),
  amber: glow(0xffb04a, 0xff9a2e),
  cyan: glow(0x5ff6ff, 0x3ce8ff),
  red: glow(0xff4a4a, 0xff2a2a),
  green: glow(0x6aff8a, 0x2aff5a),
  violet: glow(0xb48cff, 0x9a6cff),
  magma: glow(0xff6a2a, 0xff4a10),
  lantern: glow(0xffd27a, 0xffb84a),
  algae: glow(0x3fae5a, 0x2fd86a),
  chip: glow(0x62ffb0, 0x2fd890),
  // Effects
  steam: new THREE.MeshStandardMaterial({ color: 0xf2f0ea, roughness: 1, transparent: true, opacity: 0.42, depthWrite: false }),
  smoke: new THREE.MeshStandardMaterial({ color: 0x8a8682, roughness: 1, transparent: true, opacity: 0.4, depthWrite: false }),
};

/** Emissive materials and their base glow, so night can turn them up. */
export const GLOWS: [THREE.MeshStandardMaterial, number][] = [
  [M.window, 0.9], [M.windowCool, 0.7], [M.amber, 1.1], [M.cyan, 0.8], [M.red, 1.5], [M.green, 1.3], [M.violet, 0.9],
  [M.magma, 1.6], [M.lantern, 1.1], [M.algae, 0.45], [M.chip, 0.9], [M.glass, 0.6],
];

export function setBuildingGlow(level: number) {
  for (const [m, base] of GLOWS) m.emissiveIntensity = base * level;
}

const accents = new Map<string, THREE.MeshStandardMaterial>();
/** A painted accent colour (roof trims, signs, awnings). */
export function accent(hex: string | number, roughness = 0.6) {
  const key = `${hex}:${roughness}`;
  let m = accents.get(key);
  if (!m) accents.set(key, (m = std(new THREE.Color(hex).getHex(), roughness, 0.05)));
  return m;
}

export function allBuildingMaterials() {
  return [...Object.values(M), ...accents.values()] as THREE.MeshStandardMaterial[];
}

// --- Geometry ---------------------------------------------------------------------------------

export type V3 = [number, number, number];
const BOX = new THREE.BoxGeometry(1, 1, 1);
const CYL = new Map<number, THREE.CylinderGeometry>();
const cylGeo = (seg: number) => {
  let g = CYL.get(seg);
  if (!g) CYL.set(seg, (g = new THREE.CylinderGeometry(1, 1, 1, seg)));
  return g;
};
const SPHERE = new THREE.SphereGeometry(1, 20, 12);
const HEMI = new THREE.SphereGeometry(1, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2);
const CONE = new THREE.ConeGeometry(1, 1, 18);
const ICO = new THREE.IcosahedronGeometry(1, 0);
const ICO1 = new THREE.IcosahedronGeometry(1, 1);
const rounded = new Map<string, RoundedBoxGeometry>();

export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * A builder's toolbox, bound to one model group. Positions are the bottom
 * centre of each part unless noted, with y = 0 at ground level.
 */
export class Kit {
  constructor(readonly g: THREE.Group, readonly r: () => number) {}

  add(m: THREE.Object3D, parent: THREE.Object3D = this.g) {
    parent.add(m);
    return m;
  }

  mesh(geo: THREE.BufferGeometry, mat: THREE.Material, parent: THREE.Object3D = this.g) {
    const m = new THREE.Mesh(geo, mat);
    parent.add(m);
    return m;
  }

  /** A sharp box. */
  box(size: V3, mat: THREE.Material, at: V3 = [0, 0, 0], parent?: THREE.Object3D) {
    const m = this.mesh(BOX, mat, parent);
    m.scale.set(...size);
    m.position.set(at[0], at[1] + size[1] / 2, at[2]);
    return m;
  }

  /** A box with softly rounded edges: the main volumes of buildings. */
  rbox(size: V3, mat: THREE.Material, at: V3 = [0, 0, 0], radius = 0.1, parent?: THREE.Object3D) {
    const rad = Math.min(radius, size[0] / 2 - 0.01, size[1] / 2 - 0.01, size[2] / 2 - 0.01);
    const key = size.map((v) => v.toFixed(3)).join(',') + ':' + rad.toFixed(3);
    let geo = rounded.get(key);
    if (!geo) rounded.set(key, (geo = new RoundedBoxGeometry(size[0], size[1], size[2], 2, Math.max(0.005, rad))));
    const m = this.mesh(geo, mat, parent);
    m.position.set(at[0], at[1] + size[1] / 2, at[2]);
    return m;
  }

  cyl(r: number, h: number, mat: THREE.Material, at: V3 = [0, 0, 0], seg = 20, parent?: THREE.Object3D) {
    const m = this.mesh(cylGeo(seg), mat, parent);
    m.scale.set(r, h, r);
    m.position.set(at[0], at[1] + h / 2, at[2]);
    return m;
  }

  /** A tapered cylinder (chimneys, masts, silos). */
  taper(r0: number, r1: number, h: number, mat: THREE.Material, at: V3 = [0, 0, 0], seg = 16, parent?: THREE.Object3D) {
    const m = this.mesh(new THREE.CylinderGeometry(r1, r0, h, seg), mat, parent);
    m.position.set(at[0], at[1] + h / 2, at[2]);
    return m;
  }

  sphere(r: number | V3, mat: THREE.Material, at: V3 = [0, 0, 0], parent?: THREE.Object3D) {
    const m = this.mesh(SPHERE, mat, parent);
    if (typeof r === 'number') m.scale.setScalar(r);
    else m.scale.set(...r);
    m.position.set(...at);
    return m;
  }

  /** A half sphere sitting on `at`. */
  hemi(r: number, mat: THREE.Material, at: V3 = [0, 0, 0], squash = 1, parent?: THREE.Object3D) {
    const m = this.mesh(HEMI, mat, parent);
    m.scale.set(r, r * squash, r);
    m.position.set(...at);
    return m;
  }

  cone(r: number, h: number, mat: THREE.Material, at: V3 = [0, 0, 0], parent?: THREE.Object3D) {
    const m = this.mesh(CONE, mat, parent);
    m.scale.set(r, h, r);
    m.position.set(at[0], at[1] + h / 2, at[2]);
    return m;
  }

  /** A ring lying flat (or standing, with `rotX`). */
  ring(r: number, tube: number, mat: THREE.Material, at: V3, rotX = Math.PI / 2, parent?: THREE.Object3D) {
    const m = this.mesh(new THREE.TorusGeometry(r, tube, 6, Math.max(12, Math.round(r * 18))), mat, parent);
    m.rotation.x = rotX;
    m.position.set(...at);
    return m;
  }

  /** A round pipe between two points. */
  pipe(a: V3, b: V3, r: number, mat: THREE.Material = M.steel, parent?: THREE.Object3D) {
    const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b);
    const len = va.distanceTo(vb);
    const m = this.mesh(cylGeo(10), mat, parent);
    m.scale.set(r, len, r);
    m.position.copy(va).add(vb).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), vb.sub(va).normalize());
    return m;
  }

  /** A pipe run through several points, with joints. */
  pipeRun(pts: V3[], r: number, mat: THREE.Material = M.steel) {
    for (let i = 0; i + 1 < pts.length; i++) this.pipe(pts[i], pts[i + 1], r, mat);
    for (let i = 1; i + 1 < pts.length; i++) this.sphere(r * 1.25, mat, pts[i]);
  }

  /** A low-poly bush or tree crown. */
  blob(r: number, mat: THREE.Material, at: V3, smooth = false) {
    const m = this.mesh(smooth ? ICO1 : ICO, mat);
    m.scale.set(r, r * (0.8 + this.r() * 0.3), r);
    m.rotation.set(this.r() * 3, this.r() * 3, this.r() * 3);
    m.position.set(...at);
    return m;
  }

  // --- Composite parts ---------------------------------------------------------------------------

  /** The foundation every building stands on: a bevelled slab with a dark kerb. */
  foundation(w: number, d: number, h = 0.22, mat: THREE.Material = M.concrete) {
    this.box([w, 0.06, d], M.concreteDark, [0, 0, 0]);
    this.rbox([w - 0.08, h, d - 0.08], mat, [0, 0.02, 0], 0.05);
    return h + 0.02;
  }

  /**
   * Windows on the four sides of a block: rows of glass panes with dark
   * frames and sills. `rows` floors from `y0`, `floorH` apart.
   */
  windows(w: number, d: number, at: V3, rows: number, floorH: number, opts: {
    pane?: [number, number]; gap?: number; mat?: THREE.Material; sides?: ('n' | 's' | 'e' | 'w')[]; inset?: number; frames?: boolean;
  } = {}) {
    const [pw, ph] = opts.pane ?? [0.42, 0.5];
    const gap = opts.gap ?? 0.28;
    const mat = opts.mat ?? M.window;
    const sides = opts.sides ?? ['n', 's', 'e', 'w'];
    const out = 0.012;
    for (const s of sides) {
      const along = s === 'n' || s === 's' ? w : d;
      const n = Math.max(1, Math.floor((along - 0.3 + gap) / (pw + gap)));
      const span = n * pw + (n - 1) * gap;
      for (let f = 0; f < rows; f++) {
        const y = at[1] + f * floorH + (floorH - ph) * 0.55;
        for (let i = 0; i < n; i++) {
          const t = -span / 2 + pw / 2 + i * (pw + gap);
          const [x, z, sx, sz] =
            s === 'n' ? [at[0] + t, at[2] - d / 2 - out, pw, 0.04]
            : s === 's' ? [at[0] + t, at[2] + d / 2 + out, pw, 0.04]
            : s === 'e' ? [at[0] + w / 2 + out, at[2] + t, 0.04, pw]
            : [at[0] - w / 2 - out, at[2] + t, 0.04, pw];
          this.box([sx, ph, sz], mat, [x, y, z]);
          if (opts.frames !== false) {
            // A sill under each pane.
            const [fx, fz] = s === 'n' ? [0, -0.03] : s === 's' ? [0, 0.03] : s === 'e' ? [0.03, 0] : [-0.03, 0];
            this.box([sx + (sx > 0.1 ? 0.08 : 0.04), 0.05, sz + (sz > 0.1 ? 0.08 : 0.04)], M.trim, [x + fx, y - 0.05, z + fz]);
          }
        }
      }
    }
  }

  /** A horizontal band wrapped around a block (floor lines, roof trims). */
  band(w: number, d: number, y: number, mat: THREE.Material = M.trim, h = 0.08, out = 0.04, at: [number, number] = [0, 0]) {
    this.box([w + out * 2, h, d + out * 2], mat, [at[0], y, at[1]]);
  }

  /** A railing around a rectangle (roof edges, decks). */
  railing(w: number, d: number, y: number, at: [number, number] = [0, 0], h = 0.4, sides = 'nsew') {
    const post = 0.045;
    const edge = (x0: number, z0: number, x1: number, z1: number) => {
      const len = Math.hypot(x1 - x0, z1 - z0);
      const n = Math.max(1, Math.round(len / 0.55));
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        this.box([post, h, post], M.steel, [at[0] + x0 + (x1 - x0) * t, y, at[1] + z0 + (z1 - z0) * t]);
      }
      this.pipe([at[0] + x0, y + h, at[1] + z0], [at[0] + x1, y + h, at[1] + z1], 0.025, M.steel);
    };
    const hw = w / 2, hd = d / 2;
    if (sides.includes('n')) edge(-hw, -hd, hw, -hd);
    if (sides.includes('s')) edge(-hw, hd, hw, hd);
    if (sides.includes('w')) edge(-hw, -hd, -hw, hd);
    if (sides.includes('e')) edge(hw, -hd, hw, hd);
  }

  /** A storage tank: cylinder, domed cap, rings and a ladder. */
  tank(r: number, h: number, at: V3, mat: THREE.Material = M.hull, opts: { cap?: THREE.Material; rings?: number; ladder?: boolean; legs?: boolean } = {}) {
    let y0 = at[1];
    if (opts.legs) {
      for (const [lx, lz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) this.box([0.08, 0.5, 0.08], M.darkSteel, [at[0] + lx * r * 0.65, y0, at[2] + lz * r * 0.65]);
      y0 += 0.5;
    }
    this.cyl(r, h, mat, [at[0], y0, at[2]], 24);
    this.hemi(r, opts.cap ?? mat, [at[0], y0 + h, at[2]], 0.45);
    const rings = opts.rings ?? 2;
    for (let i = 1; i <= rings; i++) this.ring(r + 0.015, 0.035, M.trim, [at[0], y0 + (h * i) / (rings + 1), at[2]]);
    this.ring(r + 0.02, 0.05, M.trim, [at[0], y0 + 0.04, at[2]]);
    if (opts.ladder !== false) this.ladder([at[0] + r + 0.04, y0, at[2]], h + r * 0.4, 'e');
    return y0 + h;
  }

  /** A ladder standing on `at`, facing out along a side. */
  ladder(at: V3, h: number, side: 'n' | 's' | 'e' | 'w' = 's') {
    const along = side === 'n' || side === 's';
    for (const o of [-0.13, 0.13]) {
      const p: V3 = along ? [at[0] + o, at[1], at[2]] : [at[0], at[1], at[2] + o];
      this.box([0.035, h, 0.035], M.steel, p);
    }
    for (let y = 0.25; y < h; y += 0.25) this.box(along ? [0.26, 0.025, 0.025] : [0.025, 0.025, 0.26], M.steel, [at[0], at[1] + y, at[2]]);
  }

  /** A smokestack with a band and a rising plume. */
  chimney(at: V3, h: number, r = 0.22, plume: 'steam' | 'smoke' | null = 'steam', mat: THREE.Material = M.hull) {
    this.taper(r * 1.15, r, h, mat, at, 14);
    this.ring(r + 0.02, 0.04, M.hazard, [at[0], at[1] + h * 0.8, at[2]]);
    this.ring(r + 0.01, 0.05, M.trim, [at[0], at[1] + h, at[2]]);
    if (plume) this.plume([at[0], at[1] + h + 0.2, at[2]], plume === 'steam' ? M.steam : M.smoke, r * 2.2);
  }

  /** A loop of soft puffs rising and fading. */
  plume(at: V3, mat: THREE.Material, size = 0.5) {
    for (let i = 0; i < 3; i++) {
      const p = this.sphere(size * 0.5, mat, at);
      p.userData = { puff: { base: at[1], phase: i / 3, size, rise: 2.2 } };
    }
  }

  /** A rooftop vent with a spinning fan. */
  fan(at: V3, size = 0.7) {
    this.rbox([size, 0.22, size], M.panel, at, 0.04);
    this.cyl(size * 0.4, 0.06, M.trim, [at[0], at[1] + 0.2, at[2]]);
    const rotor = new THREE.Group();
    rotor.position.set(at[0], at[1] + 0.27, at[2]);
    this.box([size * 0.7, 0.03, 0.09], M.steel, [0, 0, 0], rotor);
    this.box([0.09, 0.03, size * 0.7], M.steel, [0, 0, 0], rotor);
    rotor.userData = { spin: ['y', 5 + this.r() * 3] };
    this.g.add(rotor);
  }

  /** An antenna mast with a blinking beacon. */
  antenna(at: V3, h: number, dish = false) {
    this.taper(0.06, 0.025, h, M.steel, at, 8);
    this.box([0.3, 0.03, 0.03], M.steel, [at[0], at[1] + h * 0.6, at[2]]);
    const b = this.sphere(0.07, M.red, [at[0], at[1] + h + 0.05, at[2]]);
    b.userData = { blink: 0.9 + this.r() };
    if (dish) {
      const d = this.hemi(0.32, M.panel, [at[0] + 0.15, at[1] + h * 0.4, at[2]], 0.35);
      d.rotation.z = Math.PI / 2 + 0.5;
    }
  }

  /** A tilted solar panel on a stand. */
  solar(at: V3, w: number, d: number, tilt = 0.4, rotY = 0) {
    const grp = new THREE.Group();
    grp.position.set(...at);
    grp.rotation.y = rotY;
    this.box([0.08, 0.35, 0.08], M.darkSteel, [0, 0, 0], grp);
    const p = new THREE.Group();
    p.position.y = 0.38;
    p.rotation.x = -tilt;
    this.box([w, 0.05, d], M.solarFrame, [0, 0, 0], p);
    this.box([w - 0.06, 0.03, d - 0.06], M.solar, [0, 0.04, 0], p);
    // Cell lines.
    for (let i = 1; i < 3; i++) this.box([w - 0.06, 0.035, 0.015], M.solarFrame, [0, 0.04, -d / 2 + (d * i) / 3], p);
    grp.add(p);
    this.g.add(grp);
  }

  /** A stack of cargo crates in assorted colours. */
  crates(at: V3, n: number, colors: number[] = [0xc2774a, 0x3fb7c4, 0xd8c27a, 0x7fa3c8]) {
    for (let i = 0; i < n; i++) {
      const s = 0.38 + this.r() * 0.12;
      const lvl = i >= 3 ? 1 : 0;
      const a = i * 2.1;
      const pos: V3 = [at[0] + Math.cos(a) * (lvl ? 0.1 : 0.28), at[1] + lvl * 0.42, at[2] + Math.sin(a) * (lvl ? 0.1 : 0.28)];
      const c = this.box([s, s * 0.9, s], accent(colors[i % colors.length], 0.75), pos);
      c.rotation.y = this.r() * 0.6;
      this.box([s + 0.02, 0.05, s + 0.02], M.trim, [pos[0], pos[1] + s * 0.45, pos[2]]).rotation.y = c.rotation.y;
    }
  }

  barrels(at: V3, n: number, mat: THREE.Material = M.hazard) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const p: V3 = [at[0] + Math.cos(a) * 0.22 * (n > 1 ? 1 : 0), at[1], at[2] + Math.sin(a) * 0.22 * (n > 1 ? 1 : 0)];
      this.cyl(0.13, 0.36, mat, p, 12);
      this.ring(0.135, 0.015, M.trim, [p[0], p[1] + 0.1, p[2]]);
      this.ring(0.135, 0.015, M.trim, [p[0], p[1] + 0.26, p[2]]);
    }
  }

  /** A raised planter box with shrubs. */
  planter(at: V3, w: number, d: number, mat: THREE.Material = M.hullWarm) {
    this.rbox([w, 0.3, d], mat, at, 0.05);
    this.box([w - 0.1, 0.04, d - 0.1], M.soil, [at[0], at[1] + 0.28, at[2]]);
    const n = Math.max(1, Math.round((w * d) / 0.25));
    for (let i = 0; i < n; i++) {
      const leaf = [M.leaf, M.leafDark, M.leafLight][Math.floor(this.r() * 3)];
      this.blob(0.12 + this.r() * 0.1, leaf, [at[0] + (this.r() - 0.5) * (w - 0.25), at[1] + 0.42, at[2] + (this.r() - 0.5) * (d - 0.25)]);
    }
  }

  /** A small tree: trunk and two-tone crown. */
  tree(at: V3, s = 1) {
    this.taper(0.07 * s, 0.05 * s, 0.7 * s, M.wood, at, 6);
    this.blob(0.38 * s, M.leaf, [at[0], at[1] + 0.85 * s, at[2]], true);
    this.blob(0.26 * s, M.leafLight, [at[0] + 0.12 * s, at[1] + 1.05 * s, at[2] - 0.05 * s], true);
  }

  /** A street lamp. */
  lamp(at: V3, h = 1.1) {
    this.cyl(0.035, h, M.trim, at, 8);
    this.box([0.22, 0.04, 0.06], M.trim, [at[0] + 0.08, at[1] + h, at[2]]);
    this.box([0.12, 0.05, 0.08], M.lantern, [at[0] + 0.15, at[1] + h - 0.05, at[2]]);
  }

  /** A door with an awning on one side of a block. */
  door(at: V3, side: 'n' | 's' | 'e' | 'w', awning?: THREE.Material, w = 0.55, h = 0.8) {
    const along = side === 'n' || side === 's';
    const o = side === 'n' || side === 'w' ? -1 : 1;
    const t = 0.05;
    const p: V3 = along ? [at[0], at[1], at[2] + o * t * 0.5] : [at[0] + o * t * 0.5, at[1], at[2]];
    this.box(along ? [w, h, t] : [t, h, w], M.glassDark, p);
    this.box(along ? [w + 0.12, 0.08, t + 0.02] : [t + 0.02, 0.08, w + 0.12], M.trim, [p[0], p[1] + h, p[2]]);
    if (awning) {
      const a = this.box(along ? [w + 0.3, 0.05, 0.4] : [0.4, 0.05, w + 0.3], awning, along ? [at[0], at[1] + h + 0.1, at[2] + o * 0.2] : [at[0] + o * 0.2, at[1] + h + 0.1, at[2]]);
      if (along) a.rotation.x = o * 0.25; else a.rotation.z = -o * 0.25;
    }
  }

  /** A painted sign board with the building's accent colour and a light strip. */
  sign(at: V3, side: 'n' | 's' | 'e' | 'w', color: THREE.Material, w = 0.9) {
    const along = side === 'n' || side === 's';
    const o = side === 'n' || side === 'w' ? -1 : 1;
    const p: V3 = along ? [at[0], at[1], at[2] + o * 0.04] : [at[0] + o * 0.04, at[1], at[2]];
    this.box(along ? [w, 0.3, 0.06] : [0.06, 0.3, w], color, p);
    this.box(along ? [w * 0.7, 0.05, 0.07] : [0.07, 0.05, w * 0.7], M.amber, [p[0], p[1] + 0.12, p[2]]);
  }

  /** A pool of water set into the ground with a rim. */
  pool(w: number, d: number, at: V3, depth = 0.3, water: THREE.Material = M.water, rim: THREE.Material = M.panel) {
    this.rbox([w, depth, d], rim, at, 0.06);
    this.box([w - 0.16, 0.02, d - 0.16], water, [at[0], at[1] + depth - 0.04, at[2]]);
  }

  /** A swaying stalk (kelp, cane, reeds) rooted at `at`. */
  stalk(at: V3, h: number, mat: THREE.Material, width = 0.1, amp = 0.16) {
    const pivot = new THREE.Group();
    pivot.position.set(...at);
    const sm = swayMat(mat);
    this.box([width, h, width * 0.4], sm, [0, 0, 0], pivot);
    this.box([width * 1.6, h * 0.25, width * 0.3], sm, [width * 0.4, h * 0.55, 0], pivot).rotation.z = -0.5;
    pivot.rotation.y = this.r() * Math.PI;
    // Sway happens in the vertex shader (swayMat); `amp` is kept for the signature.
    void amp;
    this.g.add(pivot);
    return pivot;
  }

  /** A rotating group (crane jibs, turbines, radar). */
  spinner(at: V3, axis: 'x' | 'y' | 'z', speed: number) {
    const grp = new THREE.Group();
    grp.position.set(...at);
    grp.userData = { spin: [axis, speed] };
    this.g.add(grp);
    return grp;
  }

  /** A gentle up-and-down group (buoys, hovering parts). */
  bobber(at: V3, amp: number) {
    const grp = new THREE.Group();
    grp.position.set(...at);
    grp.userData = { bob: amp, baseY: at[1], phase: this.r() * 6.28 };
    this.g.add(grp);
    return grp;
  }

  /** A glowing part that slowly pulses. */
  pulse(m: THREE.Object3D, speed = 1.5) {
    m.userData = { ...m.userData, pulse: speed, phase: this.r() * 6.28, base: m.scale.clone() };
    return m;
  }
}

// --- Finishing: occlusion bake and merging ----------------------------------------------------------

const isAnimated = (o: THREE.Object3D) => {
  const u = o.userData;
  return !!(u.spin || u.bob || u.sway || u.puff || u.blink || u.pulse);
};

/** Baked occlusion for one part: darker near the ground and at the part's own foot. */
function bakeAO(geo: THREE.BufferGeometry, partMinY: number, outdoor = true) {
  const pos = geo.attributes.position;
  const nor = geo.attributes.normal;
  const col = new Float32Array(pos.count * 3);
  const s = (a: number, b: number, x: number) => {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const ny = nor ? nor.getY(i) : 0;
    let c = outdoor ? 0.58 + 0.42 * s(0, 1.1, y) : 1;
    c *= 0.8 + 0.2 * s(0, 0.4, y - partMinY);
    // Undersides sit in shade; tops catch a little extra sky.
    c *= ny < -0.5 ? 0.78 : ny > 0.5 ? 1.04 : 1;
    col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = Math.min(1.05, c);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
}

function prep(geo: THREE.BufferGeometry, matrix: THREE.Matrix4) {
  const g = geo.clone().applyMatrix4(matrix);
  for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal') g.deleteAttribute(name);
  if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]);
  g.computeBoundingBox();
  bakeAO(g, g.boundingBox!.min.y);
  return g;
}

/**
 * Merge every static part per material into one mesh with baked occlusion.
 * Animated parts keep their own meshes and get a plain occlusion bake.
 */
export function finish(g: THREE.Group) {
  g.updateMatrixWorld(true);
  const byMat = new Map<THREE.Material, { geos: THREE.BufferGeometry[]; meshes: THREE.Mesh[]; order: number }>();
  const visit = (o: THREE.Object3D, animated: boolean) => {
    const anim = animated || isAnimated(o);
    if (o instanceof THREE.Mesh && !Array.isArray(o.material)) {
      if (anim) {
        // Give moving parts their own geometry with a flat colour attribute.
        const geo = o.geometry.clone();
        for (const name of Object.keys(geo.attributes)) if (name !== 'position' && name !== 'normal') geo.deleteAttribute(name);
        const col = new Float32Array(geo.attributes.position.count * 3).fill(0.95);
        geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
        o.geometry = geo;
      } else {
        let e = byMat.get(o.material);
        if (!e) byMat.set(o.material, (e = { geos: [], meshes: [], order: 0 }));
        e.geos.push(prep(o.geometry, o.matrixWorld));
        e.meshes.push(o);
        e.order = Math.max(e.order, o.renderOrder);
      }
    }
    for (const c of [...o.children]) visit(c, anim);
  };
  for (const c of [...g.children]) visit(c, false);
  for (const [mat, e] of byMat) {
    const merged = mergeGeometries(e.geos, false);
    if (!merged) continue;
    for (const m of e.meshes) m.parent?.remove(m);
    const mesh = new THREE.Mesh(merged, mat);
    mesh.renderOrder = e.order;
    g.add(mesh);
  }
  const prune = (o: THREE.Object3D) => {
    for (const c of [...o.children]) {
      prune(c);
      if (!(c instanceof THREE.Mesh) && c.children.length === 0 && !isAnimated(c)) o.remove(c);
    }
  };
  prune(g);
  g.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      const m = o.material as THREE.Material;
      o.castShadow = !m.transparent;
      o.receiveShadow = true;
      if (m.transparent) o.renderOrder = 2;
    }
  });
  return g;
}

// --- Animation ------------------------------------------------------------------------------------

export function animatedParts(g: THREE.Object3D) {
  const parts: THREE.Object3D[] = [];
  g.traverse((o) => {
    if (isAnimated(o)) parts.push(o);
  });
  return parts;
}

export function animate(parts: THREE.Object3D[], t: number, dt: number) {
  for (const o of parts) {
    const u = o.userData;
    if (u.spin) {
      const [axis, speed] = u.spin as ['x' | 'y' | 'z', number];
      o.rotation[axis] += speed * dt;
    }
    if (u.bob) o.position.y = u.baseY + Math.sin(t * 1.6 + (u.phase ?? 0)) * u.bob;
    if (u.sway) o.rotation.z = Math.sin(t * 1.3 + u.phase) * u.sway;
    if (u.puff) {
      const p = u.puff as { base: number; phase: number; size: number; rise: number };
      const k = (t * 0.35 + p.phase) % 1;
      o.position.y = p.base + k * p.rise;
      o.scale.setScalar(p.size * (0.35 + k * 0.9) * (k < 0.85 ? 1 : (1 - k) / 0.15));
    }
    if (u.blink) o.visible = (t * u.blink) % 1 < 0.55;
    if (u.pulse) o.scale.copy(u.base).multiplyScalar(1 + Math.sin(t * u.pulse + u.phase) * 0.06);
  }
}
