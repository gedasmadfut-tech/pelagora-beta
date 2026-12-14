import * as THREE from 'three';
import { M, accent, type Kit } from './kit';
import {
  F, basin, canopy, capsule, conveyor, fins, halo, lightOf, line, mast, pad, plinth, portal, prism, pvSkin,
  ribbon, roundBasin, shell, stilts, taperPrism,
} from './future';
import type { ModelDef } from './types';

/**
 * The Shallows in the "pelagic future" style: white composite shells, ribbon
 * glazing, light lines in each building's accent, capsule tanks and halos.
 * Every model keeps its footprint (one cell = 2 units) and upgrade stages.
 */

const PAINT = [0x7fc8d8, 0xe6a88a, 0xa6c48a, 0xd9c27a, 0xb7a6e0, 0x8fb4e8];

/** Kelp fronds in a grid inside a rectangle. */
function kelpBed(k: Kit, w: number, d: number, at: [number, number, number], step = 0.45, h = 0.9) {
  for (let x = -w / 2 + step / 2; x < w / 2; x += step) {
    for (let z = -d / 2 + step / 2; z < d / 2; z += step) {
      if (k.r() < 0.25) continue;
      k.stalk([at[0] + x + (k.r() - 0.5) * 0.12, at[1], at[2] + z + (k.r() - 0.5) * 0.12], h * (0.7 + k.r() * 0.5), M.kelp, 0.07);
    }
  }
}

/** A small rotor (turbines, fans) on a spinner. */
function rotor(k: Kit, at: [number, number, number], axis: 'x' | 'y' | 'z', len: number, blades = 3, speed = 3) {
  const s = k.spinner(at, axis, speed);
  for (let i = 0; i < blades; i++) {
    const b = new THREE.Group();
    if (axis === 'y') b.rotation.y = (i * Math.PI * 2) / blades;
    else if (axis === 'z') b.rotation.z = (i * Math.PI * 2) / blades;
    else b.rotation.x = (i * Math.PI * 2) / blades;
    s.add(b);
    k.box(axis === 'y' ? [len, 0.02, 0.1] : axis === 'z' ? [0.08, len, 0.02] : [0.02, len, 0.08], F.shell, axis === 'y' ? [len / 2, 0, 0] : [0, 0, 0], b).position.y = axis === 'y' ? 0 : len / 2;
  }
  k.sphere(0.07, F.graphite, at);
  return s;
}

export const SHALLOWS_V2: Record<string, ModelDef> = {
  // --- Settlers ------------------------------------------------------------------------------------
  hub: {
    notes: ['An octagonal control tower with a drone pad on top', 'A ring of storage capsules and a second pad', 'A turning halo and a comms mast'],
    build(k, lv, acc) {
      const y = plinth(k, 5.8, 5.8, acc);
      prism(k, 8, 2.1, 0.6, F.shellCool, [0, y, 0]);
      prism(k, 8, 2.13, 0.04, lightOf(acc), [0, y + 0.42, 0]);
      const tH = 2.2 + lv * 0.35;
      prism(k, 8, 1.0, tH, F.shell, [0, y + 0.6, 0]);
      // Two framed window bands and eight full-height fins.
      for (let i = 0; i < 2; i++) {
        const by = y + 1.05 + i * (tH * 0.42);
        prism(k, 8, 1.015, 0.34, F.ribbon, [0, by, 0]);
        for (let j = 0; j < 16; j++) {
          const a = (j / 16) * Math.PI * 2;
          k.box([0.03, 0.34, 0.03], F.alu, [Math.sin(a) * 0.97, by, Math.cos(a) * 0.97]);
        }
        prism(k, 8, 1.03, 0.03, F.alu, [0, by - 0.03, 0]);
      }
      for (let j = 0; j < 8; j++) {
        const a = (j / 8) * Math.PI * 2;
        const fin = k.box([0.05, tH - 0.1, 0.16], F.shellCool, [Math.sin(a) * 1.0, y + 0.65, Math.cos(a) * 1.0]);
        fin.rotation.y = a;
      }
      const top = y + 0.6 + tH;
      prism(k, 8, 1.55, 0.14, F.carbon, [0, top, 0]);
      pad(k, 1.15, [0, top + 0.14, 0], acc);
      portal(k, [0, y + 0.6, 1.02], 's', acc, 0.6, 0.6);
      for (const [x, z] of [[-2.1, 2.1], [2.1, 2.1], [2.1, -2.1], [-2.1, -2.1]] as [number, number][]) pad(k, 0.45, [x, y, z], acc);
      if (lv >= 2) {
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2 + 0.3;
          if (Math.abs(Math.sin(a)) > 0.95) continue;
          capsule(k, 0.32, 0.5, [Math.cos(a) * 2.25, y, Math.sin(a) * 2.25], F.shell, lightOf(acc));
        }
        stilts(k, [[1.6, 0], [2.2, 0]], y + 0.6, 1.2, 0.05);
        pad(k, 0.6, [1.9, y + 1.8, 0], acc);
      }
      if (lv >= 3) {
        halo(k, 1.75, [0, top + 0.9, 0], acc, 0.5);
        mast(k, [-0.5, top + 0.22, -0.5], 1.4, acc);
      }
    },
  },
  pier: {
    notes: ['A composite deck with mooring posts and a harbour pod', 'A slim cargo crane and a cargo shed', 'A container gantry and a harbour beacon'],
    build(k, lv, acc) {
      k.box([3.7, 0.18, 5.7], F.deckF, [0, 0.12, 0]);
      k.box([3.74, 0.04, 5.74], F.shellCool, [0, 0.28, 0]);
      for (const x of [-1.7, 1.7]) for (let z = -2.6; z <= 2.7; z += 1.3) k.cyl(0.11, 0.5, F.graphite, [x, -0.2, z], 10);
      k.box([0.05, 0.03, 5.6], lightOf(acc), [1.82, 0.3, 0]);
      for (let z = -2.2; z <= 2.3; z += 1.5) k.cyl(0.09, 0.28, F.shell, [1.55, 0.3, z], 10);
      // Harbour pod: a rounded cabin on a short pedestal.
      k.cyl(0.25, 0.3, F.alu, [-1.0, 0.32, -2.0], 10);
      shell(k, [1.4, 0.9, 1.2], [-1.0, 0.62, -2.0], F.shell, 0.35);
      ribbon(k, 1.42, 1.22, [-1.0, 0.95, -2.0], 0.24);
      mast(k, [-1.3, 1.52, -2.0], 0.8, acc);
      if (lv >= 2) {
        // Slim crane: a white column and a long jib that turns.
        k.cyl(0.16, 2.0, F.shell, [0.7, 0.3, -0.6], 12);
        const jib = k.spinner([0.7, 2.35, -0.6], 'y', 0.25);
        k.box([2.4, 0.14, 0.14], F.shellCool, [0.7, 0, 0], jib);
        k.box([0.5, 0.3, 0.3], F.carbon, [-0.35, -0.08, 0], jib);
        k.cyl(0.01, 0.9, F.alu, [1.7, -0.9, 0], 4, jib);
        shell(k, [1.5, 0.9, 1.7], [-1.05, 0.3, 1.7], F.shellCool, 0.4);
        k.box([1.52, 0.04, 1.72], lightOf(acc), [-1.05, 0.95, 1.7]);
      }
      if (lv >= 3) {
        for (const z of [-0.8, 0.8]) for (const x of [-0.6, 1.6]) k.box([0.14, 2.7, 0.14], F.shell, [x, 0.3, z]);
        k.rbox([2.5, 0.2, 1.9], F.shellCool, [0.5, 3.0, 0], 0.06);
        k.box([0.5, 0.26, 0.5], F.ribbon, [1.1, 2.75, 0]);
        const pod = k.bobber([0.5, 2.3, 0], 0.15);
        k.box([1.1, 0.45, 0.5], accent(PAINT[0], 0.5), [0, 0, 0], pod);
        k.taper(0.12, 0.08, 1.6, F.shell, [1.4, 0.3, 2.5], 10);
        k.sphere(0.12, lightOf(acc), [1.4, 2.0, 2.5]);
      }
    },
  },
  housing: {
    notes: ['A rounded pod house with a terrace and planter', '', ''],
    build(k, _lv) {
      const paint = accent(PAINT[Math.floor(k.r() * PAINT.length)], 0.5);
      const y = plinth(k, 3.8, 3.8, paint, 0.14);
      const flip = k.r() > 0.5 ? 1 : -1;
      // Ground volume and a cantilevered upper pod.
      shell(k, [2.4, 1.0, 2.0], [-0.35 * flip, y, -0.4], F.shell, 0.3);
      ribbon(k, 2.42, 2.02, [-0.35 * flip, y + 0.45, -0.4], 0.3);
      portal(k, [0.5 * flip, y, 0.62], 's', paint, 0.42, 0.68);
      shell(k, [2.0, 0.85, 1.7], [-0.15 * flip, y + 1.0, -0.6], F.shellSand, 0.38);
      k.box([2.02, 0.12, 1.72], paint, [-0.15 * flip, y + 1.0, -0.6]);
      ribbon(k, 2.02, 1.72, [-0.15 * flip, y + 1.35, -0.6], 0.22, F.ribbonWarm);
      pvSkin(k, 1.4, 1.1, [-0.15 * flip, y + 1.85, -0.6]);
      // Terrace and garden.
      k.box([1.2, 0.06, 1.1], F.deckF, [1.1 * flip, y, 1.1]);
      k.rbox([0.9, 0.3, 0.35], F.shellCool, [-1.1 * flip, y, 1.4], 0.1);
      for (let i = 0; i < 3; i++) k.blob(0.18, M.leaf, [-1.4 * flip + i * 0.3 * flip, y + 0.4, 1.4]);
      k.tree([1.45 * flip, y, -1.45], 0.7);
    },
  },
  housing2: {
    notes: ['', 'Three staggered composite floors with balconies and a light fin', ''],
    build(k, _lv, acc) {
      const y = plinth(k, 3.8, 3.8, acc, 0.14);
      const flip = k.r() > 0.5 ? 1 : -1;
      for (let f = 0; f < 3; f++) {
        const off = (f % 2 === 0 ? -0.2 : 0.2) * flip;
        shell(k, [2.6, 0.82, 2.4], [off, y + f * 0.86, -0.1], F.shell, 0.22);
        ribbon(k, 2.62, 2.42, [off, y + f * 0.86 + 0.32, -0.1], 0.3);
        k.box([2.2, 0.06, 0.5], F.shellCool, [off, y + f * 0.86 + 0.02, 1.25]);
        k.box([2.2, 0.26, 0.03], M.dome, [off, y + f * 0.86 + 0.08, 1.48]).renderOrder = 2;
      }
      const top = y + 2.58;
      k.box([0.12, 2.9, 0.3], F.carbon, [1.38 * flip, y, -0.1]);
      k.box([0.04, 2.6, 0.04], lightOf(acc), [1.45 * flip, y + 0.15, 0.05]);
      pvSkin(k, 1.8, 1.6, [-0.2 * flip, top, -0.2]);
      k.planter([0.6 * flip, top, 0.8], 0.8, 0.4, F.shellCool);
      portal(k, [-0.6 * flip, y, 1.12], 's', acc, 0.45, 0.62);
    },
  },
  housing3: {
    notes: ['', '', 'A round tower of glass floors wrapped in offset balcony rings'],
    build(k, _lv, acc) {
      const y = plinth(k, 3.8, 3.8, acc, 0.14);
      k.cyl(1.0, 4.2, F.ribbon, [0, y, 0], 24);
      for (let f = 0; f < 6; f++) {
        const ring = k.cyl(1.35, 0.1, F.shell, [Math.sin(f * 1.3) * 0.12, y + 0.55 + f * 0.68, Math.cos(f * 1.3) * 0.12], 28);
        ring.scale.z = 1.3 * (f % 2 ? 0.9 : 1.05);
      }
      k.cyl(0.32, 4.6, F.shell, [0.95, y, -0.3], 14);
      k.cyl(1.05, 0.2, F.shellCool, [0, y + 4.2, 0], 24);
      k.ring(1.06, 0.025, lightOf(acc), [0, y + 4.35, 0]);
      for (let i = 0; i < 4; i++) k.blob(0.22, M.leaf, [Math.cos(i * 1.6) * 0.6, y + 4.55, Math.sin(i * 1.6) * 0.6]);
      portal(k, [0, y, 1.01], 's', acc, 0.5, 0.5);
    },
  },
  housing4: {
    notes: ['', '', 'A tapering spire of stacked rings with a sky garden and a halo'],
    build(k, _lv, acc) {
      const y = plinth(k, 3.8, 3.8, acc, 0.14);
      let r = 1.35, yy = y;
      for (let i = 0; i < 7; i++) {
        const h = 0.7;
        taperPrism(k, 12, r, r * 0.92, h * 0.7, F.shell, [0, yy, 0]);
        prism(k, 12, r * 0.88, h * 0.3, F.ribbon, [0, yy + h * 0.7, 0]);
        yy += h;
        r *= 0.88;
        if (i === 3) {
          k.cyl(r + 0.25, 0.08, F.shellCool, [0, yy, 0], 24);
          for (let j = 0; j < 6; j++) k.blob(0.2, M.leafLight, [Math.cos(j) * (r + 0.05), yy + 0.2, Math.sin(j) * (r + 0.05)]);
        }
      }
      k.taper(0.2, 0.02, 1.2, F.alu, [0, yy, 0], 8);
      halo(k, 0.75, [0, yy + 0.5, 0], acc, 0.45);
      for (const s of [-1, 1]) k.box([0.08, yy - y - 0.4, 0.3], F.carbon, [s * 1.25, y, 0]);
    },
  },
  commons: {
    notes: ['A shell-domed hall with a glass oculus, plaza and flag mast', '', ''],
    build(k, _lv, acc) {
      const y = plinth(k, 5.8, 5.8, acc);
      k.cyl(2.3, 0.7, F.shellCool, [0, y, -0.2], 36);
      k.cyl(2.32, 0.28, F.ribbon, [0, y + 0.25, -0.2], 36);
      canopy(k, 2.4, [0, y + 0.7, -0.2], F.shell, 0.45);
      k.cyl(0.55, 0.12, F.ribbon, [0, y + 1.72, -0.2], 20);
      k.ring(0.6, 0.03, lightOf(acc), [0, y + 1.84, -0.2]);
      // Entrance arch.
      k.rbox([1.4, 1.05, 0.5], F.shell, [0, y, 2.0], 0.2);
      portal(k, [0, y, 2.26], 's', acc, 0.8, 0.75);
      for (const x of [-2.4, 2.4]) {
        k.taper(0.06, 0.03, 2.2, F.alu, [x, y, 2.4], 8);
        k.box([0.03, 0.5, 0.6], acc, [x, y + 1.6, 2.68]);
      }
      for (const x of [-1.6, 1.6]) k.tree([x, y, 2.5], 0.7);
    },
  },
  desal: {
    notes: ['Two capsule tanks feeding a membrane block', '', 'Taller tanks, a third tank and a cooling fin wall'],
    build(k, lv, acc) {
      const y = plinth(k, 3.8, 3.8, acc);
      const h = lv >= 3 ? 1.7 : 1.1;
      capsule(k, 0.55, h, [-0.95, y, -0.8], F.shell, lightOf(acc));
      capsule(k, 0.55, h, [0.4, y, -0.8], F.shell, lightOf(acc));
      shell(k, [3.0, 0.75, 1.1], [-0.2, y, 0.95], F.shellCool, 0.15);
      for (let i = 0; i < 6; i++) k.box([0.32, 0.02, 0.9], lightOf(acc), [-1.35 + i * 0.46, y + 0.76, 0.95]);
      k.pipeRun([[-0.95, y + 0.4, -0.25], [-0.95, y + 0.4, 0.4]], 0.07, F.alu);
      k.pipeRun([[0.4, y + 0.4, -0.25], [0.4, y + 0.4, 0.4]], 0.07, F.alu);
      k.pipeRun([[1.45, y + 0.3, 0.95], [1.75, y + 0.3, 0.95], [1.75, y - 0.2, 0.95]], 0.08, F.alu);
      if (lv >= 3) {
        capsule(k, 0.45, 1.3, [1.45, y, -0.9], F.shell, lightOf(acc));
        fins(k, 3.0, [-0.2, y + 0.75, 1.5], 0.5, 9, 's');
      }
    },
  },
  kelp: {
    notes: ['Kelp rows in a seawater basin, tended from a pod on stilts', '', ''],
    build(k, _lv, acc) {
      const y = plinth(k, 5.8, 5.8, acc, 0.12);
      basin(k, 5.4, 4.0, [0, y, 0.6]);
      kelpBed(k, 5.0, 3.6, [0, y + 0.13, 0.6], 0.5, 0.85);
      for (let z = -1.0; z <= 2.2; z += 0.8) k.box([5.2, 0.04, 0.04], F.alu, [0, y + 0.16, z]);
      stilts(k, [[-1.8, -2.2], [-0.8, -2.2], [-1.8, -1.6], [-0.8, -1.6]], y, 0.7);
      shell(k, [1.4, 0.7, 0.9], [-1.3, y + 0.7, -1.9], F.shell, 0.3);
      ribbon(k, 1.42, 0.92, [-1.3, y + 0.95, -1.9], 0.2);
      k.rbox([1.6, 0.4, 0.8], F.shellCool, [1.6, y, -2.2], 0.1);
      for (let i = 0; i < 3; i++) k.box([0.4, 0.25, 0.4], accent(0x5d7d2c, 0.8), [1.1 + i * 0.5, y + 0.4, -2.2]);
    },
  },
  press: {
    notes: ['A compact press hall under a big glass piston', '', ''],
    build(k, _lv, acc) {
      const y = plinth(k, 3.8, 3.8, acc);
      shell(k, [2.8, 1.1, 2.0], [0, y, 0.6], F.shell, 0.2);
      ribbon(k, 2.82, 2.02, [0, y + 0.5, 0.6], 0.26);
      k.cyl(0.62, 1.4, F.ribbon, [-0.4, y + 1.1, 0.4], 20);
      k.cyl(0.66, 0.12, F.shellCool, [-0.4, y + 2.5, 0.4], 20);
      const piston = k.bobber([-0.4, y + 2.62, 0.4], 0.12);
      k.cyl(0.18, 0.7, F.alu, [0, 0, 0], 12, piston);
      // Hopper.
      k.taper(0.15, 0.55, 0.7, F.shellCool, [0.9, y + 1.1, 0.5], 8);
      conveyor(k, [1.2, -1.4], [0.6, -0.2], y + 0.3, acc);
      k.rbox([0.8, 0.45, 0.8], accent(0xf2c46b, 0.6), [1.2, y, -1.4], 0.08);
      portal(k, [0.7, y, 1.61], 's', acc, 0.5, 0.75);
    },
  },
  teaDryer: {
    notes: ['Drying racks under a tilted solar canopy, with a warm drum', '', ''],
    build(k, _lv, acc) {
      const y = plinth(k, 3.8, 3.8, acc);
      for (const [x, z] of [[-1.5, -1.3], [1.5, -1.3], [-1.5, 1.3], [1.5, 1.3]] as [number, number][]) k.cyl(0.06, 1.6, F.alu, [x, y, z], 8);
      const roof = new THREE.Group();
      roof.position.set(0, y + 1.75, 0);
      roof.rotation.x = 0.18;
      k.g.add(roof);
      k.box([3.4, 0.08, 3.0], F.shell, [0, 0, 0], roof);
      k.box([3.1, 0.04, 2.7], F.pv, [0, 0.08, 0], roof);
      for (let i = 0; i < 4; i++) {
        k.box([2.6, 0.05, 0.5], F.alu, [0, y + 0.35 + i * 0.3, -0.6]);
        k.box([2.4, 0.04, 0.42], M.leafLight, [0, y + 0.4 + i * 0.3, -0.6]);
      }
      k.cyl(0.5, 1.0, F.copperF, [0.9, y, 0.9], 18).rotation.z = Math.PI / 2;
      k.chimney([1.4, y, 1.4], 1.0, 0.1, 'steam', F.shell);
      line(k, 3.4, 0.05, [0, y + 1.6, 1.3], acc);
    },
  },
  dredge: {
    notes: ['A salvage barge with a bucket wheel and a scrap bunker', '', ''],
    build(k, _lv, acc) {
      const y = plinth(k, 3.8, 3.8, acc);
      basin(k, 3.4, 1.6, [0, y, 1.0], F.seaDeep);
      // Bucket wheel over the water.
      const wheel = k.spinner([0.4, y + 0.9, 1.0], 'x', 1.2);
      k.mesh(new THREE.TorusGeometry(0.7, 0.06, 6, 20), F.shell, wheel).rotation.y = Math.PI / 2;
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        k.box([0.18, 0.16, 0.16], F.graphite, [0, Math.sin(a) * 0.7, Math.cos(a) * 0.7], wheel);
      }
      for (const x of [-0.1, 0.9]) k.box([0.1, 1.0, 0.1], F.shellCool, [x, y, 1.0]);
      shell(k, [2.0, 0.9, 1.4], [-0.7, y, -0.9], F.shell, 0.2);
      ribbon(k, 2.02, 1.42, [-0.7, y + 0.4, -0.9], 0.24);
      k.rbox([1.0, 0.5, 1.0], F.graphite, [1.2, y, -1.0], 0.06);
      for (let i = 0; i < 4; i++) k.box([0.2 + k.r() * 0.2, 0.15, 0.25], M.rust, [1.0 + k.r() * 0.4, y + 0.5, -1.2 + k.r() * 0.4]);
      conveyor(k, [0.4, 0.5], [1.2, -0.7], y + 0.6, acc);
    },
  },
  kelpForest: {
    notes: ['An octagonal kelp pool with a mist tower', '', ''],
    build(k, _lv, acc) {
      const y = plinth(k, 3.8, 3.8, acc, 0.12);
      prism(k, 8, 1.75, 0.1, F.shellCool, [0, y, 0]);
      prism(k, 8, 1.62, 0.07, F.sea, [0, y + 0.06, 0]);
      for (let i = 0; i < 16; i++) {
        const a = k.r() * Math.PI * 2, r = 0.5 + k.r() * 1.0;
        k.stalk([Math.cos(a) * r, y + 0.13, Math.sin(a) * r], 0.9 + k.r() * 0.7, M.kelp, 0.08);
      }
      k.cyl(0.14, 1.6, F.shell, [0, y, 0], 12);
      k.ring(0.18, 0.025, lightOf(acc), [0, y + 1.3, 0]);
      k.plume([0, y + 1.8, 0], M.steam, 0.35);
    },
  },

  // --- Operators -----------------------------------------------------------------------------------
  fishPen: {
    notes: ['', 'Round net pens in seawater, fed from a white tower', ''],
    build(k, _lv, acc) {
      const y = plinth(k, 3.8, 3.8, acc, 0.12);
      basin(k, 3.6, 3.6, [0, y, 0], F.seaDeep);
      for (const [x, z] of [[-0.85, -0.85], [0.85, -0.85], [-0.85, 0.85], [0.85, 0.85]] as [number, number][]) {
        k.ring(0.72, 0.06, F.shell, [x, y + 0.16, z]);
        k.hemi(0.68, M.dome, [x, y + 0.16, z], 0.35).renderOrder = 2;
      }
      k.cyl(0.18, 1.5, F.shell, [0, y, 0], 12);
      k.cyl(0.32, 0.3, F.shellCool, [0, y + 1.5, 0], 12);
      k.ring(0.33, 0.025, lightOf(acc), [0, y + 1.6, 0]);
      rotor(k, [0, y + 1.85, 0], 'y', 0.4, 3, 1.5);
    },
  },
  fillet: {
    notes: ['', 'A vaulted processing hall with a cold-store pod', 'A second line and a rooftop chiller'],
    build(k, lv, acc) {
      const y = plinth(k, 3.8, 3.8, acc);
      const vault = k.mesh(new THREE.CylinderGeometry(1.0, 1.0, 2.8, 20, 1, false, 0, Math.PI), F.shell);
      vault.rotation.set(0, 0, Math.PI / 2);
      vault.position.set(0, y + 0.5, -0.5);
      k.box([2.8, 0.5, 2.0], F.shellCool, [0, y, -0.5]);
      ribbon(k, 2.82, 2.02, [0, y + 0.15, -0.5], 0.22);
      for (let i = 0; i < 5; i++) k.box([0.04, 0.04, 2.02], lightOf(acc), [-1.1 + i * 0.55, y + 1.48, -0.5]);
      capsule(k, 0.45, 0.6, [1.1, y, 1.2], F.shellCool, accent(0x7fd9ff, 0.4));
      conveyor(k, [-1.4, 1.3], [0.4, 1.3], y + 0.35, acc);
      if (lv >= 3) {
        conveyor(k, [-1.4, 0.9], [0.4, 0.9], y + 0.35, acc);
        k.fan([-0.6, y + 1.5, -0.5], 0.6);
      }
    },
  },
  algaePond: {
    notes: ['', 'Glowing algae tubes in racks beside a green pond', ''],
    build(k, _lv, acc) {
      const y = plinth(k, 3.8, 3.8, acc);
      basin(k, 3.4, 1.4, [0, y, 1.0], M.algae);
      for (let r = 0; r < 3; r++) {
        for (let t = 0; t < 4; t++) {
          const p = k.mesh(new THREE.CylinderGeometry(0.08, 0.08, 3.0, 10), M.algae);
          p.rotation.z = Math.PI / 2;
          p.position.set(0, y + 0.3 + t * 0.22, -1.3 + r * 0.55);
        }
        for (const x of [-1.5, 1.5]) k.box([0.06, 1.1, 0.12], F.alu, [x, y, -1.3 + r * 0.55]);
      }
      capsule(k, 0.3, 0.5, [1.5, y, 0.2], F.shell, lightOf(acc));
    },
  },
  fiberMill: {
    notes: ['', 'A long hall with turning fibre spools and a skylight ridge', ''],
    build(k, _lv, acc) {
      const y = plinth(k, 3.8, 3.8, acc);
      shell(k, [3.2, 1.1, 2.0], [0, y, -0.6], F.shell, 0.2);
      k.box([3.0, 0.2, 0.5], F.ribbon, [0, y + 1.1, -0.6]);
      ribbon(k, 3.22, 2.02, [0, y + 0.45, -0.6], 0.25);
      for (let i = 0; i < 3; i++) {
        const s = k.spinner([-1.0 + i * 1.0, y + 0.45, 1.1], 'x', 2 + i * 0.4);
        k.mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.6, 14), accent(0xb9d77a, 0.8), s).rotation.z = Math.PI / 2;
        for (const dx of [-0.34, 0.34]) k.box([0.04, 0.6, 0.12], F.alu, [-1.0 + i * 1.0 + dx, y, 1.1]);
      }
      line(k, 3.2, 2.0, [0, y + 0.95, -0.6], acc);
    },
  },
  tailor: {
    notes: ['', 'A boutique cube with a saw-tooth glass roof and a sign fin', ''],
    build(k, _lv, acc) {
      const y = plinth(k, 3.8, 3.8, acc);
      shell(k, [2.8, 1.3, 2.6], [0, y, -0.2], F.shell, 0.15);
      k.box([2.6, 0.9, 0.04], F.ribbonWarm, [0, y + 0.2, 1.11]);
      for (let i = 0; i < 4; i++) {
        const t = k.mesh(new THREE.CylinderGeometry(0.36, 0.36, 2.4, 3, 1), F.ribbon);
        t.rotation.set(-Math.PI / 2, 0, 0);
        t.position.set(-1.05 + i * 0.7, y + 1.48, -0.2);
      }
      k.box([0.1, 2.0, 0.6], acc, [1.45, y, 1.0]);
      k.box([0.12, 0.04, 0.62], lightOf(acc), [1.45, y + 1.6, 1.0]);
      for (const x of [-0.6, 0.4]) {
        k.cyl(0.04, 0.6, F.alu, [x, y, 0.9], 6);
        k.sphere([0.14, 0.2, 0.1], accent(0x8fa3ff, 0.6), [x, y + 0.65, 0.9]);
      }
    },
  },
  brewery: {
    notes: ['', 'Three copper capsule tanks beside a glazed brew hall', ''],
    build(k, _lv, acc) {
      const y = plinth(k, 3.8, 3.8, acc);
      shell(k, [3.0, 1.0, 1.4], [0, y, 1.0], F.shell, 0.2);
      ribbon(k, 3.02, 1.42, [0, y + 0.4, 1.0], 0.3, F.ribbonWarm);
      for (let i = 0; i < 3; i++) capsule(k, 0.42, 1.0 + i * 0.2, [-1.0 + i * 1.0, y, -0.8], F.copperF, lightOf(acc));
      k.pipeRun([[-1.0, y + 1.3, -0.8], [-1.0, y + 1.5, 0.2], [1.0, y + 1.5, 0.2], [1.0, y + 1.5, -0.8]], 0.05, F.alu);
      k.chimney([1.2, y + 1.0, 1.2], 0.7, 0.12, 'steam', F.shell);
    },
  },
  recycler: {
    notes: ['', 'An angular hall with an intake funnel, crusher and stack', 'A sorting line and a second stack'],
    build(k, lv, acc) {
      const y = plinth(k, 3.8, 3.8, acc);
      const hall = k.mesh(new THREE.CylinderGeometry(1.1, 1.5, 1.4, 4, 1), F.shellCool);
      hall.rotation.y = Math.PI / 4;
      hall.scale.set(1.2, 1, 0.9);
      hall.position.set(-0.3, y + 0.7, -0.3);
      k.box([2.2, 0.2, 0.04], F.ribbon, [-0.3, y + 0.8, 0.95]);
      k.taper(0.2, 0.7, 0.8, F.graphite, [1.3, y + 0.8, 1.0], 4);
      k.box([0.6, 0.8, 0.6], F.carbon, [1.3, y, 1.0]);
      conveyor(k, [1.3, 0.6], [0.4, -0.1], y + 0.9, acc);
      k.chimney([-1.2, y, -1.3], 2.4, 0.18, 'smoke', F.shell);
      if (lv >= 3) {
        conveyor(k, [-1.6, 1.4], [0.4, 1.4], y + 0.3, acc);
        k.chimney([-0.6, y, -1.4], 2.0, 0.14, 'steam', F.shell);
      }
    },
  },
  medBay: {
    notes: ['', 'A rounded white clinic with a red cross fin', 'A medevac pad and a recovery garden'],
    build(k, lv, acc) {
      const y = plinth(k, 3.8, 3.8, acc);
      shell(k, [3.0, 1.2, 2.2], [0, y, -0.4], F.shell, 0.45);
      ribbon(k, 3.02, 2.22, [0, y + 0.55, -0.4], 0.3);
      const red = accent(0xe04a55, 0.5);
      k.box([0.12, 1.5, 0.9], F.shell, [1.55, y, 0.6]);
      k.box([0.14, 0.5, 0.15], red, [1.55, y + 0.85, 0.6]);
      k.box([0.14, 0.15, 0.5], red, [1.55, y + 1.02, 0.6]);
      portal(k, [-0.4, y, 0.71], 's', acc, 0.7, 0.7);
      if (lv >= 3) {
        pad(k, 0.8, [0, y + 1.2, -0.4], acc);
        for (let i = 0; i < 3; i++) k.blob(0.2, M.leaf, [-1.4 + i * 0.4, y + 0.2, 1.4]);
      }
    },
  },
  stormWall: {
    notes: ['', 'A curved storm pylon with a shield fin and a charged coil', ''],
    build(k, _lv, acc) {
      const y = plinth(k, 1.8, 1.8, acc, 0.14);
      const fin = k.rbox([1.4, 2.2, 0.14], F.shell, [0, y, -0.35], 0.06);
      fin.rotation.x = -0.12;
      k.box([0.5, 2.3, 0.3], F.shellCool, [0, y, 0.25]);
      k.taper(0.06, 0.02, 0.8, F.alu, [0, y + 2.3, 0.25], 8);
      for (let i = 0; i < 3; i++) k.ring(0.22, 0.03, lightOf(acc), [0, y + 0.8 + i * 0.4, 0.25]);
    },
  },
  reefRestorer: {
    notes: ['', 'Coral beds around a pylon that pulses nutrients', ''],
    build(k, _lv, acc) {
      const y = plinth(k, 3.8, 3.8, acc, 0.12);
      roundBasin(k, 1.75, [0, y, 0]);
      const cols = [M.coral, M.coralPink, M.coralPurple];
      for (let i = 0; i < 14; i++) {
        const a = k.r() * Math.PI * 2, r = 0.6 + k.r() * 0.95;
        k.blob(0.15 + k.r() * 0.15, cols[i % 3], [Math.cos(a) * r, y + 0.2, Math.sin(a) * r], true);
      }
      k.cyl(0.16, 1.4, F.shell, [0, y, 0], 12);
      const ring = k.ring(0.32, 0.04, lightOf(acc), [0, y + 1.1, 0]);
      k.pulse(ring, 1.2);
      k.sphere(0.2, F.shellCool, [0, y + 1.5, 0]);
    },
  },
  solar: {
    notes: ['', 'Petal heliostats that track the sun', 'A storage capsule and a second petal ring'],
    build(k, lv, acc) {
      const y = plinth(k, 3.8, 3.8, acc);
      const flowers: [number, number][] = lv >= 3 ? [[-0.9, -0.9], [0.9, -0.9], [-0.9, 0.9], [0.9, 0.9]] : [[-0.9, -0.5], [0.9, -0.5], [0, 1.0]];
      for (const [x, z] of flowers) {
        k.cyl(0.07, 0.9, F.alu, [x, y, z], 8);
        const head = k.spinner([x, y + 0.95, z], 'y', 0.08);
        for (let p = 0; p < 6; p++) {
          const petal = new THREE.Group();
          petal.rotation.y = (p / 6) * Math.PI * 2;
          head.add(petal);
          const m = k.box([0.62, 0.03, 0.34], F.pv, [0.36, 0, 0], petal);
          m.rotation.z = 0.22;
        }
        k.sphere(0.1, F.shell, [x, y + 0.98, z]);
      }
      k.rbox([0.9, 0.35, 0.5], F.shellCool, [1.3, y, 1.5], 0.08);
      line(k, 0.9, 0.5, [1.3, y + 0.25, 1.5], acc);
      if (lv >= 3) capsule(k, 0.3, 0.5, [-1.4, y, 1.4], F.shell, lightOf(acc));
    },
  },
  tidal: {
    notes: ['', 'Two turbine pylons in a tidal channel', 'A third turbine and a control pod'],
    build(k, lv, acc) {
      const y = plinth(k, 3.8, 3.8, acc, 0.12);
      basin(k, 3.6, 2.2, [0, y, 0.4], F.seaDeep);
      const xs = lv >= 3 ? [-1.1, 0, 1.1] : [-0.7, 0.7];
      for (const x of xs) {
        k.box([0.2, 1.2, 0.2], F.shell, [x, y, 0.4]);
        rotor(k, [x, y + 0.75, 0.65], 'z', 0.55, 3, 2.4);
      }
      k.box([3.6, 0.14, 0.3], F.shellCool, [0, y + 1.2, 0.4]);
      line(k, 3.6, 0.3, [0, y + 1.33, 0.4], acc);
      if (lv >= 3) {
        shell(k, [1.4, 0.7, 0.8], [0, y, -1.3], F.shell, 0.25);
        ribbon(k, 1.42, 0.82, [0, y + 0.3, -1.3], 0.2);
      }
    },
  },

  // --- Specialists ---------------------------------------------------------------------------------
  silicaDredge: {
    notes: ['', '', 'Sand hoppers fed by a dredge arm and conveyor'],
    build(k, _lv, acc) {
      const y = plinth(k, 3.8, 3.8, acc);
      basin(k, 3.4, 1.3, [0, y, 1.1], F.seaDeep);
      for (const x of [-1.0, 0.0]) {
        k.taper(0.15, 0.5, 0.9, F.shellCool, [x, y + 0.8, -0.9], 12);
        stilts(k, [[x - 0.3, -1.2], [x + 0.3, -1.2], [x - 0.3, -0.6], [x + 0.3, -0.6]], y, 0.8, 0.04);
        k.cone(0.4, 0.3, accent(0xe6dcc0, 0.9), [x, y + 1.7, -0.9]);
      }
      const arm = k.spinner([1.2, y + 0.9, 0.3], 'y', 0.2);
      k.box([0.14, 0.14, 1.4], F.shell, [0, 0, 0.6], arm);
      k.cyl(0.18, 0.9, F.shell, [1.2, y, 0.3], 10);
      conveyor(k, [1.2, 0.0], [-0.5, -0.9], y + 1.0, acc);
    },
  },
  glassworks: {
    notes: ['', 'A glowing furnace cone, a glass curtain hall and sheet racks', 'A second furnace stack and a light line on the roof'],
    build(k, lv, acc) {
      const y = plinth(k, 5.8, 5.8, acc);
      shell(k, [4.2, 1.6, 2.4], [-0.4, y, -1.1], F.shell, 0.2);
      k.box([4.0, 1.2, 0.04], F.ribbon, [-0.4, y + 0.2, 0.11]);
      fins(k, 4.0, [-0.4, y, 0.2], 1.6, 9, 's');
      taperPrism(k, 8, 1.0, 0.45, 2.4, F.shellCool, [1.6, y, 1.4]);
      k.cyl(0.3, 0.3, M.magma, [1.6, y + 0.3, 2.3], 12).rotation.x = Math.PI / 2;
      k.chimney([1.6, y + 2.4, 1.4], 0.9, 0.18, 'steam', F.shell);
      if (lv >= 3) k.chimney([2.3, y, -1.8], 2.6, 0.16, 'steam', F.shell);
      for (let i = 0; i < 4; i++) {
        k.box([0.05, 0.9, 1.0], accent(0x7ff0ff, 0.05), [-2.2 + i * 0.35, y, 1.8]).renderOrder = 1;
      }
      if (lv >= 3) line(k, 4.2, 2.4, [-0.4, y + 1.45, -1.1], acc);
    },
  },
  bioReactor: {
    notes: ['', '', 'A glass reactor sphere on legs, with two feed capsules'],
    build(k, _lv, acc) {
      const y = plinth(k, 3.8, 3.8, acc);
      stilts(k, [[-0.6, -0.6], [0.6, -0.6], [-0.6, 0.6], [0.6, 0.6]], y, 0.9, 0.07);
      k.sphere(1.0, F.ribbon, [0, y + 1.8, 0]);
      k.ring(1.02, 0.05, F.shell, [0, y + 1.8, 0]);
      k.ring(1.02, 0.025, lightOf(acc), [0, y + 1.8, 0], 0);
      k.sphere(0.6, accent(0xd49be8, 0.3), [0, y + 1.7, 0]);
      capsule(k, 0.32, 0.7, [-1.4, y, 1.3], F.shell, lightOf(acc));
      capsule(k, 0.32, 0.7, [1.4, y, 1.3], F.shell, lightOf(acc));
      k.pipeRun([[-1.4, y + 1.3, 1.3], [-0.6, y + 1.7, 0.6]], 0.05, F.alu);
      k.pipeRun([[1.4, y + 1.3, 1.3], [0.6, y + 1.7, 0.6]], 0.05, F.alu);
    },
  },
  moulding: {
    notes: ['', '', 'A print hall with a moving gantry over a moulding bed'],
    build(k, _lv, acc) {
      const y = plinth(k, 3.8, 3.8, acc);
      shell(k, [3.2, 1.1, 1.3], [0, y, -1.1], F.shell, 0.2);
      ribbon(k, 3.22, 1.32, [0, y + 0.45, -1.1], 0.25);
      k.box([3.0, 0.15, 1.8], F.carbon, [0, y, 0.8]);
      for (const x of [-1.45, 1.45]) k.box([0.12, 1.1, 0.12], F.shellCool, [x, y, 0.8]);
      const g = k.bobber([0, y + 1.1, 0.8], 0.25);
      k.box([3.0, 0.14, 0.18], F.shell, [0, 0, 0], g);
      k.box([0.3, 0.3, 0.3], accent(0xff7fc8, 0.4), [0, -0.2, 0], g);
      for (let i = 0; i < 3; i++) k.rbox([0.4, 0.2, 0.4], accent(0xff7fc8, 0.5), [-0.9 + i * 0.9, y + 0.15, 0.8], 0.1);
    },
  },
  filtration: {
    notes: ['', 'Two filter terraces below a white tower', 'A third terrace and a taller tower'],
    build(k, lv, acc) {
      const y = plinth(k, 3.8, 3.8, acc);
      const n = lv >= 3 ? 3 : 2, th = lv >= 3 ? 2.6 : 2.0;
      for (let i = 0; i < n; i++) basin(k, 3.2 - i * 0.7, 1.0, [0.3 - i * 0.35, y + i * 0.3, 1.2 - i * 0.9], i === 0 ? F.sea : M.water);
      k.cyl(0.4, th, F.shell, [-1.3, y, -1.3], 16);
      k.ring(0.41, 0.025, lightOf(acc), [-1.3, y + th - 0.4, -1.3]);
      k.fan([-1.3, y + th, -1.3], 0.5);
    },
  },

  // --- Visionaries ---------------------------------------------------------------------------------
  waferPlant: {
    notes: ['', '', 'A sealed clean-room block with a wafer disc on its roof'],
    build(k, _lv, acc) {
      const y = plinth(k, 3.8, 3.8, acc);
      shell(k, [3.0, 1.4, 2.6], [0, y, -0.2], F.carbon, 0.15);
      fins(k, 2.8, [0, y + 0.1, 1.15], 1.2, 12, 's', F.shell, 0.1);
      const disc = k.spinner([0, y + 1.65, -0.2], 'y', 0.4);
      k.mesh(new THREE.CylinderGeometry(0.9, 0.9, 0.05, 32), accent(0xc9d2ff, 0.15), disc);
      k.cyl(0.2, 0.25, F.shell, [0, y + 1.4, -0.2], 10);
      line(k, 3.0, 2.6, [0, y + 1.3, -0.2], acc);
      for (const x of [-1.0, 1.0]) k.fan([x, y + 1.4, -1.0], 0.45);
    },
  },
  chipFab: {
    notes: ['', 'A dark monolith with circuit lines and a cooling tower', 'A second cooling tower and a solar roof'],
    build(k, lv, acc) {
      const y = plinth(k, 5.8, 5.8, acc);
      shell(k, [4.4, 2.0, 3.6], [-0.3, y, -0.3], F.carbon, 0.1);
      for (let i = 0; i < 5; i++) k.box([4.42, 0.03, 0.03], lightOf(acc), [-0.3, y + 0.3 + i * 0.35, 1.5]);
      for (let i = 0; i < 4; i++) k.box([0.03, 1.6, 0.03], lightOf(acc), [-2.0 + i * 1.1, y + 0.2, 1.5]);
      for (const z of lv >= 3 ? [-1.4, 0.0] : [-0.7]) {
        taperPrism(k, 12, 0.5, 0.38, 1.4, F.shell, [2.3, y, z]);
        k.plume([2.3, y + 1.6, z], M.steam, 0.5);
      }
      if (lv >= 3) pvSkin(k, 3.6, 2.8, [-0.3, y + 2.0, -0.3]);
      portal(k, [-0.3, y, 1.5], 's', acc, 1.0, 0.8);
    },
  },
  podAssembly: {
    notes: ['', '', 'An arched hangar with a hover pod drifting above its apron'],
    build(k, _lv, acc) {
      const y = plinth(k, 3.8, 3.8, acc);
      const arch = k.mesh(new THREE.CylinderGeometry(1.2, 1.2, 2.6, 24, 1, false, 0, Math.PI), F.shell);
      arch.rotation.set(Math.PI / 2, 0, Math.PI / 2);
      arch.rotation.order = 'YXZ';
      arch.rotation.set(0, 0, Math.PI / 2);
      arch.position.set(0, y, -0.6);
      k.box([2.62, 0.04, 2.42], F.carbon, [0, y, -0.6]);
      k.ring(1.21, 0.03, lightOf(acc), [-1.3, y, -0.6], 0).rotation.y = Math.PI / 2;
      pad(k, 0.7, [0, y, 1.2], acc);
      const pod = k.bobber([0, y + 0.9, 1.2], 0.12);
      k.sphere([0.55, 0.28, 0.35], F.shell, [0, 0, 0], pod);
      k.sphere([0.3, 0.16, 0.2], F.ribbon, [0.15, 0.12, 0], pod);
    },
  },
  transitHub: {
    notes: ['A glass station under a wing roof, with an elevated pod line', 'A second pod on the line', 'A halo over the station'],
    build(k, lv, acc) {
      const y = plinth(k, 5.8, 5.8, acc);
      shell(k, [3.6, 0.9, 2.2], [-0.4, y, 0.6], F.shellCool, 0.2);
      ribbon(k, 3.62, 2.22, [-0.4, y + 0.3, 0.6], 0.4);
      const wing = k.mesh(new THREE.CylinderGeometry(3.4, 3.4, 4.0, 30, 1, true, Math.PI / 2 - 0.5, 1.0), F.shell);
      wing.rotation.set(0, 0, Math.PI / 2);
      wing.position.set(-0.4, y - 2.0, 0.6);
      // Elevated track.
      for (const x of [-2.2, -0.4, 1.4]) k.box([0.18, 1.6, 0.18], F.shell, [x, y, -1.8]);
      k.box([5.4, 0.14, 0.5], F.shellCool, [-0.2, y + 1.6, -1.8]);
      k.box([5.4, 0.03, 0.06], lightOf(acc), [-0.2, y + 1.75, -1.6]);
      for (const px of lv >= 2 ? [0.6, -1.6] : [0.6]) {
        const pod = k.bobber([px, y + 1.95, -1.8], 0.04);
        k.rbox([1.3, 0.34, 0.42], F.shell, [0, -0.17, 0], 0.15, pod);
        k.box([1.0, 0.12, 0.44], F.ribbon, [0, -0.05, 0], pod);
      }
      portal(k, [-0.4, y, 1.71], 's', acc, 0.9, 0.75);
      if (lv >= 3) halo(k, 1.0, [-0.4, y + 2.4, 0.6], acc, 0.5);
    },
  },
};
