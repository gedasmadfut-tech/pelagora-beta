import * as THREE from 'three';
import { M, accent, type Kit } from './kit';
import { barrel, conveyor, crane, hall, pad, pallets } from './parts';
import type { ModelDef } from './types';

/** A tall process vessel with a sight-glass band. */
function column(k: Kit, x: number, z: number, y: number, r: number, h: number, band = M.algae) {
  k.cyl(r, h, M.hull, [x, y, z], 20);
  k.hemi(r, M.hull, [x, y + h, z], 0.5);
  k.cyl(r + 0.01, 0.25, band, [x, y + h * 0.55, z], 20);
  k.ring(r + 0.02, 0.03, M.trim, [x, y + 0.08, z]);
  k.ring(r + 0.02, 0.03, M.trim, [x, y + h * 0.55 - 0.03, z]);
  k.ring(r + 0.02, 0.03, M.trim, [x, y + h * 0.55 + 0.28, z]);
}

/** A cooling tower with a fan on top. */
function cooler(k: Kit, x: number, z: number, y: number, s = 0.8, steam = true) {
  k.rbox([s, s * 0.8, s], M.panel, [x, y, z], 0.05);
  for (let i = 1; i < 4; i++) k.box([s + 0.02, 0.03, s + 0.02], M.trim, [x, y + i * s * 0.2, z]);
  k.cyl(s * 0.38, 0.12, M.trim, [x, y + s * 0.8, z], 16);
  const f = k.spinner([x, y + s * 0.8 + 0.1, z], 'y', 4);
  k.box([s * 0.6, 0.02, 0.08], M.steel, [0, 0, 0], f);
  k.box([0.08, 0.02, s * 0.6], M.steel, [0, 0, 0], f);
  if (steam) k.plume([x, y + s * 0.8 + 0.3, z], M.steam, 0.3);
}

export const SPECIALISTS: Record<string, ModelDef> = {
  silicaDredge: {
    notes: ['A sand pump, a cyclone separator and a silica heap', 'A second cyclone and a stacker conveyor', 'Dewatering screens and floodlights'],
    build(k, lv, acc) {
      const y = k.foundation(3.8, 3.8, 0.2, M.concreteDark);
      const sand = accent(0xe6dcc0, 0.95);
      k.cone(1.0, 0.9, sand, [-0.8, y, 0.8]);
      k.cone(0.55, 0.5, sand, [-1.4, y, -0.2]);
      // Cyclone separator on legs.
      const cyclone = (x: number, z: number) => {
        for (const [ox, oz] of [[0.3, 0.3], [-0.3, 0.3], [0.3, -0.3], [-0.3, -0.3]]) k.box([0.06, 1.0, 0.06], M.hazard, [x + ox, y, z + oz]);
        k.taper(0.1, 0.4, 0.7, M.hull, [x, y + 0.9, z], 16);
        k.cyl(0.4, 0.6, M.hull, [x, y + 1.6, z], 16);
        k.ring(0.41, 0.03, acc, [x, y + 2.0, z]);
        k.cyl(0.1, 0.35, M.steel, [x, y + 2.2, z], 8);
      };
      cyclone(1.0, -1.0);
      k.pipeRun([[1.0, y + 2.4, -1.0], [1.8, y + 2.4, -1.0], [1.8, y + 0.2, -1.0], [1.95, y - 0.2, -1.0]], 0.1, M.hazardDark);
      conveyor(k, [1.0, -0.4], [-0.4, 0.6], y + 0.7, 0.3);
      k.rbox([0.8, 0.7, 0.8], M.panel, [1.3, y, 1.2], 0.05);
      k.box([0.6, 0.2, 0.04], M.windowCool, [1.3, y + 0.4, 1.62]);
      if (lv >= 2) {
        cyclone(-0.1, -1.3);
        k.pipeRun([[-0.1, y + 2.4, -1.3], [1.0, y + 2.4, -1.0]], 0.08, M.hazardDark);
      }
      if (lv >= 3) {
        for (let i = 0; i < 3; i++) {
          const s = k.box([0.9, 0.05, 0.6], M.steel, [0.3 + i * 0.05, y + 0.6 + i * 0.12, 1.25 - i * 0.0]);
          s.rotation.z = 0.15;
        }
        for (const [x, z] of [[-1.75, -1.75], [1.75, 0.2]]) {
          k.cyl(0.04, 2.0, M.trim, [x, y, z], 6);
          k.box([0.35, 0.15, 0.12], M.lantern, [x, y + 2.0, z]);
        }
      }
    },
  },

  glassworks: {
    notes: ['A furnace hall with twin glowing stacks and a float line', 'Racks of smart-glass panes and a second line', 'A glass showroom dome'],
    build(k, lv, acc) {
      const y = k.foundation(5.8, 5.8);
      const top = hall(k, 3.4, 1.8, 2.4, [-0.9, y, -1.4], { roof: 'saw', accent: acc, door: 's' });
      for (const x of [-2.0, -0.6]) {
        k.chimney([x, top + 0.5, -2.0], 2.0, 0.26, 'smoke', M.panel);
        k.ring(0.29, 0.05, M.magma, [x, top + 1.4, -2.0]);
      }
      // Float line: a long low shed with a glowing ribbon of glass.
      const floatLine = (z: number) => {
        k.rbox([4.6, 0.6, 0.7], M.hull, [0, y, z], 0.08);
        k.box([4.2, 0.03, 0.35], M.magma, [0, y + 0.6, z]);
        k.box([4.4, 0.06, 0.08], M.trim, [0, y + 0.6, z - 0.3]);
        k.box([4.4, 0.06, 0.08], M.trim, [0, y + 0.6, z + 0.3]);
        for (let x = -2.0; x <= 2.0; x += 0.8) k.box([0.08, 0.5, 0.75], M.trim, [x, y + 0.6, z]);
      };
      floatLine(0.6);
      // Finished panes.
      const panes = (x0: number, n: number) => {
        for (let i = 0; i < n; i++) {
          k.box([0.05, 0.9, 0.7], M.windowCool, [x0 + i * 0.14, y, 2.2]).rotation.z = 0.1;
        }
        k.box([n * 0.14 + 0.2, 0.08, 0.8], M.darkSteel, [x0 + (n - 1) * 0.07, y, 2.2]);
      };
      panes(-2.4, 5);
      k.cyl(0.6, 1.6, M.hull, [1.9, y, -1.7], 20);
      k.hemi(0.6, M.glass, [1.9, y + 1.6, -1.7], 0.5);
      if (lv >= 2) {
        floatLine(1.45);
        panes(-0.9, 6);
        crane(k, [2.5, y, 0.0], 2.0, 1.6, 0.15);
      }
      if (lv >= 3) {
        const dome = k.hemi(0.9, M.dome, [1.6, y, 2.0], 1.0);
        dome.renderOrder = 2;
        k.cyl(0.95, 0.12, M.trim, [1.6, y, 2.0], 24);
        k.sphere(0.35, M.windowCool, [1.6, y + 0.5, 2.0]);
      }
    },
  },

  bioReactor: {
    notes: ['Three fermentation columns and a control house', 'Two more columns and a pipe rack', 'A gas flare and a feed line from the algae ponds'],
    build(k, lv, acc) {
      const y = k.foundation(3.8, 3.8);
      const cols: [number, number, number][] = [[-1.1, -1.1, 2.4], [0, -1.1, 2.8], [-1.1, 0.0, 2.0], [0.0, 0.0, 2.2], [1.1, -1.1, 2.0]];
      cols.slice(0, lv >= 2 ? 5 : 3).forEach(([x, z, h]) => column(k, x, z, y, 0.42, h));
      const top = hall(k, 1.4, 1.0, 1.2, [1.1, y, 1.1], { roof: 'flat', accent: acc, door: 'w', windowMat: M.windowCool });
      k.antenna([1.4, top, 1.3], 0.7);
      // Pipe rack.
      k.pipeRun([[-1.1, y + 1.2, -0.6], [0, y + 1.2, -0.6], [0.6, y + 1.2, -0.6], [0.6, y + 1.2, 0.6]], 0.06, M.steel);
      k.pipeRun([[-1.1, y + 0.6, 0.6], [0.4, y + 0.6, 0.6]], 0.07, M.copper);
      pallets(k, [-1.4, y, 1.4], 3, [accent(0xc9f0a8)]);
      if (lv >= 2) {
        for (const x of [-0.5, 0.5]) k.box([0.08, 1.4, 0.08], M.darkSteel, [x, y, 1.6]);
        k.box([1.2, 0.08, 0.3], M.darkSteel, [0, y + 1.4, 1.6]);
        for (let i = 0; i < 3; i++) k.pipe([-0.6, y + 1.55, 1.5 + i * 0.1], [0.6, y + 1.55, 1.5 + i * 0.1], 0.04, [M.steel, M.copper, M.hazard][i]);
      }
      if (lv >= 3) {
        k.taper(0.08, 0.05, 2.6, M.darkSteel, [1.7, y, -1.7], 8);
        k.plume([1.7, y + 2.75, -1.7], M.smoke, 0.25);
        k.pulse(k.cone(0.1, 0.3, M.magma, [1.7, y + 2.6, -1.7]), 6);
        k.pipe([1.9, y + 0.3, 0.6], [1.9, y + 0.3, -1.7], 0.07, M.algae);
      }
    },
  },

  moulding: {
    notes: ['A rounded factory with presses and bright product crates', 'A finished-goods warehouse', 'A robot arm and a delivery pad'],
    build(k, lv, acc) {
      const y = k.foundation(3.8, 3.8);
      k.rbox([2.6, 1.4, 2.0], M.hull, [-0.5, y, -0.8], 0.35);
      k.box([2.66, 0.35, 1.6], M.windowCool, [-0.5, y + 0.8, -0.8]);
      k.box([1.6, 0.35, 2.06], M.windowCool, [-0.5, y + 0.8, -0.8]);
      k.band(2.6, 2.0, y + 1.3, acc, 0.12, 0.0, [-0.5, -0.8]);
      k.door([-0.5, y, 0.2], 's', acc, 0.8, 0.8);
      k.fan([-1.1, y + 1.4, -0.9], 0.45);
      k.fan([0.1, y + 1.4, -0.9], 0.45);
      // Hoppers of raw pellets.
      for (const z of [-1.3, -0.4]) {
        k.taper(0.12, 0.32, 0.4, M.hull, [1.4, y + 0.6, z], 12);
        k.cyl(0.32, 0.5, M.hull, [1.4, y + 1.0, z], 12);
        for (const ox of [-0.2, 0.2]) k.box([0.05, 0.6, 0.05], M.darkSteel, [1.4 + ox, y, z]);
      }
      const goods = [accent(0xff8fb0), accent(0x5fd0e0), accent(0xffd060), accent(0x9be27a)];
      pallets(k, [-1.5, y, 1.4], 4, goods);
      if (lv >= 2) {
        barrel(k, 1.6, 0.6, M.panel, [0.9, y + 0.55, 1.1]);
        k.rbox([1.6, 0.55, 1.2], M.hull, [0.9, y, 1.1], 0.05);
      }
      if (lv >= 3) {
        pad(k, [-0.5, y + 1.4, -0.25], 0.4);
        const arm = k.spinner([-0.2, y, 1.4], 'y', 1.1);
        k.cyl(0.18, 0.25, M.trim, [0, 0, 0], 12, arm);
        k.box([0.12, 0.7, 0.12], acc, [0, 0.25, 0], arm);
        k.box([0.6, 0.1, 0.1], acc, [0.25, 0.9, 0], arm);
        k.box([0.18, 0.18, 0.18], goods[1], [0.55, 0.72, 0], arm);
      }
    },
  },

  filtration: {
    notes: ['Clarifier tanks with turning skimmer arms', 'A third tank and an outflow channel', 'An ultraviolet treatment tower'],
    build(k, lv, acc) {
      const y = k.foundation(3.8, 3.8, 0.16, M.concreteDark);
      const tanks: [number, number][] = [[-0.9, -0.9], [0.9, -0.9], [-0.9, 0.95]];
      tanks.slice(0, lv >= 2 ? 3 : 2).forEach(([x, z]) => {
        k.cyl(0.85, 0.7, M.panel, [x, y, z], 28);
        k.cyl(0.78, 0.02, M.water, [x, y + 0.66, z], 28);
        k.cyl(0.15, 0.2, M.trim, [x, y + 0.66, z], 12);
        const rotor = k.spinner([x, y + 0.75, z], 'y', 0.5);
        k.box([1.55, 0.06, 0.12], M.hazard, [0, 0, 0], rotor);
        k.box([0.1, 0.12, 0.1], M.trim, [0.7, -0.08, 0], rotor);
      });
      const top = hall(k, 1.3, 1.4, 1.3, [0.95, y, 0.95], { roof: 'flat', accent: acc, door: 's', windowMat: M.windowCool });
      k.fan([0.95, top + 0.08, 0.95], 0.5);
      k.pipeRun([[-0.05, y + 0.5, -0.9], [0.3, y + 0.5, 0.3]], 0.08, M.steel);
      if (lv >= 2) {
        k.box([0.5, 0.2, 1.6], M.concrete, [1.6, y, -0.9]);
        k.box([0.36, 0.02, 1.5], M.water, [1.6, y + 0.19, -0.9]);
      }
      if (lv >= 3) {
        k.cyl(0.28, 2.4, M.hull, [-1.65, y, -0.0], 16);
        for (let i = 0; i < 4; i++) k.ring(0.29, 0.04, M.violet, [-1.65, y + 0.5 + i * 0.5, 0]);
        k.hemi(0.28, M.violet, [-1.65, y + 2.4, 0], 0.6);
      }
    },
  },

  waferPlant: {
    notes: ['A clean-room block with crystal growth towers', 'More towers and nitrogen tanks', 'Rooftop chillers and a lit logo band'],
    build(k, lv, acc) {
      const y = k.foundation(3.8, 3.8, 0.16, M.paver);
      k.rbox([2.4, 1.2, 1.9], M.hull, [-0.6, y, 0.6], 0.3);
      k.box([2.46, 0.12, 1.96], M.violet, [-0.6, y + 0.85, 0.6]);
      k.windows(2.4, 1.9, [-0.6, y + 0.15, 0.6], 1, 0.6, { pane: [0.6, 0.35], gap: 0.15, mat: M.windowCool, sides: ['s'] });
      const towers: [number, number][] = [[-1.4, -1.2], [-0.6, -1.3], [0.2, -1.2], [1.0, -1.3]];
      towers.slice(0, lv >= 2 ? 4 : 2).forEach(([x, z], i) => {
        const h = 2.4 + (i % 2) * 0.4;
        k.cyl(0.26, h, M.panel, [x, y, z], 16);
        for (let j = 0; j < 3; j++) k.ring(0.27, 0.035, M.violet, [x, y + 0.5 + j * (h / 3.4), z]);
        k.cone(0.27, 0.3, M.trim, [x, y + h, z]);
      });
      // Nitrogen tanks.
      for (let i = 0; i < (lv >= 2 ? 3 : 1); i++) {
        const t = k.cyl(0.2, 1.1, M.hull, [1.45, y + 0.2, 0.0 + i * 0.5], 14);
        t.rotation.x = Math.PI / 2;
        t.position.set(1.45, y + 0.3, 0.2 + i * 0.45);
        t.rotation.set(0, 0, Math.PI / 2);
      }
      if (lv >= 3) {
        cooler(k, -1.2, 0.6, y + 1.2, 0.6);
        cooler(k, -0.1, 0.6, y + 1.2, 0.6);
        k.box([1.0, 0.16, 0.04], acc, [-0.6, y + 1.05, 1.57]);
      }
    },
  },

  chipFab: {
    notes: ['A sealed fab with a glass atrium and chip-green light lines', 'A cooling tower yard and an annex', 'A holographic ring and drone pads'],
    build(k, lv, acc) {
      const y = k.foundation(5.8, 5.8, 0.16, M.paver);
      const top = y + 2.0;
      k.rbox([4.0, 2.0, 3.0], M.panel, [-0.5, y, -0.9], 0.45);
      k.windows(4.0, 3.0, [-0.5, y + 0.35, -0.9], 2, 0.75, { pane: [0.5, 0.3], gap: 0.25, mat: M.windowCool, sides: ['e', 'w'] });
      for (let i = 0; i < 2; i++) k.box([4.04, 0.03, 3.04], M.chip, [-0.5, y + 0.3 + i * 1.4, -0.9]);
      // Glass atrium at the front.
      k.rbox([1.6, 1.5, 1.0], M.glassDark, [-0.5, y, 1.0], 0.3);
      k.box([1.8, 0.1, 1.2], M.hull, [-0.5, y + 1.5, 1.0]);
      // Rooftop air handlers.
      for (let i = 0; i < 4; i++) k.fan([-1.9 + i * 0.95, top, -1.6], 0.55);
      k.railing(3.8, 2.8, top, [-0.5, -0.9], 0.25);
      for (let i = 0; i < 2; i++) cooler(k, 2.2, -2.0 + i * 1.1, y, 0.9, i === 0);
      if (lv >= 2) {
        k.rbox([1.4, 1.3, 1.6], M.hull, [2.0, y, 1.6], 0.3);
        k.box([1.44, 0.03, 1.64], M.chip, [2.0, y + 0.9, 1.6]);
        cooler(k, -2.3, 2.1, y, 0.8, false);
      }
      if (lv >= 3) {
        const holo = k.bobber([-0.5, top + 1.3, -0.9], 0.12);
        k.ring(0.9, 0.05, M.chip, [0, 0, 0], Math.PI / 2, holo);
        const inner = new THREE.Group();
        inner.userData = { spin: ['y', 1.2] };
        holo.add(inner);
        k.box([0.7, 0.7, 0.06], M.chip, [0, -0.35, 0], inner);
        pad(k, [1.3, top, -0.4], 0.55);
      }
    },
  },

  podAssembly: {
    notes: ['A hangar with a climate pod on its cradle', 'A gantry crane and a second pod', 'A test pad with a hovering pod'],
    build(k, lv, acc) {
      const y = k.foundation(3.8, 3.8);
      k.rbox([2.6, 0.6, 1.8], M.hull, [-0.4, y, -0.9], 0.08);
      barrel(k, 2.6, 0.9, M.panel, [-0.4, y + 0.6, -0.9]);
      k.box([1.2, 1.1, 0.04], M.darkSteel, [-0.4, y, 0.02]);
      k.box([1.36, 0.12, 0.06], M.hazard, [-0.4, y + 1.1, 0.03]);
      const podAt = (x: number, z: number, yy: number) => {
        k.sphere(0.5, M.glass, [x, yy + 0.55, z]);
        k.ring(0.51, 0.05, M.hull, [x, yy + 0.55, z]);
        k.ring(0.4, 0.04, M.hull, [x, yy + 0.55, z], 0);
        k.cyl(0.25, 0.08, M.trim, [x, yy, z], 12);
      };
      // Cradle and pod.
      k.box([1.0, 0.2, 0.8], M.darkSteel, [0.9, y, 1.2]);
      podAt(0.9, 1.2, y + 0.2);
      k.crates([-1.4, y, 1.2], 3, [0xa9b6c0, 0x3fb7c4, 0xd8c27a]);
      if (lv >= 2) {
        for (const x of [-1.7, 1.7]) k.box([0.12, 2.1, 0.12], M.hazard, [x, y, 0.4]);
        k.box([3.5, 0.16, 0.2], M.hazard, [0, y + 2.1, 0.4]);
        k.box([0.4, 0.25, 0.3], M.trim, [-0.5, y + 1.85, 0.4]);
        k.box([0.8, 0.2, 0.7], M.darkSteel, [-0.9, y, 1.3]);
        podAt(-0.9, 1.3, y + 0.2);
      }
      if (lv >= 3) {
        const hover = k.bobber([1.1, y + 2.4, -1.0], 0.15);
        k.sphere(0.4, M.glass, [0, 0, 0], hover);
        k.ring(0.41, 0.04, M.cyan, [0, 0, 0], Math.PI / 2, hover);
      }
    },
  },

  transitHub: {
    notes: ['A maglev station with a curved canopy and a train at the platform', 'Air-taxi pads on the roof', 'A beacon tower and taxis coming and going'],
    build(k, lv, acc) {
      const y = k.foundation(5.8, 5.8, 0.16, M.paver);
      // Elevated guideway across the plot.
      for (let x = -2.4; x <= 2.4; x += 1.6) k.taper(0.2, 0.15, 1.3, M.concrete, [x, y, -1.8], 10);
      k.rbox([6.0, 0.25, 0.8], M.hull, [0, y + 1.3, -1.8], 0.08);
      k.box([6.0, 0.05, 0.12], M.cyan, [0, y + 1.55, -1.8]);
      // Train.
      k.rbox([3.4, 0.55, 0.6], M.hull, [-0.2, y + 1.6, -1.8], 0.25);
      k.box([3.2, 0.18, 0.62], M.windowCool, [-0.2, y + 1.85, -1.8]);
      k.box([3.4, 0.05, 0.62], acc, [-0.2, y + 1.7, -1.8]);
      k.sphere([0.3, 0.26, 0.3], M.hull, [1.5, y + 1.86, -1.8]);
      // Station hall with a curved roof.
      k.rbox([3.6, 1.1, 1.6], M.hull, [0, y, 0.0], 0.2);
      k.box([3.4, 0.7, 0.05], M.windowCool, [0, y + 0.2, 0.81]);
      const roof = barrel(k, 4.2, 1.0, M.glass, [0, y + 1.1, 0]);
      roof.scale.y = 0.6;
      k.box([4.3, 0.12, 2.1], M.hull, [0, y + 1.1, 0]);
      k.door([0, y, 0.82], 's', acc, 0.9, 0.8);
      for (const x of [-2.4, 2.4]) k.lamp([x, y, 2.4]);
      k.planter([-1.6, y, 2.1], 1.4, 0.5);
      k.planter([1.6, y, 2.1], 1.4, 0.5);
      if (lv >= 2) {
        pad(k, [-2.2, y, 1.3], 0.6);
        pad(k, [2.2, y, 1.3], 0.6);
      }
      if (lv >= 3) {
        k.cyl(0.3, 3.4, M.hull, [2.4, y, -0.6], 16);
        k.cyl(0.5, 0.5, M.glass, [2.4, y + 3.4, -0.6], 16);
        const beacon = k.spinner([2.4, y + 4.0, -0.6], 'y', 1.5);
        k.box([0.8, 0.08, 0.08], M.cyan, [0, 0, 0], beacon);
        for (const [x, z, ph] of [[-2.2, 1.3, 0], [2.2, 1.3, 1]] as [number, number, number][]) {
          const taxi = k.bobber([x, y + 0.9 + ph * 0.4, z], 0.18);
          k.sphere([0.4, 0.22, 0.28], M.hull, [0, 0, 0], taxi);
          k.sphere([0.22, 0.14, 0.22], M.glass, [0.1, 0.12, 0], taxi);
          for (const ox of [-0.4, 0.4]) k.ring(0.13, 0.025, M.cyan, [ox, 0.05, 0], Math.PI / 2, taxi);
        }
      }
    },
  },
};

