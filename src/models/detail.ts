import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { M, type Kit } from './kit';
import { F, lightOf } from './future';

/**
 * The detail pass for the "pelagic future" models. The builders lay out clean
 * volumes; this pass reads them and adds the small architecture that makes
 * them read as real buildings at game scale, consistently everywhere:
 * - window mullions and sills on every ribbon window,
 * - panel joints on large shell walls,
 * - parapets and rooftop plant (units, vents, skylights) on free roofs,
 * - paving joints and corner bollards on the plinth,
 * - a few pieces of street furniture on free plinth ground.
 */

type Box = { min: THREE.Vector3; max: THREE.Vector3 };
const RIBBONS = new Set<THREE.Material>([F.ribbon, F.ribbonWarm]);
const PLINTHS = new Set<THREE.Material>([F.plinth, M.basaltLight]);

const flat = (m: THREE.Object3D) => Math.abs(m.rotation.x) + Math.abs(m.rotation.y) + Math.abs(m.rotation.z) < 1e-3;
const isBox = (m: THREE.Mesh) => {
  const p = (m.geometry as THREE.BoxGeometry).parameters;
  return m.geometry.type === 'BoxGeometry' && !(m.geometry instanceof RoundedBoxGeometry) && p?.width === 1;
};

export function detailPass(k: Kit, acc: THREE.MeshStandardMaterial) {
  const g = k.g;
  g.updateMatrixWorld(true);
  const meshes = g.children.filter((o): o is THREE.Mesh => (o as THREE.Mesh).isMesh);
  const boxes = new Map<THREE.Mesh, Box>();
  for (const m of meshes) boxes.set(m, new THREE.Box3().setFromObject(m));
  const all = [...boxes.entries()];

  let plinthTop = -1, plinth: Box | null = null;
  for (const [m, b] of all) {
    if (PLINTHS.has(m.material as THREE.Material) && m.geometry instanceof RoundedBoxGeometry && b.min.y < 0.1) {
      plinthTop = b.max.y;
      plinth = b;
    }
  }

  for (const m of meshes) {
    if (!flat(m)) continue;
    const mat = m.material as THREE.Material;
    if (RIBBONS.has(mat) && isBox(m)) mullions(k, m);
    else if (m.geometry instanceof RoundedBoxGeometry && !PLINTHS.has(mat)) {
      const p = (m.geometry as RoundedBoxGeometry).parameters;
      const size = new THREE.Vector3(p.width, p.height, p.depth);
      if (size.x < 0.9 || size.z < 0.7 || size.y < 0.35) continue;
      const b = boxes.get(m)!;
      if (size.y > 0.6) joints(k, m.position, size, b);
      if (roofFree(b, all, m)) roof(k, b, acc);
      else k.box([size.x + 0.04, 0.05, size.z + 0.04], F.shellCool, [m.position.x, b.max.y - 0.05, m.position.z]);
    } else if (m.geometry.type === 'SphereGeometry' && (m.geometry as THREE.SphereGeometry).parameters.thetaLength < 2 && m.scale.x > 0.75) {
      dome(k, m);
    } else if (m.geometry.type === 'CylinderGeometry' && (m.geometry as THREE.CylinderGeometry).parameters.radiusTop === 1 && (m.geometry as THREE.CylinderGeometry).parameters.height === 1 && (m.geometry as THREE.CylinderGeometry).parameters.radialSegments > 8 && m.scale.x > 0.28 && m.scale.y > 0.6 && Math.abs(m.scale.x - m.scale.z) < 1e-3) {
      // Bands on big cylinders (towers, tanks, pistons).
      const r = m.scale.x, b = boxes.get(m)!;
      for (const t of [0.3, 0.65]) k.ring(r + 0.008, 0.018, F.alu, [m.position.x, b.min.y + m.scale.y * t, m.position.z]);
      k.ring(r - 0.01, 0.025, F.graphite, [m.position.x, b.max.y, m.position.z]);
    }
  }

  if (plinth) {
    paving(k, plinth, plinthTop);
    furniture(k, plinth, plinthTop, all, acc);
  }
}

/**
 * Window frames on a ribbon window: light mullions every ~0.4, a transom on
 * tall ribbons, a sill below, and a warm lit interior behind some panes.
 */
function mullions(k: Kit, m: THREE.Mesh) {
  const w = m.scale.x, h = m.scale.y, d = m.scale.z;
  if (h < 0.12) return;
  const c = m.position;
  const y0 = c.y - h / 2;
  const warm = m.material === F.ribbonWarm;
  for (const [len, axis] of [[w, 'x'], [d, 'z']] as const) {
    const n = Math.max(1, Math.round(len / 0.42));
    for (const s of [-1, 1]) {
      const at = (t: number, out: number): [number, number, number] =>
        axis === 'x' ? [c.x + t, y0, c.z + s * (d / 2 + out)] : [c.x + s * (w / 2 + out), y0, c.z + t];
      const size = (a: number, b: number, depth: number): [number, number, number] => (axis === 'x' ? [a, b, depth] : [depth, b, a]);
      for (let i = 1; i < n; i++) k.box(size(0.035, h, 0.025), F.alu, at(-len / 2 + (len * i) / n, 0.01));
      if (h > 0.3) k.box(size(len, 0.025, 0.025), F.alu, [at(0, 0.01)[0], y0 + h * 0.62, at(0, 0.01)[2]]);
      // A lit room behind some panes.
      for (let i = 0; i < n; i++) {
        if (k.r() > (warm ? 0.5 : 0.22)) continue;
        const t = -len / 2 + (len * (i + 0.5)) / n;
        k.box(size(len / n - 0.06, h * 0.55, 0.01), F.ribbonWarm, at(t, 0.004));
      }
    }
  }
  k.box([w + 0.05, 0.03, d + 0.05], F.alu, [c.x, y0 - 0.03, c.z]);
  k.box([w + 0.03, 0.02, d + 0.03], F.alu, [c.x, y0 + h, c.z]);
}

/** Ribs and a ring on a large dome, following its squash. */
function dome(k: Kit, m: THREE.Mesh) {
  const r = m.scale.x, sq = m.scale.y / r, c = m.position;
  const arc = new THREE.TorusGeometry(r + 0.012, 0.022, 5, 28, Math.PI);
  const n = r > 1.6 ? 8 : 6;
  for (let i = 0; i < n; i++) {
    const rib = k.mesh(arc, F.shellCool);
    rib.position.copy(c);
    rib.rotation.y = (i / n) * Math.PI;
    rib.scale.set(1, sq, 1);
  }
  for (const phi of [0.45, 0.95]) {
    k.ring(r * Math.cos(phi) + 0.012, 0.02, F.alu, [c.x, c.y + r * sq * Math.sin(phi), c.z]);
  }
}

/** Vertical panel joints on the long faces of a shell volume. */
function joints(k: Kit, c: THREE.Vector3, s: THREE.Vector3, b: Box) {
  const y0 = b.min.y + 0.06, h = s.y - 0.14;
  for (const [len, axis] of [[s.x, 'x'], [s.z, 'z']] as const) {
    const n = Math.round(len / 0.9);
    for (let i = 1; i < n; i++) {
      const t = -len / 2 + (len * i) / n;
      for (const sd of [-1, 1]) {
        if (axis === 'x') k.box([0.018, h, 0.012], F.carbon, [c.x + t, y0, c.z + sd * (s.z / 2 + 0.004)]);
        else k.box([0.012, h, 0.018], F.carbon, [c.x + sd * (s.x / 2 + 0.004), y0, c.z + t]);
      }
    }
  }
}

/** True when nothing stands on this volume's roof. */
function roofFree(b: Box, all: [THREE.Mesh, Box][], self: THREE.Mesh) {
  const ix0 = b.min.x + (b.max.x - b.min.x) * 0.2, ix1 = b.max.x - (b.max.x - b.min.x) * 0.2;
  const iz0 = b.min.z + (b.max.z - b.min.z) * 0.2, iz1 = b.max.z - (b.max.z - b.min.z) * 0.2;
  for (const [m, o] of all) {
    if (m === self || RIBBONS.has(m.material as THREE.Material)) continue;
    if (o.max.y <= b.max.y + 0.02 || o.min.y > b.max.y + 3) continue;
    if (o.min.y < b.min.y + 0.05) {
      // Something rising from below through the roof (a tower, a tank) only counts when it covers it.
      if (o.max.x - o.min.x < (b.max.x - b.min.x) * 0.6) continue;
    }
    if (o.max.x > ix0 && o.min.x < ix1 && o.max.z > iz0 && o.min.z < iz1) return false;
  }
  return true;
}

/** A parapet and rooftop plant sized to the roof. */
function roof(k: Kit, b: Box, acc: THREE.MeshStandardMaterial) {
  const w = b.max.x - b.min.x, d = b.max.z - b.min.z, y = b.max.y - 0.01;
  const cx = (b.min.x + b.max.x) / 2, cz = (b.min.z + b.max.z) / 2;
  const iw = w - 0.24, id = d - 0.24;
  // Parapet: a slim rim just inside the rounded edge.
  for (const sz of [-1, 1]) k.box([iw, 0.07, 0.04], F.shellCool, [cx, y, cz + sz * id / 2]);
  for (const sx of [-1, 1]) k.box([0.04, 0.07, id], F.shellCool, [cx + sx * iw / 2, y, cz]);
  // A plant unit with a grille, in one corner.
  const qx = k.r() > 0.5 ? 1 : -1, qz = k.r() > 0.5 ? 1 : -1;
  const ux = cx + qx * (iw / 2 - 0.3), uz = cz + qz * (id / 2 - 0.25);
  k.rbox([0.42, 0.2, 0.32], F.alu, [ux, y, uz], 0.03);
  k.cyl(0.11, 0.02, F.graphite, [ux, y + 0.2, uz], 12);
  for (let i = -1; i <= 1; i++) k.box([0.02, 0.12, 0.33], F.graphite, [ux + i * 0.1 - 0.02, y + 0.04, uz]);
  // Vent stacks.
  for (let i = 0; i < (w * d > 3 ? 2 : 1); i++) {
    const vx = cx - qx * (iw / 2 - 0.2 - i * 0.25), vz = cz + qz * (id / 2 - 0.2);
    k.cyl(0.035, 0.16, F.graphite, [vx, y, vz], 8);
    k.cyl(0.055, 0.025, F.alu, [vx, y + 0.16, vz], 8);
  }
  // A skylight strip on bigger roofs.
  if (w * d > 2.5) {
    const sw = Math.min(iw * 0.5, 1.2), sd = Math.min(id * 0.3, 0.45);
    k.box([sw + 0.06, 0.05, sd + 0.06], F.alu, [cx - qx * 0.15, y, cz - qz * 0.1]);
    k.box([sw, 0.03, sd], F.ribbon, [cx - qx * 0.15, y + 0.04, cz - qz * 0.1]);
  }
  // A hatch and a tiny status light.
  k.box([0.2, 0.04, 0.2], F.graphite, [cx + qx * 0.1, y, cz - qz * (id / 2 - 0.2)]);
  k.sphere(0.025, lightOf(acc), [cx + qx * (iw / 2 - 0.05), y + 0.1, cz - qz * (id / 2 - 0.05)]);
}

/** Paving joints in a grid on the plinth, and bollards at its corners. */
function paving(k: Kit, b: Box, top: number) {
  const w = b.max.x - b.min.x - 0.2, d = b.max.z - b.min.z - 0.2;
  for (let x = -w / 2 + 0.9; x < w / 2 - 0.1; x += 0.9) k.box([0.02, 0.006, d], F.plinthDark, [x, top - 0.003, 0]);
  for (let z = -d / 2 + 0.9; z < d / 2 - 0.1; z += 0.9) k.box([w, 0.006, 0.02], F.plinthDark, [0, top - 0.003, z]);
  // A darker kerb band round the edge.
  k.box([w + 0.12, 0.008, 0.06], F.plinthDark, [0, top - 0.004, d / 2 + 0.02]);
  k.box([w + 0.12, 0.008, 0.06], F.plinthDark, [0, top - 0.004, -d / 2 - 0.02]);
}

/** Up to three pieces of street furniture on free plinth ground. */
function furniture(k: Kit, plinth: Box, top: number, all: [THREE.Mesh, Box][], acc: THREE.MeshStandardMaterial) {
  const w = plinth.max.x - plinth.min.x, d = plinth.max.z - plinth.min.z;
  const blocked = all.filter(([m, b]) => !PLINTHS.has(m.material as THREE.Material) && b.max.y > top + 0.01).map(([, b]) => b);
  const free = (x: number, z: number, r: number) => blocked.every((b) => b.max.x < x - r || b.min.x > x + r || b.max.z < z - r || b.min.z > z + r);
  const placed: [number, number][] = [];
  let n = 0;
  for (let tries = 0; tries < 40 && n < 5; tries++) {
    const x = (k.r() - 0.5) * (w - 0.7), z = (k.r() - 0.5) * (d - 0.7);
    if (!free(x, z, 0.32) || placed.some(([px, pz]) => Math.hypot(px - x, pz - z) < 0.8)) continue;
    placed.push([x, z]);
    const kind = (n + Math.floor(k.r() * 6)) % 6;
    if (kind === 0) {
      // Lamp post.
      k.cyl(0.025, 0.85, F.graphite, [x, top, z], 6);
      k.box([0.22, 0.03, 0.06], F.graphite, [x + 0.08, top + 0.85, z]);
      k.box([0.12, 0.015, 0.05], lightOf(acc), [x + 0.13, top + 0.835, z]);
    } else if (kind === 1) {
      // Bench.
      k.box([0.5, 0.03, 0.16], F.deckF, [x, top + 0.15, z]);
      for (const s of [-1, 1]) k.box([0.03, 0.15, 0.14], F.graphite, [x + s * 0.2, top, z]);
    } else if (kind === 2) {
      // Planter with a shrub.
      k.rbox([0.4, 0.2, 0.4], F.shellCool, [x, top, z], 0.05);
      k.blob(0.18, M.leaf, [x, top + 0.3, z]);
    } else if (kind === 4) {
      // A small tree in a round bed.
      k.cyl(0.2, 0.06, F.shellCool, [x, top, z], 14);
      k.tree([x, top + 0.04, z], 0.5);
    } else if (kind === 5) {
      // A wayfinding totem.
      k.box([0.12, 0.55, 0.05], F.graphite, [x, top, z]);
      k.box([0.08, 0.03, 0.055], lightOf(acc), [x, top + 0.45, z]);
    } else {
      // Cargo crates.
      k.rbox([0.3, 0.22, 0.3], F.alu, [x, top, z], 0.02);
      k.rbox([0.22, 0.16, 0.22], acc, [x + 0.03, top + 0.22, z - 0.02], 0.02);
    }
    n++;
  }
}
