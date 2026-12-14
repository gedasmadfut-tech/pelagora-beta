import * as THREE from 'three';
import { GLOWS, type Kit, type V3 } from './kit';

/**
 * Parts for the "pelagic future" building style: composite shells with soft
 * corners, chamfered plinths, ribbon glazing, vertical fins, thin accent
 * light lines and capsule tanks. One vocabulary for every building, so a
 * town reads as one engineered sea city.
 */

const std = (color: number, roughness: number, metalness = 0, extra: THREE.MeshStandardMaterialParameters = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness, vertexColors: true, ...extra });

/** Materials of the style. Glass and light lines join the night glow. */
export const F = {
  shell: std(0xf1f1ec, 0.42, 0.05),
  shellCool: std(0xdfe6e8, 0.4, 0.08),
  shellSand: std(0xe6dccb, 0.55, 0.03),
  carbon: std(0x26313a, 0.42, 0.45),
  graphite: std(0x3d4852, 0.5, 0.4),
  alu: std(0xb9c3c9, 0.3, 0.8),
  plinth: std(0x8b9196, 0.8, 0.05),
  plinthDark: std(0x4d5357, 0.85, 0.05),
  deckF: std(0x9a8f80, 0.75, 0.05),
  ribbon: std(0x1d4552, 0.08, 0.55, { emissive: 0x0b3440, emissiveIntensity: 0.5 }),
  ribbonWarm: std(0x40382c, 0.1, 0.5, { emissive: 0xffb466, emissiveIntensity: 0.45 }),
  pv: std(0x16264a, 0.18, 0.8),
  sea: std(0x2a8fa0, 0.06, 0.2),
  seaDeep: std(0x17596b, 0.08, 0.2),
  basaltF: std(0x34302d, 0.9, 0.05),
  clayF: std(0xc4805a, 0.8, 0.02),
  copperF: std(0xc77d48, 0.32, 0.8),
};
GLOWS.push([F.ribbon, 0.5], [F.ribbonWarm, 0.45]);

const lights = new Map<number, THREE.MeshStandardMaterial>();
/** A thin light line in a building's accent colour. Kept dim on purpose. */
export function lightOf(acc: THREE.MeshStandardMaterial) {
  const hex = acc.color.getHex();
  let m = lights.get(hex);
  if (!m) {
    m = std(hex, 0.35, 0.1, { emissive: hex, emissiveIntensity: 0.35 });
    lights.set(hex, m);
    GLOWS.push([m, 0.35]);
  }
  return m;
}

const prisms = new Map<number, THREE.CylinderGeometry>();
function prismGeo(sides: number) {
  let g = prisms.get(sides);
  if (!g) prisms.set(sides, (g = new THREE.CylinderGeometry(1, 1, 1, sides, 1)));
  return g;
}

/** An n-sided prism standing on `at` (octagons read as "engineered"). */
export function prism(k: Kit, sides: number, rx: number, h: number, mat: THREE.Material, at: V3, rz = rx, rot = Math.PI / sides) {
  const m = k.mesh(prismGeo(sides), mat);
  m.scale.set(rx, h, rz);
  m.rotation.y = rot;
  m.position.set(at[0], at[1] + h / 2, at[2]);
  return m;
}

/** A tapered n-sided prism. */
export function taperPrism(k: Kit, sides: number, r0: number, r1: number, h: number, mat: THREE.Material, at: V3) {
  const m = k.mesh(new THREE.CylinderGeometry(r1, r0, h, sides, 1), mat);
  m.rotation.y = Math.PI / sides;
  m.position.set(at[0], at[1] + h / 2, at[2]);
  return m;
}

/** The chamfered plinth every building stands on, with a light line on its lip. Returns the top. */
export function plinth(k: Kit, w: number, d: number, acc: THREE.MeshStandardMaterial, h = 0.2) {
  k.box([w, 0.06, d], F.plinthDark, [0, 0, 0]);
  k.rbox([w - 0.1, h, d - 0.1], F.plinth, [0, 0.02, 0], 0.08);
  k.box([w - 0.06, 0.025, 0.03], lightOf(acc), [0, h * 0.55, d / 2 - 0.04]);
  return h + 0.02;
}

/** A soft-cornered composite volume. */
export function shell(k: Kit, size: V3, at: V3, mat: THREE.Material = F.shell, r = 0.18) {
  // Crisp, architectural edges: soft enough to catch light, never puffy.
  return k.rbox(size, mat, at, Math.min(r, 0.07));
}

/** A ribbon window wrapped round a volume at height `y` (relative to `at`). */
export function ribbon(k: Kit, w: number, d: number, at: V3, h = 0.28, mat: THREE.Material = F.ribbon) {
  k.box([w + 0.02, h, d + 0.02], mat, at);
}

/** A thin accent light line wrapped round a volume. */
export function line(k: Kit, w: number, d: number, at: V3, acc: THREE.MeshStandardMaterial) {
  k.box([w + 0.03, 0.035, d + 0.03], lightOf(acc), at);
}

/** Vertical fins along one face. */
export function fins(k: Kit, span: number, at: V3, h: number, n: number, side: 'n' | 's' | 'e' | 'w', mat: THREE.Material = F.shellCool, depth = 0.14) {
  const along = side === 'n' || side === 's';
  for (let i = 0; i < n; i++) {
    const t = n === 1 ? 0 : -span / 2 + (span * i) / (n - 1);
    k.box(along ? [0.05, h, depth] : [depth, h, 0.05], mat, along ? [at[0] + t, at[1], at[2]] : [at[0], at[1], at[2] + t]);
  }
}

/** A capsule tank: cylinder with domed ends, on a ring foot. */
export function capsule(k: Kit, r: number, h: number, at: V3, mat: THREE.Material = F.shell, band?: THREE.Material) {
  k.cyl(r * 0.8, 0.12, F.graphite, at, 16);
  k.cyl(r, h, mat, [at[0], at[1] + 0.12 + r * 0.4, at[2]], 20);
  k.hemi(r, mat, [at[0], at[1] + 0.12 + r * 0.4 + h, at[2]], 0.6);
  k.sphere([r, r * 0.4, r], mat, [at[0], at[1] + 0.12 + r * 0.4, at[2]]);
  if (band) k.ring(r + 0.012, 0.03, band, [at[0], at[1] + 0.12 + r * 0.4 + h * 0.7, at[2]]);
  const y0 = at[1] + 0.12 + r * 0.4;
  // Weld rings, a ladder, and a valve on top.
  for (const t of [0.15, 0.45]) k.ring(r + 0.006, 0.012, F.alu, [at[0], y0 + h * t, at[2]]);
  k.ladder([at[0] + r + 0.03, y0 - 0.2, at[2]], h + r * 0.4, 'e');
  k.cyl(0.04, 0.12, F.graphite, [at[0], y0 + h + r * 0.55, at[2]], 8);
  k.cyl(0.07, 0.02, F.alu, [at[0], y0 + h + r * 0.55 + 0.12, at[2]], 10);
  return at[1] + 0.12 + r * 0.4 + h + r * 0.6;
}

/** Slender legs under a raised volume. */
export function stilts(k: Kit, pts: [number, number][], y: number, h: number, r = 0.06) {
  for (const [x, z] of pts) k.cyl(r, h, F.alu, [x, y, z], 8);
}

/** A flat solar skin on a roof. */
export function pvSkin(k: Kit, w: number, d: number, at: V3) {
  k.box([w, 0.04, d], F.alu, at);
  k.box([w - 0.08, 0.03, d - 0.08], F.pv, [at[0], at[1] + 0.03, at[2]]);
}

/** A round landing pad with a light ring. */
export function pad(k: Kit, r: number, at: V3, acc: THREE.MeshStandardMaterial) {
  k.cyl(r, 0.08, F.carbon, at, 24);
  k.ring(r * 0.72, 0.025, lightOf(acc), [at[0], at[1] + 0.09, at[2]]);
  k.box([r * 0.7, 0.012, 0.08], F.shell, [at[0], at[1] + 0.085, at[2]]);
}

/** A slowly turning halo ring above a building: the city's signature. */
export function halo(k: Kit, r: number, at: V3, acc: THREE.MeshStandardMaterial, speed = 0.6) {
  const s = k.spinner(at, 'y', speed);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.035, 6, 40), lightOf(acc));
  ring.rotation.x = Math.PI / 2;
  s.add(ring);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    k.box([0.08, 0.08, 0.16], F.shell, [Math.cos(a) * r, -0.04, Math.sin(a) * r], s).rotation.y = -a;
  }
  return s;
}

/** A slim comms mast with a dish and a soft beacon. */
export function mast(k: Kit, at: V3, h: number, acc: THREE.MeshStandardMaterial) {
  k.taper(0.05, 0.02, h, F.alu, at, 8);
  k.box([0.03, 0.03, 0.34], F.alu, [at[0], at[1] + h * 0.7, at[2]]);
  const b = k.sphere(0.05, lightOf(acc), [at[0], at[1] + h + 0.04, at[2]]);
  b.userData = { blink: 0.6 + k.r() * 0.5 };
}

/** A curved canopy: a flattened dome. */
export function canopy(k: Kit, r: number, at: V3, mat: THREE.Material = F.shell, squash = 0.3) {
  return k.hemi(r, mat, at, squash);
}

/** A run of square pipe/conveyor between two points at one height. */
export function conveyor(k: Kit, a: [number, number], b: [number, number], y: number, acc: THREE.MeshStandardMaterial) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const m = k.box([0.22, 0.1, len], F.graphite, [(a[0] + b[0]) / 2, y, (a[1] + b[1]) / 2]);
  m.rotation.y = Math.atan2(b[0] - a[0], b[1] - a[1]);
  const l = k.box([0.24, 0.02, len], lightOf(acc), [(a[0] + b[0]) / 2, y + 0.1, (a[1] + b[1]) / 2]);
  l.rotation.y = m.rotation.y;
}

/** A shallow pool cut into the plinth. */
export function basin(k: Kit, w: number, d: number, at: V3, water: THREE.Material = F.sea) {
  k.box([w, 0.1, d], F.shellCool, at);
  k.box([w - 0.14, 0.06, d - 0.14], water, [at[0], at[1] + 0.07, at[2]]);
}

/** A round pool. */
export function roundBasin(k: Kit, r: number, at: V3, water: THREE.Material = F.sea) {
  k.cyl(r, 0.1, F.shellCool, at, 28);
  k.cyl(r - 0.08, 0.06, water, [at[0], at[1] + 0.07, at[2]], 28);
}

/** A door: a glazed recess with a frame, a thin canopy and two wall lights. */
export function portal(k: Kit, at: V3, side: 'n' | 's' | 'e' | 'w', acc: THREE.MeshStandardMaterial, w = 0.5, h = 0.75) {
  const along = side === 'n' || side === 's';
  const o = side === 's' || side === 'e' ? 1 : -1;
  const out = (v: number): V3 => (along ? [at[0], at[1], at[2] + o * v] : [at[0] + o * v, at[1], at[2]]);
  const sz = (a: number, b: number, c: number): V3 => (along ? [a, b, c] : [c, b, a]);
  k.box(sz(w + 0.08, h + 0.04, 0.04), F.graphite, out(0));
  k.box(sz(w, h, 0.05), F.ribbon, out(0.005));
  k.box(sz(0.025, h, 0.06), F.graphite, out(0.008));
  const c = out(0.16);
  k.box(sz(w + 0.3, 0.035, 0.34), F.shellCool, [c[0], at[1] + h + 0.05, c[2]]);
  k.box(sz(w + 0.3, 0.012, 0.02), lightOf(acc), [out(0.33)[0], at[1] + h + 0.05, out(0.33)[2]]);
  for (const s of [-1, 1]) {
    const p = out(0.03);
    const dx = along ? s * (w / 2 + 0.12) : 0, dz = along ? 0 : s * (w / 2 + 0.12);
    k.box(sz(0.05, 0.1, 0.04), lightOf(acc), [p[0] + dx, at[1] + h * 0.55, p[2] + dz]);
  }
  // A step.
  const st = out(0.12);
  k.box(sz(w + 0.1, 0.04, 0.2), F.plinthDark, [st[0], at[1] - 0.02, st[2]]);
}
