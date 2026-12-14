import { MODELS, createBuilding } from '../models';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { MAT } from './materials';

/**
 * Procedural placeholder models. Each model is built around its footprint
 * centre, standing on y = 0 (the platform top).
 *
 * Animation tags in userData, read by the main loop:
 *   spin: [axis, speed]   - continuous rotation
 *   bob:  amplitude       - gentle hover
 *   sway: amplitude       - back-and-forth swaying (kelp)
 */

const BOX = new THREE.BoxGeometry(1, 1, 1);
const CYL = new THREE.CylinderGeometry(1, 1, 1, 24);
const CONE = new THREE.ConeGeometry(1, 1, 16);
const HALF_SPHERE = new THREE.SphereGeometry(1, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2);
const TORUS = new THREE.TorusGeometry(1, 0.05, 8, 48);
const SPHERE = new THREE.SphereGeometry(1, 24, 16);

type V3 = [number, number, number];

function box(p: THREE.Object3D, size: V3, mat: THREE.Material, at: V3 = [0, 0, 0]) {
  const m = new THREE.Mesh(BOX, mat);
  m.scale.set(...size);
  m.position.set(at[0], at[1] + size[1] / 2, at[2]); // `at` is the bottom centre
  p.add(m);
  return m;
}

function cyl(p: THREE.Object3D, r: number, h: number, mat: THREE.Material, at: V3 = [0, 0, 0]) {
  const m = new THREE.Mesh(CYL, mat);
  m.scale.set(r, h, r);
  m.position.set(at[0], at[1] + h / 2, at[2]);
  p.add(m);
  return m;
}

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

type Builder = (g: THREE.Group, r: () => number) => void;

const BUILDERS: Record<string, Builder> = {
  hub(g) {
    box(g, [5.6, 0.3, 5.6], MAT.dark);
    box(g, [4.4, 1.6, 4.4], MAT.white, [0, 0.3, 0]);
    box(g, [4.46, 0.35, 4.46], MAT.glass, [0, 1.05, 0]);
    cyl(g, 0.7, 3.2, MAT.white, [0, 1.9, 0]);
    cyl(g, 1.55, 0.18, MAT.dark, [0, 5.1, 0]);
    const ring = new THREE.Mesh(TORUS, MAT.amber);
    ring.scale.setScalar(1.45);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 5.32;
    g.add(ring);
    // Cargo crates in the corners.
    box(g, [0.9, 0.8, 0.9], MAT.rust, [2.2, 0.3, 2.2]);
    box(g, [0.9, 0.8, 0.9], MAT.teal, [-2.2, 0.3, 2.2]);
    box(g, [0.9, 0.8, 0.9], MAT.sand, [2.2, 0.3, -2.2]);
    box(g, [0.7, 0.6, 0.7], MAT.teal, [2.2, 1.1, 2.2]);
  },

  housing(g, r) {
    box(g, [3.8, 0.25, 3.8], MAT.dark);
    const floors = 2 + Math.floor(r() * 2);
    const accents = [MAT.teal, MAT.coral, MAT.sand, MAT.glass];
    const accent = accents[Math.floor(r() * accents.length)];
    for (let f = 0; f < floors; f++) {
      const ox = (f % 2 ? 0.22 : -0.22) * (r() > 0.5 ? 1 : -1);
      const oz = (r() - 0.5) * 0.3;
      const y = 0.25 + f * 1.35;
      box(g, [3.0, 1.3, 2.9], MAT.white, [ox, y, oz]);
      // Window strips wrap the module.
      box(g, [3.04, 0.22, 2.0], MAT.window, [ox, y + 0.6, oz]);
      box(g, [2.0, 0.22, 2.94], MAT.window, [ox, y + 0.6, oz]);
    }
    const top = 0.25 + floors * 1.35;
    box(g, [0.18, top - 0.25, 1.4], accent, [1.62, 0.25, 0]);
    const panel = box(g, [1.8, 0.08, 1.3], MAT.solar, [-0.3, top + 0.25, 0]);
    panel.rotation.x = -0.35;
    cyl(g, 0.04, 1.2, MAT.dark, [0.9, top, 0.8]);
  },

  housing2(g, r) {
    // Operator Housing: a taller tower with glass balconies and a lit crown.
    box(g, [3.8, 0.25, 3.8], MAT.dark);
    const floors = 4 + Math.floor(r() * 2);
    for (let f = 0; f < floors; f++) {
      const y = 0.25 + f * 1.3;
      const inset = f === floors - 1 ? 0.3 : 0;
      box(g, [3.2 - inset, 1.25, 3.2 - inset], MAT.white, [0, y, 0]);
      box(g, [3.24 - inset, 0.24, 2.4], MAT.window, [0, y + 0.55, 0]);
      box(g, [2.4, 0.24, 3.24 - inset], MAT.window, [0, y + 0.55, 0]);
      if (f % 2 === 1) box(g, [3.5, 0.08, 3.5], MAT.dark, [0, y, 0]);
    }
    const top = 0.25 + floors * 1.3;
    box(g, [0.5, top - 0.25, 0.9], MAT.glass, [1.6, 0.25, -0.6]);
    box(g, [0.9, top - 0.25, 0.5], MAT.teal, [-0.6, 0.25, 1.6]);
    const crown = new THREE.Mesh(TORUS, MAT.cyan);
    crown.scale.setScalar(1.1);
    crown.rotation.x = Math.PI / 2;
    crown.position.y = top + 0.1;
    g.add(crown);
    cyl(g, 0.05, 1.6, MAT.dark, [0.6, top, 0.6]);
    box(g, [0.14, 0.14, 0.14], MAT.beacon, [0.6, top + 1.6, 0.6]);
  },

  teaDryer(g) {
    // Racks of drying kelp under a curved glass roof, with a warm heat vent.
    box(g, [3.8, 0.25, 3.8], MAT.dark);
    box(g, [3.4, 0.8, 3.0], MAT.white, [0, 0.25, -0.2]);
    for (let i = 0; i < 4; i++) {
      box(g, [3.0, 0.06, 0.5], MAT.leaf, [0, 1.15 + (i % 2) * 0.05, -1.3 + i * 0.75]);
      box(g, [3.0, 0.5, 0.05], MAT.kelp, [0, 1.2, -1.3 + i * 0.75]);
    }
    const roof = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 3.3, 24, 1, true, 0, Math.PI), MAT.dome);
    roof.rotation.z = Math.PI / 2;
    roof.rotation.y = Math.PI / 2;
    roof.rotation.order = 'YZX';
    roof.position.set(0, 1.05, -0.2);
    roof.renderOrder = 2;
    g.add(roof);
    cyl(g, 0.35, 2.8, MAT.dark, [1.4, 0.25, 1.4]);
    box(g, [0.5, 0.12, 0.5], MAT.amber, [1.4, 3.05, 1.4]);
  },

  commons(g) {
    cyl(g, 2.75, 0.5, MAT.white);
    cyl(g, 2.5, 0.3, MAT.dark, [0, 0.5, 0]);
    // A small garden tree under the dome.
    cyl(g, 0.15, 1.2, MAT.rust, [0, 0.8, 0]);
    const crown = new THREE.Mesh(CONE, MAT.leaf);
    crown.scale.set(1.0, 1.6, 1.0);
    crown.position.y = 2.6;
    g.add(crown);
    const dome = new THREE.Mesh(HALF_SPHERE, MAT.dome);
    dome.scale.setScalar(2.35);
    dome.position.y = 0.8;
    dome.renderOrder = 2;
    g.add(dome);
    const ring = new THREE.Mesh(TORUS, MAT.amber);
    ring.scale.setScalar(0.5);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 3.05;
    g.add(ring);
    box(g, [1.3, 1.3, 1.0], MAT.white, [0, 0.5, 2.35]);
    box(g, [0.8, 0.9, 0.06], MAT.window, [0, 0.5, 2.86]);
  },

  desal(g) {
    box(g, [3.8, 0.25, 3.8], MAT.dark);
    for (const x of [-0.95, 0.95]) {
      cyl(g, 0.8, 2.4, MAT.white, [x, 0.25, -0.5]);
      const cap = new THREE.Mesh(HALF_SPHERE, MAT.glass);
      cap.scale.setScalar(0.8);
      cap.position.set(x, 2.65, -0.5);
      g.add(cap);
      const band = new THREE.Mesh(TORUS, MAT.cyan);
      band.scale.setScalar(0.82);
      band.rotation.x = Math.PI / 2;
      band.position.set(x, 1.5, -0.5);
      g.add(band);
    }
    const pipe = cyl(g, 0.14, 2.8, MAT.dark, [0, 1.6, 0.6]);
    pipe.rotation.z = Math.PI / 2;
    pipe.position.y = 1.6;
    box(g, [1.2, 0.9, 0.9], MAT.teal, [0, 0.25, 1.2]);
  },

  kelp(g, r) {
    box(g, [5.8, 0.2, 5.8], MAT.dark);
    for (const x of [-1.9, 0, 1.9]) {
      box(g, [1.6, 0.35, 5.2], MAT.pool, [x, 0.2, 0]);
      for (let i = 0; i < 7; i++) {
        const h = 0.6 + r() * 0.9;
        const blade = box(g, [0.14, h, 0.32], r() > 0.5 ? MAT.kelp : MAT.leaf, [x + (r() - 0.5) * 1.1, 0.4, -2.2 + i * 0.73]);
        // Sway from the base: move the pivot down by wrapping in a group.
        const pivot = new THREE.Group();
        pivot.position.set(blade.position.x, 0.5, blade.position.z);
        blade.position.set(0, h / 2, 0);
        pivot.add(blade);
        pivot.rotation.y = r() * Math.PI;
        pivot.userData = { sway: 0.18, phase: r() * 6.28 };
        g.add(pivot);
      }
    }
    // Service gantry across the pools.
    for (const z of [-2.7, 2.7]) {
      box(g, [0.2, 1.8, 0.2], MAT.white, [-2.8, 0.2, z]);
      box(g, [0.2, 1.8, 0.2], MAT.white, [2.8, 0.2, z]);
      box(g, [5.8, 0.2, 0.3], MAT.white, [0, 2.0, z]);
    }
    box(g, [0.3, 0.12, 0.3], MAT.amber, [0, 2.2, 2.7]);
  },

  press(g) {
    box(g, [3.8, 0.25, 3.8], MAT.dark);
    box(g, [3.3, 1.8, 2.6], MAT.white, [0, 0.25, -0.4]);
    for (let i = 0; i < 3; i++) {
      const s = box(g, [1.0, 0.5, 2.5], MAT.glass, [-1.1 + i * 1.1, 2.05, -0.4]);
      s.rotation.z = 0.45;
    }
    cyl(g, 0.5, 2.6, MAT.teal, [1.3, 0.25, 1.3]);
    box(g, [1.2, 0.12, 0.08], MAT.amber, [-0.6, 1.2, 0.92]);
    cyl(g, 0.45, 0.5, MAT.dark, [-1.0, 2.05, 1.2]);
    const fan = new THREE.Group();
    box(fan, [0.8, 0.04, 0.12], MAT.offwhite);
    box(fan, [0.12, 0.04, 0.8], MAT.offwhite);
    fan.position.set(-1.0, 2.58, 1.2);
    fan.userData = { spin: ['y', 4] };
    g.add(fan);
  },

  dredge(g) {
    box(g, [3.8, 0.25, 3.8], MAT.dark);
    const pile = new THREE.Mesh(CONE, MAT.rust);
    pile.scale.set(1.1, 1.0, 1.1);
    pile.position.set(-0.8, 0.75, 0.8);
    g.add(pile);
    box(g, [0.45, 3.4, 0.45], MAT.hazard, [0.9, 0.25, -0.9]);
    box(g, [0.9, 0.7, 0.9], MAT.glass, [0.9, 1.2, -0.9]);
    const boom = new THREE.Group();
    box(boom, [3.6, 0.25, 0.25], MAT.hazard, [1.4, 0, 0]);
    cyl(boom, 0.03, 1.8, MAT.dark, [3.0, -1.8, 0]);
    box(boom, [0.5, 0.3, 0.5], MAT.dark, [3.0, -2.1, 0]);
    boom.position.set(0.9, 3.55, -0.9);
    boom.userData = { spin: ['y', 0.25] };
    g.add(boom);
    box(g, [0.2, 0.2, 0.2], MAT.beacon, [0.9, 3.85, -0.9]);
  },

  solar(g) {
    box(g, [3.8, 0.2, 3.8], MAT.dark);
    for (const x of [-0.95, 0.95]) {
      for (const z of [-0.95, 0.95]) {
        cyl(g, 0.06, 0.8, MAT.dark, [x, 0.2, z]);
        const panel = box(g, [1.6, 0.07, 1.4], MAT.solar, [x, 1.0, z]);
        panel.rotation.x = -0.5;
        const frame = box(g, [1.66, 0.04, 0.08], MAT.white, [x, 1.0, z - 0.58]);
        frame.rotation.x = -0.5;
        frame.position.y = 1.32;
      }
    }
  },

  tidal(g) {
    box(g, [3.6, 0.6, 3.6], MAT.white);
    box(g, [3.66, 0.15, 3.66], MAT.cyan, [0, 0.35, 0]);
    const rotor = new THREE.Group();
    cyl(rotor, 0.28, 3.2, MAT.dark);
    for (let i = 0; i < 3; i++) {
      const vane = new THREE.Group();
      box(vane, [0.08, 2.8, 1.0], MAT.offwhite, [0, 0.2, 0.7]);
      vane.rotation.y = (i * Math.PI * 2) / 3;
      rotor.add(vane);
    }
    rotor.position.y = 0.6;
    rotor.userData = { spin: ['y', 1.4] };
    g.add(rotor);
    cyl(g, 0.9, 0.25, MAT.teal, [0, 3.8, 0]);
    box(g, [0.2, 0.2, 0.2], MAT.beacon, [0, 4.05, 0]);
  },

  // --- Stage 3: Operators and Specialists -----------------------------------

  housing3(g, r) {
    // Specialist Housing: a slim glass tower with a sky garden and a violet crown.
    box(g, [3.8, 0.25, 3.8], MAT.dark);
    const floors = 6 + Math.floor(r() * 3);
    for (let f = 0; f < floors; f++) {
      const y = 0.25 + f * 1.2;
      const twist = (f % 3) * 0.12;
      const m = box(g, [2.9, 1.15, 2.9], f % 2 ? MAT.glass : MAT.white, [0, y, 0]);
      m.rotation.y = twist;
      if (f % 2 === 0) {
        const w = box(g, [2.96, 0.2, 2.96], MAT.window, [0, y + 0.5, 0]);
        w.rotation.y = twist;
      }
    }
    const top = 0.25 + floors * 1.2;
    box(g, [3.3, 0.12, 3.3], MAT.white, [0, top, 0]);
    for (const [x, z] of [[-0.9, -0.9], [0.9, 0.9], [0.9, -0.9]]) {
      const tree = new THREE.Mesh(CONE, MAT.leaf);
      tree.scale.set(0.45, 0.9, 0.45);
      tree.position.set(x, top + 0.57, z);
      g.add(tree);
    }
    const crown = new THREE.Mesh(TORUS, MAT.violet);
    crown.scale.setScalar(1.6);
    crown.rotation.x = Math.PI / 2;
    crown.position.y = top + 0.2;
    g.add(crown);
    box(g, [0.7, top - 0.25, 0.7], MAT.teal, [-1.4, 0.25, 1.4]);
  },

  fishPen(g, r) {
    // Floating net rings in a pool, with a feeder mast.
    box(g, [3.8, 0.2, 3.8], MAT.dark);
    box(g, [3.6, 0.3, 3.6], MAT.pool, [0, 0.2, 0]);
    for (const [x, z] of [[-0.9, -0.9], [0.9, 0.9], [0.9, -0.9], [-0.9, 0.9]]) {
      const ring = new THREE.Mesh(TORUS, MAT.hazard);
      ring.scale.setScalar(0.72);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(x, 0.55, z);
      ring.userData = { bob: 0.05, baseY: 0.55, phase: r() * 6 };
      g.add(ring);
      cyl(g, 0.66, 0.05, MAT.sea, [x, 0.48, z]);
    }
    cyl(g, 0.08, 2.4, MAT.white, [1.7, 0.2, -1.7]);
    box(g, [0.5, 0.4, 0.5], MAT.white, [1.7, 2.6, -1.7]);
    box(g, [0.15, 0.15, 0.15], MAT.beacon, [1.7, 3.0, -1.7]);
  },

  fillet(g) {
    // A chilled processing hall with a cold-store drum.
    box(g, [3.8, 0.25, 3.8], MAT.dark);
    box(g, [3.4, 1.6, 2.4], MAT.white, [0, 0.25, -0.6]);
    box(g, [3.44, 0.18, 2.44], MAT.coral, [0, 1.85, -0.6]);
    box(g, [2.4, 0.3, 0.06], MAT.window, [0, 1.1, 0.62]);
    cyl(g, 0.65, 1.8, MAT.offwhite, [1.1, 0.25, 1.15]);
    const band = new THREE.Mesh(TORUS, MAT.cyan);
    band.scale.setScalar(0.67);
    band.rotation.x = Math.PI / 2;
    band.position.set(1.1, 1.3, 1.15);
    g.add(band);
    box(g, [1.2, 0.5, 0.9], MAT.slate, [-1.0, 0.25, 1.2]);
    cyl(g, 0.2, 1.2, MAT.dark, [-1.2, 1.85, -1.2]);
  },

  algaePond(g) {
    // Glowing green raceway tanks.
    box(g, [3.8, 0.2, 3.8], MAT.dark);
    for (const z of [-1.0, 1.0]) {
      box(g, [3.4, 0.5, 1.6], MAT.white, [0, 0.2, z]);
      box(g, [3.1, 0.06, 1.3], MAT.algae, [0, 0.66, z]);
    }
    const paddle = new THREE.Group();
    for (let i = 0; i < 4; i++) {
      const blade = box(paddle, [0.06, 0.7, 1.2], MAT.offwhite, [0, -0.35, 0]);
      blade.rotation.x = 0;
      const arm = new THREE.Group();
      arm.add(blade);
      arm.rotation.z = (i * Math.PI) / 2;
      paddle.add(arm);
    }
    paddle.position.set(-1.1, 0.95, -1.0);
    paddle.userData = { spin: ['x', 1.2] };
    g.add(paddle);
    box(g, [0.3, 1.0, 0.3], MAT.slate, [1.55, 0.2, 0]);
  },

  fiberMill(g) {
    // Spinning drums under a saw-tooth roof.
    box(g, [3.8, 0.25, 3.8], MAT.dark);
    box(g, [3.4, 1.4, 3.0], MAT.offwhite, [0, 0.25, -0.2]);
    for (let i = 0; i < 3; i++) {
      const s = box(g, [1.1, 0.06, 3.0], MAT.solar, [-1.1 + i * 1.1, 1.85, -0.2]);
      s.rotation.z = 0.5;
    }
    for (const x of [-0.8, 0.8]) {
      const drum = new THREE.Group();
      cyl(drum, 0.35, 0.9, MAT.leaf, [0, -0.45, 0]);
      drum.rotation.x = Math.PI / 2;
      drum.position.set(x, 0.65, 1.45);
      g.add(drum);
    }
    box(g, [0.2, 0.2, 0.2], MAT.amber, [1.5, 1.65, 1.3]);
  },

  tailor(g) {
    // A studio block with a big lit shop window and a rooftop sign.
    box(g, [3.8, 0.25, 3.8], MAT.dark);
    box(g, [3.2, 2.2, 3.0], MAT.white, [0, 0.25, -0.2]);
    box(g, [2.6, 1.2, 0.06], MAT.window, [0, 0.55, 1.32]);
    box(g, [3.3, 0.14, 0.8], MAT.indigo, [0, 2.0, 1.4]);
    box(g, [1.8, 0.6, 0.12], MAT.indigo, [0, 2.45, -0.2]);
    box(g, [1.6, 0.12, 0.14], MAT.cyan, [0, 2.6, -0.12]);
    cyl(g, 0.3, 0.6, MAT.slate, [-1.2, 2.45, -1.2]);
  },

  brewery(g) {
    // Three copper-coloured fermenting tanks and a tap house.
    box(g, [3.8, 0.25, 3.8], MAT.dark);
    for (const [x, z] of [[-1.05, -1.0], [0.0, -1.0], [1.05, -1.0]]) {
      cyl(g, 0.48, 2.2, MAT.copper, [x, 0.25, z]);
      const cap = new THREE.Mesh(HALF_SPHERE, MAT.copper);
      cap.scale.setScalar(0.48);
      cap.position.set(x, 2.45, z);
      g.add(cap);
    }
    box(g, [3.0, 1.1, 1.3], MAT.white, [0, 0.25, 0.95]);
    box(g, [2.2, 0.25, 0.06], MAT.window, [0, 0.8, 1.61]);
    box(g, [3.1, 0.1, 0.3], MAT.amber, [0, 1.35, 1.55]);
  },

  recycler(g) {
    // A heavy furnace hall with a glowing pour and a scrap hopper.
    box(g, [3.8, 0.25, 3.8], MAT.dark);
    box(g, [2.6, 2.0, 2.6], MAT.slate, [-0.4, 0.25, -0.4]);
    box(g, [2.0, 0.2, 0.06], MAT.amber, [-0.4, 0.7, 0.92]);
    cyl(g, 0.4, 2.8, MAT.offwhite, [0.5, 2.25, -0.9]);
    box(g, [0.86, 0.15, 0.86], MAT.rust, [0.5, 5.0, -0.9]);
    const hopper = new THREE.Mesh(CONE, MAT.rust);
    hopper.scale.set(0.7, 0.9, 0.7);
    hopper.rotation.x = Math.PI;
    hopper.position.set(1.3, 1.6, 1.2);
    g.add(hopper);
    cyl(g, 0.08, 1.15, MAT.dark, [1.3, 0.25, 1.2]);
    for (let i = 0; i < 3; i++) box(g, [0.7, 0.12, 0.45], MAT.alloy, [-1.2 + i * 0.05, 0.25 + i * 0.12, 1.35]);
  },

  medBay(g) {
    // A clean white clinic with a red-cross sign and a rooftop drone pad.
    box(g, [3.8, 0.25, 3.8], MAT.dark);
    box(g, [3.2, 1.6, 3.2], MAT.white, [0, 0.25, 0]);
    box(g, [3.24, 0.3, 3.24], MAT.window, [0, 1.0, 0]);
    box(g, [1.1, 0.3, 0.1], MAT.beacon, [0, 2.3, 1.62]);
    box(g, [0.3, 1.1, 0.1], MAT.beacon, [0, 1.9, 1.62]);
    box(g, [1.5, 1.1, 0.1], MAT.white, [0, 1.85, 1.6]);
    cyl(g, 1.0, 0.1, MAT.dark, [-0.6, 1.85, -0.6]);
    const ring = new THREE.Mesh(TORUS, MAT.cyan);
    ring.scale.setScalar(0.8);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(-0.6, 1.97, -0.6);
    g.add(ring);
  },

  silicaDredge(g) {
    // A suction rig over a sand pit, with a spinning cutter head.
    box(g, [3.8, 0.25, 3.8], MAT.dark);
    const pile = new THREE.Mesh(CONE, MAT.sand);
    pile.scale.set(1.0, 0.8, 1.0);
    pile.position.set(-0.9, 0.65, 0.9);
    g.add(pile);
    box(g, [1.6, 1.2, 1.6], MAT.white, [0.8, 0.25, -0.8]);
    box(g, [1.64, 0.2, 1.64], MAT.hazard, [0.8, 1.2, -0.8]);
    cyl(g, 0.18, 2.4, MAT.offwhite, [0.8, 1.45, -0.8]);
    const head = new THREE.Group();
    box(head, [1.8, 0.12, 0.25], MAT.hazard);
    box(head, [0.25, 0.12, 1.8], MAT.hazard);
    head.position.set(0.8, 3.9, -0.8);
    head.userData = { spin: ['y', 2] };
    g.add(head);
  },

  glassworks(g) {
    // A long hall with glowing furnaces and racks of cyan glass panes.
    box(g, [5.8, 0.25, 5.8], MAT.dark);
    box(g, [5.0, 2.2, 3.0], MAT.white, [0, 0.25, -1.1]);
    box(g, [5.04, 0.3, 3.04], MAT.window, [0, 1.3, -1.1]);
    for (const x of [-1.6, 0, 1.6]) {
      cyl(g, 0.38, 2.0, MAT.offwhite, [x, 2.45, -1.6]);
      box(g, [0.5, 0.12, 0.5], MAT.amber, [x, 4.45, -1.6]);
    }
    for (let i = 0; i < 5; i++) {
      const pane = box(g, [0.06, 1.5, 1.1], MAT.smartGlass, [-2.0 + i * 0.5, 0.25, 1.6]);
      pane.rotation.z = 0.12;
    }
    box(g, [2.8, 0.2, 1.3], MAT.slate, [-1.0, 0.25, 1.6]);
    box(g, [1.4, 0.9, 1.4], MAT.teal, [1.8, 0.25, 1.6]);
  },

  bioReactor(g) {
    // Twin pressure spheres on legs, piped to a control block.
    box(g, [3.8, 0.25, 3.8], MAT.dark);
    for (const [x, z] of [[-0.85, -0.85], [0.85, 0.85]]) {
      for (const [dx, dz] of [[-0.4, -0.4], [0.4, 0.4], [0.4, -0.4], [-0.4, 0.4]]) cyl(g, 0.06, 1.0, MAT.dark, [x + dx, 0.25, z + dz]);
      const sphere = new THREE.Mesh(SPHERE, MAT.offwhite);
      sphere.scale.setScalar(0.85);
      sphere.position.set(x, 1.6, z);
      g.add(sphere);
      const band = new THREE.Mesh(TORUS, MAT.violet);
      band.scale.setScalar(0.87);
      band.rotation.x = Math.PI / 2;
      band.position.set(x, 1.6, z);
      g.add(band);
    }
    box(g, [1.2, 1.0, 1.2], MAT.white, [0.95, 0.25, -0.95]);
    box(g, [1.24, 0.15, 1.24], MAT.cyan, [0.95, 0.9, -0.95]);
  },

  moulding(g) {
    // A press shop with stacked pink product crates and a gantry.
    box(g, [3.8, 0.25, 3.8], MAT.dark);
    box(g, [3.2, 1.8, 2.2], MAT.white, [0, 0.25, -0.7]);
    box(g, [3.24, 0.2, 2.24], MAT.pink, [0, 1.6, -0.7]);
    for (const [x, y] of [[-1.1, 0.25], [-0.4, 0.25], [-0.75, 0.75], [0.3, 0.25]]) box(g, [0.6, 0.5, 0.6], MAT.pink, [x, y, 1.1]);
    box(g, [0.15, 2.2, 0.15], MAT.slate, [1.4, 0.25, 0.6]);
    box(g, [0.15, 2.2, 0.15], MAT.slate, [1.4, 0.25, 1.6]);
    box(g, [0.3, 0.15, 1.3], MAT.slate, [1.4, 2.45, 1.1]);
    box(g, [0.2, 0.2, 0.2], MAT.amber, [1.4, 2.65, 1.1]);
  },

  // --- Stage 4: piers, Visionaries and Ember Reach ------------------------------

  pier(g) {
    // A 2×3 quay with a loading crane, bollards and stacked containers.
    box(g, [3.9, 0.2, 5.9], MAT.dark);
    box(g, [3.6, 0.15, 5.6], MAT.slate, [0, 0.2, 0]);
    for (const z of [-2.4, 0, 2.4]) cyl(g, 0.16, 0.4, MAT.hazard, [1.6, 0.35, z]);
    box(g, [1.1, 0.8, 2.0], MAT.coral, [-1.1, 0.35, -1.5]);
    box(g, [1.1, 0.8, 2.0], MAT.teal, [-1.1, 1.15, -1.5]);
    box(g, [1.1, 0.8, 2.0], MAT.sand, [-1.1, 0.35, 0.7]);
    box(g, [0.3, 4.0, 0.3], MAT.hazard, [0.4, 0.35, 1.8]);
    const jib = new THREE.Group();
    box(jib, [0.25, 0.25, 3.6], MAT.hazard, [0, 0, 1.2]);
    cyl(jib, 0.03, 1.6, MAT.dark, [0, -1.6, 2.6]);
    box(jib, [0.6, 0.2, 0.6], MAT.dark, [0, -1.8, 2.6]);
    jib.position.set(0.4, 4.35, 1.8);
    jib.rotation.y = Math.PI / 2;
    jib.userData = { sway: 0.25, phase: 1 };
    g.add(jib);
    box(g, [0.18, 0.18, 0.18], MAT.beacon, [0.4, 4.5, 1.8]);
  },

  housing4(g, r) {
    // Visionary Spire: a tapering white needle ringed with green light and a sky deck.
    box(g, [3.8, 0.25, 3.8], MAT.dark);
    const floors = 9 + Math.floor(r() * 3);
    for (let f = 0; f < floors; f++) {
      const s = 3.0 - f * 0.13;
      const y = 0.25 + f * 1.15;
      box(g, [s, 1.1, s], f % 3 === 2 ? MAT.glass : MAT.white, [0, y, 0]);
      if (f % 3 === 0) box(g, [s + 0.06, 0.16, s + 0.06], MAT.chip, [0, y + 0.85, 0]);
    }
    const top = 0.25 + floors * 1.15;
    cyl(g, 1.5, 0.12, MAT.white, [0, top, 0]);
    const ring = new THREE.Mesh(TORUS, MAT.chip);
    ring.scale.setScalar(1.5);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = top + 0.12;
    g.add(ring);
    cyl(g, 0.05, 2.4, MAT.white, [0, top, 0]);
    box(g, [0.16, 0.16, 0.16], MAT.beacon, [0, top + 2.4, 0]);
  },

  waferPlant(g) {
    // A clean-room block with a stack of glowing wafer discs.
    box(g, [3.8, 0.25, 3.8], MAT.dark);
    box(g, [3.4, 1.8, 2.4], MAT.white, [0, 0.25, -0.6]);
    box(g, [3.44, 0.12, 2.44], MAT.chip, [0, 1.7, -0.6]);
    for (let i = 0; i < 4; i++) cyl(g, 0.55, 0.08, MAT.smartGlass, [0.9, 0.3 + i * 0.22, 1.2]);
    cyl(g, 0.12, 1.2, MAT.slate, [0.9, 0.25, 1.2]);
    box(g, [1.0, 0.9, 0.8], MAT.offwhite, [-1.0, 0.25, 1.2]);
    cyl(g, 0.22, 1.1, MAT.offwhite, [-1.2, 2.05, -1.4]);
  },

  chipFab(g) {
    // A long sealed fab hall with rooftop chillers and a lit circuit band.
    box(g, [5.8, 0.25, 5.8], MAT.dark);
    box(g, [5.2, 2.4, 4.0], MAT.white, [0, 0.25, -0.4]);
    box(g, [5.24, 0.18, 4.04], MAT.chip, [0, 1.6, -0.4]);
    for (const x of [-1.8, -0.6, 0.6, 1.8]) {
      cyl(g, 0.45, 0.5, MAT.offwhite, [x, 2.65, -0.4]);
      const fan = new THREE.Group();
      box(fan, [0.8, 0.04, 0.1], MAT.dark);
      box(fan, [0.1, 0.04, 0.8], MAT.dark);
      fan.position.set(x, 3.18, -0.4);
      fan.userData = { spin: ['y', 5] };
      g.add(fan);
    }
    box(g, [2.2, 1.0, 1.2], MAT.glass, [-1.2, 0.25, 2.1]);
    box(g, [1.2, 0.6, 1.0], MAT.slate, [1.5, 0.25, 2.2]);
  },

  podAssembly(g) {
    // A gantry over a half-built glass climate pod.
    box(g, [3.8, 0.25, 3.8], MAT.dark);
    const pod = new THREE.Mesh(SPHERE, MAT.smartGlass);
    pod.scale.set(1.0, 0.8, 1.0);
    pod.position.set(0.3, 1.05, 0.2);
    g.add(pod);
    cyl(g, 1.0, 0.3, MAT.alloy, [0.3, 0.25, 0.2]);
    for (const x of [-1.4, 1.6]) box(g, [0.2, 2.6, 0.2], MAT.hazard, [x, 0.25, -1.4]);
    box(g, [3.2, 0.2, 0.25], MAT.hazard, [0.1, 2.85, -1.4]);
    box(g, [1.0, 1.2, 1.0], MAT.white, [-1.2, 0.25, 1.2]);
  },

  transitHub(g) {
    // A domed station with a raised maglev track and an air-taxi pad.
    box(g, [5.8, 0.25, 5.8], MAT.dark);
    cyl(g, 2.2, 1.4, MAT.white, [0, 0.25, 0]);
    const dome = new THREE.Mesh(HALF_SPHERE, MAT.dome);
    dome.scale.set(2.2, 1.3, 2.2);
    dome.position.y = 1.65;
    dome.renderOrder = 2;
    g.add(dome);
    for (const x of [-2.4, 2.4]) box(g, [0.3, 2.4, 0.3], MAT.slate, [x, 0.25, 2.4]);
    box(g, [5.8, 0.3, 0.6], MAT.white, [0, 2.65, 2.4]);
    box(g, [5.8, 0.06, 0.12], MAT.lantern, [0, 2.96, 2.4]);
    cyl(g, 0.9, 0.12, MAT.dark, [1.8, 0.25, -1.8]);
    const ring = new THREE.Mesh(TORUS, MAT.lantern);
    ring.scale.setScalar(0.75);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(1.8, 0.4, -1.8);
    g.add(ring);
  },

  reefHut(g, r) {
    // A round clay hut on stilts with a thatched cone roof.
    box(g, [3.8, 0.2, 3.8], MAT.basalt);
    for (const [x, z] of [[-0.9, -0.9], [0.9, -0.9], [-0.9, 0.9], [0.9, 0.9]]) cyl(g, 0.1, 0.6, MAT.rust, [x, 0.2, z]);
    cyl(g, 1.35, 1.3, MAT.clay, [0, 0.8, 0]);
    const roof = new THREE.Mesh(CONE, MAT.thatch);
    roof.scale.set(1.75, 1.3, 1.75);
    roof.position.y = 2.75;
    roof.rotation.y = r() * Math.PI;
    g.add(roof);
    box(g, [0.5, 0.8, 0.06], MAT.window, [0, 1.0, 1.33]);
    box(g, [0.14, 0.14, 0.14], MAT.lantern, [1.3, 1.9, 0.6]);
  },

  ventHouse(g) {
    // A two-storey basalt lodge with copper heat-exchanger fins.
    box(g, [3.8, 0.25, 3.8], MAT.basalt);
    box(g, [3.0, 1.5, 2.8], MAT.clay, [0, 0.25, 0]);
    box(g, [2.4, 1.3, 2.2], MAT.clay, [-0.2, 1.75, -0.1]);
    box(g, [3.04, 0.22, 2.0], MAT.window, [0, 0.95, 0]);
    box(g, [2.0, 0.22, 2.24], MAT.window, [-0.2, 2.4, -0.1]);
    for (let i = 0; i < 5; i++) box(g, [0.06, 1.8, 0.7], MAT.copper, [1.2 + (i % 2) * 0.02, 1.75, -0.9 + i * 0.45]);
    const roof = new THREE.Mesh(CONE, MAT.basalt);
    roof.scale.set(1.8, 0.9, 1.8);
    roof.rotation.y = Math.PI / 4;
    roof.position.set(-0.2, 3.5, -0.1);
    g.add(roof);
    box(g, [0.2, 0.2, 0.2], MAT.magma, [-0.2, 4.0, -0.1]);
  },

  prayerSpire(g) {
    // A slim lantern tower on a stepped plinth.
    box(g, [3.8, 0.25, 3.8], MAT.basalt);
    box(g, [3.0, 0.4, 3.0], MAT.clay, [0, 0.25, 0]);
    box(g, [2.2, 0.4, 2.2], MAT.clay, [0, 0.65, 0]);
    cyl(g, 0.5, 4.0, MAT.sand, [0, 1.05, 0]);
    for (let i = 0; i < 3; i++) {
      const band = new THREE.Mesh(TORUS, MAT.lantern);
      band.scale.setScalar(0.55);
      band.rotation.x = Math.PI / 2;
      band.position.y = 2.0 + i * 1.0;
      g.add(band);
    }
    const lamp = new THREE.Mesh(SPHERE, MAT.lantern);
    lamp.scale.setScalar(0.55);
    lamp.position.y = 5.4;
    g.add(lamp);
  },

  coralGarden(g, r) {
    // A shallow pool full of bright coral heads.
    box(g, [3.8, 0.2, 3.8], MAT.basalt);
    box(g, [3.5, 0.3, 3.5], MAT.pool, [0, 0.2, 0]);
    const colors = [MAT.coral, MAT.pink, MAT.hazard, MAT.violet];
    for (let i = 0; i < 9; i++) {
      const c = new THREE.Mesh(SPHERE, colors[Math.floor(r() * colors.length)]);
      c.scale.set(0.35 + r() * 0.2, 0.25 + r() * 0.25, 0.35 + r() * 0.2);
      c.position.set(-1.2 + (i % 3) * 1.2 + (r() - 0.5) * 0.4, 0.5, -1.2 + Math.floor(i / 3) * 1.2 + (r() - 0.5) * 0.4);
      g.add(c);
    }
    box(g, [0.15, 1.2, 0.15], MAT.rust, [1.65, 0.2, 1.65]);
    box(g, [0.15, 0.15, 0.15], MAT.lantern, [1.65, 1.4, 1.65]);
  },

  bakery(g) {
    // A clay bake-house with a domed oven glowing at its mouth.
    box(g, [3.8, 0.25, 3.8], MAT.basalt);
    box(g, [3.0, 1.4, 2.0], MAT.clay, [0, 0.25, -0.8]);
    const oven = new THREE.Mesh(HALF_SPHERE, MAT.clay);
    oven.scale.setScalar(1.0);
    oven.position.set(0.6, 0.25, 1.0);
    g.add(oven);
    box(g, [0.6, 0.4, 0.1], MAT.magma, [0.6, 0.3, 1.98]);
    cyl(g, 0.2, 1.4, MAT.basalt, [-1.0, 1.65, -1.2]);
    box(g, [1.0, 0.3, 0.8], MAT.thatch, [-1.0, 0.25, 1.1]);
  },

  saltcanePlot(g, r) {
    // Rows of tall pale-green cane in drainage beds.
    box(g, [5.8, 0.2, 5.8], MAT.basalt);
    for (const x of [-1.9, -0.6, 0.7, 2.0]) {
      box(g, [1.0, 0.25, 5.2], MAT.rust, [x, 0.2, 0]);
      for (let i = 0; i < 6; i++) {
        const h = 1.4 + r() * 0.8;
        const stalk = box(g, [0.12, h, 0.12], MAT.leaf, [0, 0, 0]);
        const pivot = new THREE.Group();
        pivot.position.set(x + (r() - 0.5) * 0.5, 0.45, -2.2 + i * 0.88);
        stalk.position.set(0, h / 2, 0);
        pivot.add(stalk);
        pivot.userData = { sway: 0.1, phase: r() * 6.28 };
        g.add(pivot);
      }
    }
  },

  distillery(g) {
    // A copper still and a barrel stack beside a stone shed.
    box(g, [3.8, 0.25, 3.8], MAT.basalt);
    box(g, [2.2, 1.6, 2.0], MAT.clay, [-0.7, 0.25, -0.8]);
    cyl(g, 0.7, 1.4, MAT.copper, [0.9, 0.25, 0.6]);
    const cap = new THREE.Mesh(HALF_SPHERE, MAT.copper);
    cap.scale.setScalar(0.7);
    cap.position.set(0.9, 1.65, 0.6);
    g.add(cap);
    cyl(g, 0.08, 1.2, MAT.copper, [0.9, 2.3, 0.6]);
    for (const [x, y] of [[-1.3, 0.25], [-0.6, 0.25], [-0.95, 0.85]]) {
      const barrel = cyl(g, 0.3, 0.6, MAT.rust, [x, y, 1.3]);
      barrel.rotation.x = Math.PI / 2;
      barrel.position.y = y + 0.3;
    }
  },

  gelPond(g) {
    // Tanks of cyan coolant gel with a cooling mist mast.
    box(g, [3.8, 0.2, 3.8], MAT.basalt);
    for (const [x, z] of [[-0.9, -0.9], [0.9, -0.9], [-0.9, 0.9], [0.9, 0.9]]) {
      cyl(g, 0.75, 0.6, MAT.white, [x, 0.2, z]);
      cyl(g, 0.66, 0.05, MAT.cyan, [x, 0.78, z]);
    }
    cyl(g, 0.1, 2.0, MAT.slate, [0, 0.2, 0]);
    const mist = new THREE.Mesh(SPHERE, MAT.steam);
    mist.scale.setScalar(0.5);
    mist.position.y = 2.5;
    mist.userData = { bob: 0.2, baseY: 2.5, phase: 0 };
    g.add(mist);
  },

  suitWorks(g) {
    // A workshop with suit mannequins behind a long window.
    box(g, [3.8, 0.25, 3.8], MAT.basalt);
    box(g, [3.2, 1.9, 2.6], MAT.clay, [0, 0.25, -0.4]);
    box(g, [2.6, 0.9, 0.06], MAT.window, [0, 0.6, 0.92]);
    for (const x of [-0.9, 0, 0.9]) {
      cyl(g, 0.18, 0.7, MAT.cyan, [x, 0.25, 1.4]);
      box(g, [0.28, 0.28, 0.28], MAT.offwhite, [x, 0.95, 1.4]);
    }
    box(g, [3.3, 0.15, 2.7], MAT.basalt, [0, 2.15, -0.4]);
    box(g, [0.6, 0.4, 0.6], MAT.cyan, [1.0, 2.3, -1.0]);
  },

  clinic(g) {
    // A low white-clay clinic with a red lantern cross.
    box(g, [3.8, 0.25, 3.8], MAT.basalt);
    box(g, [3.2, 1.5, 3.2], MAT.sand, [0, 0.25, 0]);
    box(g, [3.24, 0.25, 3.24], MAT.window, [0, 0.9, 0]);
    box(g, [1.0, 0.28, 0.1], MAT.beacon, [0, 2.15, 1.62]);
    box(g, [0.28, 1.0, 0.1], MAT.beacon, [0, 1.79, 1.62]);
    box(g, [1.4, 1.1, 0.08], MAT.sand, [0, 1.75, 1.58]);
    const dome = new THREE.Mesh(HALF_SPHERE, MAT.clay);
    dome.scale.setScalar(0.9);
    dome.position.set(-0.6, 1.75, -0.6);
    g.add(dome);
  },

  ventTap(g) {
    // A wellhead over the vent: a squat turbine house with a glowing magma core.
    box(g, [3.8, 0.25, 3.8], MAT.basalt);
    cyl(g, 1.0, 0.4, MAT.magma, [0, 0.25, 0]);
    cyl(g, 0.8, 2.4, MAT.slate, [0, 0.65, 0]);
    for (let i = 0; i < 3; i++) {
      const band = new THREE.Mesh(TORUS, MAT.magma);
      band.scale.setScalar(0.82);
      band.rotation.x = Math.PI / 2;
      band.position.y = 1.2 + i * 0.6;
      g.add(band);
    }
    for (const [x, z] of [[-1.3, 1.3], [1.3, -1.3]]) cyl(g, 0.22, 3.2, MAT.basalt, [x, 0.25, z]);
    const steam = new THREE.Mesh(SPHERE, MAT.steam);
    steam.scale.setScalar(0.8);
    steam.position.set(1.3, 4.1, -1.3);
    steam.userData = { bob: 0.3, baseY: 4.1, phase: 1 };
    g.add(steam);
  },

  sifter(g) {
    // A shaker deck over a violet mineral pit, with a spinning drum.
    box(g, [3.8, 0.25, 3.8], MAT.basalt);
    const pile = new THREE.Mesh(CONE, MAT.violet);
    pile.scale.set(0.9, 0.7, 0.9);
    pile.position.set(-0.9, 0.6, 0.9);
    g.add(pile);
    for (const x of [-0.2, 1.5]) box(g, [0.2, 1.6, 0.2], MAT.hazard, [x, 0.25, -0.9]);
    box(g, [2.0, 0.2, 1.4], MAT.slate, [0.65, 1.85, -0.9]);
    const drum = new THREE.Group();
    const d = cyl(drum, 0.5, 1.6, MAT.alloy, [0, -0.8, 0]);
    d.rotation.z = 0;
    drum.rotation.z = Math.PI / 2;
    drum.position.set(0.65, 2.6, -0.9);
    drum.userData = { spin: ['x', 2] };
    g.add(drum);
    box(g, [0.18, 0.18, 0.18], MAT.beacon, [1.5, 1.95, -0.9]);
  },

  coffeeFarm(g, r) {
    // Stepped terraces of dark-green coffee shrubs with red cherries.
    box(g, [5.8, 0.2, 5.8], MAT.basalt);
    for (let t = 0; t < 3; t++) {
      const z = -1.9 + t * 1.9;
      box(g, [5.4, 0.3 + t * 0.35, 1.7], MAT.rust, [0, 0.2, z]);
      for (let i = 0; i < 5; i++) {
        const bush = new THREE.Mesh(SPHERE, MAT.kelp);
        bush.scale.set(0.45, 0.4, 0.45);
        bush.position.set(-2.1 + i * 1.05 + (r() - 0.5) * 0.2, 0.9 + t * 0.35, z);
        g.add(bush);
        box(g, [0.12, 0.12, 0.12], MAT.beacon, [bush.position.x + 0.2, 1.05 + t * 0.35, z + 0.3]);
      }
    }
  },

  roastery(g) {
    // A brick roast house with a rotating drum roaster and a tall chimney.
    box(g, [3.8, 0.25, 3.8], MAT.basalt);
    box(g, [2.4, 1.6, 2.4], MAT.clay, [-0.5, 0.25, -0.5]);
    cyl(g, 0.28, 3.6, MAT.basalt, [-1.3, 0.25, -1.3]);
    const roaster = new THREE.Group();
    const drum = cyl(roaster, 0.5, 1.2, MAT.copper, [0, -0.6, 0]);
    drum.rotation.set(0, 0, 0);
    roaster.rotation.z = Math.PI / 2;
    const spin = new THREE.Group();
    spin.add(roaster);
    spin.position.set(1.0, 0.95, 1.1);
    spin.userData = { spin: ['x', 1.5] };
    g.add(spin);
    box(g, [0.5, 0.3, 0.5], MAT.magma, [1.0, 0.25, 1.1]);
    for (let i = 0; i < 3; i++) box(g, [0.45, 0.35, 0.45], MAT.thatch, [-1.2 + i * 0.5, 0.25, 1.3]);
  },

  // --- Stage 5: the living sea -------------------------------------------------------

  kelpForest(g, r) {
    // A railed pool open to the sea, full of tall swaying kelp.
    box(g, [3.8, 0.15, 3.8], MAT.dark);
    box(g, [3.5, 0.3, 3.5], MAT.pool, [0, 0.15, 0]);
    for (let i = 0; i < 14; i++) {
      const h = 1.6 + r() * 1.8;
      const pivot = new THREE.Group();
      const blade = box(pivot, [0.18, h, 0.06], i % 3 ? MAT.kelp : MAT.leaf, [0, 0, 0]);
      blade.position.y = h / 2;
      pivot.position.set((r() - 0.5) * 3, 0.3, (r() - 0.5) * 3);
      pivot.rotation.y = r() * Math.PI;
      pivot.userData = { sway: 0.18, phase: r() * 6.28 };
      g.add(pivot);
    }
    for (const [x, z] of [[-1.75, -1.75], [1.75, -1.75], [-1.75, 1.75], [1.75, 1.75]]) cyl(g, 0.08, 0.7, MAT.slate, [x, 0.15, z]);
  },

  stormWall(g) {
    // A tall field mast: a lattice tower with glowing shield rings.
    box(g, [1.7, 0.3, 1.7], MAT.dark);
    cyl(g, 0.55, 0.5, MAT.slate, [0, 0.3, 0]);
    cyl(g, 0.16, 5.2, MAT.alloy, [0, 0.8, 0]);
    for (const [x, z] of [[-0.45, -0.45], [0.45, -0.45], [-0.45, 0.45], [0.45, 0.45]]) {
      const strut = cyl(g, 0.05, 3.2, MAT.slate, [x * 0.6, 0.8, z * 0.6]);
      strut.rotation.set(z * 0.18, 0, -x * 0.18);
    }
    for (let i = 0; i < 3; i++) {
      const ring = new THREE.Mesh(TORUS, MAT.shield);
      ring.scale.setScalar(0.45 + i * 0.12);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 3.2 + i * 0.9;
      ring.userData = { bob: 0.12, baseY: ring.position.y, phase: i * 1.3 };
      g.add(ring);
    }
    const tip = new THREE.Mesh(SPHERE, MAT.shield);
    tip.scale.setScalar(0.28);
    tip.position.y = 6.15;
    g.add(tip);
  },

  reefRestorer(g, r) {
    // A dive deck with coral frames lowered on cables and a bubbling pump.
    box(g, [3.8, 0.25, 3.8], MAT.dark);
    box(g, [2.2, 1.1, 1.4], MAT.offwhite, [-0.7, 0.25, -1.1]);
    box(g, [2.24, 0.2, 1.44], MAT.coral, [-0.7, 1.0, -1.1]);
    box(g, [0.2, 2.6, 0.2], MAT.hazard, [1.3, 0.25, -1.3]);
    box(g, [0.2, 0.2, 2.2], MAT.hazard, [1.3, 2.75, -0.3]);
    cyl(g, 0.03, 1.6, MAT.dark, [1.3, 1.15, 0.7]);
    // Coral frames on the deck, ready to drop.
    for (let i = 0; i < 3; i++) {
      const x = -1.3 + i * 0.9;
      box(g, [0.7, 0.5, 0.7], MAT.slate, [x, 0.25, 1.1]);
      const c = new THREE.Mesh(SPHERE, [MAT.coral, MAT.pink, MAT.violet][i]);
      c.scale.set(0.3, 0.25 + r() * 0.1, 0.3);
      c.position.set(x, 0.95, 1.1);
      g.add(c);
    }
    const bubbles = new THREE.Mesh(SPHERE, MAT.steam);
    bubbles.scale.setScalar(0.35);
    bubbles.position.set(1.3, 0.6, 0.7);
    bubbles.userData = { bob: 0.25, baseY: 0.6, phase: 0 };
    g.add(bubbles);
  },

  filtration(g) {
    // Settling tanks of clean blue water, a pump house and outflow pipes.
    box(g, [3.8, 0.25, 3.8], MAT.dark);
    for (const [x, z] of [[-0.9, -0.9], [0.9, -0.9], [-0.9, 0.9]]) {
      cyl(g, 0.8, 0.9, MAT.white, [x, 0.25, z]);
      cyl(g, 0.7, 0.05, MAT.cyan, [x, 1.13, z]);
      const rotor = new THREE.Group();
      box(rotor, [1.3, 0.05, 0.1], MAT.slate);
      rotor.position.set(x, 1.22, z);
      rotor.userData = { spin: ['y', 0.8] };
      g.add(rotor);
    }
    box(g, [1.3, 1.6, 1.3], MAT.offwhite, [0.95, 0.25, 0.95]);
    box(g, [1.34, 0.18, 1.34], MAT.cyan, [0.95, 1.3, 0.95]);
    const pipe = cyl(g, 0.14, 3.2, MAT.alloy, [0, 0.45, 1.8]);
    pipe.rotation.z = Math.PI / 2;
    pipe.position.set(-1.6, 0.45, 1.75);
  },

  ship(g) {
    // Freighter: hull, bridge at the stern and three container bays (tinted by cargo).
    box(g, [2.2, 1.0, 8.0], MAT.dark, [0, -0.6, 0]);
    box(g, [2.24, 0.18, 8.04], MAT.hazard, [0, 0.2, 0]);
    const bow = new THREE.Mesh(CONE, MAT.dark);
    bow.scale.set(1.1, 1.6, 0.55);
    bow.rotation.x = Math.PI / 2;
    bow.position.set(0, -0.1, 4.6);
    g.add(bow);
    box(g, [2.0, 1.6, 1.4], MAT.white, [0, 0.38, -3.1]);
    box(g, [2.04, 0.3, 1.0], MAT.window, [0, 1.35, -2.9]);
    cyl(g, 0.15, 0.9, MAT.slate, [0.5, 1.98, -3.4]);
    box(g, [0.15, 0.15, 0.15], MAT.beacon, [0, 2.2, -3.2]);
    // Container bays are added by the ship renderer so they can show the cargo colour.
  },
};

/**
 * Build a fresh model. Buildings come from the new model kit (src/models) at
 * their upgrade stage; the few props still drawn here (ships) use BUILDERS.
 * `seed` keeps random variants stable for a given tile.
 */
export function createModel(type: string, seed = 1, level = 1): THREE.Group {
  if (MODELS[type]) return createBuilding(type, seed, level);
  const g = new THREE.Group();
  BUILDERS[type](g, rng(seed));
  mergeStatic(g);
  g.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      o.castShadow = o.material !== MAT.dome;
      o.receiveShadow = true;
    }
  });
  return g;
}

const isAnimated = (o: THREE.Object3D) => !!(o.userData.spin || o.userData.bob || o.userData.sway);

/**
 * Merge every non-animated mesh that shares a material into one mesh.
 * A building made of 30 boxes then costs a handful of draw calls instead of 30.
 */
function mergeStatic(g: THREE.Group) {
  g.updateMatrixWorld(true);
  const byMat = new Map<THREE.Material, { geos: THREE.BufferGeometry[]; order: number; meshes: THREE.Mesh[] }>();
  const visit = (o: THREE.Object3D) => {
    if (isAnimated(o)) return; // leave moving parts and their children alone
    if (o instanceof THREE.Mesh && !Array.isArray(o.material)) {
      let e = byMat.get(o.material);
      if (!e) byMat.set(o.material, (e = { geos: [], order: 0, meshes: [] }));
      const geo = o.geometry.clone().applyMatrix4(o.matrixWorld);
      // Keep only the attributes every primitive shares, so they merge.
      for (const name of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv'].includes(name)) geo.deleteAttribute(name);
      e.geos.push(geo.index ? geo : geo.setIndex([...Array(geo.attributes.position.count).keys()]));
      e.order = Math.max(e.order, o.renderOrder);
      e.meshes.push(o);
    }
    for (const c of [...o.children]) visit(c);
  };
  for (const c of [...g.children]) visit(c);
  for (const [mat, e] of byMat) {
    if (e.meshes.length < 2) continue;
    const merged = mergeGeometries(e.geos, false);
    if (!merged) continue;
    for (const m of e.meshes) m.parent?.remove(m);
    const mesh = new THREE.Mesh(merged, mat);
    mesh.renderOrder = e.order;
    g.add(mesh);
  }
  // Drop now-empty helper groups.
  for (const c of [...g.children]) if (!(c instanceof THREE.Mesh) && c.children.length === 0 && !isAnimated(c)) g.remove(c);
}

// The new kit's animation handles every part type the old models used too.
export { animate, animatedParts } from '../models';
