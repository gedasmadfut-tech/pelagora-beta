import * as THREE from 'three';
import { M, accent, type Kit, type V3 } from './kit';
import { conveyor, crane, flags } from './parts';
import type { ModelDef } from './types';

/**
 * Ember Reach: the Reefborn and Ventkeepers build with basalt, clay, thatch
 * and coral, lit by lanterns and warmed by the vents.
 */

/** Rough basalt ground with scattered stones, the Ember foundation. */
function ground(k: Kit, w: number, d: number) {
  k.box([w, 0.06, d], M.basalt, [0, 0, 0]);
  k.rbox([w - 0.1, 0.14, d - 0.1], M.basaltLight, [0, 0.04, 0], 0.05);
  for (let i = 0; i < Math.round(w * d * 0.6); i++) {
    const x = (k.r() - 0.5) * (w - 0.3), z = (k.r() - 0.5) * (d - 0.3);
    if (Math.abs(x) < w * 0.3 && Math.abs(z) < d * 0.3) continue;
    k.blob(0.06 + k.r() * 0.08, k.r() > 0.5 ? M.basalt : M.basaltLight, [x, 0.2, z]);
  }
  return 0.18;
}

/** A round clay hut with a conical thatch roof. */
function hut(k: Kit, x: number, z: number, y: number, r: number, h: number, roof: THREE.Material = M.thatch) {
  k.cyl(r + 0.08, 0.15, M.basalt, [x, y, z], 14);
  k.cyl(r, h, M.clay, [x, y + 0.15, z], 18);
  k.ring(r + 0.01, 0.03, M.clayLight, [x, y + 0.15 + h * 0.7, z]);
  k.cone(r + 0.3, h * 0.95, roof, [x, y + 0.15 + h - 0.05, z]);
  k.cyl(0.05, 0.25, M.wood, [x, y + 0.15 + h * 1.85, z], 6);
  // Doorway and a small window.
  k.box([0.3, 0.55, 0.06], M.wood, [x, y + 0.15, z + r - 0.01]);
  k.box([0.18, 0.15, 0.05], M.window, [x + r * 0.7, y + 0.15 + h * 0.5, z + r * 0.7]).rotation.y = Math.PI / 4;
  return y + 0.15 + h;
}

/** A hanging lantern on a post. */
function lantern(k: Kit, at: V3, h = 1.0) {
  k.cyl(0.035, h, M.wood, at, 6);
  k.box([0.25, 0.04, 0.04], M.wood, [at[0] + 0.1, at[1] + h - 0.02, at[2]]);
  k.box([0.1, 0.14, 0.1], M.lantern, [at[0] + 0.2, at[1] + h - 0.2, at[2]]);
}

/** Coral growths in reef colours. */
function corals(k: Kit, at: V3, n: number, spread: number) {
  for (let i = 0; i < n; i++) {
    const m = [M.coral, M.coralPink, M.coralPurple, accent(0xf2c14e)][i % 4];
    const p: V3 = [at[0] + (k.r() - 0.5) * spread, at[1], at[2] + (k.r() - 0.5) * spread];
    if (i % 3 === 0) {
      // Branching coral.
      for (let j = 0; j < 3; j++) k.taper(0.05, 0.03, 0.25 + k.r() * 0.2, m, [p[0] + (j - 1) * 0.06, p[1], p[2]], 5).rotation.z = (j - 1) * 0.4;
    } else k.blob(0.08 + k.r() * 0.08, m, [p[0], p[1] + 0.06, p[2]], true);
  }
}

/** A copper pot still with a swan-neck pipe. */
function still(k: Kit, x: number, z: number, y: number, s = 1) {
  k.cyl(0.32 * s, 0.25, M.basalt, [x, y, z], 12);
  k.box([0.2, 0.12, 0.04], M.magma, [x, y + 0.05, z + 0.31 * s]);
  k.sphere([0.35 * s, 0.4 * s, 0.35 * s], M.copper, [x, y + 0.25 + 0.35 * s, z]);
  k.taper(0.12 * s, 0.05 * s, 0.4 * s, M.copper, [x, y + 0.25 + 0.65 * s, z], 10);
  k.pipeRun([[x, y + 0.25 + 1.05 * s, z], [x + 0.45 * s, y + 0.25 + 0.95 * s, z], [x + 0.6 * s, y + 0.4, z]], 0.035, M.copper);
}

export const EMBER: Record<string, ModelDef> = {
  reefHut: {
    notes: ['A clay hut with a thatch roof and a net rack', 'A second hut joined by a shaded porch', 'A carved totem, a raised deck and lanterns'],
    build(k, lv, acc) {
      const y = ground(k, 3.8, 3.8);
      hut(k, -0.5, -0.4, y, 0.85, 1.0);
      // Net-drying rack.
      for (const x of [0.9, 1.7]) k.box([0.06, 0.9, 0.06], M.wood, [x, y, 1.2]);
      k.box([0.9, 0.04, 0.04], M.wood, [1.3, y + 0.9, 1.2]);
      k.box([0.75, 0.55, 0.01], accent(0xc7b48a, 0.95), [1.3, y + 0.33, 1.2]);
      corals(k, [-1.3, y, 1.3], 5, 0.7);
      k.barrels([1.4, y, -1.3], 1, M.wood);
      if (lv >= 2) {
        hut(k, 1.1, -0.9, y, 0.6, 0.8, accent(0xb89052, 0.95));
        k.box([1.0, 0.04, 0.7], M.thatch, [0.35, y + 0.95, 0.1]).rotation.z = -0.1;
        for (const [x, z] of [[0.8, 0.4], [-0.1, 0.4]]) k.cyl(0.04, 0.95, M.wood, [x, y, z], 6);
      }
      if (lv >= 3) {
        k.box([1.2, 0.08, 0.8], M.wood, [-0.5, y + 0.3, 1.2]);
        for (const [x, z] of [[-1.05, 0.85], [0.05, 0.85], [-1.05, 1.55], [0.05, 1.55]]) k.box([0.06, 0.3, 0.06], M.wood, [x, y, z]);
        // Totem.
        k.cyl(0.14, 1.5, M.wood, [1.6, y, 0.2], 8);
        for (let i = 0; i < 3; i++) k.box([0.3, 0.12, 0.3], [M.coral, acc, M.coralPurple][i], [1.6, y + 0.3 + i * 0.4, 0.2]);
        k.sphere(0.1, M.lantern, [1.6, y + 1.6, 0.2]);
        lantern(k, [-1.6, y, -1.5]);
        lantern(k, [0.4, y, 1.7]);
      }
    },
  },

  ventHouse: {
    notes: ['A basalt lodge with heat-exchange pipes and a copper roof', 'An upper floor and a balcony', 'Glowing vent pipes and a lantern porch'],
    build(k, lv, acc) {
      const y = ground(k, 3.8, 3.8);
      k.rbox([2.4, 1.1, 2.0], M.basaltLight, [-0.3, y, -0.4], 0.05);
      // Masonry courses.
      for (let i = 1; i < 4; i++) k.band(2.4, 2.0, y + i * 0.27, M.basalt, 0.03, 0.01, [-0.3, -0.4]);
      k.windows(2.4, 2.0, [-0.3, y + 0.2, -0.4], 1, 0.8, { pane: [0.3, 0.4], gap: 0.45, sides: ['s', 'e', 'w'] });
      k.door([-0.3, y, 0.6], 's', M.copper, 0.5, 0.8);
      let top = y + 1.1;
      if (lv >= 2) {
        k.rbox([2.0, 0.9, 1.7], M.clay, [-0.4, top, -0.5], 0.05);
        k.windows(2.0, 1.7, [-0.4, top + 0.1, -0.5], 1, 0.7, { pane: [0.3, 0.35], gap: 0.4, sides: ['s', 'w'] });
        k.box([2.0, 0.07, 0.45], M.wood, [-0.4, top, 0.55]);
        k.railing(2.0, 0.4, top + 0.07, [-0.4, 0.55], 0.3, 's');
        top += 0.9;
      }
      // Copper hip roof.
      const roof = k.cone(1.55, 0.75, M.copper, [-0.4, top, -0.45]);
      roof.rotation.y = Math.PI / 4;
      roof.scale.set(1.55, 0.75, 1.3);
      k.chimney([0.5, top, -1.0], 0.8, 0.13, 'steam', M.basalt);
      // Heat exchanger pipes down the wall into the ground.
      const glowMat = lv >= 3 ? M.magma : M.copper;
      k.pipeRun([[1.0, y + 0.1, -0.9], [1.25, y + 0.1, -0.9], [1.25, y + 1.0, -0.9], [1.25, y + 1.0, 0.2], [1.25, y + 0.1, 0.2]], 0.07, glowMat);
      k.rbox([0.5, 0.4, 0.5], M.darkSteel, [1.5, y, -1.4], 0.04);
      k.plume([1.5, y + 0.5, -1.4], M.steam, 0.2);
      if (lv >= 3) {
        lantern(k, [-1.5, y, 1.2]);
        lantern(k, [0.9, y, 1.2]);
        k.planter([-1.4, y, -1.6], 0.7, 0.35, M.basaltLight);
      }
      void acc;
    },
  },

  prayerSpire: {
    notes: ['A basalt lantern tower on a stepped base', 'A taller spire with banners', 'A glowing crown and floating lanterns'],
    build(k, lv, acc) {
      const y = ground(k, 3.8, 3.8);
      for (let i = 0; i < 3; i++) k.rbox([3.0 - i * 0.6, 0.18, 3.0 - i * 0.6], i % 2 ? M.basaltLight : M.basalt, [0, y + i * 0.18, 0], 0.04);
      const base = y + 0.54;
      const tiers = lv >= 2 ? 5 : 3;
      let h = base;
      for (let i = 0; i < tiers; i++) {
        const r = 0.55 - i * 0.07;
        k.taper(r, r * 0.85, 0.6, i % 2 ? M.clay : M.basaltLight, [0, h, 0], 8);
        k.cyl(r * 0.9, 0.12, M.lantern, [0, h + 0.6, 0], 8);
        k.cyl(r + 0.08, 0.06, M.wood, [0, h + 0.72, 0], 8);
        h += 0.78;
      }
      k.cone(0.4, 0.8, accent(0xd4b04a, 0.6), [0, h, 0]);
      // Lantern cages at the corners.
      for (const [x, z] of [[1.2, 1.2], [-1.2, 1.2], [1.2, -1.2], [-1.2, -1.2]]) lantern(k, [x, y, z], 1.2);
      corals(k, [0, base, 1.05], 3, 0.6);
      if (lv >= 2) {
        for (const a of [0, Math.PI / 2, Math.PI, Math.PI * 1.5]) {
          const b = k.box([0.25, 1.4, 0.02], acc, [Math.sin(a) * 0.62, base + 0.6, Math.cos(a) * 0.62]);
          b.rotation.y = a;
          b.userData = { sway: 0.05, phase: a };
        }
      }
      if (lv >= 3) {
        k.pulse(k.sphere(0.25, M.lantern, [0, h + 1.0, 0]), 2);
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2;
          const f = k.bobber([Math.cos(a) * 1.5, h - 0.5 - (i % 2) * 0.6, Math.sin(a) * 1.5], 0.25);
          k.box([0.12, 0.16, 0.12], M.lantern, [0, 0, 0], f);
        }
      }
    },
  },

  coralGarden: {
    notes: ['Shallow tide pools of coral and a boardwalk', 'More pools under shade sails', 'Night-glow grow lights'],
    build(k, lv) {
      const y = ground(k, 3.8, 3.8);
      const pools: [number, number, number, number][] = [[-0.9, -0.9, 1.5, 1.5], [0.9, -0.9, 1.5, 1.5], [-0.9, 0.9, 1.5, 1.5], [0.9, 0.9, 1.5, 1.5]];
      pools.slice(0, lv >= 2 ? 4 : 2).forEach(([x, z, w, d]) => {
        k.pool(w, d, [x, y, z], 0.25, M.water, M.basaltLight);
        corals(k, [x, y + 0.2, z], 9, w - 0.4);
      });
      // Boardwalk.
      k.box([0.4, 0.08, 3.6], M.wood, [0, y + 0.15, 0]);
      for (let z = -1.7; z <= 1.7; z += 0.25) k.box([0.42, 0.02, 0.03], M.trim, [0, y + 0.23, z]);
      k.barrels([-1.6, y, 1.6], 2, M.wood);
      if (lv >= 2) {
        for (const [x, z] of [[-1.7, -1.7], [1.7, -1.7], [1.7, 1.7], [-1.7, 1.7]]) k.cyl(0.035, 1.6, M.wood, [x, y, z], 6);
        const sail = k.box([3.2, 0.02, 1.4], accent(0xe9dcc0, 0.95), [0, y + 1.5, -0.9]);
        sail.rotation.z = 0.08;
      }
      if (lv >= 3) {
        for (let i = 0; i < 6; i++) k.sphere(0.05, M.violet, [-1.5 + i * 0.6, y + 0.3, (i % 2 ? 1 : -1) * 0.9]).userData = { pulse: 2, phase: i, base: new THREE.Vector3(0.05, 0.05, 0.05) };
        lantern(k, [0.3, y, 1.7]);
      }
    },
  },

  bakery: {
    notes: ['A clay dome oven and a thatched work shed', 'A second oven and bread racks', 'A market counter with lanterns'],
    build(k, lv, acc) {
      const y = ground(k, 3.8, 3.8);
      const oven = (x: number, z: number) => {
        k.cyl(0.75, 0.3, M.basalt, [x, y, z], 16);
        k.hemi(0.7, M.clay, [x, y + 0.3, z], 0.9);
        k.box([0.32, 0.28, 0.08], M.magma, [x, y + 0.35, z + 0.66]);
        k.box([0.42, 0.06, 0.1], M.basalt, [x, y + 0.63, z + 0.66]);
        k.chimney([x - 0.2, y + 0.8, z - 0.2], 0.5, 0.09, 'smoke', M.clayLight);
      };
      oven(-0.9, -0.8);
      // Shed: posts and a thatch roof over a table.
      for (const [x, z] of [[0.3, -1.5], [1.7, -1.5], [0.3, 0.1], [1.7, 0.1]]) k.cyl(0.05, 1.2, M.wood, [x, y, z], 6);
      k.box([1.7, 0.06, 1.9], M.thatch, [1.0, y + 1.2, -0.7]).rotation.x = 0.12;
      k.box([1.2, 0.5, 0.6], M.wood, [1.0, y, -0.7]);
      for (let i = 0; i < 4; i++) k.sphere([0.12, 0.07, 0.08], accent(0xd6a86a, 0.9), [0.65 + i * 0.24, y + 0.56, -0.7]);
      k.barrels([-1.6, y, 1.4], 2, M.wood);
      if (lv >= 2) {
        oven(-0.8, 0.9);
        for (let s = 0; s < 3; s++) {
          k.box([0.9, 0.04, 0.35], M.wood, [1.1, y + 0.3 + s * 0.3, 1.3]);
          for (let i = 0; i < 3; i++) k.sphere([0.1, 0.06, 0.07], accent(0xc98a4e, 0.9), [0.8 + i * 0.28, y + 0.36 + s * 0.3, 1.3]);
        }
        for (const x of [0.65, 1.55]) k.box([0.04, 1.0, 0.04], M.wood, [x, y, 1.3]);
      }
      if (lv >= 3) {
        flags(k, [0.6, y, 1.8], 2, acc, 1.0);
        lantern(k, [1.8, y, 0.5]);
        lantern(k, [-1.7, y, -1.6]);
      }
    },
  },

  saltcanePlot: {
    notes: ['Rows of swaying saltcane and an irrigation channel', 'More rows and a wind pump', 'A cane press and bundles ready to ship'],
    build(k, lv) {
      const y = ground(k, 5.8, 5.8);
      k.box([5.4, 0.04, 0.35], M.water, [0, y, 0.0]);
      k.box([5.4, 0.08, 0.06], M.basalt, [0, y, -0.2]);
      k.box([5.4, 0.08, 0.06], M.basalt, [0, y, 0.2]);
      const rows = lv >= 2 ? 8 : 5;
      for (let r = 0; r < rows; r++) {
        const z = r < 4 ? -2.4 + r * 0.55 : 0.6 + (r - 4) * 0.55;
        k.box([4.8, 0.06, 0.3], M.soil, [-0.3, y, z]);
        for (let i = 0; i < 9; i++) k.stalk([-2.5 + i * 0.55 + (k.r() - 0.5) * 0.2, y + 0.05, z], 0.8 + k.r() * 0.5, k.r() > 0.4 ? M.leafLight : M.kelp, 0.07, 0.12);
      }
      if (lv >= 2) {
        // Wind pump.
        for (const [x, z] of [[0.15, 0.15], [-0.15, 0.15], [0.15, -0.15], [-0.15, -0.15]]) k.box([0.04, 2.2, 0.04], M.wood, [2.5 + x, y, 2.4 + z]);
        const rot = k.spinner([2.5, y + 2.25, 2.62], 'z', 2);
        for (let i = 0; i < 8; i++) {
          const b = new THREE.Group();
          b.rotation.z = (i / 8) * Math.PI * 2;
          rot.add(b);
          k.box([0.08, 0.45, 0.02], M.cloth, [0, 0.22, 0], b);
        }
      }
      if (lv >= 3) {
        k.rbox([0.9, 0.7, 0.7], M.wood, [2.4, y, -2.3], 0.04);
        k.cone(0.65, 0.35, M.thatch, [2.4, y + 0.7, -2.3]);
        const wheel = k.spinner([1.75, y + 0.35, -2.3], 'x', 1.2);
        k.cyl(0.3, 0.1, M.basalt, [0, -0.05, 0], 12, wheel).rotation.z = Math.PI / 2;
        for (let i = 0; i < 4; i++) k.cyl(0.08, 0.6, M.leafLight, [2.3, y + 0.05 + i * 0.12, -1.6], 8).rotation.z = Math.PI / 2;
      }
    },
  },

  distillery: {
    notes: ['A timber still-house with two copper pot stills', 'A third still and barrel racks', 'An ageing cellar and a tasting bench'],
    build(k, lv, acc) {
      const y = ground(k, 3.8, 3.8);
      k.rbox([1.8, 1.0, 1.6], M.wood, [-0.9, y, -0.9], 0.04);
      k.windows(1.8, 1.6, [-0.9, y + 0.2, -0.9], 1, 0.7, { pane: [0.3, 0.35], gap: 0.35, sides: ['s', 'w'] });
      k.box([2.0, 0.06, 1.8], M.thatch, [-0.9, y + 1.15, -0.9]);
      k.cone(1.4, 0.6, M.thatch, [-0.9, y + 1.0, -0.9]).rotation.y = Math.PI / 4;
      k.chimney([-1.4, y + 1.2, -1.3], 0.7, 0.1, 'smoke', M.basalt);
      still(k, 0.8, -1.1, y);
      still(k, 0.8, 0.0, y, 0.85);
      for (let i = 0; i < (lv >= 2 ? 6 : 3); i++) {
        const b = k.cyl(0.16, 0.36, M.wood, [-1.5 + (i % 3) * 0.36, y + 0.16 + Math.floor(i / 3) * 0.32, 1.2], 12);
        b.rotation.x = Math.PI / 2;
        k.ring(0.165, 0.015, M.trim, [-1.5 + (i % 3) * 0.36, y + 0.16 + Math.floor(i / 3) * 0.32, 1.1], 0);
      }
      if (lv >= 2) {
        still(k, 0.8, 1.1, y, 0.8);
        k.box([1.2, 0.05, 0.35], M.wood, [-1.15, y + 0.7, 1.2]);
      }
      if (lv >= 3) {
        k.rbox([1.0, 0.45, 0.8], M.basaltLight, [-0.2, y, 1.4], 0.04);
        k.box([0.4, 0.4, 0.04], M.wood, [-0.2, y, 1.81]);
        lantern(k, [1.7, y, 1.7]);
        k.sign([-0.9, y + 0.85, -0.08], 's', acc, 0.7);
      }
    },
  },

  gelPond: {
    notes: ['Cold-blue gel ponds and chiller coils', 'A second pond and a pump hut', 'A chiller tower with frost vents'],
    build(k, lv, acc) {
      const y = ground(k, 3.8, 3.8);
      const gel = M.cyan;
      const pond = (x: number, z: number, w: number, d: number) => {
        k.rbox([w, 0.3, d], M.basaltLight, [x, y, z], 0.2);
        k.rbox([w - 0.2, 0.04, d - 0.2], gel, [x, y + 0.27, z], 0.15);
        for (let i = 0; i < 3; i++) k.pipe([x - w / 2 + 0.2, y + 0.33, z - d / 2 + 0.3 + i * (d - 0.6) / 2], [x + w / 2 - 0.2, y + 0.33, z - d / 2 + 0.3 + i * (d - 0.6) / 2], 0.03, M.steel);
      };
      pond(-0.6, -0.6, 2.4, 2.2);
      hut(k, 1.25, 1.2, y, 0.5, 0.7, M.copper);
      if (lv >= 2) {
        pond(-0.8, 1.25, 1.9, 1.0);
        k.rbox([0.6, 0.5, 0.6], M.darkSteel, [1.4, y, -0.4], 0.04);
        k.pipeRun([[1.1, y + 0.3, -0.4], [0.6, y + 0.3, -0.4]], 0.06, M.steel);
      }
      if (lv >= 3) {
        k.cyl(0.35, 1.6, M.hull, [1.4, y, -1.4], 14);
        for (let i = 0; i < 3; i++) k.ring(0.36, 0.03, gel, [1.4, y + 0.4 + i * 0.4, -1.4]);
        k.plume([1.4, y + 1.8, -1.4], M.steam, 0.3);
      }
      void acc;
    },
  },

  suitWorks: {
    notes: ['A workshop with cooling suits on racks', 'Dye vats and a sewing loft', 'A sealed heat-test chamber'],
    build(k, lv, acc) {
      const y = ground(k, 3.8, 3.8);
      k.rbox([2.4, 1.1, 1.6], M.clay, [-0.4, y, -0.9], 0.05);
      k.windows(2.4, 1.6, [-0.4, y + 0.2, -0.9], 1, 0.75, { pane: [0.45, 0.4], gap: 0.3, sides: ['s'] });
      k.box([2.6, 0.08, 1.8], M.copper, [-0.4, y + 1.1, -0.9]);
      k.door([0.5, y, -0.08], 's', acc, 0.45, 0.8);
      // Suits on a rack.
      k.box([1.6, 0.04, 0.04], M.steel, [-0.6, y + 1.0, 0.6]);
      for (const x of [-1.4, 0.2]) k.box([0.04, 1.0, 0.04], M.steel, [x, y, 0.6]);
      for (let i = 0; i < 4; i++) {
        const x = -1.2 + i * 0.38;
        k.cyl(0.11, 0.55, M.cyan, [x, y + 0.35, 0.6], 10);
        k.sphere(0.1, M.glass, [x, y + 0.98, 0.6]);
      }
      if (lv >= 2) {
        for (const [x, m] of [[1.0, M.cyan], [1.55, accent(0xe07a5f)]] as [number, THREE.Material][]) {
          k.cyl(0.25, 0.4, M.wood, [x, y, 0.9], 12);
          k.cyl(0.22, 0.02, m, [x, y + 0.38, 0.9], 12);
        }
        k.rbox([1.4, 0.7, 1.2], M.clayLight, [-0.6, y + 1.18, -1.0], 0.05);
        k.windows(1.4, 1.2, [-0.6, y + 1.25, -1.0], 1, 0.6, { pane: [0.3, 0.3], gap: 0.25, sides: ['s'] });
      }
      if (lv >= 3) {
        k.cyl(0.45, 1.3, M.steel, [1.3, y, -1.2], 16);
        k.hemi(0.45, M.steel, [1.3, y + 1.3, -1.2], 0.6);
        k.box([0.3, 0.4, 0.04], M.magma, [1.3, y + 0.5, -0.76]);
      }
    },
  },

  clinic: {
    notes: ['An adobe clinic with a steaming healing pool', 'A ward wing with shaded beds', 'A vent-powered scan pod and heat-glass panels'],
    build(k, lv, acc) {
      const y = ground(k, 3.8, 3.8);
      k.rbox([2.2, 1.0, 1.6], M.clayLight, [-0.6, y, -0.9], 0.1);
      k.windows(2.2, 1.6, [-0.6, y + 0.2, -0.9], 1, 0.7, { pane: [0.35, 0.35], gap: 0.35, sides: ['s', 'w'] });
      k.box([2.3, 0.1, 1.7], M.clay, [-0.6, y + 1.0, -0.9]);
      k.door([-0.6, y, -0.08], 's', M.cloth, 0.5, 0.8);
      // Green cross banner.
      k.box([0.6, 0.6, 0.03], M.cloth, [0.4, y + 0.3, -0.08]);
      k.box([0.4, 0.12, 0.04], M.green, [0.4, y + 0.55, -0.07]);
      k.box([0.12, 0.4, 0.04], M.green, [0.4, y + 0.42, -0.07]);
      k.pool(1.3, 1.1, [1.1, y, 1.0], 0.28, M.water, M.basaltLight);
      k.plume([1.1, y + 0.4, 1.0], M.steam, 0.35);
      if (lv >= 2) {
        k.box([1.5, 0.06, 1.0], M.thatch, [-1.0, y + 1.0, 1.0]);
        for (const [x, z] of [[-1.7, 0.55], [-0.3, 0.55], [-1.7, 1.45], [-0.3, 1.45]]) k.cyl(0.04, 1.0, M.wood, [x, y, z], 6);
        for (let i = 0; i < 2; i++) k.box([0.4, 0.2, 0.8], M.cloth, [-1.35 + i * 0.7, y, 1.0]);
      }
      if (lv >= 3) {
        // Scan pod: a glass capsule on a basalt plinth, fed by a magma line.
        k.cyl(0.45, 0.2, M.basalt, [1.3, y, -1.3], 16);
        const pod = k.cyl(0.32, 0.9, M.glass, [1.3, y + 0.2, -1.3], 16);
        pod.renderOrder = 2;
        k.hemi(0.32, M.glass, [1.3, y + 1.1, -1.3], 0.6);
        k.pulse(k.ring(0.34, 0.03, M.cyan, [1.3, y + 0.6, -1.3]), 2);
        k.pipeRun([[0.5, y + 0.1, -1.3], [0.95, y + 0.1, -1.3]], 0.05, M.magma);
        // Heat-glass panels on the roof.
        k.solar([-0.6, y + 1.1, -0.9], 1.4, 0.8, 0.35);
        lantern(k, [0.2, y, 1.7]);
      }
    },
  },

  ventTap: {
    notes: ['A drill rig over a glowing vent and a turbine house', 'A second steam line and a heat exchanger', 'A tall venting stack and warning beacons'],
    build(k, lv, acc) {
      const y = ground(k, 3.8, 3.8);
      // The vent: a crater rim with magma at its heart.
      k.taper(0.9, 0.6, 0.35, M.basalt, [-0.7, y, -0.7], 12);
      k.cyl(0.5, 0.02, M.magma, [-0.7, y + 0.33, -0.7], 12);
      k.plume([-0.7, y + 0.6, -0.7], M.steam, 0.5);
      // Derrick over it.
      for (const [x, z] of [[0.45, 0.45], [-0.45, 0.45], [0.45, -0.45], [-0.45, -0.45]]) {
        const l = k.box([0.06, 2.2, 0.06], M.darkSteel, [-0.7 + x, y, -0.7 + z]);
        l.rotation.set(-z * 0.15, 0, x * 0.15);
      }
      k.box([0.3, 0.3, 0.3], M.hazard, [-0.7, y + 2.1, -0.7]);
      k.cyl(0.08, 1.9, M.steel, [-0.7, y + 0.3, -0.7], 8);
      // Turbine house.
      const top = y + 1.2;
      k.rbox([1.6, 1.2, 1.4], M.basaltLight, [0.9, y, 0.9], 0.05);
      k.box([1.7, 0.08, 1.5], M.copper, [0.9, top, 0.9]);
      k.windows(1.6, 1.4, [0.9, y + 0.3, 0.9], 1, 0.7, { pane: [0.3, 0.35], gap: 0.3, sides: ['s', 'w'] });
      k.pipeRun([[-0.7, y + 0.6, -0.2], [-0.7, y + 0.6, 0.9], [0.1, y + 0.6, 0.9]], 0.1, M.copper);
      k.antenna([1.4, top, 1.3], 0.7);
      if (lv >= 2) {
        k.pipeRun([[-0.2, y + 0.4, -0.7], [0.9, y + 0.4, -0.7], [0.9, y + 0.4, 0.2]], 0.08, M.copper);
        k.cyl(0.3, 0.9, M.steel, [1.5, y, -1.2], 14);
        k.hemi(0.3, M.steel, [1.5, y + 0.9, -1.2], 0.6);
      }
      if (lv >= 3) {
        k.taper(0.35, 0.25, 3.2, M.basaltLight, [-1.5, y, 1.2], 12);
        k.ring(0.3, 0.05, acc, [-1.5, y + 2.6, 1.2]);
        k.plume([-1.5, y + 3.4, 1.2], M.steam, 0.5);
        for (const [x, z] of [[1.7, -1.7], [-1.7, -1.7]]) {
          k.cyl(0.04, 1.2, M.trim, [x, y, z], 6);
          k.sphere(0.08, M.red, [x, y + 1.25, z]).userData = { blink: 0.9 };
        }
      }
    },
  },

  sifter: {
    notes: ['Shaker screens over a heap of glinting ore', 'A crusher and a feed conveyor', 'A yard crane and a sealed ore store'],
    build(k, lv, acc) {
      const y = ground(k, 3.8, 3.8);
      for (let i = 0; i < 8; i++) k.blob(0.2 + k.r() * 0.25, i % 2 ? M.basalt : M.darkSteel, [-0.9 + (k.r() - 0.5) * 1.1, y + 0.1, 0.9 + (k.r() - 0.5) * 1.1]);
      for (let i = 0; i < 6; i++) k.sphere(0.05, M.violet, [-0.9 + (k.r() - 0.5) * 1.0, y + 0.35, 0.9 + (k.r() - 0.5) * 1.0]);
      // Shaker screens: tilted decks on a frame.
      for (let i = 0; i < 3; i++) {
        const s = k.box([1.4, 0.05, 0.9], M.steel, [0.7, y + 0.5 + i * 0.3, -0.8]);
        s.rotation.z = 0.18;
      }
      for (const [x, z] of [[0.05, -1.2], [1.35, -1.2], [0.05, -0.4], [1.35, -0.4]]) k.box([0.07, 1.3, 0.07], M.hazard, [x, y, z]);
      k.rbox([0.8, 0.5, 0.6], accent(0x6a4c8a, 0.6), [1.4, y, 0.6], 0.04);
      if (lv >= 2) {
        k.rbox([0.8, 0.8, 0.8], M.darkSteel, [-1.2, y, -1.2], 0.05);
        k.taper(0.15, 0.4, 0.4, M.darkSteel, [-1.2, y + 0.8, -1.2], 4);
        conveyor(k, [-0.7, -1.0], [0.1, -0.9], y + 0.8, 0.28);
      }
      if (lv >= 3) {
        crane(k, [1.5, y, 1.5], 1.5, 1.3, 0.2);
        k.rbox([0.9, 0.8, 0.7], M.basaltLight, [-1.3, y, 1.4], 0.04);
        k.box([0.5, 0.5, 0.04], M.steel, [-1.3, y, 1.76]);
      }
      void acc;
    },
  },

  coffeeFarm: {
    notes: ['Stone terraces of coffee shrubs heavy with red cherries', 'Two more terraces and a drying patio', "Shade trees and the pickers' hut"],
    build(k, lv) {
      const y = ground(k, 5.8, 5.8);
      const tiers = lv >= 2 ? 4 : 2;
      for (let t = 0; t < tiers; t++) {
        const z = -2.2 + t * 1.15;
        const h = 0.25 + (tiers - t) * 0.22;
        k.box([5.2, h, 1.0], M.basaltLight, [-0.2, y, z]);
        k.box([5.2, 0.05, 1.0], M.soil, [-0.2, y + h, z]);
        for (let i = 0; i < 8; i++) {
          const x = -2.5 + i * 0.65;
          k.blob(0.26, M.leafDark, [x, y + h + 0.25, z], true);
          for (let j = 0; j < 3; j++) k.sphere(0.04, accent(0xc0302a, 0.5), [x + (k.r() - 0.5) * 0.4, y + h + 0.2 + k.r() * 0.2, z + 0.2]);
        }
      }
      if (lv >= 2) {
        k.box([2.4, 0.05, 1.3], M.clayLight, [-1.2, y, 2.1]);
        for (let i = 0; i < 20; i++) k.sphere(0.045, accent(0x8a3a24, 0.7), [-2.2 + (i % 10) * 0.22, y + 0.06, 1.8 + Math.floor(i / 10) * 0.5]);
      }
      if (lv >= 3) {
        hut(k, 1.6, 2.1, y, 0.55, 0.7);
        k.tree([0.3, y, 2.2], 1.2);
        k.tree([2.6, y, 0.4], 1.0);
        lantern(k, [2.6, y, 2.6]);
      }
    },
  },

  roastery: {
    notes: ['A brick roastery with a turning drum and sacks', 'A café terrace', 'Lantern signs and a second roaster'],
    build(k, lv, acc) {
      const y = ground(k, 3.8, 3.8);
      const brick = accent(0x9a4e36, 0.9);
      k.rbox([2.2, 1.3, 1.8], brick, [-0.7, y, -0.8], 0.05);
      k.windows(2.2, 1.8, [-0.7, y + 0.25, -0.8], 1, 0.8, { pane: [0.4, 0.45], gap: 0.3, sides: ['s', 'w'] });
      k.cone(1.55, 0.6, M.copper, [-0.7, y + 1.3, -0.8]).rotation.y = Math.PI / 4;
      k.chimney([-1.4, y + 1.3, -1.3], 1.0, 0.12, 'smoke', brick);
      const roaster = (x: number, z: number) => {
        k.box([0.7, 0.5, 0.5], M.darkSteel, [x, y, z]);
        const drum = k.spinner([x, y + 0.75, z], 'x', 1.4);
        k.cyl(0.25, 0.6, M.copper, [0, -0.3, 0], 16, drum).rotation.z = Math.PI / 2;
        k.ring(0.26, 0.03, M.brass, [0, 0, 0], 0, drum).rotation.y = Math.PI / 2;
        k.taper(0.08, 0.2, 0.4, M.copper, [x, y + 1.0, z], 10);
      };
      roaster(1.1, -1.0);
      for (let i = 0; i < 4; i++) k.sphere([0.2, 0.17, 0.15], accent(0x8a6a44, 0.95), [-1.6 + i * 0.35, y + 0.15, 0.55]);
      k.sign([-0.7, y + 1.0, 0.12], 's', acc, 0.9);
      if (lv >= 2) {
        k.box([1.8, 0.06, 1.1], M.wood, [0.7, y, 1.2]);
        for (const x of [0.2, 1.2]) {
          k.cyl(0.22, 0.04, M.wood, [x, y + 0.45, 1.2], 12);
          k.cyl(0.03, 0.45, M.trim, [x, y, 1.2], 6);
          k.cone(0.45, 0.25, acc, [x, y + 1.0, 1.2]);
          k.cyl(0.02, 1.0, M.trim, [x, y, 1.2], 6);
        }
      }
      if (lv >= 3) {
        roaster(1.1, 0.0);
        for (let i = 0; i < 5; i++) k.sphere(0.04, M.lantern, [-1.6 + i * 0.4, y + 1.2, 0.2]);
      }
    },
  },
};
