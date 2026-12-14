import * as THREE from 'three';
import { Kit, M, type V3 } from './kit';

/** Larger parts shared by many buildings: roofs, halls, conveyors, pads. */

const prisms = new Map<string, THREE.BufferGeometry>();
/** A triangular prism (gable roof): width along x, ridge along z. */
function prismGeo(w: number, h: number, d: number) {
  const key = `${w.toFixed(2)},${h.toFixed(2)},${d.toFixed(2)}`;
  let g = prisms.get(key);
  if (!g) {
    const s = new THREE.Shape();
    s.moveTo(-w / 2, 0);
    s.lineTo(w / 2, 0);
    s.lineTo(0, h);
    s.closePath();
    g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false });
    g.translate(0, 0, -d / 2);
    prisms.set(key, g);
  }
  return g;
}

export function gable(k: Kit, w: number, h: number, d: number, mat: THREE.Material, at: V3, rotY = 0, overhang = 0.12) {
  const m = k.mesh(prismGeo(w + overhang * 2, h, d + overhang * 2), mat);
  m.position.set(...at);
  m.rotation.y = rotY;
  // A ridge cap.
  const along = Math.abs(Math.sin(rotY)) > 0.5;
  k.box(along ? [d + overhang * 2 + 0.04, 0.06, 0.08] : [0.08, 0.06, d + overhang * 2 + 0.04], M.trim, [at[0], at[1] + h - 0.03, at[2]]);
  return m;
}

/** A half-cylinder roof (greenhouses, hangars), its axis along x. */
export function barrel(k: Kit, len: number, r: number, mat: THREE.Material, at: V3, rotY = 0) {
  const geo = new THREE.CylinderGeometry(r, r, len, 20, 1, false, 0, Math.PI);
  const m = k.mesh(geo, mat);
  m.rotation.order = 'YXZ';
  m.rotation.set(0, rotY, Math.PI / 2);
  m.position.set(...at);
  // Ribs.
  for (let i = 0; i <= 4; i++) {
    const t = -len / 2 + (len * i) / 4;
    const rib = k.mesh(new THREE.TorusGeometry(r + 0.02, 0.035, 5, 16, Math.PI), M.trim);
    rib.rotation.y = rotY + Math.PI / 2;
    const ox = Math.cos(rotY) * t, oz = -Math.sin(rotY) * t;
    rib.position.set(at[0] + ox, at[1], at[2] + oz);
  }
  return m;
}

export type Roof = 'flat' | 'gable' | 'saw' | 'barrel' | 'none';

/**
 * An industrial hall: a rounded block with window strip, floor band, a roof
 * of the chosen shape and a cargo door. Returns the height of the eaves.
 */
export function hall(k: Kit, w: number, h: number, d: number, at: V3, opts: {
  roof?: Roof; mat?: THREE.Material; roofMat?: THREE.Material; accent: THREE.Material; door?: 'n' | 's' | 'e' | 'w' | null;
  windowMat?: THREE.Material; windows?: boolean; rotRoof?: boolean;
}) {
  const mat = opts.mat ?? M.hull;
  const roof = opts.roof ?? 'flat';
  k.rbox([w, h, d], mat, at, 0.08);
  k.band(w, d, at[1] + 0.02, M.concreteDark, 0.12, 0.03, [at[0], at[2]]);
  k.band(w, d, at[1] + h - 0.1, opts.accent, 0.1, 0.03, [at[0], at[2]]);
  if (opts.windows !== false && h > 1) k.windows(w, d, [at[0], at[1] + h - 0.75, at[2]], 1, 0.6, { pane: [0.5, 0.28], gap: 0.18, mat: opts.windowMat ?? M.windowCool });
  const top = at[1] + h;
  const rm = opts.roofMat ?? M.panel;
  if (roof === 'flat') {
    k.box([w + 0.06, 0.08, d + 0.06], M.trim, [at[0], top, at[2]]);
  } else if (roof === 'gable') {
    gable(k, opts.rotRoof ? d : w, Math.min(w, d) * 0.28, opts.rotRoof ? w : d, rm, [at[0], top, at[2]], opts.rotRoof ? Math.PI / 2 : 0);
  } else if (roof === 'saw') {
    const n = Math.max(2, Math.round(w / 1.1));
    const step = w / n;
    for (let i = 0; i < n; i++) {
      const x = at[0] - w / 2 + step * (i + 0.5);
      const tooth = k.mesh(prismGeo(step, 0.55, d - 0.1), rm);
      tooth.position.set(x, top, at[2]);
      // Glass on the steep side.
      k.box([0.04, 0.45, d - 0.2], M.glass, [x + step / 2 - 0.05, top + 0.02, at[2]]).rotation.z = 0.0;
    }
    k.box([w + 0.06, 0.06, d + 0.06], M.trim, [at[0], top, at[2]]);
  } else if (roof === 'barrel') {
    // Run the vault along the longer side.
    const alongZ = d > w;
    barrel(k, (alongZ ? d : w) + 0.1, (alongZ ? w : d) / 2, rm, [at[0], top, at[2]], alongZ ? Math.PI / 2 : 0);
  }
  if (opts.door) {
    const side = opts.door;
    const along = side === 'n' || side === 's';
    const o = side === 'n' || side === 'w' ? -1 : 1;
    const dw = Math.min(1.1, (along ? w : d) * 0.45);
    const p: V3 = along ? [at[0], at[1] + 0.02, at[2] + o * (d / 2 + 0.02)] : [at[0] + o * (w / 2 + 0.02), at[1] + 0.02, at[2]];
    k.box(along ? [dw, 0.95, 0.04] : [0.04, 0.95, dw], M.darkSteel, p);
    for (let i = 1; i < 5; i++) k.box(along ? [dw, 0.02, 0.05] : [0.05, 0.02, dw], M.steel, [p[0], p[1] + i * 0.19, p[2]]);
    // Hazard-striped frame.
    k.box(along ? [dw + 0.16, 0.1, 0.06] : [0.06, 0.1, dw + 0.16], M.hazard, [p[0], p[1] + 0.95, p[2]]);
  }
  return top;
}

/** A belt conveyor between two points at a given height, on legs. */
export function conveyor(k: Kit, a: [number, number], b: [number, number], y: number, w = 0.35) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const ang = Math.atan2(b[0] - a[0], b[1] - a[1]);
  const grp = new THREE.Group();
  grp.position.set((a[0] + b[0]) / 2, 0, (a[1] + b[1]) / 2);
  grp.rotation.y = ang;
  k.box([w + 0.08, 0.1, len], M.darkSteel, [0, y, 0], grp);
  k.box([w, 0.03, len], M.rubber, [0, y + 0.1, 0], grp);
  for (let t = -len / 2 + 0.3; t < len / 2; t += 0.8) {
    k.box([0.05, y, 0.05], M.steel, [w / 2, 0, t], grp);
    k.box([0.05, y, 0.05], M.steel, [-w / 2, 0, t], grp);
  }
  // Goods riding the belt.
  for (let t = -len / 2 + 0.25; t < len / 2 - 0.1; t += 0.55) k.box([0.18, 0.12, 0.18], M.hullWarm, [0, y + 0.13, t], grp);
  k.g.add(grp);
}

/** A round drone landing pad with a lit ring. */
export function pad(k: Kit, at: V3, r = 0.7) {
  k.cyl(r, 0.08, M.trim, at, 24);
  k.cyl(r - 0.08, 0.02, M.concreteDark, [at[0], at[1] + 0.08, at[2]], 24);
  k.ring(r - 0.12, 0.025, M.cyan, [at[0], at[1] + 0.1, at[2]]);
  k.box([r * 0.7, 0.012, 0.08], M.hazard, [at[0], at[1] + 0.1, at[2]]);
  k.box([0.08, 0.012, r * 0.7], M.hazard, [at[0], at[1] + 0.1, at[2]]);
}

/** A slim crane with a rotating jib and hook. */
export function crane(k: Kit, at: V3, h: number, jib: number, speed = 0.2) {
  k.box([0.3, 0.15, 0.3], M.concreteDark, at);
  const mast = h;
  for (const [x, z] of [[0.08, 0.08], [-0.08, 0.08], [0.08, -0.08], [-0.08, -0.08]]) k.box([0.035, mast, 0.035], M.hazard, [at[0] + x, at[1] + 0.15, at[2] + z]);
  for (let y = 0.4; y < mast; y += 0.45) k.box([0.2, 0.03, 0.2], M.hazard, [at[0], at[1] + 0.15 + y, at[2]]);
  const top = k.spinner([at[0], at[1] + 0.15 + mast, at[2]], 'y', speed);
  k.box([0.3, 0.3, 0.3], M.hazard, [0, 0, 0], top);
  k.box([0.22, 0.2, 0.22], M.glass, [0.05, 0.08, 0.05], top);
  k.box([jib, 0.1, 0.12], M.hazard, [jib / 2 - 0.3, 0.3, 0], top);
  k.box([0.5, 0.25, 0.3], M.concreteDark, [-0.55, 0.22, 0], top);
  k.box([0.02, 1.0, 0.02], M.trim, [jib - 0.5, -0.7, 0], top);
  k.box([0.14, 0.08, 0.14], M.hazard, [jib - 0.5, -0.78, 0], top);
  k.sphere(0.05, M.red, [jib - 0.32, 0.4, 0], top).userData = { blink: 0.8 };
}

/** A strip of parked goods: pallets with wrapped loads. */
export function pallets(k: Kit, at: V3, n: number, colors: THREE.Material[], rot = 0) {
  for (let i = 0; i < n; i++) {
    const ox = Math.cos(rot) * i * 0.5, oz = Math.sin(rot) * i * 0.5;
    k.box([0.42, 0.06, 0.42], M.wood, [at[0] + ox, at[1], at[2] + oz]);
    k.rbox([0.38, 0.3, 0.38], colors[i % colors.length], [at[0] + ox, at[1] + 0.06, at[2] + oz], 0.04);
  }
}

/** Flags on poles, in the building's accent. */
export function flags(k: Kit, at: V3, n: number, mat: THREE.Material, gap = 0.4) {
  for (let i = 0; i < n; i++) {
    const x = at[0] + (i - (n - 1) / 2) * gap;
    k.cyl(0.025, 1.4, M.steel, [x, at[1], at[2]], 6);
    const f = k.box([0.32, 0.2, 0.015], mat, [x + 0.17, at[1] + 1.15, at[2]]);
    f.userData = { sway: 0.08, phase: i };
  }
}
