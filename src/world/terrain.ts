import { CELL, PLATFORM_TOP } from '../config';
import type { GameMap } from './map';

/**
 * One heightfield for the whole world, 1 sample per world unit.
 *
 * - Buildable platform tiles stay perfectly flat at PLATFORM_TOP, so the grid,
 *   buildings and the builder's ground plane are unchanged.
 * - Around them the land falls away as natural beaches and low cliffs onto a
 *   shallow shelf, then into deep water.
 * - Scenic islands (mountains, volcanoes, rocky islets) fill the sea beyond the
 *   play area and a few open stretches inside it. Ships route around them.
 *
 * Pure data, no three.js: the sea-path code uses it too.
 */

export const TERRAIN_BOUNDS = { minX: -510, minZ: -450, w: 1740, h: 1500 };
/** Depth (world units) that the ocean's depth texture saturates at. */
export const MAX_DEPTH = 16;

export type IslandKind = 'green' | 'volcanic' | 'rock';
export interface ScenicIsland {
  x: number;
  z: number;
  r: number;
  peak: number;
  kind: IslandKind;
  seed: number;
  /** Mountains grown onto a platform's coast: they ramp up from its buildable edge. */
  attached?: boolean;
}

// --- Noise -------------------------------------------------------------------------

function hash(ix: number, iz: number, seed: number) {
  let h = Math.imul(ix, 374761393) ^ Math.imul(iz, 668265263) ^ Math.imul(seed + 1, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

export function vnoise(x: number, z: number, seed = 0) {
  const ix = Math.floor(x), iz = Math.floor(z);
  const fx = x - ix, fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx), uz = fz * fz * (3 - 2 * fz);
  const a = hash(ix, iz, seed), b = hash(ix + 1, iz, seed);
  const c = hash(ix, iz + 1, seed), d = hash(ix + 1, iz + 1, seed);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

/** Fractal noise in [0, 1]. */
export function fbm(x: number, z: number, oct: number, seed = 0) {
  let sum = 0, amp = 0.5, norm = 0;
  for (let i = 0; i < oct; i++) {
    sum += vnoise(x, z, seed + i * 17) * amp;
    norm += amp;
    x = x * 2.03 + 11.7;
    z = z * 2.03 - 7.3;
    amp *= 0.5;
  }
  return sum / norm;
}

/** Ridged noise in [0, 1]: sharp crests like eroded mountain ridges. */
function ridged(x: number, z: number, oct: number, seed = 0) {
  let sum = 0, amp = 0.5, norm = 0, w = 1;
  for (let i = 0; i < oct; i++) {
    let n = 1 - Math.abs(vnoise(x, z, seed + i * 31) * 2 - 1);
    n *= n * w;
    w = Math.min(1, n * 1.6);
    sum += n * amp;
    norm += amp;
    x = x * 2.1 + 5.1;
    z = z * 2.1 + 3.7;
    amp *= 0.5;
  }
  return sum / norm;
}

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** Smooth maximum, so overlapping landforms blend without creases. */
const smax = (a: number, b: number, k: number) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.max(a, b) + h * h * k * 0.25;
};

// --- Distance transform (Felzenszwalb & Huttenlocher) -----------------------------------

function edt1d(f: Float32Array, n: number, d: Float32Array, v: Int32Array, z: Float32Array) {
  let k = 0;
  v[0] = 0;
  z[0] = -Infinity;
  z[1] = Infinity;
  for (let q = 1; q < n; q++) {
    let s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
    while (s <= z[k]) {
      k--;
      s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
    }
    k++;
    v[k] = q;
    z[k] = s;
    z[k + 1] = Infinity;
  }
  k = 0;
  for (let q = 0; q < n; q++) {
    while (z[k + 1] < q) k++;
    d[q] = (q - v[k]) * (q - v[k]) + f[v[k]];
  }
}

/** Euclidean distance (in samples) from every sample to the nearest `inside` sample. */
function distanceField(inside: Uint8Array, nx: number, nz: number) {
  const INF = 1e9;
  const g = new Float32Array(nx * nz);
  for (let i = 0; i < g.length; i++) g[i] = inside[i] ? 0 : INF;
  const n = Math.max(nx, nz);
  const f = new Float32Array(n), d = new Float32Array(n), z = new Float32Array(n + 1);
  const v = new Int32Array(n);
  for (let x = 0; x < nx; x++) {
    for (let y = 0; y < nz; y++) f[y] = g[y * nx + x];
    edt1d(f, nz, d, v, z);
    for (let y = 0; y < nz; y++) g[y * nx + x] = d[y];
  }
  for (let y = 0; y < nz; y++) {
    for (let x = 0; x < nx; x++) f[x] = g[y * nx + x];
    edt1d(f, nx, d, v, z);
    for (let x = 0; x < nx; x++) g[y * nx + x] = Math.sqrt(d[x]);
  }
  return g;
}

// --- Scenery -------------------------------------------------------------------------

/** Hand-placed landmasses around the play area, so the sea never looks empty. */
const OUTER_ISLANDS: Omit<ScenicIsland, 'seed'>[] = [
  // The Shallows: green, forested, temperate.
  { x: 45, z: -150, r: 102, peak: 44, kind: 'green' },
  { x: 240, z: -192, r: 132, peak: 60, kind: 'green' },
  { x: -180, z: 45, r: 117, peak: 50, kind: 'green' },
  { x: -225, z: 360, r: 108, peak: 38, kind: 'green' },
  { x: 90, z: 780, r: 144, peak: 56, kind: 'green' },
  { x: 300, z: 750, r: 93, peak: 32, kind: 'green' },
  { x: -285, z: -180, r: 99, peak: 42, kind: 'rock' },
  { x: 378, z: -120, r: 51, peak: 22, kind: 'rock' },
  { x: 393, z: 495, r: 39, peak: 18, kind: 'rock' },
  { x: -300, z: 630, r: 120, peak: 46, kind: 'green' },
  // Ember Reach: volcanic.
  { x: 518, z: -162, r: 105, peak: 42, kind: 'volcanic' },
  { x: 720, z: -210, r: 138, peak: 74, kind: 'volcanic' },
  { x: 915, z: 60, r: 144, peak: 84, kind: 'volcanic' },
  { x: 930, z: 308, r: 99, peak: 40, kind: 'volcanic' },
  { x: 502, z: 428, r: 120, peak: 46, kind: 'volcanic' },
  { x: 735, z: 442, r: 108, peak: 54, kind: 'volcanic' },
  { x: 1050, z: -225, r: 105, peak: 50, kind: 'rock' },
];

export class Terrain {
  readonly minX = TERRAIN_BOUNDS.minX;
  readonly minZ = TERRAIN_BOUNDS.minZ;
  /** Samples along x and z. */
  readonly nx = TERRAIN_BOUNDS.w + 1;
  readonly nz = TERRAIN_BOUNDS.h + 1;
  readonly heights: Float32Array;
  /** 1 where the sample is flat, buildable platform ground. */
  readonly flat: Uint8Array;
  /** Distance (world units) from each sample to the nearest buildable ground. */
  readonly coastDist: Float32Array;
  readonly islands: ScenicIsland[] = [];
  /** Map cells covered by scenery islands, which ships must sail around. */
  private readonly blockedCells: Uint8Array;
  /** Map cells that are dry scenic land (mountains), so tiles beside them are not "on the water". */
  private readonly landCells: Uint8Array;
  /** World x where The Shallows (west) give way to Ember Reach (east). */
  readonly splitX: number;

  constructor(readonly map: GameMap) {
    const { nx, nz, minX, minZ } = this;
    const N = nx * nz;
    this.heights = new Float32Array(N);
    this.flat = new Uint8Array(N);
    this.blockedCells = new Uint8Array(map.widthCells * map.depthCells);
    this.landCells = new Uint8Array(map.widthCells * map.depthCells);
    const sh = map.region('shallows').bounds, em = map.regions.find((r) => r.id === 'ember')?.bounds;
    this.splitX = em ? (sh.maxX + em.minX) / 2 : 1e9;

    // 1. Buildable ground: a sample is flat if any cell touching it is a tile.
    for (let j = 0; j < nz; j++) {
      const wz = minZ + j;
      const cz0 = Math.floor(wz / CELL), cz1 = Math.ceil(wz / CELL) - 1;
      for (let i = 0; i < nx; i++) {
        const wx = minX + i;
        const cx0 = Math.floor(wx / CELL), cx1 = Math.ceil(wx / CELL) - 1;
        if (map.tile(cx0, cz0) || map.tile(cx1, cz0) || map.tile(cx0, cz1) || map.tile(cx1, cz1)) this.flat[j * nx + i] = 1;
      }
    }
    this.coastDist = distanceField(this.flat, nx, nz);

    // 2. Sea floor and the coasts of the platforms.
    const H = this.heights;
    for (let j = 0; j < nz; j++) {
      const wz = minZ + j;
      for (let i = 0; i < nx; i++) {
        const wx = minX + i;
        const k = j * nx + i;
        let h = -12 + 4 * fbm(wx * 0.008, wz * 0.008, 2, 3);
        const d = this.coastDist[k];
        if (d === 0) h = PLATFORM_TOP;
        else if (d < 70) h = Math.max(h, coast(wx, wz, d));
        H[k] = h;
      }
    }

    // 3. Scenic islands.
    let seed = 7;
    for (const isl of OUTER_ISLANDS) this.islands.push({ ...isl, seed: seed++ });
    this.placeHinterlands(seed + 20);
    this.placeIslets(seed + 50);
    for (const isl of this.islands) this.stamp(isl);
    map.isScenicLand = (x, z) => x >= 0 && z >= 0 && x < map.widthCells && z < map.depthCells && this.landCells[z * map.widthCells + x] === 1;
  }

  /**
   * Grow a mountain range onto the open-sea side of every platform, like the
   * hills and cliffs behind an Anno island's buildable land. Big platforms get two.
   */
  private placeHinterlands(seed: number) {
    const lanes = this.map.regions.map((r) => [(r.lane[0] + 0.5) * CELL, (r.lane[1] + 0.5) * CELL]);
    const tilesOf = new Map<string, [number, number][]>();
    for (const t of this.map.tiles.values()) {
      let l = tilesOf.get(t.platform);
      if (!l) tilesOf.set(t.platform, (l = []));
      l.push([(t.x + 0.5) * CELL, (t.z + 0.5) * CELL]);
    }
    let n = 0;
    for (const p of this.map.platforms) {
      const R0 = Math.sqrt((p.tiles.length * CELL * CELL) / Math.PI);
      const ember = p.center[0] > this.splitX;
      const reg = this.map.region(p.region).bounds;
      const others: [number, number][] = [];
      for (const [id, l] of tilesOf) if (id !== p.id) others.push(...l);
      const want = p.tiles.length > 1000 ? 3 : p.tiles.length > 310 ? 2 : 1;
      // Try a full-size range first; crowded islands get smaller ones that still fit.
      for (const f of [1, 0.8, 0.62, 0.48]) {
        const r = Math.max(11, Math.min(60, R0 * 0.8) * f);
        const peak = Math.max(10, Math.min(30, R0 * 0.75) * (0.5 + 0.5 * f));
        const picks = this.hinterlandSpots(p, r, others, lanes, reg, want);
        if (!picks.length) continue;
        for (const c of picks) {
          this.islands.push({ x: c.x, z: c.z, r, peak: peak * (0.8 + 0.4 * hash(n, p.tiles.length, seed)), kind: ember ? 'volcanic' : 'green', seed: seed + n++ * 7, attached: true });
        }
        break;
      }
    }
  }

  private hinterlandSpots(p: GameMap['platforms'][number], r: number, others: [number, number][], lanes: number[][], reg: { minX: number; maxX: number; minZ: number; maxZ: number }, want: number) {
    const cands: { x: number; z: number; a: number; score: number }[] = [];
    for (let k = 0; k < 32; k++) {
      const a = (k / 32) * Math.PI * 2;
      const dx = Math.cos(a), dz = Math.sin(a);
      // Walk out from the centre to this platform's edge.
      let e = 0;
      for (let miss = 0; miss < 4 && e < 400; e += 1) miss = this.isFlat(p.center[0] + dx * e, p.center[1] + dz * e) ? 0 : miss + 1;
      e -= 4;
      const x = p.center[0] + dx * (e + r * 0.5), z = p.center[1] + dz * (e + r * 0.5);
      const reach = r * 1.45;
      let clear = Infinity;
      for (const [ox, oz] of others) clear = Math.min(clear, Math.hypot(ox - x, oz - z));
      let score = clear - reach - 8;
      // Keep shipping lanes, drowned towers and the strait between regions open.
      for (const pr of this.map.props) score = Math.min(score, Math.hypot(pr.x * CELL - x, pr.z * CELL - z) - reach - 6);
      for (const [lx, lz] of lanes) score = Math.min(score, Math.hypot(lx - x, lz - z) - reach - 22);
      score = Math.min(score, Math.abs(x - this.splitX) - reach - 12);
      if (score < 0) continue;
      // Prefer facing the outer sea (past the region's edge), where there is room.
      const outside = Math.max(0, reg.minX - x, x - reg.maxX, reg.minZ - z, z - reg.maxZ);
      cands.push({ x, z, a, score: Math.min(score, 60) + outside * 0.5 });
    }
    cands.sort((u, v) => v.score - u.score);
    const picks: typeof cands = [];
    for (const c of cands) {
      if (picks.length >= want) break;
      // Neighbouring peaks may overlap: together they form one ridge along the coast.
      if (picks.some((q) => Math.abs(Math.atan2(Math.sin(q.a - c.a), Math.cos(q.a - c.a))) < 0.8)) continue;
      if (this.islands.some((o) => Math.hypot(o.x - c.x, o.z - c.z) < r * 1.45 + o.r * 1.45 + 6)) continue;
      picks.push(c);
    }
    return picks;
  }

  /** Small islets in open water inside each region, clear of platforms, ruins and lanes. */
  private placeIslets(seed: number) {
    const lanes = this.map.regions.map((r) => [(r.lane[0] + 0.5) * CELL, (r.lane[1] + 0.5) * CELL]);
    for (const reg of this.map.regions) {
      const b = reg.bounds;
      const cands: [number, number, number][] = [];
      for (let z = b.minZ + 6; z < b.maxZ - 6; z += 7) {
        for (let x = b.minX + 6; x < b.maxX - 6; x += 7) {
          cands.push([x + (hash(x, z, seed) - 0.5) * 6, z + (hash(z, x, seed) - 0.5) * 6, hash(x, z, seed + 1)]);
        }
      }
      cands.sort((a, c) => a[2] - c[2]);
      let placed = 0;
      for (const [x, z, rnd] of cands) {
        if (placed >= 5) break;
        const r = 6 + rnd * 6;
        const reach = r * 1.5;
        if (x < b.minX || x > b.maxX || z < b.minZ || z > b.maxZ) continue;
        if (this.distToFlat(x, z) < reach + 9) continue;
        if (this.map.props.some((p) => Math.hypot(p.x * CELL - x, p.z * CELL - z) < reach + 6)) continue;
        if (lanes.some(([lx, lz]) => Math.hypot(lx - x, lz - z) < reach + 24)) continue;
        if (this.islands.some((o) => Math.hypot(o.x - x, o.z - z) < reach + o.r * 1.5 + 24)) continue;
        const kind: IslandKind = reg.id === 'ember' ? (rnd < 0.5 ? 'volcanic' : 'rock') : rnd < 0.45 ? 'rock' : 'green';
        this.islands.push({ x, z, r, peak: 5 + rnd * 9, kind, seed: seed + placed * 13 + (reg.id === 'ember' ? 100 : 0) });
        placed++;
      }
    }
  }

  private distToFlat(x: number, z: number) {
    const i = Math.round(x - this.minX), j = Math.round(z - this.minZ);
    if (i < 0 || j < 0 || i >= this.nx || j >= this.nz) return 1e9;
    return this.coastDist[j * this.nx + i];
  }

  /** Raise one scenic island into the heightfield. */
  private stamp(isl: ScenicIsland) {
    const { nx, minX, minZ } = this;
    const reach = isl.r * 1.55 + 30;
    const i0 = Math.max(0, Math.floor(isl.x - reach - minX)), i1 = Math.min(nx - 1, Math.ceil(isl.x + reach - minX));
    const j0 = Math.max(0, Math.floor(isl.z - reach - minZ)), j1 = Math.min(this.nz - 1, Math.ceil(isl.z + reach - minZ));
    const s = isl.seed * 101;
    const W = this.map.widthCells;
    for (let j = j0; j <= j1; j++) {
      const wz = minZ + j;
      for (let i = i0; i <= i1; i++) {
        const wx = minX + i;
        const k = j * nx + i;
        if (this.flat[k]) continue;
        // Domain-warped radius gives bays, headlands and peninsulas.
        const f = 1.6 / isl.r;
        let dx = (wx - isl.x) / isl.r, dz = (wz - isl.z) / isl.r;
        dx += (fbm(wx * f, wz * f, 3, s) - 0.5) * 0.9;
        dz += (fbm(wx * f + 40, wz * f - 30, 3, s + 5) - 0.5) * 0.9;
        const rho = Math.hypot(dx, dz);
        let h: number;
        if (rho < 1) {
          const t = 1 - rho; // 0 at the coast, 1 in the middle
          const lowland = 0.3 + 1.8 * smooth(0, 0.08, t);
          const fr = 4 / isl.r;
          if (isl.kind === 'volcanic') {
            const cone = Math.pow(smooth(0.03, 1, t), 1.25) * (0.8 + 0.35 * ridged(wx * fr, wz * fr, 5, s));
            h = lowland + isl.peak * cone;
            if (t > 0.86) h -= ((t - 0.86) / 0.14) * isl.peak * 0.3; // crater
          } else if (isl.kind === 'rock') {
            h = lowland + isl.peak * Math.pow(smooth(0.02, 1, t), 0.8) * (0.45 + 0.7 * ridged(wx * fr * 1.4, wz * fr * 1.4, 5, s));
          } else {
            // A broad rounded massif with softer ridges on top: weathered, not jagged.
            const dome = Math.pow(smooth(0.04, 1, t), 1.35);
            const rid = ridged(wx * fr * 0.7, wz * fr * 0.7, 4, s);
            h = lowland + isl.peak * dome * (0.62 + 0.38 * rid) + 2.5 * fbm(wx * 0.05, wz * 0.05, 3, s + 9) * smooth(0.05, 0.3, t);
          }
        } else {
          h = 0.3 - (rho - 1) * isl.r * (isl.kind === 'rock' ? 0.55 : 0.32);
        }
        // Attached ranges rise gently out of the buildable land instead of walling it in.
        if (isl.attached && h > PLATFORM_TOP) h = PLATFORM_TOP + (h - PLATFORM_TOP) * smooth(0, 14, this.coastDist[k]);
        this.heights[k] = smax(this.heights[k], h, 2);
        if (h > 0.5) {
          const cx = Math.floor(wx / CELL), cz = Math.floor(wz / CELL);
          if (cx >= 0 && cz >= 0 && cx < W && cz < this.map.depthCells && !this.map.tile(cx, cz)) this.landCells[cz * W + cx] = 1;
        }
        if (h > -1.5) {
          const cx = Math.floor(wx / CELL), cz = Math.floor(wz / CELL);
          for (let a = -1; a <= 1; a++) {
            for (let b = -1; b <= 1; b++) {
              const x = cx + a, z = cz + b;
              if (x >= 0 && z >= 0 && x < W && z < this.map.depthCells) this.blockedCells[z * W + x] = 1;
            }
          }
        }
      }
    }
  }

  /** True if a scenery island covers this map cell (ships must avoid it). */
  blocksCell(cx: number, cz: number) {
    return this.blockedCells[cz * this.map.widthCells + cx] === 1;
  }

  /** Height at a world position, bilinear between samples. */
  heightAt(x: number, z: number) {
    const fx = Math.min(Math.max(x - this.minX, 0), this.nx - 1.001);
    const fz = Math.min(Math.max(z - this.minZ, 0), this.nz - 1.001);
    const i = Math.floor(fx), j = Math.floor(fz);
    const u = fx - i, v = fz - j;
    const H = this.heights, k = j * this.nx + i;
    return (H[k] * (1 - u) + H[k + 1] * u) * (1 - v) + (H[k + this.nx] * (1 - u) + H[k + this.nx + 1] * u) * v;
  }

  /** Height at an integer sample, clamped to the grid. */
  sample(i: number, j: number) {
    i = i < 0 ? 0 : i >= this.nx ? this.nx - 1 : i;
    j = j < 0 ? 0 : j >= this.nz ? this.nz - 1 : j;
    return this.heights[j * this.nx + i];
  }

  /** Is this world point on flat buildable ground? */
  isFlat(x: number, z: number) {
    const i = Math.round(x - this.minX), j = Math.round(z - this.minZ);
    if (i < 0 || j < 0 || i >= this.nx || j >= this.nz) return false;
    return this.flat[j * this.nx + i] === 1;
  }

  /** Surface normal's y component (1 = level, 0 = vertical) at a sample. */
  slopeY(i: number, j: number) {
    const dx = (this.sample(i + 1, j) - this.sample(i - 1, j)) * 0.5;
    const dz = (this.sample(i, j + 1) - this.sample(i, j - 1)) * 0.5;
    return 1 / Math.sqrt(dx * dx + dz * dz + 1);
  }
}

/** Natural coast around buildable ground, `d` units from its edge. */
function coast(x: number, z: number, d: number) {
  // Irregular beach width: the waterline wanders, hiding the square tile outline.
  const w = fbm(x * 0.045, z * 0.045, 3, 1);
  const margin = 1.8 + 5.5 * w * w + 1.5 * fbm(x * 0.16, z * 0.16, 2, 8);
  const cliff = smooth(0.58, 0.7, fbm(x * 0.028, z * 0.028, 2, 2));
  const shelf = 0.14 + 0.28 * fbm(x * 0.02, z * 0.02, 2, 4);

  // Beach: grass rolls gently down to sand, which slopes into the sea.
  let beach: number;
  const t = d / margin;
  if (t < 1) beach = PLATFORM_TOP - 1.75 * Math.pow(t, 1.25);
  else beach = -0.55 - (d - margin) * shelf;
  // Cliff: a steep rocky drop straight into deeper water.
  const cliffH = d < 2.2 ? PLATFORM_TOP + 0.4 * smooth(0, 0.8, d) - 3.6 * smooth(0.6, 2.2, d) : -2.0 - (d - 2.2) * (shelf + 0.35);
  // Little ripples on the sea floor so shallows are not perfectly smooth.
  const bed = (fbm(x * 0.12, z * 0.12, 2, 6) - 0.5) * 0.5 * smooth(1, 6, d);
  return beach + (cliffH - beach) * cliff + bed;
}

const cache = new WeakMap<GameMap, Terrain>();
/** The terrain for a map, generated once and shared by rendering and sea routing. */
export function getTerrain(map: GameMap) {
  let t = cache.get(map);
  if (!t) {
    t = new Terrain(map);
    cache.set(map, t);
  }
  return t;
}

/** Where woods grow (0–1). Shared by tree placement and the darker forest floor. */
export function forestNoise(x: number, z: number) {
  return fbm(x * 0.028, z * 0.028, 3, 77);
}
