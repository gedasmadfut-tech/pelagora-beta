import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GOODS } from '../data/goods';
import type { Drone } from '../sim/economy';

const MAX = 600;

const mat = (color: number, roughness: number, metalness = 0, extra: THREE.MeshStandardMaterialParameters = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });

/** Bake a transform into a geometry and keep only position and normal, so parts merge. */
function part(geo: THREE.BufferGeometry, m: THREE.Matrix4) {
  const g = geo.clone().applyMatrix4(m);
  for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
  return g.index ? g : g.setIndex([...Array(g.attributes.position.count).keys()]);
}
const T = (x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) =>
  new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));

const ARMS: [number, number][] = [[0.46, 0.4], [-0.46, 0.4], [0.46, -0.4], [-0.46, -0.4]];

/** The cargo drone, part by part. Nose points along +z. */
function droneGeometry() {
  const shell = part(new THREE.SphereGeometry(1, 20, 12), T(0, 0.02, 0, 0, 0, 0, 0.3, 0.13, 0.42));
  const canopy = part(new THREE.SphereGeometry(1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), T(0, 0.09, 0.16, 0, 0, 0, 0.16, 0.09, 0.2));
  const frame: THREE.BufferGeometry[] = [];
  for (const [x, z] of ARMS) {
    const len = Math.hypot(x, z);
    frame.push(part(new THREE.BoxGeometry(0.05, 0.04, len), T(x / 2, 0.03, z / 2, 0, Math.atan2(x, z), 0)));
    // Ducted rotor ring and motor.
    frame.push(part(new THREE.TorusGeometry(0.2, 0.025, 6, 20), T(x, 0.08, z, Math.PI / 2)));
    frame.push(part(new THREE.CylinderGeometry(0.045, 0.05, 0.08, 10), T(x, 0.06, z)));
  }
  // Landing skids.
  for (const x of [-0.2, 0.2]) {
    frame.push(part(new THREE.BoxGeometry(0.03, 0.03, 0.62), T(x, -0.2, 0)));
    for (const z of [-0.18, 0.18]) frame.push(part(new THREE.BoxGeometry(0.025, 0.16, 0.025), T(x * 0.85, -0.12, z, 0, 0, x > 0 ? -0.25 : 0.25)));
  }
  // Cargo claws.
  for (const x of [-0.17, 0.17]) frame.push(part(new THREE.BoxGeometry(0.03, 0.22, 0.05), T(x, -0.18, 0, 0, 0, x > 0 ? 0.15 : -0.15)));
  // A painted stripe around the shell.
  const stripe = part(new THREE.TorusGeometry(1, 0.06, 6, 28), T(0, 0.02, 0, Math.PI / 2, 0, 0, 0.305, 0.43, 1));
  // Lights: red to port, green to starboard, white tail, cyan belly.
  const light = (geo: THREE.BufferGeometry, m: THREE.Matrix4, c: number) => {
    const g = part(geo, m);
    const col = new THREE.Color(c);
    const arr = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < arr.length; i += 3) col.toArray(arr, i);
    g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    return g;
  };
  const dot = new THREE.SphereGeometry(0.035, 8, 6);
  const lights = mergeGeometries([
    light(dot, T(0.31, 0.02, 0.05), 0xff3a3a),
    light(dot, T(-0.31, 0.02, 0.05), 0x3aff6a),
    light(dot, T(0, 0.04, -0.42), 0xffffff),
    light(new THREE.CylinderGeometry(0.14, 0.14, 0.02, 16), T(0, -0.1, 0), 0x46f0ff),
    ...ARMS.map(([x, z]) => light(new THREE.TorusGeometry(0.2, 0.012, 4, 20), T(x, 0.105, z, Math.PI / 2), 0x46f0ff)),
  ])!;
  // A two-bladed propeller, spun per instance.
  const blade = mergeGeometries([
    part(new THREE.BoxGeometry(0.34, 0.012, 0.05), T(0, 0, 0, 0.18, 0, 0)),
    part(new THREE.CylinderGeometry(0.03, 0.03, 0.03, 8), T(0, 0, 0)),
  ])!;
  const crate = mergeGeometries([
    part(new THREE.BoxGeometry(0.32, 0.26, 0.32), T(0, 0, 0)),
  ])!;
  const straps = mergeGeometries([
    part(new THREE.BoxGeometry(0.335, 0.04, 0.335), T(0, 0.06, 0)),
    part(new THREE.BoxGeometry(0.335, 0.04, 0.335), T(0, -0.06, 0)),
  ])!;
  return { shell, canopy, frame: mergeGeometries(frame)!, stripe, lights, blade, crate, straps };
}

/**
 * Cargo drones, drawn with instancing: one draw call per part, however many
 * drones fly. They bank into turns, pitch forward with speed, spin their
 * rotors, and carry a crate in the colour of their cargo. Far out they grow a
 * little so they stay readable.
 */
export class DroneRenderer {
  readonly group = new THREE.Group();
  private readonly parts: THREE.InstancedMesh[] = [];
  private readonly body: THREE.InstancedMesh[];
  private readonly blades: THREE.InstancedMesh;
  private readonly cargo: THREE.InstancedMesh;
  private readonly straps: THREE.InstancedMesh;
  private readonly state = new Map<Drone, { x: number; z: number; yaw: number; pitch: number; roll: number; spin: number }>();
  private readonly m = new THREE.Matrix4();
  private readonly m2 = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly e = new THREE.Euler(0, 0, 0, 'YXZ');
  private readonly s = new THREE.Vector3();
  private readonly p = new THREE.Vector3();
  private readonly c = new THREE.Color();
  private last = performance.now();
  readonly lightMaterial = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });

  constructor() {
    const g = droneGeometry();
    const make = (geo: THREE.BufferGeometry, material: THREE.Material, count = MAX, shadow = false) => {
      const im = new THREE.InstancedMesh(geo, material, count);
      im.count = 0;
      im.frustumCulled = false;
      im.castShadow = shadow;
      this.group.add(im);
      this.parts.push(im);
      return im;
    };
    this.body = [
      make(g.shell, mat(0xe9ecea, 0.35, 0.1), MAX, true),
      make(g.canopy, mat(0x1d4f5c, 0.05, 0.4, { emissive: 0x0c3540, emissiveIntensity: 0.6 })),
      make(g.frame, mat(0x2b3742, 0.45, 0.6), MAX, true),
      make(g.stripe, mat(0xe8a630, 0.5, 0.2)),
      make(g.lights, this.lightMaterial),
    ];
    this.blades = make(g.blade, mat(0x1a1f24, 0.5, 0.3, { transparent: true, opacity: 0.75 }), MAX * 4);
    this.cargo = make(g.crate, mat(0xffffff, 0.65), MAX, true);
    this.straps = make(g.straps, mat(0x2b3742, 0.6, 0.3));
  }

  update(drones: Drone[], zoom01: number) {
    const now = performance.now();
    const dt = Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    const t = now / 1000;
    const scale = 0.62 + Math.max(0, zoom01 - 0.55) * 1.4;
    let n = 0, k = 0;
    for (const d of drones) {
      if (n >= MAX) break;
      let st = this.state.get(d);
      if (!st) this.state.set(d, (st = { x: d.x, z: d.z, yaw: 0, pitch: 0, roll: 0, spin: Math.random() * 6 }));
      const vx = (d.x - st.x) / Math.max(dt, 1e-3), vz = (d.z - st.z) / Math.max(dt, 1e-3);
      const speed = Math.hypot(vx, vz);
      st.x = d.x;
      st.z = d.z;
      let turn = 0;
      if (speed > 0.05) {
        const want = Math.atan2(vx, vz);
        let dy = want - st.yaw;
        dy = Math.atan2(Math.sin(dy), Math.cos(dy));
        st.yaw += dy * Math.min(1, dt * 6);
        turn = dy;
      }
      // Lean into motion: nose down with speed, bank into turns.
      const k1 = Math.min(1, dt * 4);
      st.pitch += (Math.min(0.35, speed * 0.04) - st.pitch) * k1;
      st.roll += (Math.max(-0.4, Math.min(0.4, -turn * 0.8)) - st.roll) * k1;
      st.spin += dt * 38;
      this.e.set(st.pitch, st.yaw, st.roll);
      this.q.setFromEuler(this.e);
      const bob = Math.sin(t * 3 + st.spin * 0.01) * 0.03;
      this.p.set(d.x, d.y + bob, d.z);
      this.s.setScalar(scale);
      this.m.compose(this.p, this.q, this.s);
      for (const im of this.body) im.setMatrixAt(n, this.m);
      for (let i = 0; i < 4; i++) {
        const [ax, az] = ARMS[i];
        this.m2.makeRotationY(st.spin * (i % 2 ? 1 : -1) + i);
        this.m2.setPosition(ax, 0.12, az);
        this.blades.setMatrixAt(n * 4 + i, this.m2.premultiply(this.m));
      }
      n++;
      if (d.good && d.amount > 0) {
        this.m2.makeTranslation(0, -0.33, 0);
        this.m2.premultiply(this.m);
        this.cargo.setMatrixAt(k, this.m2);
        this.straps.setMatrixAt(k, this.m2);
        this.cargo.setColorAt(k, this.c.set(GOODS[d.good].color));
        k++;
      }
    }
    if (this.state.size > drones.length * 2) this.state.clear();
    for (const im of this.body) im.count = n;
    this.blades.count = n * 4;
    this.cargo.count = k;
    this.straps.count = k;
    for (const im of this.parts) im.instanceMatrix.needsUpdate = true;
    if (this.cargo.instanceColor) this.cargo.instanceColor.needsUpdate = true;
  }
}
