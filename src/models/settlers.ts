import { M, accent, type V3 } from './kit';
import { barrel, conveyor, crane, flags, gable, hall, pad, pallets } from './parts';
import type { ModelDef } from './types';

/** Settlers era: the hub, pier, first homes and the kelp economy. */
export const SETTLERS: Record<string, ModelDef> = {
  hub: {
    notes: ['Warehouse, control tower and two drone pads', 'A second storage wing, a yard crane and more pads', 'A radar tower, four pads and a beacon ring'],
    build(k, lv, acc) {
      const y = k.foundation(5.8, 5.8);
      // Paved yard markings.
      k.box([5.3, 0.01, 0.06], M.hazard, [0, y, 1.1]);
      // Main warehouse.
      const top = hall(k, 3.4, 1.7, 2.6, [-0.6, y, -1.2], { roof: 'flat', accent: acc, door: 's' });
      k.railing(3.3, 2.5, top + 0.08, [-0.6, -1.2], 0.3);
      // Control tower rising from the warehouse.
      const th = lv >= 3 ? 3.4 : 2.4;
      k.cyl(0.55, th, M.hull, [0.4, top, -1.7], 24);
      for (let i = 1; i < th / 0.6; i++) k.ring(0.56, 0.02, M.trim, [0.4, top + i * 0.6, -1.7]);
      k.cyl(0.85, 0.65, M.glass, [0.4, top + th, -1.7], 24);
      k.ring(0.86, 0.04, M.trim, [0.4, top + th, -1.7]);
      k.cyl(0.95, 0.1, M.trim, [0.4, top + th + 0.65, -1.7], 24);
      k.ring(0.85, 0.04, M.amber, [0.4, top + th + 0.77, -1.7]);
      k.antenna([0.7, top + th + 0.75, -1.7], 1.1, lv >= 2);
      if (lv >= 3) {
        const radar = k.spinner([0.1, top + th + 0.8, -1.7], 'y', 1.2);
        k.box([0.08, 0.35, 0.08], M.steel, [0, 0, 0], radar);
        k.box([0.9, 0.25, 0.06], M.panel, [0, 0.35, 0], radar);
        const beacon = k.ring(1.2, 0.05, M.cyan, [0.4, top + th + 1.6, -1.7]);
        k.pulse(beacon, 2);
      }
      // Drone pads.
      const pads: V3[] = [[-1.6, y, 1.6], [0.6, y, 1.9], [2.1, y, 0.2], [2.1, y, -2.0]];
      pads.slice(0, lv >= 3 ? 4 : lv >= 2 ? 3 : 2).forEach((p) => pad(k, p, 0.62));
      // Cargo.
      k.crates([-2.4, y, 0.2], lv >= 2 ? 5 : 3);
      pallets(k, [-0.6, y, 0.4], 3, [accent(0xd8c27a), accent(0x3fb7c4), accent(0xc2774a)]);
      k.lamp([2.6, y, 2.6]);
      k.lamp([-2.6, y, 2.6]);
      if (lv >= 2) {
        hall(k, 1.6, 1.2, 2.2, [2.0, y, -1.3], { roof: 'barrel', accent: acc, door: 'w', windows: false });
        crane(k, [2.5, y, 2.4], 1.8, 1.8, 0.15);
      }
      if (lv >= 3) flags(k, [-1.6, y, -2.75], 3, acc);
    },
  },

  pier: {
    notes: ['A deck on pilings with bollards and a harbour office', 'A slewing crane and a cargo shed', 'A container gantry and a harbour light'],
    build(k, lv, acc) {
      // Deck along z, on pilings.
      k.box([3.7, 0.18, 5.7], M.deck, [0, 0.12, 0]);
      for (let z = -2.6; z <= 2.6; z += 0.5) k.box([3.72, 0.02, 0.04], M.trim, [0, 0.3, z]);
      for (const x of [-1.7, 1.7]) for (let z = -2.6; z <= 2.7; z += 1.3) k.cyl(0.12, 0.5, M.concreteDark, [x, -0.2, z], 10);
      k.box([0.12, 0.1, 5.7], M.hazard, [1.8, 0.3, 0]);
      for (let z = -2.2; z <= 2.3; z += 1.5) {
        k.cyl(0.11, 0.25, M.trim, [1.55, 0.3, z], 10);
        k.cyl(0.15, 0.05, M.trim, [1.55, 0.55, z], 10);
      }
      // Tyre fenders.
      for (let z = -1.5; z <= 1.6; z += 1.5) k.ring(0.16, 0.06, M.rubber, [1.9, 0.15, z], 0).rotation.y = Math.PI / 2;
      // Harbour office.
      const top = hall(k, 1.4, 1.1, 1.3, [-1.0, 0.3, -2.0], { roof: 'gable', roofMat: acc, accent: acc, door: 's', windows: true });
      k.antenna([-1.3, top, -2.0], 0.8);
      k.lamp([1.2, 0.3, 2.6], 1.3);
      k.barrels([-1.2, 0.3, 0.2], 3, M.hazard);
      if (lv >= 2) {
        crane(k, [0.6, 0.3, -0.6], 2.3, 2.4, 0.18);
        hall(k, 1.5, 1.0, 1.8, [-1.05, 0.3, 1.7], { roof: 'barrel', accent: acc, door: 'e', windows: false });
      }
      if (lv >= 3) {
        // Container gantry spanning the deck.
        for (const z of [-0.8, 0.6]) {
          k.box([0.16, 2.8, 0.16], M.hazard, [1.5, 0.3, z]);
          k.box([0.16, 2.8, 0.16], M.hazard, [-0.4, 0.3, z]);
        }
        k.box([2.6, 0.22, 1.6], M.hazard, [0.55, 3.1, -0.1]);
        k.box([0.5, 0.3, 0.5], M.glass, [1.2, 2.8, -0.1]);
        k.crates([0.4, 0.3, 1.0], 4, [0xc2774a, 0x3fb7c4, 0xd8c27a, 0x9c6ad8]);
        // Harbour light.
        k.taper(0.22, 0.14, 2.6, M.hull, [-1.5, 0.3, 2.6], 12);
        k.ring(0.19, 0.04, accent(0xd04030), [-1.5, 1.3, 2.6]);
        k.cyl(0.2, 0.3, M.lantern, [-1.5, 2.9, 2.6], 12);
        k.cone(0.24, 0.25, M.trim, [-1.5, 3.2, 2.6]);
      }
    },
  },

  commons: {
    notes: ['A glass garden dome with a fountain', 'Side pavilions and benches', 'A taller dome, market stalls and lanterns'],
    build(k, lv, acc) {
      const y = k.foundation(5.8, 5.8, 0.2, M.paver);
      const R = lv >= 3 ? 2.3 : 2.0;
      // Plinth, then the garden under glass.
      k.cyl(R + 0.2, 0.35, M.hullWarm, [0, y, 0], 32);
      k.ring(R + 0.21, 0.04, acc, [0, y + 0.3, 0]);
      k.cyl(R - 0.05, 0.06, M.soil, [0, y + 0.35, 0], 32);
      k.tree([0, y + 0.4, 0], 1.6);
      k.tree([-1.0, y + 0.4, 0.6], 0.9);
      k.tree([0.9, y + 0.4, -0.8], 1.0);
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        k.blob(0.2, i % 2 ? M.leafLight : M.leaf, [Math.cos(a) * (R - 0.4), y + 0.48, Math.sin(a) * (R - 0.4)]);
      }
      // Fountain.
      k.cyl(0.45, 0.2, M.panel, [1.0, y + 0.4, 0.8], 16);
      k.cyl(0.38, 0.02, M.water, [1.0, y + 0.58, 0.8], 16);
      k.plume([1.0, y + 0.7, 0.8], M.steam, 0.25);
      const dome = k.hemi(R, M.dome, [0, y + 0.35, 0], lv >= 3 ? 1.05 : 0.9);
      dome.renderOrder = 2;
      // Dome ribs.
      for (let i = 0; i < 8; i++) {
        const rib = k.ring(R, 0.03, M.steel, [0, y + 0.35, 0], 0);
        rib.scale.y = lv >= 3 ? 1.05 : 0.9;
        rib.rotation.y = (i / 8) * Math.PI;
      }
      const crownY = y + 0.35 + R * (lv >= 3 ? 1.05 : 0.9);
      k.cyl(0.3, 0.25, M.trim, [0, crownY - 0.05, 0], 12);
      k.ring(0.32, 0.04, M.amber, [0, crownY + 0.2, 0]);
      // Entrance.
      hall(k, 1.3, 1.1, 1.0, [0, y, R + 0.3], { roof: 'flat', accent: acc, windows: false });
      k.door([0, y, R + 0.82], 's', acc, 0.6, 0.85);
      for (const x of [-2.3, 2.3]) k.lamp([x, y, 2.5]);
      if (lv >= 2) {
        for (const x of [-2.25, 2.25]) {
          k.rbox([1.0, 0.9, 1.6], M.hullWarm, [x, y, -1.4], 0.08);
          gable(k, 1.0, 0.35, 1.6, acc, [x, y + 0.9, -1.4]);
          k.windows(1.0, 1.6, [x, y + 0.1, -1.4], 1, 0.8, { pane: [0.3, 0.4], gap: 0.2, sides: [x < 0 ? 'w' : 'e'] });
        }
        for (const x of [-1.2, 1.2]) {
          k.box([0.8, 0.06, 0.25], M.deck, [x, y + 0.25, 2.7]);
          k.box([0.06, 0.25, 0.2], M.trim, [x - 0.3, y, 2.7]);
          k.box([0.06, 0.25, 0.2], M.trim, [x + 0.3, y, 2.7]);
        }
      }
      if (lv >= 3) {
        // Market stalls with striped awnings.
        const cols = [accent(0xe07a5f), accent(0x3fb7c4), accent(0xd8c27a)];
        [[-2.3, 1.2], [2.3, 1.2], [2.3, 0.1]].forEach(([x, z], i) => {
          k.box([0.8, 0.5, 0.5], M.deck, [x, y, z]);
          for (const [ox, oz] of [[-0.35, -0.22], [0.35, -0.22], [-0.35, 0.22], [0.35, 0.22]]) k.box([0.04, 1.0, 0.04], M.trim, [x + ox, y, z + oz]);
          gable(k, 0.95, 0.25, 0.65, cols[i], [x, y + 1.0, z], Math.PI / 2, 0.02);
        });
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2 + 0.3;
          k.sphere(0.08, M.lantern, [Math.cos(a) * (R + 0.6), y + 1.4, Math.sin(a) * (R + 0.6)]);
          k.cyl(0.02, 1.35, M.trim, [Math.cos(a) * (R + 0.6), y, Math.sin(a) * (R + 0.6)], 6);
        }
      }
    },
  },

  desal: {
    notes: ['Two evaporator towers and a pump house', 'A third tower and a membrane rack', 'Solar roof and glowing purity bands'],
    build(k, lv, acc) {
      const y = k.foundation(3.8, 3.8);
      const towers: [number, number][] = [[-0.95, -0.85], [0.75, -0.95], [-0.95, 0.95]];
      towers.slice(0, lv >= 2 ? 3 : 2).forEach(([x, z], i) => {
        const h = 2.4 + (i === 1 ? 0.4 : 0);
        k.tank(0.62, h, [x, y, z], M.hull, { cap: M.glass, rings: 3, ladder: i === 0 });
        k.ring(0.64, 0.05, lv >= 3 ? M.cyan : acc, [x, y + h * 0.55, z]);
      });
      // Pump house.
      const top = hall(k, 1.5, 1.1, 1.3, [0.9, y, 1.0], { roof: 'flat', accent: acc, door: 's', windows: true });
      k.fan([0.6, top + 0.08, 1.0], 0.55);
      if (lv >= 3) k.solar([1.25, top + 0.1, 1.0], 0.8, 0.9, 0.35);
      // Pipes between the towers and to the sea edge.
      k.pipeRun([[-0.35, y + 1.5, -0.85], [0.15, y + 1.5, -0.95]], 0.07, M.steel);
      k.pipeRun([[-0.95, y + 0.4, -0.2], [0.2, y + 0.4, 0.4], [0.2, y + 0.4, 1.0]], 0.08, M.copper);
      k.pipeRun([[1.7, y + 0.3, 1.0], [1.9, y + 0.3, 1.0], [1.9, y - 0.2, 1.0]], 0.1, M.steel);
      if (lv >= 2) {
        // Membrane rack: rows of horizontal tubes.
        k.box([0.08, 0.9, 1.2], M.darkSteel, [1.75, y, -0.6]);
        k.box([0.08, 0.9, 1.2], M.darkSteel, [0.35, y, -0.6]);
        for (let i = 0; i < 4; i++) k.pipe([0.35, y + 0.2 + i * 0.2, -0.6 - 0.35], [1.75, y + 0.2 + i * 0.2, -0.6 - 0.35], 0.07, M.hull);
      }
      k.barrels([-1.5, y, 1.6], 2, accent(0x3fb7c4));
    },
  },

  kelp: {
    notes: ['Three sea pens of swaying kelp and a service gantry', 'A drying rack and a harvest shed', 'An automated harvester with work lights'],
    build(k, lv, acc) {
      const y = k.foundation(5.8, 5.8, 0.16, M.concreteDark);
      const pens = [-1.85, 0, 1.85];
      for (const x of pens) {
        k.pool(1.55, 5.0, [x, y, -0.15], 0.32, M.waterDeep, M.panel);
        for (let i = 0; i < 9; i++) {
          const kz = -2.3 + i * 0.55 + (k.r() - 0.5) * 0.2;
          k.stalk([x + (k.r() - 0.5) * 0.9, y + 0.25, kz], 0.55 + k.r() * 0.7, k.r() > 0.5 ? M.kelp : M.leafDark, 0.09, 0.2);
        }
        // Floats along the pen.
        for (let z = -2.4; z <= 2.2; z += 0.6) k.sphere(0.06, M.hazard, [x + 0.7, y + 0.3, z]);
      }
      // Service gantry.
      const gz = lv >= 3 ? 0.4 : -2.75;
      for (const x of [-2.75, 2.75]) {
        k.box([0.16, 1.7, 0.16], M.hull, [x, y, gz]);
        k.box([0.3, 0.1, 0.3], M.trim, [x, y, gz]);
      }
      k.box([5.7, 0.18, 0.35], M.hull, [0, y + 1.7, gz]);
      k.box([5.7, 0.04, 0.05], M.hazard, [0, y + 1.88, gz - 0.15]);
      k.box([0.4, 0.3, 0.4], M.hazard, [0.9, y + 1.4, gz]);
      k.box([0.3, 0.1, 0.3], M.amber, [-1.8, y + 1.62, gz]);
      if (lv >= 2) {
        hall(k, 1.6, 1.0, 1.0, [-1.9, y, 2.4], { roof: 'gable', roofMat: acc, accent: acc, door: 'e', rotRoof: false });
        // Drying rack with hanging fronds.
        k.box([2.2, 0.06, 0.06], M.wood, [1.0, y + 1.0, 2.4]);
        for (const x of [0, 2.0]) k.box([0.06, 1.0, 0.06], M.wood, [x, y, 2.4]);
        for (let i = 0; i < 7; i++) k.box([0.1, 0.55, 0.04], M.kelp, [0.15 + i * 0.28, y + 0.45, 2.4]);
      }
      if (lv >= 3) {
        const head = k.bobber([0.9, y + 1.2, gz], 0.12);
        k.box([0.6, 0.2, 0.6], M.hazard, [0, 0, 0], head);
        k.box([0.04, 0.5, 0.04], M.steel, [0, -0.5, 0], head);
        k.box([0.5, 0.1, 0.3], M.steel, [0, -0.55, 0], head);
        for (const x of [-2.75, 2.75]) k.box([0.25, 0.08, 0.12], M.lantern, [x, y + 1.95, gz]);
      }
    },
  },

  press: {
    notes: ['A sawtooth workshop with a kelp hopper', 'A second hopper and a loading conveyor', 'A robotic stacker and a heat stack'],
    build(k, lv, acc) {
      const y = k.foundation(3.8, 3.8);
      const top = hall(k, 2.6, 1.4, 2.2, [-0.45, y, -0.55], { roof: 'saw', roofMat: M.panel, accent: acc, door: 's' });
      k.sign([-0.45, y + 1.05, 0.55], 's', acc, 1.0);
      // Hopper silo.
      const sx = 1.2, sz = -1.0;
      k.cyl(0.45, 1.6, M.hull, [sx, y + 0.6, sz], 18);
      k.taper(0.12, 0.45, 0.6, M.hull, [sx, y, sz], 18);
      for (const [lx, lz] of [[0.35, 0.35], [-0.35, 0.35], [0.35, -0.35], [-0.35, -0.35]]) k.box([0.06, 0.7, 0.06], M.darkSteel, [sx + lx, y, sz + lz]);
      k.cone(0.48, 0.3, acc, [sx, y + 2.2, sz]);
      k.pipeRun([[sx, y + 1.9, sz], [0.6, y + 1.9, sz], [0.6, top + 0.3, -0.5]], 0.07, M.steel);
      pallets(k, [-1.3, y, 1.4], 3, [accent(0x7bc96f)]);
      if (lv >= 2) {
        k.cyl(0.38, 1.3, M.hull, [1.3, y + 0.6, 0.1], 18);
        k.taper(0.1, 0.38, 0.6, M.hull, [1.3, y, 0.1], 18);
        k.cone(0.4, 0.25, acc, [1.3, y + 1.9, 0.1]);
        conveyor(k, [1.3, 1.6], [-0.2, 1.6], y + 0.45);
      }
      if (lv >= 3) {
        k.chimney([-1.4, top, -1.2], 1.2, 0.16, 'steam');
        // Robot arm.
        const base: V3 = [0.6, y, 1.2];
        k.cyl(0.2, 0.3, M.trim, base, 12);
        const arm = k.spinner([base[0], y + 0.3, base[2]], 'y', 0.9);
        k.box([0.14, 0.7, 0.14], M.hazard, [0, 0, 0], arm);
        const fore = k.box([0.7, 0.12, 0.12], M.hazard, [0.3, 0.68, 0], arm);
        fore.rotation.z = -0.3;
        k.box([0.16, 0.16, 0.2], M.trim, [0.62, 0.5, 0], arm);
      }
    },
  },

  teaDryer: {
    notes: ['A glass drying house with racks of kelp', 'A second drying house and sacks of tea', 'A heat-recovery stack and roof fans'],
    build(k, lv, acc) {
      const y = k.foundation(3.8, 3.8);
      const shed = (z: number, len: number) => {
        k.rbox([len, 0.45, 1.5], M.hullWarm, [0, y, z], 0.06);
        for (let i = 0; i < 4; i++) {
          k.box([len - 0.3, 0.04, 0.2], M.wood, [0, y + 0.55 + (i % 2) * 0.25, z - 0.5 + i * 0.33]);
          k.box([len - 0.35, 0.2, 0.03], M.kelp, [0, y + 0.62 + (i % 2) * 0.25, z - 0.5 + i * 0.33]);
        }
        const roof = barrel(k, len, 0.75, M.dome, [0, y + 0.45, z]);
        roof.renderOrder = 2;
        k.box([0.08, 0.75, 1.5], M.trim, [len / 2, y + 0.45, z]).scale.y = 0.75;
      };
      shed(-0.8, 3.2);
      // Brick heat stove with a vent.
      k.rbox([0.9, 0.9, 0.8], accent(0xa65a3f, 0.9), [1.3, y, 1.15], 0.05);
      k.chimney([1.3, y + 0.9, 1.15], 1.0, 0.14, 'smoke', M.darkSteel);
      k.box([0.3, 0.2, 0.04], M.magma, [1.3, y + 0.2, 1.57]);
      // Sacks of tea.
      for (let i = 0; i < (lv >= 2 ? 5 : 3); i++) k.sphere([0.2, 0.17, 0.15], accent(0x9c8a5a, 0.95), [-1.4 + i * 0.32, y + 0.15, 1.4]);
      k.sign([-0.5, y + 0.2, 1.65], 's', acc, 0.7);
      if (lv >= 2) shed(0.75, 1.6);
      if (lv >= 3) {
        k.fan([-1.2, y + 1.25, -0.8], 0.45);
        k.fan([0.4, y + 1.25, -0.8], 0.45);
        k.pipeRun([[1.3, y + 1.5, 1.15], [1.3, y + 1.5, 0.3], [0.9, y + 1.2, 0.3]], 0.06, M.copper);
      }
    },
  },

  dredge: {
    notes: ['A derrick with a swinging boom over a scrap heap', 'A sorting shed and a magnet crane', 'A taller derrick, floodlights and a scrap press'],
    build(k, lv, acc) {
      const y = k.foundation(3.8, 3.8, 0.2, M.concreteDark);
      // Scrap heap.
      for (let i = 0; i < (lv >= 2 ? 11 : 7); i++) {
        const mat = [M.rust, M.darkSteel, M.rust, M.steel][i % 4];
        k.blob(0.25 + k.r() * 0.3, mat, [-0.9 + (k.r() - 0.5) * 1.3, y + 0.15 + k.r() * 0.3, 0.9 + (k.r() - 0.5) * 1.3]);
      }
      k.box([0.9, 0.08, 0.06], M.rust, [-0.6, y + 0.5, 0.6]).rotation.z = 0.6;
      // Derrick.
      const h = lv >= 3 ? 3.6 : 2.8;
      const dx = 0.95, dz = -0.95;
      for (const [x, z] of [[0.3, 0.3], [-0.3, 0.3], [0.3, -0.3], [-0.3, -0.3]]) {
        const leg = k.box([0.07, h, 0.07], M.hazard, [dx + x * 0.8, y, dz + z * 0.8]);
        leg.rotation.set(-z * 0.08, 0, x * 0.08);
      }
      for (let yy = 0.5; yy < h; yy += 0.6) k.box([0.46, 0.04, 0.46], M.hazard, [dx, y + yy, dz]);
      k.rbox([0.7, 0.55, 0.7], M.hull, [dx, y + 0.5, dz], 0.05);
      k.box([0.72, 0.22, 0.4], M.glass, [dx, y + 0.75, dz + 0.16]);
      const boom = k.spinner([dx, y + h, dz], 'y', 0.22);
      k.box([0.4, 0.3, 0.4], M.hazard, [0, 0, 0], boom);
      k.box([2.8, 0.14, 0.16], M.hazard, [1.2, 0.25, 0], boom);
      k.box([0.6, 0.3, 0.3], M.concreteDark, [-0.45, 0.15, 0], boom);
      k.box([0.02, 1.6, 0.02], M.trim, [2.4, -1.3, 0], boom);
      k.hemi(0.22, M.darkSteel, [2.4, -1.55, 0], 0.8, boom).rotation.x = Math.PI;
      k.sphere(0.06, M.red, [0, 0.5, 0], boom).userData = { blink: 1.1 };
      if (lv >= 2) {
        hall(k, 1.3, 0.9, 1.2, [1.1, y, 1.2], { roof: 'gable', roofMat: M.rust, accent: acc, door: 'w' });
        conveyor(k, [0.4, 1.1], [-0.4, 0.3], y + 0.6, 0.3);
      }
      if (lv >= 3) {
        for (const [x, z] of [[-1.7, -1.7], [1.7, 1.7]]) {
          k.cyl(0.04, 1.8, M.trim, [x, y, z], 6);
          k.box([0.3, 0.15, 0.1], M.lantern, [x, y + 1.8, z]);
        }
        k.rbox([0.8, 0.6, 0.6], M.darkSteel, [-1.3, y, -1.3], 0.05);
        k.box([0.5, 0.3, 0.5], M.rust, [-1.3, y + 0.6, -1.3]);
      }
    },
  },

  kelpForest: {
    notes: ['A wild kelp bed with marker buoys', 'A denser bed and a floating research raft', 'A sensor mast and glowing plankton'],
    build(k, lv) {
      // No foundation: open water with a rocky rim.
      k.pool(3.8, 3.8, [0, -0.1, 0], 0.32, M.waterDeep, M.basaltLight);
      for (let i = 0; i < 6; i++) k.blob(0.2 + k.r() * 0.15, M.basaltLight, [(k.r() - 0.5) * 3.6, 0.15, (i % 2 ? 1.8 : -1.8) * (0.7 + k.r() * 0.3)]);
      const n = lv >= 2 ? 26 : 16;
      for (let i = 0; i < n; i++) {
        k.stalk([(k.r() - 0.5) * 3.2, 0.12, (k.r() - 0.5) * 3.2], 0.5 + k.r() * 1.1, [M.kelp, M.leafDark, M.leaf][i % 3], 0.08 + k.r() * 0.05, 0.22);
      }
      for (const [x, z] of [[-1.5, -1.5], [1.5, 1.4]]) {
        const b = k.bobber([x, 0.22, z], 0.05);
        k.cyl(0.12, 0.2, M.hazard, [0, 0, 0], 10, b);
        k.cyl(0.02, 0.4, M.trim, [0, 0.2, 0], 6, b);
        k.sphere(0.05, M.red, [0, 0.62, 0], b).userData = { blink: 0.7 };
      }
      if (lv >= 2) {
        const raft = k.bobber([0.8, 0.2, -0.9], 0.04);
        k.box([1.1, 0.1, 0.9], M.deck, [0, 0, 0], raft);
        k.rbox([0.5, 0.45, 0.45], M.hull, [-0.2, 0.1, 0], 0.05, raft);
        k.box([0.52, 0.12, 0.3], M.glass, [-0.2, 0.35, 0.08], raft);
      }
      if (lv >= 3) {
        k.antenna([-0.8, 0.2, 0.9], 1.6, true);
        for (let i = 0; i < 8; i++) k.sphere(0.04, M.cyan, [(k.r() - 0.5) * 3, 0.2, (k.r() - 0.5) * 3]).userData = { blink: 0.3 + k.r() * 0.5 };
      }
    },
  },
};

