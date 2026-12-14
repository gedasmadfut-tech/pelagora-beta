import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * Merges many small building meshes into a handful of draw calls.
 *
 * Plain opaque materials (most of a building: walls, roofs, trims) differ only
 * in colour, roughness and metalness. Their colour goes into a vertex colour
 * and they share one material per roughness/metalness bucket, so a whole city
 * block draws in a few calls. Glowing, glassy, textured or see-through
 * materials keep their own material (they are shared, so there are few).
 */

const buckets = new Map<string, THREE.MeshStandardMaterial>();

function isPlain(m: THREE.Material): boolean {
  const s = m as THREE.MeshStandardMaterial;
  return (
    s.isMeshStandardMaterial === true && !s.transparent && !s.map && !s.alphaTest && !s.polygonOffset && s.side === THREE.FrontSide &&
    (s.emissiveIntensity === 0 || s.emissive.getHex() === 0)
  );
}

function bucketMaterial(src: THREE.MeshStandardMaterial, r: number, m: number) {
  const key = `${r}:${m}:${src.flatShading}:${patchId(src.onBeforeCompile)}`;
  let mat = buckets.get(key);
  if (!mat) {
    mat = src.clone();
    mat.color.set(0xffffff);
    mat.vertexColors = true;
    mat.roughness = r;
    mat.metalness = m;
    mat.onBeforeCompile = src.onBeforeCompile;
    mat.customProgramCacheKey = src.customProgramCacheKey;
    mat.name = `baked:${key}`;
    buckets.set(key, mat);
  }
  return mat;
}

const patchIds = new WeakMap<object, number>();
let nextPatch = 1;
/** Materials with different shader patches must not share a bucket. */
function patchId(fn: object) {
  if (fn === THREE.Material.prototype.onBeforeCompile) return '';
  let id = patchIds.get(fn);
  if (id === undefined) patchIds.set(fn, (id = nextPatch++));
  return `p${id}`;
}

const q = (v: number) => Math.round(v * 5) / 5;
const tmp = new THREE.Matrix4();

export interface Baked {
  group: THREE.Group;
  /** Source meshes hidden by the bake, shown again by unbake(). */
  hidden: THREE.Mesh[];
}

/**
 * Bake every visible mesh under `sources` (except those under `skip`) into
 * merged meshes in `frame`'s local space, and hide the originals.
 */
export function bake(sources: THREE.Object3D[], frame: THREE.Object3D, skip?: Set<THREE.Object3D>): Baked {
  frame.updateMatrixWorld(true);
  const toFrame = new THREE.Matrix4().copy(frame.matrixWorld).invert();
  const groups = new Map<string, { mat: THREE.Material; geos: THREE.BufferGeometry[]; meshes: THREE.Mesh[]; shadow: boolean }>();
  for (const root of sources) {
    root.updateMatrixWorld(true);
    root.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh || (mesh as unknown as THREE.InstancedMesh).isInstancedMesh || !mesh.visible || Array.isArray(mesh.material)) return;
      if (skip) for (let p: THREE.Object3D | null = mesh; p && p !== root.parent; p = p.parent) if (skip.has(p)) return;
      const src = mesh.material as THREE.MeshStandardMaterial;
      const plain = isPlain(src);
      let g = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
      const n = g.getAttribute('position').count;
      if (!g.getAttribute('normal')) g.computeVertexNormals();
      let mat: THREE.Material = src;
      let keep: string[];
      if (plain) {
        // Colour into the vertices: material colour times any existing vertex colour.
        const col = new Float32Array(n * 3);
        const old = src.vertexColors ? g.getAttribute('color') : null;
        for (let i = 0; i < n; i++) {
          col[i * 3] = src.color.r * (old ? old.getX(i) : 1);
          col[i * 3 + 1] = src.color.g * (old ? old.getY(i) : 1);
          col[i * 3 + 2] = src.color.b * (old ? old.getZ(i) : 1);
        }
        g.setAttribute('color', new THREE.BufferAttribute(col, 3));
        mat = bucketMaterial(src, q(src.roughness), q(src.metalness));
        keep = ['position', 'normal', 'color'];
      } else {
        keep = ['position', 'normal', ...(src.vertexColors ? ['color'] : []), ...(src.map ? ['uv'] : [])];
      }
      for (const name of Object.keys(g.attributes)) if (!keep.includes(name)) g.deleteAttribute(name);
      if (!keep.every((k) => g.getAttribute(k))) { g.dispose(); return; }
      // Normalise colour attributes so geometries merge.
      const c = g.getAttribute('color');
      if (c && (c.itemSize !== 3 || !(c.array instanceof Float32Array))) {
        const f = new Float32Array(c.count * 3);
        for (let i = 0; i < c.count; i++) { f[i * 3] = c.getX(i); f[i * 3 + 1] = c.getY(i); f[i * 3 + 2] = c.getZ(i); }
        g.setAttribute('color', new THREE.BufferAttribute(f, 3));
      }
      g.morphAttributes = {};
      g.applyMatrix4(tmp.multiplyMatrices(toFrame, mesh.matrixWorld));
      if (g !== mesh.geometry && mesh.matrixWorld.determinant() < 0) {
        // Mirrored parts: flip winding so faces stay outward.
        const p = g.getAttribute('position');
        for (let i = 0; i < p.count; i += 3) for (const a of Object.values(g.attributes)) {
          for (let k = 0; k < a.itemSize; k++) {
            const t = a.getComponent(i + 1, k);
            a.setComponent(i + 1, k, a.getComponent(i + 2, k));
            a.setComponent(i + 2, k, t);
          }
        }
      }
      const key = `${mat.uuid}:${keep.join(',')}:${mesh.castShadow}`;
      let e = groups.get(key);
      if (!e) groups.set(key, (e = { mat, geos: [], meshes: [], shadow: mesh.castShadow }));
      e.geos.push(g);
      e.meshes.push(mesh);
    });
  }
  const group = new THREE.Group();
  group.name = 'baked';
  const hidden: THREE.Mesh[] = [];
  for (const e of groups.values()) {
    const merged = e.geos.length === 1 ? e.geos[0] : mergeGeometries(e.geos, false);
    if (e.geos.length > 1) for (const g of e.geos) g.dispose();
    if (!merged) continue; // incompatible: those meshes stay live
    merged.computeBoundingSphere();
    const mesh = new THREE.Mesh(merged, e.mat);
    mesh.castShadow = e.shadow;
    mesh.receiveShadow = true;
    mesh.matrixAutoUpdate = false;
    group.add(mesh);
    for (const src of e.meshes) { src.visible = false; hidden.push(src); }
  }
  group.matrixAutoUpdate = false;
  frame.add(group);
  return { group, hidden };
}

export function unbake(b: Baked) {
  b.group.parent?.remove(b.group);
  b.group.traverse((o) => { if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).geometry.dispose(); });
  for (const m of b.hidden) m.visible = true;
}
