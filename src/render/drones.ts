import * as THREE from 'three';
import { GOODS } from '../data/goods';
import type { Drone } from '../sim/economy';
import { MAT } from './materials';

const MAX = 600;

/**
 * Cargo drones, drawn with instancing: one draw call each for bodies, rotor
 * lights and cargo crates, however many drones there are. When zoomed far
 * out the drones shrink to glowing dots.
 */
export class DroneRenderer {
  readonly group = new THREE.Group();
  private readonly bodies: THREE.InstancedMesh;
  private readonly lights: THREE.InstancedMesh;
  private readonly cargo: THREE.InstancedMesh;
  private readonly m = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly s = new THREE.Vector3();
  private readonly p = new THREE.Vector3();
  private readonly c = new THREE.Color();
  private readonly prev = new Map<Drone, [number, number]>();

  constructor() {
    this.bodies = new THREE.InstancedMesh(new THREE.BoxGeometry(0.7, 0.16, 0.7), MAT.dark, MAX);
    // Four rotor glows, merged into one geometry.
    const rotor = new THREE.CylinderGeometry(0.18, 0.18, 0.04, 10);
    const parts: THREE.BufferGeometry[] = [];
    for (const [x, z] of [[0.42, 0.42], [-0.42, 0.42], [0.42, -0.42], [-0.42, -0.42]]) parts.push(rotor.clone().translate(x, 0.1, z));
    this.lights = new THREE.InstancedMesh(mergeGeometries(parts), MAT.cyan, MAX);
    this.cargo = new THREE.InstancedMesh(new THREE.BoxGeometry(0.45, 0.4, 0.45), new THREE.MeshStandardMaterial({ roughness: 0.6 }), MAX);
    for (const im of [this.bodies, this.lights, this.cargo]) {
      im.count = 0;
      im.frustumCulled = false;
      this.group.add(im);
    }
    this.bodies.castShadow = true;
  }

  update(drones: Drone[], zoom01: number) {
    const scale = 1 + Math.max(0, zoom01 - 0.55) * 3; // stay visible from far away
    let n = 0, k = 0;
    for (const d of drones) {
      if (n >= MAX) break;
      // Face the direction of travel.
      const last = this.prev.get(d) ?? [d.x, d.z];
      const dx = d.x - last[0], dz = d.z - last[1];
      if (dx * dx + dz * dz > 1e-6) this.q.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, Math.atan2(dx, dz));
      this.prev.set(d, [d.x, d.z]);
      this.p.set(d.x, d.y, d.z);
      this.s.setScalar(scale);
      this.m.compose(this.p, this.q, this.s);
      this.bodies.setMatrixAt(n, this.m);
      this.lights.setMatrixAt(n, this.m);
      n++;
      if (d.good && d.amount > 0) {
        this.p.y -= 0.35 * scale;
        this.m.compose(this.p, this.q, this.s);
        this.cargo.setMatrixAt(k, this.m);
        this.cargo.setColorAt(k, this.c.set(GOODS[d.good].color));
        k++;
      }
    }
    if (this.prev.size > drones.length * 2) this.prev.clear();
    this.bodies.count = n;
    this.lights.count = n;
    this.cargo.count = k;
    for (const im of [this.bodies, this.lights, this.cargo]) im.instanceMatrix.needsUpdate = true;
    if (this.cargo.instanceColor) this.cargo.instanceColor.needsUpdate = true;
  }
}

/** Minimal merge for non-indexed-compatible geometries with the same attributes. */
function mergeGeometries(geos: THREE.BufferGeometry[]) {
  const out = new THREE.BufferGeometry();
  const pos: number[] = [], nor: number[] = [], idx: number[] = [];
  let offset = 0;
  for (const g of geos) {
    const p = g.attributes.position.array, n = g.attributes.normal.array;
    pos.push(...p);
    nor.push(...n);
    const index = g.index!.array;
    for (let i = 0; i < index.length; i++) idx.push(index[i] + offset);
    offset += g.attributes.position.count;
  }
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setIndex(idx);
  return out;
}
