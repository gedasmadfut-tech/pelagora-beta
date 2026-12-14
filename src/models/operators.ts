import * as THREE from 'three';
import { M, accent, type Kit } from './kit';
import { conveyor, crane, gable, hall, pad, pallets } from './parts';
import type { ModelDef } from './types';

/** A round tank of water with a rim and a ring of net floats. */
function fishTank(k: Kit, x: number, z: number, y: number, r: number) {
  k.cyl(r, 0.45, M.panel, [x, y, z], 28);
  k.ring(r, 0.05, M.trim, [x, y + 0.45, z]);
  k.cyl(r - 0.08, 0.02, M.waterDeep, [x, y + 0.41, z], 28);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    k.sphere(0.04, M.hazard, [x + Math.cos(a) * (r - 0.15), y + 0.44, z + Math.sin(a) * (r - 0.15)]);
  }
  // A few fish shadows under the surface.
  for (let i = 0; i < 3; i++) k.sphere([0.12, 0.03, 0.05], M.darkSteel, [x + (k.r() - 0.5) * r, y + 0.4, z + (k.r() - 0.5) * r]);
}

/** A steel tank on a skirt (fermenters, coolant, chemicals). */
function vessel(k: Kit, x: number, z: number, y: number, r: number, h: number, mat: THREE.Material = M.steel) {
  k.taper(r * 0.7, r, 0.35, M.darkSteel, [x, y, z], 16);
  k.cyl(r, h, mat, [x, y + 0.35, z], 20);
  k.hemi(r, mat, [x, y + 0.35 + h, z], 0.5);
  k.ring(r + 0.01, 0.03, M.trim, [x, y + 0.35 + h * 0.5, z]);
  return y + 0.35 + h + r * 0.5;
}

export const OPERATORS: Record<string, ModelDef> = {
  fishPen: {
    notes: ['Two round fish tanks and a feed silo', 'A third tank and a feed shed', 'Aerator fans and a water-quality mast'],
    build(k, lv, acc) {
      const y = k.foundation(3.8, 3.8, 0.16, M.concreteDark);
      fishTank(k, -0.85, -0.8, y, 0.85);
      fishTank(k, 0.95, 0.75, y, 0.8);
      if (lv >= 2) fishTank(k, -0.85, 1.05, y, 0.6);
      // Feed silo.
      k.cyl(0.35, 1.5, acc, [1.2, y + 0.5, -1.15], 16);
      k.taper(0.08, 0.35, 0.5, acc, [1.2, y, -1.15], 16);
      k.cone(0.38, 0.3, M.trim, [1.2, y + 2.0, -1.15]);
      k.pipeRun([[1.2, y + 1.8, -1.15], [0.2, y + 1.3, -0.9], [-0.4, y + 0.6, -0.9]], 0.04, M.steel);
      k.plume([0.95, y + 0.5, 0.75], M.steam, 0.25);
      if (lv >= 2) hall(k, 1.0, 0.8, 0.8, [1.35, y, 1.55], { roof: 'gable', roofMat: acc, accent: acc, door: 'w', windows: false });
      if (lv >= 3) {
        k.fan([-0.85, y + 0.5, -0.8], 0.4);
        k.antenna([1.7, y, -0.2], 1.6, true);
        k.box([0.25, 0.2, 0.1], M.cyan, [1.7, y + 0.9, -0.2]);
      }
    },
  },

  fillet: {
    notes: ['A refrigerated processing hall with a loading dock', 'A cold-store annex', 'An automated sorting line, a robot arm and smart cold-store panels'],
    build(k, lv, acc) {
      const y = k.foundation(3.8, 3.8);
      const top = hall(k, 2.6, 1.4, 2.0, [-0.4, y, -0.6], { roof: 'gable', roofMat: M.panel, accent: acc, door: 's' });
      k.sign([-0.4, y + 1.12, 0.42], 's', acc, 1.0);
      // Refrigeration units on the side.
      for (let i = 0; i < 2; i++) {
        k.rbox([0.5, 0.5, 0.6], M.panel, [1.25, y, -1.15 + i * 0.7], 0.04);
        k.cyl(0.18, 0.04, M.trim, [1.25, y + 0.5, -1.15 + i * 0.7], 12);
      }
      k.fan([-0.9, top + 0.45, -0.6], 0.4);
      // Dock with rubber flaps and a pallet.
      k.box([1.4, 0.3, 0.5], M.concreteDark, [-0.4, y, 0.65]);
      k.box([0.3, 0.06, 0.5], M.rubber, [-1.0, y + 0.3, 0.65]);
      pallets(k, [0.6, y, 1.3], 2, [accent(0xe8eef0)]);
      if (lv >= 2) {
        hall(k, 1.2, 1.0, 1.4, [1.2, y, 1.0], { roof: 'barrel', roofMat: M.panel, accent: acc, door: 'w', windows: false });
      }
      if (lv >= 3) {
        conveyor(k, [-1.6, 1.6], [-1.6, -0.6], y + 0.4, 0.3);
        k.chimney([0.4, top + 0.2, -1.2], 0.6, 0.1, 'steam');
        // Robot arm over the line and lit status strips on the cold store.
        const arm = k.spinner([-1.2, y, 0.9], 'y', 0.9);
        k.cyl(0.14, 0.2, M.trim, [0, 0, 0], 10, arm);
        k.box([0.1, 0.65, 0.1], acc, [0, 0.2, 0], arm);
        k.box([0.5, 0.08, 0.08], acc, [-0.2, 0.82, 0], arm);
        for (let i = 0; i < 2; i++) k.box([0.04, 0.3, 0.5], M.cyan, [1.51, y + 0.1, -1.15 + i * 0.7]);
      }
    },
  },

  algaePond: {
    notes: ['Two glowing algae raceways with paddle wheels', 'Glass photobioreactor tubes', 'A second tube bank and a harvest skimmer'],
    build(k, lv) {
      const y = k.foundation(3.8, 3.8, 0.16, M.concreteDark);
      for (const x of [-0.85, 0.85]) {
        k.rbox([1.5, 0.35, 3.4], M.panel, [x, y, 0], 0.4);
        // Algae sits recessed below the rim, so the surfaces never fight.
        k.rbox([1.25, 0.04, 3.1], M.algae, [x, y + 0.25, 0], 0.35);
        k.box([0.08, 0.08, 2.0], M.panel, [x, y + 0.27, 0]);
        // Paddle wheel.
        const wheel = k.spinner([x, y + 0.5, -1.1], 'x', 1.6);
        for (let i = 0; i < 4; i++) {
          const p = new THREE.Group();
          p.rotation.x = (i * Math.PI) / 4;
          wheel.add(p);
          k.box([0.55, 0.35, 0.03], M.hull, [0, -0.175, 0], p);
        }
        k.box([0.06, 0.5, 0.06], M.trim, [x - 0.33, y + 0.3, -1.1]);
        k.box([0.06, 0.5, 0.06], M.trim, [x + 0.33, y + 0.3, -1.1]);
      }
      if (lv >= 2) {
        // Glass tube bank along the back edge.
        for (let i = 0; i < 5; i++) {
          k.pipe([-1.6, y + 0.55 + i * 0.2, 1.78], [1.6, y + 0.55 + i * 0.2, 1.78], 0.05, M.algae);
        }
        for (const x of [-1.75, 1.75]) k.box([0.1, 1.8, 0.2], M.steel, [x, y, 1.75]);
      }
      if (lv >= 3) {
        for (let i = 0; i < 4; i++) k.pipe([-1.8, y + 0.55 + i * 0.2, -0.2], [-1.8, y + 0.55 + i * 0.2, 1.5], 0.045, M.algae);
        const skim = k.bobber([0.85, y + 0.6, 0.6], 0.05);
        k.box([1.5, 0.12, 0.25], M.hazard, [0, 0, 0], skim);
        k.box([0.3, 0.25, 0.25], M.hull, [0.55, 0.12, 0], skim);
      }
    },
  },

  fiberMill: {
    notes: ['A sawtooth mill with spinning drums', 'A drying tower and bobbin racks', 'Roof fans and a second line'],
    build(k, lv, acc) {
      const y = k.foundation(3.8, 3.8);
      const top = hall(k, 2.4, 1.3, 2.3, [-0.55, y, -0.3], { roof: 'saw', accent: acc, door: 's' });
      // Spinning drums outside.
      for (let i = 0; i < 2; i++) {
        const drum = k.spinner([1.25, y + 0.55, -1.2 + i * 0.75], 'z', 1.2 + i);
        k.cyl(0.32, 0.55, M.steel, [0, -0.275, 0], 16, drum).rotation.x = Math.PI / 2;
        k.ring(0.33, 0.03, acc, [0, 0, 0.2], 0, drum);
        k.box([0.15, 0.55, 0.6], M.darkSteel, [1.25, y, -1.2 + i * 0.75]);
      }
      // Fibre bales.
      for (let i = 0; i < 3; i++) k.cyl(0.2, 0.35, accent(0x9fd38a, 0.9), [-1.3 + i * 0.45, y, 1.45], 14);
      if (lv >= 2) {
        k.rbox([0.8, 2.4, 0.8], M.hull, [1.3, y, 1.25], 0.06);
        k.windows(0.8, 0.8, [1.3, y + 0.4, 1.25], 3, 0.6, { pane: [0.2, 0.3], gap: 0.2, sides: ['s', 'w'] });
        k.cone(0.5, 0.4, acc, [1.3, y + 2.4, 1.25]);
        for (let i = 0; i < 4; i++) k.cyl(0.06, 0.25, accent(0xe9e2c9), [-1.5 + i * 0.25, y + 0.05, 0.95], 8);
      }
      if (lv >= 3) {
        k.fan([-1.2, top + 0.6, -1.1], 0.4);
        k.fan([0.1, top + 0.6, -1.1], 0.4);
        k.chimney([-0.55, top, 0.6], 0.8, 0.12, 'steam');
      }
    },
  },

  tailor: {
    notes: ['A corner workshop with a shop window and awning', 'A sewing loft upstairs', 'A delivery pad and window boxes'],
    build(k, lv, acc) {
      const y = k.foundation(3.8, 3.8, 0.16, M.paver);
      const wall = accent(0xe9d7c0, 0.8);
      k.rbox([2.6, 1.1, 2.2], wall, [-0.3, y, -0.4], 0.07);
      // Shop window with mannequins.
      k.box([1.6, 0.75, 0.04], M.windowCool, [-0.6, y + 0.12, 0.72]);
      for (let i = 0; i < 2; i++) {
        k.cyl(0.08, 0.5, accent([0xc7b2e6, 0xe07a5f][i]), [-1.0 + i * 0.6, y + 0.12, 0.55], 10);
        k.sphere(0.07, M.hullWarm, [-1.0 + i * 0.6, y + 0.7, 0.55]);
      }
      k.door([0.6, y, 0.7], 's', undefined, 0.45, 0.8);
      // Striped awning.
      for (let i = 0; i < 6; i++) {
        const a = k.box([0.42, 0.04, 0.55], i % 2 ? M.hull : acc, [-1.35 + i * 0.42, y + 0.98, 0.95]);
        a.rotation.x = 0.35;
      }
      k.sign([-0.3, y + 1.15, 0.72], 's', acc, 1.2);
      let top = y + 1.1;
      if (lv >= 2) {
        k.rbox([2.2, 0.95, 1.9], M.hullWarm, [-0.4, top, -0.55], 0.07);
        k.windows(2.2, 1.9, [-0.4, top + 0.05, -0.55], 1, 0.9, { pane: [0.5, 0.5], gap: 0.2, sides: ['s', 'w'] });
        top += 0.95;
      }
      gable(k, lv >= 2 ? 2.2 : 2.6, 0.5, lv >= 2 ? 1.9 : 2.2, accent(0x7a5a8a, 0.8), [lv >= 2 ? -0.4 : -0.3, top, lv >= 2 ? -0.55 : -0.4]);
      // Fabric bolts.
      for (let i = 0; i < 4; i++) {
        const b = k.cyl(0.09, 0.6, accent([0x3fb7c4, 0xe8a88f, 0xd8c27a, 0x9fd38a][i], 0.9), [1.45, y + 0.1 + i * 0.19, -1.0], 10);
        b.rotation.x = Math.PI / 2;
        b.position.z = -1.0;
      }
      if (lv >= 3) {
        pad(k, [1.25, y, 1.25], 0.5);
        k.planter([-1.0, y + 1.25, 0.82], 0.6, 0.18, M.wood);
        k.planter([0.2, y + 1.25, 0.82], 0.6, 0.18, M.wood);
      }
    },
  },

  brewery: {
    notes: ['A brick brewhouse with copper kettles', 'Steel fermentation tanks and a barrel stack', 'A tasting terrace with lanterns'],
    build(k, lv, acc) {
      const y = k.foundation(3.8, 3.8);
      const brick = accent(0xa65a3f, 0.9);
      k.rbox([2.0, 1.5, 1.8], brick, [-0.8, y, -0.8], 0.05);
      k.windows(2.0, 1.8, [-0.8, y + 0.2, -0.8], 2, 0.62, { pane: [0.3, 0.4], gap: 0.3, sides: ['s', 'w'] });
      gable(k, 2.0, 0.6, 1.8, M.darkSteel, [-0.8, y + 1.5, -0.8]);
      k.chimney([-1.4, y + 1.5, -1.3], 1.1, 0.14, 'steam', brick);
      // Copper kettles with domes.
      for (const [x, z] of [[0.8, -1.1], [0.8, -0.1]] as [number, number][]) {
        k.cyl(0.42, 0.9, M.copper, [x, y, z], 20);
        k.hemi(0.42, M.copper, [x, y + 0.9, z], 0.7);
        k.cyl(0.06, 0.4, M.copper, [x, y + 1.2, z], 8);
        k.ring(0.43, 0.03, M.brass, [x, y + 0.45, z]);
      }
      k.pipeRun([[0.8, y + 1.55, -1.1], [0.8, y + 1.55, -0.1]], 0.04, M.copper);
      k.pipeRun([[0.4, y + 0.8, -0.6], [0.2, y + 0.8, -0.6]], 0.05, M.copper);
      // Barrels.
      for (let i = 0; i < (lv >= 2 ? 6 : 3); i++) {
        const b = k.cyl(0.17, 0.38, M.wood, [-1.5 + (i % 3) * 0.38, y + 0.17 + Math.floor(i / 3) * 0.33, 0.6], 12);
        b.rotation.x = Math.PI / 2;
      }
      if (lv >= 2) for (let i = 0; i < 3; i++) vessel(k, -0.2 + i * 0.6, 1.2, y, 0.22, 1.1);
      if (lv >= 3) {
        k.box([1.6, 0.08, 0.9], M.deck, [1.0, y, 1.3]);
        for (const x of [0.6, 1.4]) {
          k.cyl(0.25, 0.04, M.wood, [x, y + 0.45, 1.3], 12);
          k.cyl(0.03, 0.45, M.trim, [x, y, 1.3], 6);
          k.cone(0.45, 0.25, acc, [x, y + 1.0, 1.3]);
          k.cyl(0.02, 1.0, M.trim, [x, y, 1.3], 6);
        }
        for (let i = 0; i < 5; i++) k.sphere(0.04, M.lantern, [0.3 + i * 0.35, y + 1.3, 1.75]);
      }
    },
  },

  recycler: {
    notes: ['A furnace hall with a glowing crucible and a scrap hopper', 'A second furnace and plate stacks', 'A slag crane and an exhaust scrubber'],
    build(k, lv, acc) {
      const y = k.foundation(3.8, 3.8, 0.2, M.concreteDark);
      const top = hall(k, 2.2, 1.6, 2.2, [-0.6, y, -0.6], { roof: 'flat', mat: M.panel, accent: acc, door: 'e' });
      k.box([0.8, 0.5, 0.04], M.magma, [-0.6, y + 0.3, 0.52]);
      k.box([1.0, 0.08, 0.1], M.trim, [-0.6, y + 0.82, 0.54]);
      k.chimney([-1.2, top, -1.2], 1.9, 0.22, 'smoke', M.darkSteel);
      // Scrap hopper.
      k.taper(0.25, 0.6, 0.8, M.rust, [1.1, y + 0.6, -1.1], 4);
      for (const [x, z] of [[0.4, 0.4], [-0.4, 0.4], [0.4, -0.4], [-0.4, -0.4]]) k.box([0.06, 0.6, 0.06], M.darkSteel, [1.1 + x, y, -1.1 + z]);
      for (let i = 0; i < 5; i++) k.blob(0.15, M.rust, [1.1 + (k.r() - 0.5) * 0.5, y + 1.4, -1.1 + (k.r() - 0.5) * 0.5]);
      conveyor(k, [1.1, -0.5], [0.6, 0.0], y + 0.5, 0.28);
      // Alloy plate stacks.
      for (let i = 0; i < (lv >= 2 ? 3 : 2); i++) for (let j = 0; j < 4; j++) k.box([0.5, 0.05, 0.35], M.steel, [-1.4 + i * 0.6, y + j * 0.06, 1.4]);
      if (lv >= 2) {
        k.cyl(0.45, 1.2, M.darkSteel, [1.1, y, 0.9], 16);
        k.cone(0.48, 0.35, M.darkSteel, [1.1, y + 1.2, 0.9]);
        k.box([0.3, 0.25, 0.04], M.magma, [1.1, y + 0.3, 1.36]);
        k.chimney([1.1, y + 1.55, 0.9], 0.9, 0.12, 'smoke', M.darkSteel);
      }
      if (lv >= 3) {
        crane(k, [1.6, y, -0.2], 1.6, 1.4, 0.25);
        k.rbox([0.8, 0.8, 0.6], M.panel, [-0.6, top, 0.0], 0.05);
        k.fan([-0.6, top + 0.8, 0.0], 0.45);
      }
    },
  },

  medBay: {
    notes: ['A clean clinic with a glass entrance and a lit cross', 'A ward wing and a drone ambulance pad', 'A healing garden and a rooftop solar canopy'],
    build(k, lv, acc) {
      const y = k.foundation(3.8, 3.8, 0.16, M.paver);
      const top = y + 1.3;
      k.rbox([2.8, 1.3, 2.0], M.hull, [-0.3, y, -0.7], 0.25);
      k.windows(2.8, 2.0, [-0.3, y + 0.35, -0.7], 1, 0.9, { pane: [0.5, 0.45], gap: 0.22, mat: M.windowCool, sides: ['s', 'w', 'e'] });
      k.band(2.8, 2.0, y + 1.0, acc, 0.12, 0.02, [-0.3, -0.7]);
      // Glass entrance.
      k.rbox([1.0, 0.9, 0.6], M.glass, [-0.3, y, 0.55], 0.15);
      k.box([1.2, 0.08, 0.8], M.hull, [-0.3, y + 0.9, 0.6]);
      // Cross sign.
      const cx = 0.9, cz = 0.32;
      k.box([0.5, 0.16, 0.06], M.green, [cx, y + 1.0, cz]);
      k.box([0.16, 0.5, 0.06], M.green, [cx, y + 0.83, cz]);
      k.railing(2.7, 1.9, top, [-0.3, -0.7], 0.3);
      if (lv >= 2) {
        k.rbox([1.0, 0.9, 1.6], M.hull, [1.4, y, -0.6], 0.2);
        k.windows(1.0, 1.6, [1.4, y + 0.15, -0.6], 1, 0.7, { pane: [0.3, 0.4], gap: 0.2, mat: M.windowCool, sides: ['e', 'n'] });
        pad(k, [-0.6, top, -0.8], 0.6);
      }
      if (lv >= 3) {
        k.planter([-1.3, y, 1.4], 0.9, 0.5);
        k.tree([0.5, y, 1.45], 0.8);
        k.planter([1.4, y, 1.4], 0.6, 0.6);
        k.solar([0.6, top, -0.6], 1.0, 0.8, 0.2);
      }
    },
  },

  stormWall: {
    notes: ['A field mast with induction coils', 'A taller mast and a second emitter ring', 'A pulsing shield core'],
    build(k, lv, acc) {
      const y = k.foundation(1.85, 1.85, 0.2, M.concreteDark);
      const h = lv >= 2 ? 3.6 : 2.8;
      k.rbox([1.1, 0.5, 1.1], M.panel, [0, y, 0], 0.08);
      for (const [x, z] of [[0.45, 0.45], [-0.45, 0.45], [0.45, -0.45], [-0.45, -0.45]]) k.box([0.12, 0.3, 0.12], M.hazard, [x, y + 0.5, z]);
      k.taper(0.22, 0.1, h, M.steel, [0, y + 0.5, 0], 12);
      // Coils.
      for (let i = 0; i < 4; i++) k.cyl(0.2 - i * 0.02, 0.18, M.copper, [0, y + 0.8 + i * 0.35, 0], 14);
      const ringY = y + 0.5 + h * 0.85;
      k.pulse(k.ring(0.5, 0.04, M.violet, [0, ringY, 0]), 2.5);
      if (lv >= 2) k.pulse(k.ring(0.7, 0.035, M.violet, [0, ringY - 0.6, 0]), 2);
      k.sphere(0.12, lv >= 3 ? M.violet : acc, [0, y + 0.55 + h, 0]);
      if (lv >= 3) {
        const core = k.sphere(0.28, M.violet, [0, ringY + 0.5, 0]);
        k.pulse(core, 3);
      }
      k.sphere(0.05, M.red, [0.3, y + 0.55, 0.3]).userData = { blink: 0.6 };
    },
  },

  reefRestorer: {
    notes: ['A coastal lab with coral frames ready to sink', 'More frames, a lowering crane and bubbles', 'A submersible drone in its cradle'],
    build(k, lv, acc) {
      const y = k.foundation(3.8, 3.8, 0.16, M.concreteDark);
      const top = hall(k, 1.8, 1.1, 1.3, [-0.9, y, -1.15], { roof: 'flat', accent: acc, door: 's', windowMat: M.windowCool });
      k.antenna([-1.5, top, -1.4], 1.0, true);
      // Coral frames on racks.
      const frames = lv >= 2 ? 6 : 3;
      for (let i = 0; i < frames; i++) {
        const x = -1.4 + (i % 3) * 0.75, z = 0.4 + Math.floor(i / 3) * 0.8;
        k.box([0.6, 0.06, 0.6], M.steel, [x, y + 0.3, z]);
        for (const [ox, oz] of [[0.26, 0.26], [-0.26, 0.26], [0.26, -0.26], [-0.26, -0.26]]) k.box([0.04, 0.3, 0.04], M.steel, [x + ox, y, z + oz]);
        const cm = [M.coral, M.coralPink, M.coralPurple][i % 3];
        for (let j = 0; j < 3; j++) k.blob(0.1 + k.r() * 0.08, cm, [x + (k.r() - 0.5) * 0.35, y + 0.45, z + (k.r() - 0.5) * 0.35], true);
      }
      // Water pool for testing frames.
      k.pool(1.2, 1.6, [1.2, y, -0.9], 0.3, M.water);
      k.plume([1.2, y + 0.35, -0.9], M.steam, 0.2);
      if (lv >= 2) crane(k, [1.4, y, 1.3], 1.5, 1.3, 0.2);
      if (lv >= 3) {
        k.box([1.0, 0.25, 0.5], M.trim, [1.2, y + 0.3, -0.2]);
        k.sphere([0.45, 0.22, 0.22], M.hazard, [1.2, y + 0.75, -0.2]);
        k.sphere([0.14, 0.14, 0.14], M.glass, [1.6, y + 0.78, -0.2]);
        k.cyl(0.08, 0.12, M.trim, [0.8, y + 0.7, -0.2]).rotation.z = Math.PI / 2;
      }
    },
  },

  solar: {
    notes: ['Two rows of panels and an inverter cabinet', 'Four rows and a battery container', 'A weather mast and maintenance walkways'],
    build(k, lv, acc) {
      const y = k.foundation(3.8, 3.8, 0.12, M.concreteDark);
      // Gravel between the rows.
      const rows = lv >= 2 ? 4 : 2;
      for (let i = 0; i < rows; i++) {
        const z = -1.35 + i * 0.85;
        for (let j = 0; j < 3; j++) k.solar([-1.05 + j * 1.0, y, z], 0.9, 0.65, 0.5);
      }
      k.rbox([0.5, 0.6, 0.35], M.panel, [1.6, y, 1.55], 0.04);
      k.box([0.2, 0.06, 0.02], M.green, [1.6, y + 0.45, 1.73]);
      if (lv >= 2) {
        k.rbox([1.2, 0.6, 0.5], acc, [0.4, y, 1.55], 0.05);
        for (let i = 0; i < 4; i++) k.box([0.02, 0.4, 0.46], M.trim, [-0.1 + i * 0.3, y + 0.1, 1.55]);
      }
      if (lv >= 3) {
        k.antenna([-1.6, y, 1.55], 1.8);
        const anem = k.spinner([-1.6, y + 1.5, 1.55], 'y', 3);
        for (let i = 0; i < 3; i++) {
          const a = (i / 3) * Math.PI * 2;
          k.sphere(0.06, M.panel, [Math.cos(a) * 0.18, 0, Math.sin(a) * 0.18], anem);
        }
        for (const z of [-0.95, 0.75]) k.box([3.5, 0.03, 0.2], M.steel, [0, y + 0.02, z]);
      }
    },
  },

  tidal: {
    notes: ['A turbine house with a sea rotor', 'A second rotor and a substation', 'Transmission pylons and a control mast'],
    build(k, lv, acc) {
      const y = k.foundation(3.8, 3.8, 0.2, M.concreteDark);
      // Water channel with the rotor.
      const rotor = (z: number) => {
        k.pool(3.6, 0.9, [0, y - 0.2, z], 0.3, M.waterDeep, M.concrete);
        const r = k.spinner([0, y + 0.1, z], 'x', 1.4);
        for (let i = 0; i < 3; i++) {
          const b = new THREE.Group();
          b.rotation.x = (i * Math.PI * 2) / 3;
          r.add(b);
          k.box([0.25, 0.55, 0.08], M.hull, [0, 0, 0], b);
        }
        k.cyl(0.12, 3.3, M.darkSteel, [0, 0, 0], 12, r).rotation.z = Math.PI / 2;
        for (const x of [-1.3, 1.3]) k.box([0.2, 0.55, 0.9], M.panel, [x, y - 0.2, z]);
      };
      rotor(-1.25);
      const top = hall(k, 2.0, 1.2, 1.1, [-0.7, y, 0.15], { roof: 'flat', accent: acc, door: 's' });
      k.fan([-1.2, top + 0.08, 0.15], 0.4);
      k.box([0.6, 0.06, 0.02], M.cyan, [-0.7, y + 0.95, 0.72]);
      if (lv >= 2) {
        rotor(1.3);
        k.rbox([0.9, 0.9, 0.8], M.panel, [1.2, y, 0.15], 0.04);
        for (let i = 0; i < 3; i++) k.cyl(0.05, 0.4, M.hull, [0.95 + i * 0.25, y + 0.9, 0.15], 8);
      }
      if (lv >= 3) {
        for (const x of [-1.6, 1.6]) {
          k.taper(0.12, 0.05, 2.6, M.steel, [x, y, lv >= 2 ? 0.75 : 0.9], 4);
          k.box([0.7, 0.05, 0.05], M.steel, [x, y + 2.3, 0.75]);
        }
        k.pipe([-1.6, y + 2.3, 0.75], [1.6, y + 2.3, 0.75], 0.012, M.trim);
        k.antenna([0.1, top, 0.4], 1.2, true);
      }
    },
  },
};

