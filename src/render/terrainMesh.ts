import * as THREE from 'three';
import { CELL } from '../config';
import type { Deposit } from '../data/buildings';
import type { GameMap } from '../world/map';
import { fbm, forestNoise, vnoise, type Terrain } from '../world/terrain';
import { patchMaterial } from './shading';

/** World units per terrain chunk side. */
export const CHUNK = 96;
/** Sample step per level of detail: full, half and quarter resolution. */
const STEPS = [1, 2, 4];
/** Quads whose corners are all deeper than this hide under the opaque sea, so they are skipped. */
const UNDERWATER = -1.4;

const col = (hex: number) => new THREE.Color(hex);
const PAL = {
  // The Shallows: temperate, lush.
  grass: col(0x557f2e), grassLight: col(0x76983d), grassDry: col(0x928f4e), forestFloor: col(0x3f5f27),
  sand: col(0xdcc894), wetSand: col(0xa38c62), seabed: col(0xc2b083), seabedDeep: col(0x4f6458),
  rock: col(0x7f786c), rockLight: col(0x9c968a), rockDark: col(0x5d574e), cliffEarth: col(0x8a7454),
  // Ember Reach: volcanic.
  emberSoil: col(0x7a5a3a), emberGrass: col(0x8a8640), emberDry: col(0xa48b55), blackSand: col(0x3d3936),
  basalt: col(0x3b3633), ash: col(0x6c6560), scorched: col(0x5a3a2a),
  // Deposits on buildable ground.
  silica: col(0xdad0a4), ruin: col(0x8b877f), vent: col(0x8e4b2c), rareEarth: col(0x6c6284),
};
const DEPOSIT_COL: Record<Deposit, THREE.Color> = { silica: PAL.silica, ruin: PAL.ruin, vent: PAL.vent, rareEarth: PAL.rareEarth };

const tmp2 = new THREE.Color();
const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Ground colour from height, slope, region and deposits. Written into `out` (linear RGB). */
function groundColor(terrain: Terrain, map: GameMap, x: number, z: number, h: number, ny: number, flat: boolean, out: THREE.Color) {
  const ember = x + (vnoise(x * 0.03, z * 0.03, 5) - 0.5) * 30 > terrain.splitX;
  const n = fbm(x * 0.07, z * 0.07, 2, 11);

  if (flat) {
    const t = map.tile(Math.floor(x / CELL), Math.floor(z / CELL));
    if (t?.deposit) {
      out.copy(DEPOSIT_COL[t.deposit]).multiplyScalar(0.9 + n * 0.2);
      return out;
    }
    if (ember) out.copy(PAL.emberSoil).lerp(PAL.emberGrass, smooth(0.35, 0.65, n)).lerp(PAL.emberDry, smooth(0.6, 0.8, vnoise(x * 0.11, z * 0.11, 3)) * 0.6);
    else out.copy(PAL.grass).lerp(PAL.grassLight, smooth(0.3, 0.75, n)).lerp(PAL.grassDry, smooth(0.66, 0.82, vnoise(x * 0.09, z * 0.09, 3)) * 0.5);
    const f = smooth(0.62, 0.72, forestNoise(x, z));
    if (!ember) out.lerp(PAL.forestFloor, f * 0.55);
    return out;
  }

  // Under water: sand in the shallows fading to dark sea floor.
  if (h < -0.2) {
    out.copy(ember ? PAL.blackSand : PAL.wetSand).lerp(ember ? PAL.basalt : PAL.seabed, smooth(-0.2, -1.5, h) * 0.6);
    return out.lerp(PAL.seabedDeep, smooth(-1.5, -8, h));
  }

  const rock = 1 - smooth(0.62, 0.84, ny);
  // Beaches and the wet line at the water's edge; grass starts where the ground rises.
  const sandLine = 0.75 + (n - 0.5) * 0.5;
  if (h < sandLine) {
    const sand = ember ? PAL.blackSand : PAL.sand;
    out.copy(PAL.wetSand).lerp(sand, smooth(0.0, 0.35, h));
    if (ember) out.lerp(PAL.blackSand, 0.7);
    out.lerp(ember ? PAL.basalt : PAL.rockDark, rock * 0.8);
    return out;
  }

  if (ember) {
    out.copy(PAL.emberSoil).lerp(PAL.emberGrass, smooth(0.35, 0.6, n) * (1 - smooth(10, 26, h)));
    out.lerp(PAL.ash, smooth(18, 40, h + n * 8));
    out.lerp(PAL.basalt, Math.max(rock, smooth(34, 60, h) * 0.7));
    return out;
  }
  // Green land: meadow, darker under woods, rock on steep ground and high peaks.
  out.copy(PAL.grass).lerp(PAL.grassLight, smooth(0.3, 0.8, n));
  out.lerp(PAL.forestFloor, smooth(0.52, 0.64, forestNoise(x, z)) * 0.6 * (1 - smooth(30, 42, h)));
  // Rock only on real crags and high summits; ordinary slopes stay green.
  const crag = 1 - smooth(0.5, 0.7, ny);
  out.lerp(tmp2.copy(PAL.rock).lerp(PAL.rockLight, n), Math.max(crag, smooth(34, 50, h + n * 10)) * 0.92);
  if (h < 2.2) out.lerp(PAL.cliffEarth, rock * 0.5);
  return out;
}

interface Chunk {
  i0: number;
  j0: number;
  size: number;
  box: THREE.Box3;
  cullBox: THREE.Box3;
  meshes: (THREE.Mesh | null)[];
  shown: number;
}

/**
 * Terrain split into chunks with three levels of detail. Only chunks inside
 * the camera's view are drawn, close ones at full resolution and distant ones
 * coarser. Fine chunks are built lazily, the first time they are needed.
 */
export class TerrainRenderer {
  readonly group = new THREE.Group();
  readonly material: THREE.MeshStandardMaterial;
  private readonly chunks: Chunk[] = [];
  private readonly frustum = new THREE.Frustum();
  private readonly projView = new THREE.Matrix4();
  /** Distances where detail drops: full → half, half → quarter. */
  private lodDist = [170, 380];

  constructor(private readonly terrain: Terrain, private readonly map: GameMap) {
    this.material = patchMaterial(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.94, metalness: 0 }), { detail: true });
    const { nx, nz } = terrain;
    for (let j0 = 0; j0 < nz - 1; j0 += CHUNK) {
      for (let i0 = 0; i0 < nx - 1; i0 += CHUNK) {
        const size = Math.min(CHUNK, nx - 1 - i0, nz - 1 - j0);
        let maxH = -Infinity, minH = Infinity;
        for (let j = j0; j <= j0 + size; j++) {
          for (let i = i0; i <= i0 + size; i++) {
            const h = terrain.heights[j * nx + i];
            if (h > maxH) maxH = h;
            if (h < minH) minH = h;
          }
        }
        if (maxH < UNDERWATER) continue;
        const x0 = terrain.minX + i0, z0 = terrain.minZ + j0;
        const box = new THREE.Box3(new THREE.Vector3(x0, Math.max(minH, -4), z0), new THREE.Vector3(x0 + size, maxH, z0 + size));
        const cullBox = box.clone().expandByScalar(24);
        const chunk: Chunk = { i0, j0, size, box, cullBox, meshes: [null, null, null], shown: -1 };
        // The coarsest level is cheap: build it now so something always shows.
        chunk.meshes[2] = this.buildMesh(chunk, 2);
        this.chunks.push(chunk);
      }
    }
  }

  setQuality(q: 'high' | 'balanced' | 'low') {
    this.lodDist = q === 'high' ? [230, 480] : q === 'low' ? [110, 260] : [170, 380];
  }

  private buildMesh(c: Chunk, lod: number) {
    const s = STEPS[lod];
    const t = this.terrain;
    const n = Math.floor(c.size / s) + 1;
    const vCount = n * n;
    const pos: number[] = [], nor: number[] = [], colr: number[] = [], hs = new Float32Array(vCount);
    const color = new THREE.Color();
    const push = (i: number, j: number, yOff = 0) => {
      const h = t.sample(i, j);
      const x = t.minX + i, z = t.minZ + j;
      const dx = (t.sample(i + 1, j) - t.sample(i - 1, j)) * 0.5;
      const dz = (t.sample(i, j + 1) - t.sample(i, j - 1)) * 0.5;
      const inv = 1 / Math.sqrt(dx * dx + dz * dz + 1);
      pos.push(x, h + yOff, z);
      nor.push(-dx * inv, inv, -dz * inv);
      groundColor(t, this.map, x, z, h, inv, t.flat[j * t.nx + i] === 1, color);
      colr.push(color.r, color.g, color.b);
      return h;
    };
    for (let b = 0; b < n; b++) for (let a = 0; a < n; a++) hs[b * n + a] = push(c.i0 + a * s, c.j0 + b * s);

    const idx: number[] = [];
    for (let b = 0; b < n - 1; b++) {
      for (let a = 0; a < n - 1; a++) {
        const k = b * n + a;
        if (Math.max(hs[k], hs[k + 1], hs[k + n], hs[k + n + 1]) < UNDERWATER) continue;
        idx.push(k, k + n, k + 1, k + 1, k + n, k + n + 1);
      }
    }
    // Skirts hang down from the chunk's edges to hide cracks next to a chunk at another detail level.
    const skirt = (list: number[]) => {
      for (let e = 0; e < list.length - 1; e++) {
        const k0 = list[e], k1 = list[e + 1];
        if (Math.max(hs[k0], hs[k1]) < UNDERWATER) continue;
        const base = pos.length / 3;
        for (const k of [k0, k1]) {
          pos.push(pos[k * 3], pos[k * 3 + 1] - 1.5 * s, pos[k * 3 + 2]);
          nor.push(nor[k * 3], nor[k * 3 + 1], nor[k * 3 + 2]);
          colr.push(colr[k * 3], colr[k * 3 + 1], colr[k * 3 + 2]);
        }
        idx.push(k0, base, k1, k1, base, base + 1, k0, k1, base, k1, base + 1, base);
      }
    };
    const row = (b: number) => Array.from({ length: n }, (_, a) => b * n + a);
    const colm = (a: number) => Array.from({ length: n }, (_, b) => b * n + a);
    skirt(row(0)); skirt(row(n - 1)); skirt(colm(0)); skirt(colm(n - 1));

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colr, 3));
    geo.setIndex(idx);
    geo.boundingBox = c.box.clone();
    geo.boundingSphere = c.box.getBoundingSphere(new THREE.Sphere());
    const mesh = new THREE.Mesh(geo, this.material);
    mesh.receiveShadow = true;
    mesh.castShadow = lod < 2;
    mesh.matrixAutoUpdate = false;
    mesh.visible = false;
    this.group.add(mesh);
    return mesh;
  }

  /** Show each chunk at the right detail, or hide it when it is out of view. */
  update(camera: THREE.Camera) {
    this.projView.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    this.frustum.setFromProjectionMatrix(this.projView);
    const cam = camera.position;
    let budget = 2;
    for (const c of this.chunks) {
      let want = -1;
      if (this.frustum.intersectsBox(c.cullBox)) {
        const d = c.box.distanceToPoint(cam);
        want = d < this.lodDist[0] ? 0 : d < this.lodDist[1] ? 1 : 2;
        if (!c.meshes[want]) {
          if (budget > 0) {
            budget--;
            c.meshes[want] = this.buildMesh(c, want);
          } else {
            // Not built yet: show the best level we already have.
            while (!c.meshes[want]) want++;
          }
        }
      }
      if (want === c.shown) continue;
      if (c.shown >= 0) c.meshes[c.shown]!.visible = false;
      if (want >= 0) c.meshes[want]!.visible = true;
      c.shown = want;
    }
  }

  /** Chunks currently drawn (for the stats readout). */
  get visibleChunks() {
    return this.chunks.filter((c) => c.shown >= 0).length;
  }
}
