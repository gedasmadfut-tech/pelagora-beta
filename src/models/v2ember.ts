import * as THREE from 'three';
import { M, accent, type Kit } from './kit';
import { F, basin, capsule, conveyor, fins, halo, lightOf, line, mast, portal, prism, ribbon, roundBasin, shell, stilts, taperPrism } from './future';
import type { ModelDef } from './types';

/**
 * Ember Reach in the same future style, rooted in volcanic ground: basalt
 * plinths, sand-clay shells, copper, warm glazing and thin magma-lit lines.
 */

type Acc = THREE.MeshStandardMaterial;
const CLAY = [0xd59a72, 0xc4805a, 0xe0b48a, 0xb86d4b];

/** The basalt version of the plinth. */
function rock(k: Kit, w: number, d: number, acc: Acc, h = 0.22) {
  k.box([w, 0.06, d], F.basaltF, [0, 0, 0]);
  k.rbox([w - 0.1, h, d - 0.1], M.basaltLight, [0, 0.02, 0], 0.1);
  k.box([w - 0.06, 0.025, 0.03], lightOf(acc), [0, h * 0.55, d / 2 - 0.04]);
  return h + 0.02;
}

/** A clay dome hut body with a ring of fins. */
function domeHut(k: Kit, r: number, at: [number, number, number], mat: THREE.Material, acc: Acc) {
  k.cyl(r, 0.5, mat, at, 20);
  k.hemi(r, mat, [at[0], at[1] + 0.5, at[2]], 0.75);
  k.cyl(r + 0.01, 0.16, F.ribbonWarm, [at[0], at[1] + 0.28, at[2]], 20);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    k.box([0.05, 0.75, 0.14], F.copperF, [at[0] + Math.cos(a) * (r + 0.04), at[1], at[2] + Math.sin(a) * (r + 0.04)]).rotation.y = -a;
  }
  k.ring(r * 0.35, 0.025, lightOf(acc), [at[0], at[1] + 0.5 + r * 0.72, at[2]]);
}

export const EMBER_V2: Record<string, ModelDef> = {
  reefHut: {
    notes: ['A clay dome home ringed with copper fins, with a cook terrace', '', ''],
    build(k, _lv, acc) {
      const mat = accent(CLAY[Math.floor(k.r() * CLAY.length)], 0.8);
      const y = rock(k, 3.8, 3.8, acc, 0.16);
      domeHut(k, 1.05, [-0.4, y, -0.3], mat, acc);
      portal(k, [-0.4, y, 0.78], 's', acc, 0.4, 0.6);
      k.box([1.2, 0.06, 1.0], F.deckF, [1.0, y, 1.0]);
      k.cyl(0.18, 0.3, F.basaltF, [1.2, y, 1.1], 10);
      k.sphere(0.07, M.magma, [1.2, y + 0.33, 1.1]);
      k.tree([1.3, y, -1.3], 0.65);
    },
  },
  ventHouse: {
    notes: ['', 'A basalt lodge with copper heat fins and a warm vent chimney', ''],
    build(k, _lv, acc) {
      const y = rock(k, 3.8, 3.8, acc, 0.16);
      shell(k, [2.8, 1.0, 2.2], [0, y, -0.3], F.basaltF, 0.15);
      shell(k, [2.4, 0.8, 1.8], [-0.2, y + 1.0, -0.4], accent(0xd49a72, 0.75), 0.25);
      ribbon(k, 2.82, 2.22, [0, y + 0.4, -0.3], 0.26, F.ribbonWarm);
      ribbon(k, 2.42, 1.82, [-0.2, y + 1.3, -0.4], 0.2, F.ribbonWarm);
      fins(k, 2.2, [0, y, 0.85], 0.9, 7, 's', F.copperF, 0.1);
      k.chimney([1.0, y + 1.0, -1.0], 0.9, 0.14, 'steam', F.basaltF);
      k.ring(0.16, 0.025, M.magma, [1.0, y + 1.7, -1.0]);
      portal(k, [-0.6, y, 0.81], 's', acc, 0.45, 0.65);
    },
  },
  prayerSpire: {
    notes: ['A stepped basalt base under a slim lantern spire', '', 'A taller spire, a lantern halo and a crown of light'],
    build(k, lv, acc) {
      const y = rock(k, 3.8, 3.8, acc);
      prism(k, 8, 1.5, 0.3, M.basaltLight, [0, y, 0]);
      prism(k, 8, 1.1, 0.3, F.basaltF, [0, y + 0.3, 0]);
      const h = lv >= 3 ? 3.6 : 2.6;
      taperPrism(k, 8, 0.55, 0.18, h, F.shellSand, [0, y + 0.6, 0]);
      for (let i = 0; i < 3; i++) prism(k, 8, 0.5 - i * 0.1, 0.06, F.copperF, [0, y + 1.1 + i * (h / 3.4), 0]);
      k.sphere(0.2, M.lantern, [0, y + 0.6 + h + 0.15, 0]);
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + 0.4;
        k.cyl(0.05, 0.9, F.copperF, [Math.cos(a) * 1.4, y, Math.sin(a) * 1.4], 8);
        k.sphere(0.09, M.lantern, [Math.cos(a) * 1.4, y + 0.95, Math.sin(a) * 1.4]);
      }
      if (lv >= 3) halo(k, 0.8, [0, y + 0.6 + h * 0.75, 0], acc, 0.35);
    },
  },
  coralGarden: {
    notes: ['Terraced coral beds fed by a little copper pump', '', ''],
    build(k, _lv, acc) {
      const y = rock(k, 3.8, 3.8, acc, 0.14);
      const cols = [M.coral, M.coralPink, M.coralPurple];
      for (let t = 0; t < 2; t++) {
        basin(k, 3.4 - t * 1.2, 1.4 - t * 0.3, [0, y + t * 0.25, 0.7 - t * 1.4], F.sea);
        for (let i = 0; i < 8 - t * 3; i++) k.blob(0.14 + k.r() * 0.12, cols[(i + t) % 3], [(k.r() - 0.5) * (3.0 - t * 1.2), y + t * 0.25 + 0.2, 0.7 - t * 1.4 + (k.r() - 0.5) * 1.0], true);
      }
      k.cyl(0.18, 0.6, F.copperF, [1.4, y, -1.3], 10);
      k.pipeRun([[1.4, y + 0.5, -1.3], [1.4, y + 0.5, 0.2]], 0.04, F.copperF);
      k.ring(0.2, 0.02, lightOf(acc), [1.4, y + 0.6, -1.3]);
    },
  },
  bakery: {
    notes: ['A clay oven dome with a copper flue and a bread counter', '', ''],
    build(k, _lv, acc) {
      const y = rock(k, 3.8, 3.8, acc);
      k.hemi(1.1, accent(0xe9b07a, 0.85), [-0.4, y, -0.4], 0.8);
      k.cyl(0.35, 0.3, M.magma, [-0.4, y, 0.65], 14).rotation.x = Math.PI / 2;
      k.chimney([-0.4, y + 0.85, -0.6], 0.8, 0.13, 'smoke', F.copperF);
      shell(k, [1.6, 0.6, 0.6], [0.8, y, 1.1], F.shellSand, 0.15);
      k.box([1.62, 0.04, 0.62], lightOf(acc), [0.8, y + 0.6, 1.1]);
      const awn = k.box([1.8, 0.05, 0.6], accent(0xe9b07a, 0.7), [0.8, y + 0.95, 1.3]);
      awn.rotation.x = 0.2;
      for (let i = 0; i < 3; i++) k.sphere([0.12, 0.08, 0.18], accent(0xd49a5a, 0.8), [0.4 + i * 0.4, y + 0.66, 1.1]);
    },
  },
  saltcanePlot: {
    notes: ['Rows of saltcane along irrigation channels, with a pump mast', '', ''],
    build(k, _lv, acc) {
      const y = rock(k, 5.8, 5.8, acc, 0.12);
      for (let r = 0; r < 5; r++) {
        const z = -2.2 + r * 1.1;
        k.box([5.2, 0.08, 0.6], M.soil, [0, y, z]);
        k.box([5.2, 0.03, 0.08], F.sea, [0, y + 0.02, z + 0.42]);
        for (let x = -2.4; x <= 2.4; x += 0.4) k.stalk([x + (k.r() - 0.5) * 0.1, y + 0.08, z], 0.9 + k.r() * 0.5, accent(0xd6e08a, 0.8), 0.05);
      }
      mast(k, [2.6, y, -2.6], 1.6, acc);
      k.cyl(0.25, 0.5, F.copperF, [2.6, y, 2.6], 12);
    },
  },
  distillery: {
    notes: ['A copper pot still with a coil, beside a cask store', '', ''],
    build(k, _lv, acc) {
      const y = rock(k, 3.8, 3.8, acc);
      k.sphere(0.75, F.copperF, [-0.6, y + 0.75, -0.5]);
      k.taper(0.3, 0.12, 0.8, F.copperF, [-0.6, y + 1.35, -0.5], 14);
      k.pipeRun([[-0.6, y + 2.15, -0.5], [0.6, y + 1.8, -0.5], [0.6, y + 0.9, -0.5]], 0.05, F.copperF);
      for (let i = 0; i < 4; i++) k.ring(0.28, 0.04, F.copperF, [0.6, y + 0.95 + i * 0.18, -0.5]);
      shell(k, [3.0, 0.9, 1.2], [0, y, 1.1], F.shellSand, 0.2);
      ribbon(k, 3.02, 1.22, [0, y + 0.35, 1.1], 0.22, F.ribbonWarm);
      for (let i = 0; i < 3; i++) {
        const c = k.cyl(0.2, 0.45, M.wood, [1.3, y + 0.2, -1.4 + i * 0.45], 12);
        c.rotation.x = Math.PI / 2;
      }
      line(k, 3.0, 1.2, [0, y + 0.88, 1.1], acc);
    },
  },
  gelPond: {
    notes: ['', 'Hexagonal gel pools glowing beside a copper skimmer', ''],
    build(k, _lv, acc) {
      const y = rock(k, 3.8, 3.8, acc, 0.14);
      const gel = accent(0x5fe0d0, 0.15);
      for (const [x, z] of [[-0.85, -0.6], [0.85, -0.6], [0, 0.9]] as [number, number][]) {
        prism(k, 6, 0.85, 0.12, F.shellCool, [x, y, z], 0.85, 0);
        prism(k, 6, 0.75, 0.06, gel, [x, y + 0.08, z], 0.75, 0);
      }
      const sk = k.spinner([0, y + 0.3, -0.1], 'y', 0.5);
      k.box([2.2, 0.06, 0.1], F.copperF, [0, 0, 0], sk);
      k.cyl(0.12, 0.3, F.basaltF, [0, y, -0.1], 10);
      capsule(k, 0.3, 0.5, [1.4, y, 1.3], F.shellSand, lightOf(acc));
    },
  },
  suitWorks: {
    notes: ['', 'A workshop under a helmet dome, with suits on a rack', ''],
    build(k, _lv, acc) {
      const y = rock(k, 3.8, 3.8, acc);
      shell(k, [3.0, 0.9, 2.0], [0, y, -0.6], F.basaltF, 0.15);
      ribbon(k, 3.02, 2.02, [0, y + 0.35, -0.6], 0.25, F.ribbonWarm);
      k.hemi(0.9, F.ribbon, [-0.3, y + 0.9, -0.6], 0.9);
      k.ring(0.92, 0.05, F.copperF, [-0.3, y + 0.92, -0.6]);
      k.box([2.4, 0.06, 0.08], F.alu, [0, y + 1.1, 1.1]);
      for (let i = 0; i < 3; i++) {
        const x = -0.8 + i * 0.8;
        k.rbox([0.36, 0.6, 0.2], accent(0x4ab0ff, 0.5), [x, y + 0.35, 1.1], 0.1);
        k.sphere(0.15, F.ribbon, [x, y + 1.0, 1.1]);
      }
      line(k, 3.0, 2.0, [0, y + 0.88, -0.6], acc);
    },
  },
  clinic: {
    notes: ['A sand-clay clinic with a steaming healing pool', '', 'A vent-heated scan pod and a recovery canopy'],
    build(k, lv, acc) {
      const y = rock(k, 3.8, 3.8, acc);
      shell(k, [2.6, 1.0, 1.8], [-0.4, y, -0.7], F.shellSand, 0.35);
      ribbon(k, 2.62, 1.82, [-0.4, y + 0.45, -0.7], 0.25, F.ribbonWarm);
      const red = accent(0xe04a55, 0.5);
      k.box([0.5, 0.14, 0.04], red, [-0.4, y + 0.82, 0.22]);
      k.box([0.14, 0.5, 0.04], red, [-0.4, y + 0.64, 0.22]);
      roundBasin(k, 0.7, [0.9, y, 1.0], accent(0x5fd3d8, 0.1));
      k.plume([0.9, y + 0.3, 1.0], M.steam, 0.4);
      if (lv >= 3) {
        k.sphere([0.55, 0.45, 0.55], F.ribbon, [1.2, y + 0.55, -1.0]);
        k.ring(0.56, 0.04, F.copperF, [1.2, y + 0.55, -1.0]);
        k.ring(0.57, 0.02, lightOf(acc), [1.2, y + 0.55, -1.0], 0);
        stilts(k, [[-1.6, 0.6], [-1.6, 1.6], [-0.6, 0.6], [-0.6, 1.6]], y, 1.0, 0.04);
        k.box([1.3, 0.05, 1.3], F.shellSand, [-1.1, y + 1.0, 1.1]);
      }
    },
  },
  ventTap: {
    notes: ['A drill tower over a glowing vent, with a turbine house', 'A second steam line and a heat exchanger', 'A tall venting stack and soft warning beacons'],
    build(k, lv, acc) {
      const y = rock(k, 3.8, 3.8, acc);
      k.cyl(0.5, 0.1, M.magma, [-0.7, y, -0.7], 16);
      taperPrism(k, 4, 0.7, 0.2, 2.6, F.graphite, [-0.7, y, -0.7]);
      for (let i = 0; i < 3; i++) prism(k, 4, 0.6 - i * 0.14, 0.05, F.copperF, [-0.7, y + 0.6 + i * 0.7, -0.7]);
      shell(k, [1.8, 0.9, 1.4], [0.8, y, 0.8], F.shellSand, 0.2);
      ribbon(k, 1.82, 1.42, [0.8, y + 0.35, 0.8], 0.24, F.ribbonWarm);
      k.pipeRun([[-0.7, y + 0.4, -0.2], [-0.7, y + 0.4, 0.8], [-0.1, y + 0.4, 0.8]], 0.08, F.copperF);
      line(k, 1.8, 1.4, [0.8, y + 0.88, 0.8], acc);
      if (lv >= 2) {
        k.pipeRun([[-0.2, y + 0.7, -0.7], [0.8, y + 0.7, -0.7], [0.8, y + 0.9, 0.1]], 0.07, F.copperF);
        fins(k, 1.0, [1.5, y, -0.9], 0.8, 6, 'e', F.copperF, 0.12);
      }
      if (lv >= 3) {
        k.chimney([1.4, y, -1.4], 3.0, 0.2, 'steam', F.basaltF);
        for (const [x, z] of [[-1.6, 1.6], [1.7, -0.2]] as [number, number][]) {
          k.cyl(0.04, 0.9, F.alu, [x, y, z], 6);
          k.sphere(0.06, M.amber, [x, y + 0.95, z]).userData = { blink: 0.7 };
        }
      }
    },
  },
  sifter: {
    notes: ['', 'A turning sifting drum fed from basalt hoppers', ''],
    build(k, _lv, acc) {
      const y = rock(k, 3.8, 3.8, acc);
      for (const x of [-0.6, 0.6]) k.box([0.12, 1.0, 1.6], F.shellSand, [x * 1.5, y, 0.2]);
      const drum = k.spinner([0, y + 0.85, 0.2], 'x', 1.2);
      k.mesh(new THREE.CylinderGeometry(0.55, 0.55, 1.6, 16), F.copperF, drum).rotation.z = Math.PI / 2;
      k.ring(0.56, 0.03, lightOf(acc), [0, 0, 0], 0, drum).rotation.y = Math.PI / 2;
      k.taper(0.15, 0.5, 0.7, F.basaltF, [-1.2, y + 0.9, -1.3], 8);
      stilts(k, [[-1.45, -1.55], [-0.95, -1.55], [-1.45, -1.05], [-0.95, -1.05]], y, 0.9, 0.04);
      conveyor(k, [-1.2, -1.1], [-0.3, 0.0], y + 1.0, acc);
      for (let i = 0; i < 3; i++) k.cone(0.3, 0.3, accent(0xb07cff, 0.6), [0.7 + i * 0.35, y, 1.4]);
    },
  },
  coffeeFarm: {
    notes: ['', 'Terraced coffee rows under shade sails, with a drying deck', ''],
    build(k, _lv, acc) {
      const y = rock(k, 5.8, 5.8, acc, 0.12);
      for (let t = 0; t < 3; t++) {
        const z = -1.8 + t * 1.5, yy = y + t * 0.18;
        k.box([5.2, 0.18 + t * 0.18, 1.3], M.soil, [0, y, z]);
        for (let x = -2.2; x <= 2.2; x += 0.55) k.blob(0.26, t % 2 ? M.leafDark : M.leaf, [x, yy + 0.4, z]);
      }
      for (const x of [-1.5, 1.5]) {
        k.cyl(0.04, 1.5, F.alu, [x, y, 2.4], 6);
        const sail = k.box([2.2, 0.03, 1.0], F.shellSand, [x, y + 1.5, 2.0]);
        sail.rotation.x = 0.25;
      }
      k.box([2.0, 0.06, 0.8], F.deckF, [-1.5, y + 0.4, 2.3]);
      k.box([2.0, 0.03, 0.06], lightOf(acc), [-1.5, y + 0.44, 2.7]);
    },
  },
  roastery: {
    notes: ['', 'A drum roaster under a copper hood, with a sack store', ''],
    build(k, _lv, acc) {
      const y = rock(k, 3.8, 3.8, acc);
      shell(k, [2.8, 1.1, 1.6], [0, y, -0.9], F.shellSand, 0.2);
      ribbon(k, 2.82, 1.62, [0, y + 0.45, -0.9], 0.24, F.ribbonWarm);
      const drum = k.spinner([-0.3, y + 0.7, 0.9], 'x', 1.5);
      k.mesh(new THREE.CylinderGeometry(0.45, 0.45, 1.2, 16), F.graphite, drum).rotation.z = Math.PI / 2;
      for (const x of [-0.9, 0.3]) k.box([0.1, 0.7, 0.1], F.copperF, [x, y, 0.9]);
      k.taper(0.6, 0.15, 0.6, F.copperF, [-0.3, y + 1.15, 0.9], 4);
      k.chimney([-0.3, y + 1.75, 0.9], 0.8, 0.1, 'smoke', F.copperF);
      for (let i = 0; i < 3; i++) k.rbox([0.4, 0.3, 0.3], accent(0x8a5a3c, 0.95), [1.1, y + i * 0.28, 0.9], 0.1);
      line(k, 2.8, 1.6, [0, y + 1.08, -0.9], acc);
    },
  },
};
