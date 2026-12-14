import * as THREE from 'three';

/**
 * Walkways: paved composite slabs with kerbs on open sides, a guide-light
 * strip that follows the network, lamps along the edges and the odd bench.
 * Built from a set of cells with instancing, so a whole network costs a
 * handful of draw calls.
 */

function paverTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = '#4a4f52';
  g.fillRect(0, 0, 256, 256);
  // Running-bond pavers, four rows per cell.
  const rows = 6, ph = 256 / rows;
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let r = 0; r < rows; r++) {
    const pw = 256 / 3;
    const off = r % 2 ? pw / 2 : 0;
    for (let i = -1; i < 4; i++) {
      const x = i * pw + off;
      const v = 104 + Math.floor(rnd() * 22);
      g.fillStyle = `rgb(${v},${v + 3},${v + 5})`;
      g.fillRect(x + 3, r * ph + 3, pw - 6, ph - 6);
      // A soft bevel: light top edge, dark bottom edge.
      g.fillStyle = 'rgba(255,255,255,0.12)';
      g.fillRect(x + 3, r * ph + 3, pw - 6, 3);
      g.fillStyle = 'rgba(0,0,0,0.12)';
      g.fillRect(x + 3, r * ph + ph - 6, pw - 6, 3);
    }
  }
  // Weathering speckle.
  for (let i = 0; i < 900; i++) {
    g.fillStyle = `rgba(0,0,0,${rnd() * 0.08})`;
    g.fillRect(rnd() * 256, rnd() * 256, 2, 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

let shared: ReturnType<typeof makeShared> | null = null;
function makeShared() {
  const mat = {
    paver: new THREE.MeshStandardMaterial({ map: paverTexture(), roughness: 0.85, metalness: 0.05 }),
    kerb: new THREE.MeshStandardMaterial({ color: 0x8f8c86, roughness: 0.9 }),
    trim: new THREE.MeshStandardMaterial({ color: 0x2b3742, roughness: 0.45, metalness: 0.55 }),
    guide: new THREE.MeshStandardMaterial({ color: 0x5ff6ff, emissive: 0x3ce8ff, emissiveIntensity: 0.7, roughness: 0.3 }),
    lamp: new THREE.MeshStandardMaterial({ color: 0xffd27a, emissive: 0xffb84a, emissiveIntensity: 1.1, roughness: 0.4 }),
    wood: new THREE.MeshStandardMaterial({ color: 0x7a5f46, roughness: 0.8 }),
  };
  const geo = {
    slab: new THREE.BoxGeometry(1, 1, 1),
    kerb: new THREE.BoxGeometry(1, 1, 1),
    guide: new THREE.BoxGeometry(1, 1, 1),
    post: new THREE.CylinderGeometry(0.035, 0.045, 1.15, 8).translate(0, 0.575, 0),
    head: new THREE.BoxGeometry(0.16, 0.06, 0.16),
    bench: new THREE.BoxGeometry(0.7, 0.06, 0.24),
  };
  return { mat, geo };
}

export const WALKWAY_MATERIALS = () => (shared ??= makeShared()).mat;

export function buildWalkways(cells: Iterable<[number, number]>, cell = 2, y0 = 0) {
  const { mat, geo } = (shared ??= makeShared());
  const list = [...cells];
  const has = new Set(list.map(([x, z]) => `${x},${z}`));
  const at = (x: number, z: number) => has.has(`${x},${z}`);
  const group = new THREE.Group();
  const dirs: [number, number, number][] = [[0, -1, 0], [1, 0, 1], [0, 1, 2], [-1, 0, 3]];
  type Item = THREE.Matrix4;
  const slabs: Item[] = [], kerbs: Item[] = [], guides: Item[] = [], posts: Item[] = [], heads: Item[] = [], benches: Item[] = [], seats: Item[] = [];
  const M = (x: number, y: number, z: number, sx: number, sy: number, sz: number, ry = 0) =>
    new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry), new THREE.Vector3(sx, sy, sz));
  const h = 0.07;
  for (const [cx, cz] of list) {
    const x = (cx + 0.5) * cell, z = (cz + 0.5) * cell;
    slabs.push(M(x, y0 + h / 2, z, cell, h, cell));
    guides.push(M(x, y0 + h + 0.006, z, 0.16, 0.012, 0.16));
    const open: number[] = [];
    for (const [dx, dz, i] of dirs) {
      const nb = at(cx + dx, cz + dz);
      const along = dx !== 0;
      if (nb) {
        // Guide strip from the centre to this side.
        guides.push(M(x + dx * cell * 0.25, y0 + h + 0.006, z + dz * cell * 0.25, along ? cell / 2 : 0.07, 0.012, along ? 0.07 : cell / 2));
      } else {
        open.push(i);
        kerbs.push(M(x + dx * (cell / 2 - 0.08), y0 + 0.07, z + dz * (cell / 2 - 0.08), along ? 0.16 : cell, 0.14, along ? cell : 0.16));
      }
    }
    const hash = (Math.imul(cx, 73856093) ^ Math.imul(cz, 19349663)) >>> 0;
    if (open.length && hash % 4 === 0) {
      // A lamp on the first open side.
      const i = open[0];
      const [dx, dz] = dirs[i];
      const along = dx !== 0;
      const px = x + dx * (cell / 2 - 0.1) + (along ? 0 : cell * 0.3), pz = z + dz * (cell / 2 - 0.1) + (along ? cell * 0.3 : 0);
      posts.push(M(px, y0 + 0.14, pz, 1, 1, 1));
      heads.push(M(px, y0 + 1.32, pz, 1, 1, 1));
    } else if (open.length && hash % 7 === 3) {
      const i = open[open.length - 1];
      const [dx, dz] = dirs[i];
      const ry = dx !== 0 ? Math.PI / 2 : 0;
      const bx = x + dx * (cell / 2 - 0.35), bz = z + dz * (cell / 2 - 0.35);
      benches.push(M(bx, y0 + h + 0.25, bz, 1, 1, 1, ry));
      seats.push(M(bx, y0 + h + 0.12, bz, 0.08 / 0.7, 0.24 / 0.06, 1, ry));
    }
  }
  const add = (g: THREE.BufferGeometry, m: THREE.Material, items: Item[], shadow = false) => {
    if (!items.length) return;
    const im = new THREE.InstancedMesh(g, m, items.length);
    items.forEach((x, i) => im.setMatrixAt(i, x));
    im.receiveShadow = true;
    im.castShadow = shadow;
    group.add(im);
  };
  add(geo.slab, mat.paver, slabs);
  add(geo.kerb, mat.kerb, kerbs, true);
  add(geo.guide, mat.guide, guides);
  add(geo.post, mat.trim, posts, true);
  add(geo.head, mat.lamp, heads);
  add(geo.bench, mat.wood, benches, true);
  add(geo.bench, mat.trim, seats);
  return group;
}
