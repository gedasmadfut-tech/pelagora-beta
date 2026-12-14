import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { CELL, PLATFORM_TOP } from '../config';
import type { GameMap } from '../world/map';
import { forestNoise, vnoise, type Terrain } from '../world/terrain';
import { CHUNK } from './terrainMesh';
import { patchMaterial } from './shading';

// --- Geometry -------------------------------------------------------------------------

/** A non-indexed piece with a flat vertex colour, ready to merge. */
function part(geo: THREE.BufferGeometry, hex: number, m?: THREE.Matrix4) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  g.deleteAttribute('uv');
  if (m) g.applyMatrix4(m);
  g.computeVertexNormals();
  const c = new THREE.Color(hex);
  const n = g.attributes.position.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    // Darker underneath, lighter on top: cheap fake ambient occlusion.
    const y = g.attributes.position.getY(i);
    const k = 0.78 + Math.min(0.32, Math.max(0, y * 0.09));
    arr[i * 3] = c.r * k; arr[i * 3 + 1] = c.g * k; arr[i * 3 + 2] = c.b * k;
  }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return g;
}
const M = (x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) =>
  new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));

/** Jitter vertices so rocks and blobs look less geometric. */
function lumpy(geo: THREE.BufferGeometry, amt: number, seed: number) {
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const k = 1 + (vnoise(x * 3 + seed, z * 3 + y * 2, seed) - 0.5) * amt;
    p.setXYZ(i, x * k, y * k, z * k);
  }
  return geo;
}

// --- High-quality trees: smooth shading, rounder crowns, more layers -------------------

/** Like part(), but welded and smooth-shaded, with a soft light-to-dark gradient up the crown. */
function smoothPart(geo: THREE.BufferGeometry, hex: number, m?: THREE.Matrix4, lump = 0, seed = 1) {
  let g = geo.index ? geo.toNonIndexed() : geo;
  g.deleteAttribute('uv');
  g.deleteAttribute('normal');
  g = mergeVertices(g, 1e-4);
  if (lump) lumpy(g, lump, seed);
  if (m) g.applyMatrix4(m);
  g.computeVertexNormals();
  const c = new THREE.Color(hex);
  const n = g.attributes.position.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const y = g.attributes.position.getY(i);
    const k = 0.74 + Math.min(0.38, Math.max(0, y * 0.1));
    arr[i * 3] = c.r * k; arr[i * 3 + 1] = c.g * k; arr[i * 3 + 2] = c.b * k;
  }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return g.toNonIndexed();
}

function coniferHQ() {
  const parts = [smoothPart(new THREE.CylinderGeometry(0.06, 0.13, 1.1, 8), 0x5a4330, M(0, 0.55))];
  const tiers = 5;
  for (let i = 0; i < tiers; i++) {
    const t = i / (tiers - 1);
    const r = 1.0 - t * 0.62, h = 1.25 - t * 0.35;
    const cone = new THREE.ConeGeometry(r, h, 14, 2);
    parts.push(smoothPart(cone, [0x2a5226, 0x2e5a29, 0x33632d, 0x386b31, 0x3e7435][i], M(0, 1.2 + i * 0.5, 0, 1, 1, 1, 0, i * 0.7), 0.16, 11 + i));
  }
  return mergeGeometries(parts)!;
}

function broadleafHQ() {
  const blobs: [number, number, number, number, number, number][] = [
    // x, y, z, radius, colour, seed
    [0, 2.0, 0, 1.0, 0x4c8433, 3],
    [0.55, 2.45, 0.25, 0.68, 0x5a963a, 5],
    [-0.5, 1.8, -0.3, 0.62, 0x467b30, 7],
    [-0.2, 2.55, 0.45, 0.55, 0x579238, 9],
    [0.35, 1.75, -0.5, 0.5, 0x4a8032, 13],
  ];
  return mergeGeometries([
    smoothPart(new THREE.CylinderGeometry(0.07, 0.15, 1.5, 8), 0x5e4732, M(0, 0.75)),
    smoothPart(new THREE.CylinderGeometry(0.03, 0.05, 0.8, 5), 0x5e4732, M(0.25, 1.5, 0.1, 1, 1, 1, 0.3, 0, -0.6)),
    ...blobs.map(([x, y, z, r, c, sd]) => smoothPart(new THREE.IcosahedronGeometry(r, 2), c, M(x, y, z, 1.05, 0.86, 1.05), 0.22, sd)),
  ])!;
}

function acaciaHQ() {
  return mergeGeometries([
    smoothPart(new THREE.CylinderGeometry(0.06, 0.14, 1.9, 8), 0x6a5038, M(0, 0.95, 0, 1, 1, 1, 0, 0, 0.12)),
    smoothPart(new THREE.IcosahedronGeometry(1, 2), 0x6f8a38, M(0.2, 2.0, 0, 1.5, 0.42, 1.4), 0.25, 9),
    smoothPart(new THREE.IcosahedronGeometry(0.7, 2), 0x7d9440, M(-0.5, 2.15, 0.3, 1.2, 0.4, 1.1), 0.25, 4),
    smoothPart(new THREE.IcosahedronGeometry(0.55, 2), 0x748f3c, M(0.75, 2.2, -0.35, 1.2, 0.4, 1.1), 0.25, 6),
  ])!;
}

function palmHQ() {
  const parts: THREE.BufferGeometry[] = [];
  let x = 0, y = 0;
  for (let i = 0; i < 6; i++) {
    const lean = 0.06 + i * 0.05;
    parts.push(smoothPart(new THREE.CylinderGeometry(0.085 - i * 0.006, 0.115 - i * 0.006, 0.66, 8), i % 2 ? 0x8c7553 : 0x806a4a, M(x + Math.sin(lean) * 0.33, y + 0.33, 0, 1, 1, 1, 0, 0, -lean)));
    x += Math.sin(lean) * 0.66;
    y += Math.cos(lean) * 0.64;
  }
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    const frond = new THREE.ConeGeometry(0.26, 1.8, 4, 3);
    frond.translate(0, 0.9, 0);
    parts.push(smoothPart(frond, i % 2 ? 0x4a8a35 : 0x568f3a, M(x, y, 0, 1, 0.3, 1, 0, a, 0).multiply(M(0, 0, 0, 1, 1, 1, 0, 0, -1.6 - (i % 3) * 0.12))));
  }
  return mergeGeometries(parts)!;
}

const bushHQ = (hex: number) =>
  mergeGeometries([
    smoothPart(new THREE.IcosahedronGeometry(0.6, 2), hex, M(0, 0.25, 0, 1, 0.7, 1), 0.3, 2),
    smoothPart(new THREE.IcosahedronGeometry(0.42, 2), hex, M(0.42, 0.2, 0.2, 1, 0.8, 1), 0.3, 6),
    smoothPart(new THREE.IcosahedronGeometry(0.34, 1), hex, M(-0.35, 0.16, -0.25, 1, 0.8, 1), 0.3, 8),
  ])!;

/** Rocks on High: smoother, more rounded, sitting lower in the ground. */
const rockHQ = (hex: number) => smoothPart(new THREE.DodecahedronGeometry(0.7, 1), hex, M(0, 0.15, 0, 1, 0.6, 1), 0.45, 4);

function conifer() {
  const near = mergeGeometries([
    part(new THREE.CylinderGeometry(0.07, 0.12, 1.0, 5), 0x5a4330, M(0, 0.5)),
    part(new THREE.ConeGeometry(0.95, 1.6, 8), 0x2c5528, M(0, 1.45)),
    part(new THREE.ConeGeometry(0.74, 1.4, 8), 0x31602c, M(0, 2.15, 0, 1, 1, 1, 0, 0.4)),
    part(new THREE.ConeGeometry(0.5, 1.2, 7), 0x376a30, M(0, 2.8, 0, 1, 1, 1, 0, 0.8)),
  ])!;
  const far = mergeGeometries([part(new THREE.ConeGeometry(0.85, 3.0, 5, 1, true), 0x2f5b2b, M(0, 1.9))])!;
  return { near, far };
}

function broadleaf() {
  const near = mergeGeometries([
    part(new THREE.CylinderGeometry(0.08, 0.14, 1.4, 5), 0x5e4732, M(0, 0.7)),
    part(lumpy(new THREE.IcosahedronGeometry(1, 1), 0.35, 3), 0x4c8433, M(0, 2.0, 0, 1.05, 0.85, 1.05)),
    part(lumpy(new THREE.IcosahedronGeometry(0.7, 0), 0.3, 5), 0x5a963a, M(0.5, 2.45, 0.25)),
    part(lumpy(new THREE.IcosahedronGeometry(0.6, 0), 0.3, 7), 0x467b30, M(-0.45, 1.75, -0.3)),
  ])!;
  const far = mergeGeometries([part(new THREE.IcosahedronGeometry(1.05, 0), 0x4c8433, M(0, 2.0, 0, 1, 0.85, 1))])!;
  return { near, far };
}

function palm() {
  const parts: THREE.BufferGeometry[] = [];
  // A gently curved trunk in four segments.
  let x = 0, y = 0;
  for (let i = 0; i < 4; i++) {
    const lean = 0.08 + i * 0.07;
    parts.push(part(new THREE.CylinderGeometry(0.09 - i * 0.01, 0.12 - i * 0.01, 0.95, 5), 0x8c7553, M(x + Math.sin(lean) * 0.47, y + 0.47, 0, 1, 1, 1, 0, 0, -lean)));
    x += Math.sin(lean) * 0.95;
    y += Math.cos(lean) * 0.92;
  }
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    const frond = new THREE.ConeGeometry(0.28, 1.7, 3);
    frond.translate(0, 0.85, 0);
    parts.push(part(frond, i % 2 ? 0x4a8a35 : 0x568f3a, M(x, y, 0, 1, 0.35, 1, 0, a, 0).multiply(M(0, 0, 0, 1, 1, 1, 0, 0, -1.75))));
  }
  const near = mergeGeometries(parts)!;
  const far = mergeGeometries([
    part(new THREE.CylinderGeometry(0.08, 0.12, 3.6, 4), 0x8c7553, M(0.35, 1.8, 0, 1, 1, 1, 0, 0, -0.18)),
    part(new THREE.ConeGeometry(1.4, 0.6, 6, 1, true), 0x4f8c38, M(x, y - 0.1)),
  ])!;
  return { near, far };
}

function acacia() {
  const near = mergeGeometries([
    part(new THREE.CylinderGeometry(0.07, 0.13, 1.8, 5), 0x6a5038, M(0, 0.9, 0, 1, 1, 1, 0, 0, 0.12)),
    part(lumpy(new THREE.IcosahedronGeometry(1, 1), 0.3, 9), 0x6f8a38, M(0.2, 2.0, 0, 1.5, 0.42, 1.4)),
    part(lumpy(new THREE.IcosahedronGeometry(0.7, 0), 0.3, 4), 0x7d9440, M(-0.5, 2.15, 0.3, 1.2, 0.4, 1.1)),
  ])!;
  const far = mergeGeometries([part(new THREE.IcosahedronGeometry(1.2, 0), 0x6f8a38, M(0.1, 2.0, 0, 1.3, 0.45, 1.3))])!;
  return { near, far };
}

const bush = (hex: number) => ({
  near: mergeGeometries([part(lumpy(new THREE.IcosahedronGeometry(0.6, 0), 0.4, 2), hex, M(0, 0.25, 0, 1, 0.7, 1)), part(lumpy(new THREE.IcosahedronGeometry(0.4, 0), 0.4, 6), hex, M(0.4, 0.2, 0.2, 1, 0.8, 1))])!,
  far: null,
});
const rock = (hex: number) => ({ near: part(lumpy(new THREE.DodecahedronGeometry(0.7, 0), 0.5, 4), hex, M(0, 0.15, 0, 1, 0.65, 1)), far: null });
const rubble = () => ({
  near: mergeGeometries([
    part(new THREE.BoxGeometry(0.8, 0.35, 0.5), 0x8d8a84, M(-0.2, 0.15, 0, 1, 1, 1, 0.1, 0.4, 0.08)),
    part(new THREE.BoxGeometry(0.5, 0.25, 0.6), 0x77736d, M(0.45, 0.1, 0.3, 1, 1, 1, -0.1, 1.1, 0)),
    part(new THREE.BoxGeometry(0.08, 0.7, 0.08), 0x7a4a30, M(0.1, 0.35, -0.3, 1, 1, 1, 0.5, 0, 0.3)),
  ])!,
  far: null,
});

type SpeciesId = 'conifer' | 'broadleaf' | 'palm' | 'acacia' | 'bush' | 'dryBush' | 'rock' | 'basalt' | 'rubble';
interface Species {
  near: THREE.BufferGeometry;
  /** Smoother version used on the High setting. */
  hq?: THREE.BufferGeometry;
  far: THREE.BufferGeometry | null;
  /** Small things are only drawn close up. */
  small: boolean;
  sway: boolean;
}

// --- Placement ----------------------------------------------------------------------

interface Inst {
  m: THREE.Matrix4;
  c: THREE.Color;
  /** Map cell this instance grows on, if it sits on buildable ground. */
  cell?: [number, number];
}

interface Patch {
  species: SpeciesId;
  all: Inst[];
  near: THREE.InstancedMesh;
  far: THREE.InstancedMesh | null;
  hasCells: boolean;
}

interface VegChunk {
  box: THREE.Box3;
  cullBox: THREE.Box3;
  patches: Patch[];
}

/** Fewer trees high up the mountains. */
const smoothH = (h: number) => Math.min(1, Math.max(0, (h - 18) / 22));

function rng(seed: number) {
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
 * Forests, palms, bushes, rocks and ruin rubble. Instanced per terrain chunk,
 * so whole chunks drop out when off screen, with a cheap far version of each
 * tree for zoomed-out views. Trees on buildable ground are cleared, like in
 * Anno, wherever something is built.
 */
export class Vegetation {
  readonly group = new THREE.Group();
  private readonly species: Record<SpeciesId, Species>;
  private readonly chunks: VegChunk[] = [];
  private readonly frustum = new THREE.Frustum();
  private readonly projView = new THREE.Matrix4();
  private nearDist = 150;
  private farDist = 640;
  private smallDist = 170;
  private shadows = true;

  constructor(private readonly terrain: Terrain, private readonly map: GameMap) {
    const S = (g: { near: THREE.BufferGeometry; far: THREE.BufferGeometry | null }, small: boolean, sway: boolean): Species => ({ ...g, small, sway });
    this.species = {
      conifer: { ...S(conifer(), false, true), hq: coniferHQ() },
      broadleaf: { ...S(broadleaf(), false, true), hq: broadleafHQ() },
      palm: { ...S(palm(), false, true), hq: palmHQ() },
      acacia: { ...S(acacia(), false, true), hq: acaciaHQ() },
      bush: { ...S(bush(0x47773a), true, false), hq: bushHQ(0x47773a) },
      dryBush: { ...S(bush(0x7f7a42), true, false), hq: bushHQ(0x7f7a42) },
      rock: { ...S(rock(0x8a857c), true, false), hq: rockHQ(0x8a857c) },
      basalt: { ...S(rock(0x413c39), true, false), hq: rockHQ(0x413c39) },
      rubble: S(rubble(), true, false),
    };
    this.matSway = patchMaterial(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }), { sway: true });
    this.matStill = patchMaterial(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }));
    this.matRock = patchMaterial(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), { rockSplit: terrain.splitX });
    this.place();
  }
  private readonly matSway: THREE.MeshStandardMaterial;
  private readonly matStill: THREE.MeshStandardMaterial;
  private readonly matRock: THREE.MeshStandardMaterial;

  private place() {
    const t = this.terrain;
    const per = new Map<string, Map<SpeciesId, Inst[]>>();
    const keyOf = (x: number, z: number) => `${Math.floor((x - t.minX) / CHUNK)},${Math.floor((z - t.minZ) / CHUNK)}`;
    const add = (sp: SpeciesId, x: number, z: number, scale: number, r: () => number, cell?: [number, number], y?: number) => {
      const k = keyOf(x, z);
      let m = per.get(k);
      if (!m) per.set(k, (m = new Map()));
      let list = m.get(sp);
      if (!list) m.set(sp, (list = []));
      const tilt = sp === 'rock' || sp === 'basalt' ? 0.4 : 0.06;
      const mat = M(x, (y ?? t.heightAt(x, z)) - 0.05, z, scale, scale * (0.85 + r() * 0.3), scale, (r() - 0.5) * tilt, r() * Math.PI * 2, (r() - 0.5) * tilt);
      const b = 0.82 + r() * 0.3, hue = (r() - 0.5) * 0.12;
      list.push({ m: mat, c: new THREE.Color(b * (1 + hue), b, b * (1 - hue)), cell });
    };

    // Wild land: everything that is not buildable ground.
    const r = rng(1234);
    const SP = 2.7;
    for (let z = t.minZ + 1; z < t.minZ + t.nz - 2; z += SP) {
      for (let x = t.minX + 1; x < t.minX + t.nx - 2; x += SP) {
        const px = x + (r() - 0.5) * SP * 0.9, pz = z + (r() - 0.5) * SP * 0.9;
        const h = t.heightAt(px, pz);
        if (h < -0.2) continue;
        if (t.isFlat(px, pz) || t.coastDist[Math.round(pz - t.minZ) * t.nx + Math.round(px - t.minX)] < 1.5) continue;
        const ember = px > t.splitX;
        const ny = t.slopeY(Math.round(px - t.minX), Math.round(pz - t.minZ));
        const roll = r();
        if (h < 0.7) {
          if (roll < 0.025) add(ember ? 'basalt' : 'rock', px, pz, 0.5 + r() * 0.9, r);
          continue;
        }
        if (ny < 0.5) {
          if (roll < 0.1) add(ember ? 'basalt' : 'rock', px, pz, 0.8 + r() * 1.6, r);
          continue;
        }
        const f = forestNoise(px, pz);
        if (ember) {
          if (h < 4 && roll < 0.06 + Math.max(0, f - 0.5) * 0.8) add('palm', px, pz, 0.8 + r() * 0.5, r);
          else if (h < 24 && f > 0.6 && roll < 0.22) add('acacia', px, pz, 0.8 + r() * 0.6, r);
          else if (h < 30 && roll < 0.08) add('dryBush', px, pz, 0.7 + r() * 0.7, r);
          else if (h > 26 && roll < 0.025) add('basalt', px, pz, 0.8 + r() * 1.4, r);
          continue;
        }
        if (h > 40) {
          if (roll < 0.03) add('rock', px, pz, 0.8 + r() * 1.5, r);
          continue;
        }
        // Woods in clumps with open meadows between them, thinning out up the slopes.
        const dense = (f > 0.6 ? 0.6 : f > 0.52 ? 0.22 : f > 0.44 ? 0.05 : 0.012) * (1 - smoothH(h));
        if (roll < dense) add(h > 14 || r() < 0.3 ? 'conifer' : 'broadleaf', px, pz, 0.8 + r() * 0.6, r);
        else if (roll < dense + 0.04) add('bush', px, pz, 0.7 + r() * 0.7, r);
        else if (roll < dense + 0.085) add('rock', px, pz, 0.5 + r() * 0.8, r);
      }
    }

    // Buildable ground: woods and ruin rubble that clear when something is built.
    const r2 = rng(99);
    for (const tile of this.map.tiles.values()) {
      const cx = (tile.x + 0.5) * CELL, cz = (tile.z + 0.5) * CELL;
      const ember = this.map.regionOf(tile.platform) === 'ember';
      const cell: [number, number] = [tile.x, tile.z];
      if (tile.deposit === 'ruin') {
        if (r2() < 0.75) add('rubble', cx + (r2() - 0.5) * 0.9, cz + (r2() - 0.5) * 0.9, 0.7 + r2() * 0.6, r2, cell, PLATFORM_TOP);
        continue;
      }
      if (tile.deposit) continue;
      if (this.map.isEdge(tile.x, tile.z)) continue;
      const f = forestNoise(cx, cz);
      if (f < 0.62) {
        if (r2() < 0.025) add(ember ? 'dryBush' : 'bush', cx + (r2() - 0.5), cz + (r2() - 0.5), 0.6 + r2() * 0.3, r2, cell, PLATFORM_TOP);
        continue;
      }
      // Small groves on buildable land, not wall-to-wall forest.
      if (r2() > 0.55 + (f - 0.62) * 3) continue;
      const n = f > 0.7 && r2() < 0.5 ? 2 : 1;
      for (let i = 0; i < n; i++) {
        const sp: SpeciesId = ember ? (r2() < 0.5 ? 'palm' : 'acacia') : r2() < 0.4 ? 'conifer' : 'broadleaf';
        const ox = n === 1 ? (r2() - 0.5) * 0.5 : (i ? 0.45 : -0.45) + (r2() - 0.5) * 0.2;
        const oz = (r2() - 0.5) * 0.9;
        add(sp, cx + ox, cz + oz, 0.55 + r2() * 0.25, r2, cell, PLATFORM_TOP);
      }
    }

    // Instanced meshes, one set per chunk.
    for (const [key, bySpecies] of per) {
      const [ci, cj] = key.split(',').map(Number);
      const x0 = t.minX + ci * CHUNK, z0 = t.minZ + cj * CHUNK;
      const box = new THREE.Box3(new THREE.Vector3(x0, -2, z0), new THREE.Vector3(x0 + CHUNK, 0, z0 + CHUNK));
      const patches: Patch[] = [];
      for (const [sp, all] of bySpecies) {
        const def = this.species[sp];
        const mat = def.sway ? this.matSway : sp === 'rock' || sp === 'basalt' ? this.matRock : this.matStill;
        const near = new THREE.InstancedMesh(def.near, mat, all.length);
        near.castShadow = !def.small;
        near.receiveShadow = true;
        let far: THREE.InstancedMesh | null = null;
        if (def.far) {
          far = new THREE.InstancedMesh(def.far, mat, all.length);
          far.instanceMatrix = near.instanceMatrix;
          far.receiveShadow = true;
          far.visible = false;
        }
        for (const inst of all) box.max.y = Math.max(box.max.y, inst.m.elements[13] + 5);
        const patch: Patch = { species: sp, all, near, far, hasCells: all.some((i) => i.cell) };
        this.write(patch, () => false);
        near.visible = false;
        this.group.add(near);
        if (far) this.group.add(far);
        patches.push(patch);
      }
      this.chunks.push({ box, cullBox: box.clone().expandByScalar(10), patches });
    }
  }

  /** Fill a patch's instances, skipping any on blocked cells. */
  private write(p: Patch, blocked: (x: number, z: number) => boolean) {
    let n = 0;
    for (const inst of p.all) {
      if (inst.cell && blocked(inst.cell[0], inst.cell[1])) continue;
      p.near.setMatrixAt(n, inst.m);
      p.near.setColorAt(n, inst.c);
      n++;
    }
    p.near.count = n;
    p.near.instanceMatrix.needsUpdate = true;
    if (p.near.instanceColor) p.near.instanceColor.needsUpdate = true;
    p.near.computeBoundingSphere();
    if (p.far) {
      p.far.instanceColor = p.near.instanceColor;
      p.far.count = n;
      p.far.boundingSphere = p.near.boundingSphere;
    }
  }

  /** Clear trees and rubble from cells that are built on (by anyone). */
  refresh(blocked: (x: number, z: number) => boolean) {
    for (const c of this.chunks) for (const p of c.patches) if (p.hasCells) this.write(p, blocked);
  }

  setQuality(q: 'high' | 'balanced' | 'low') {
    this.nearDist = q === 'high' ? 210 : q === 'low' ? 90 : 150;
    this.smallDist = q === 'high' ? 230 : q === 'low' ? 90 : 170;
    this.farDist = q === 'low' ? 420 : 640;
    this.shadows = q !== 'low';
    // High swaps in the smooth, more detailed models; other settings keep the originals.
    for (const c of this.chunks) for (const p of c.patches) {
      const def = this.species[p.species];
      p.near.geometry = q === 'high' && def.hq ? def.hq : def.near;
    }
    for (const c of this.chunks) for (const p of c.patches) p.near.castShadow = this.shadows && !this.species[p.species].small;
  }

  /** Show what is in view: detailed trees close by, simple ones further out. */
  update(camera: THREE.Camera) {
    this.projView.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    this.frustum.setFromProjectionMatrix(this.projView);
    const cam = camera.position;
    for (const c of this.chunks) {
      const inView = this.frustum.intersectsBox(c.cullBox);
      const d = inView ? c.box.distanceToPoint(cam) : Infinity;
      for (const p of c.patches) {
        const small = this.species[p.species].small;
        if (small) {
          p.near.visible = d < this.smallDist;
          continue;
        }
        const useNear = d < this.nearDist || (!p.far && d < this.farDist);
        p.near.visible = useNear;
        if (p.far) p.far.visible = !useNear && d < this.farDist;
      }
    }
  }
}
