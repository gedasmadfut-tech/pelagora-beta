import * as THREE from 'three';
import { M, accent, type Kit } from './kit';
import { gable } from './parts';
import type { ModelDef } from './types';

/** House paint, picked per plot so a street is not uniform. */
const PAINT = [0xe8a88f, 0x9fd3c7, 0xa9c4e8, 0xe9d39a, 0xc7b2e6, 0xf0c0a0];
const paint = (k: Kit) => accent(PAINT[Math.floor(k.r() * PAINT.length)], 0.7);

/** Balconies with glass railings along one side of a floor. */
function balcony(k: Kit, x: number, y: number, z: number, w: number, side: 'n' | 's' | 'e' | 'w') {
  const along = side === 'n' || side === 's';
  const o = side === 'n' || side === 'w' ? -1 : 1;
  const depth = 0.35;
  const [cx, cz] = along ? [x, z + o * depth / 2] : [x + o * depth / 2, z];
  k.box(along ? [w, 0.07, depth] : [depth, 0.07, w], M.panel, [cx, y, cz]);
  k.box(along ? [w, 0.3, 0.03] : [0.03, 0.3, w], M.dome, [along ? cx : cx + o * depth / 2, y + 0.07, along ? cz + o * depth / 2 : cz]).renderOrder = 2;
  k.box(along ? [w, 0.03, 0.05] : [0.05, 0.03, w], M.steel, [along ? cx : cx + o * depth / 2, y + 0.37, along ? cz + o * depth / 2 : cz]);
}

export const HOUSING: Record<string, ModelDef> = {
  housing: {
    notes: ['A two-storey cottage with a garden and rain barrel', 'A third storey and a balcony', 'A roof garden, a small wind turbine and string lights'],
    build(k, lv) {
      const wall = paint(k);
      const y = k.foundation(3.8, 3.8, 0.16, M.paver);
      const flip = k.r() > 0.5 ? 1 : -1;
      // Ground floor.
      k.rbox([2.6, 1.05, 2.2], M.hullWarm, [-0.3 * flip, y, -0.3], 0.07);
      k.band(2.6, 2.2, y + 1.0, M.trim, 0.06, 0.03, [-0.3 * flip, -0.3]);
      k.windows(2.6, 2.2, [-0.3 * flip, y + 0.15, -0.3], 1, 0.9, { pane: [0.4, 0.45], gap: 0.35, sides: ['s', 'e', 'w'] });
      k.door([0.55 * flip, y, 0.8], 's', wall, 0.45, 0.75);
      // Upper floor, painted, offset for a terrace.
      const ux = -0.5 * flip;
      k.rbox([1.9, 0.95, 1.9], wall, [ux, y + 1.06, -0.45], 0.07);
      k.windows(1.9, 1.9, [ux, y + 1.12, -0.45], 1, 0.85, { pane: [0.38, 0.42], gap: 0.3, sides: ['s', 'n'] });
      let top = y + 2.01;
      if (lv >= 2) {
        k.rbox([1.6, 0.85, 1.6], M.hullWarm, [ux - 0.1 * flip, top, -0.55], 0.07);
        k.windows(1.6, 1.6, [ux - 0.1 * flip, top + 0.05, -0.55], 1, 0.8, { pane: [0.36, 0.4], gap: 0.3, sides: ['s', 'e', 'w'] });
        balcony(k, ux, top - 0.02, 0.5, 1.4, 's');
        top += 0.85;
      }
      // Roof.
      gable(k, lv >= 2 ? 1.6 : 1.9, 0.55, lv >= 2 ? 1.6 : 1.9, accent(0x8a4f3a, 0.8), [lv >= 2 ? ux - 0.1 * flip : ux, top, lv >= 2 ? -0.55 : -0.45]);
      k.solar([0.75 * flip, y + 1.06, -0.9], 0.7, 0.6, 0.45, flip > 0 ? 0 : Math.PI);
      // Terrace railing over the ground floor.
      k.railing(0.8, 2.0, y + 1.06, [0.75 * flip, -0.3], 0.3, flip > 0 ? 'es' : 'ws');
      // Garden and rain barrel.
      k.planter([-1.2 * flip, y, 1.35], 1.2, 0.5);
      k.cyl(0.2, 0.5, accent(0x3fb7c4), [1.5 * flip, y, -1.5], 12);
      k.tree([1.45 * flip, y, 1.4], 0.8);
      if (lv >= 3) {
        k.planter([ux, top + 0.55, -0.45], 0.9, 0.5, M.panel);
        // Wind turbine.
        k.cyl(0.03, 1.0, M.steel, [ux + 0.6 * flip, top, -1.1], 6);
        const rot = k.spinner([ux + 0.6 * flip, top + 1.0, -1.0], 'z', 3);
        for (let i = 0; i < 3; i++) {
          const blade = new THREE.Group();
          blade.rotation.z = (i * Math.PI * 2) / 3;
          rot.add(blade);
          k.box([0.06, 0.45, 0.02], M.hull, [0, 0, 0], blade);
        }
        // String lights over the garden.
        for (let i = 0; i < 6; i++) k.sphere(0.035, M.lantern, [-1.7 * flip + i * 0.3 * flip, y + 1.0 - Math.sin((i / 5) * Math.PI) * 0.15, 1.6]);
      }
    },
  },

  housing2: {
    notes: ['A four-floor apartment block with a stair tower', 'Five floors and balconies', 'Six floors, a roof garden and a lit crown'],
    build(k, lv) {
      const wall = paint(k);
      const y = k.foundation(3.8, 3.8, 0.16, M.paver);
      const floors = 3 + lv;
      const fh = 0.85;
      const w = 2.7, d = 2.5;
      // Ground floor: a shop front.
      k.rbox([w, 0.95, d], M.panel, [0, y, -0.2], 0.06);
      k.windows(w, d, [0, y + 0.08, -0.2], 1, 0.9, { pane: [0.65, 0.62], gap: 0.15, sides: ['s'], mat: M.windowCool });
      k.door([0, y, 1.06], 's', wall, 0.5, 0.75);
      for (let f = 1; f < floors; f++) {
        const fy = y + 0.95 + (f - 1) * fh;
        k.rbox([w, fh, d], f % 2 ? M.hull : M.hullWarm, [0, fy, -0.2], 0.05);
        k.windows(w, d, [0, fy, -0.2], 1, fh, { pane: [0.36, 0.42], gap: 0.24 });
        k.box([w + 0.06, 0.06, d + 0.06], M.trim, [0, fy - 0.03, -0.2]);
        if (lv >= 2 && f % 2 === 0) balcony(k, 0, fy, 1.05, w - 0.4, 's');
      }
      const top = y + 0.95 + (floors - 1) * fh;
      // Painted corner pilasters.
      for (const x of [-w / 2 - 0.03, w / 2 + 0.03]) k.box([0.14, top - y, 0.14], wall, [x, y, 1.05]);
      // Stair tower at the back.
      k.rbox([0.9, top - y + 0.4, 0.8], wall, [0.85, y, -1.4], 0.05);
      k.windows(0.9, 0.8, [0.85, y + 0.6, -1.4], floors, fh, { pane: [0.14, 0.55], gap: 0.1, sides: ['n'], mat: M.windowCool });
      k.box([w + 0.1, 0.1, d + 0.1], M.trim, [0, top, -0.2]);
      k.railing(w, d, top + 0.1, [0, -0.2], 0.3);
      k.fan([-0.8, top + 0.1, -0.8], 0.5);
      k.solar([0.2, top + 0.1, 0.4], 0.9, 0.6, 0.4);
      k.planter([-1.4, y, 1.45], 0.9, 0.45);
      k.lamp([1.6, y, 1.5]);
      if (lv >= 3) {
        k.planter([-0.2, top + 0.1, -0.9], 1.2, 0.5, M.panel);
        k.tree([-0.9, top + 0.1, 0.4], 0.6);
        k.ring(0.5, 0.04, M.cyan, [0.85, top + 0.5, -1.4]);
        k.antenna([0.85, top + 0.4, -1.4], 0.9);
      }
    },
  },

  housing3: {
    notes: ['A glass and composite tower with rounded corners', 'Wrap-around balconies and a sky lobby', 'A sky garden and a crown of light'],
    build(k, lv) {
      const y = k.foundation(3.8, 3.8, 0.16, M.paver);
      const floors = 4 + lv * 2;
      const fh = 0.72;
      // Podium.
      k.rbox([3.2, 0.9, 3.0], M.hull, [0, y, 0], 0.25);
      k.windows(3.2, 3.0, [0, y + 0.1, 0], 1, 0.8, { pane: [0.7, 0.55], gap: 0.12, mat: M.windowCool });
      k.door([0, y, 1.5], 's', accent(0x3fb7c4), 0.7, 0.75);
      let fy = y + 0.9;
      for (let f = 0; f < floors; f++) {
        const sw = 2.4 - (f > floors - 3 ? 0.3 : 0);
        k.rbox([sw, fh * 0.62, sw], M.glass, [0, fy, 0], 0.3);
        k.rbox([sw + 0.16, fh * 0.38, sw + 0.16], M.hull, [0, fy + fh * 0.62, 0], 0.32);
        if (lv >= 2 && f % 3 === 1) k.rbox([sw + 0.6, 0.06, sw + 0.6], M.panel, [0, fy + fh * 0.62, 0], 0.3);
        fy += fh;
      }
      // A vertical fin in accent colour.
      k.box([0.12, fy - y - 0.9, 0.5], accent(0x3fb7c4, 0.5), [1.25, y + 0.9, 0.6]);
      k.rbox([2.0, 0.2, 2.0], M.trim, [0, fy, 0], 0.25);
      k.planter([-1.2, y, 1.6], 0.9, 0.4);
      k.planter([1.2, y, 1.6], 0.9, 0.4);
      if (lv >= 2) {
        // Sky lobby half way up.
        const ly = y + 0.9 + Math.floor(floors / 2) * fh;
        k.ring(1.6, 0.05, M.cyan, [0, ly, 0]);
      }
      if (lv >= 3) {
        for (let i = 0; i < 5; i++) k.blob(0.22, i % 2 ? M.leaf : M.leafLight, [Math.cos(i) * 0.6, fy + 0.3, Math.sin(i) * 0.6]);
        k.tree([0, fy + 0.2, 0], 0.8);
        const crown = k.ring(1.0, 0.05, M.cyan, [0, fy + 0.9, 0]);
        k.pulse(crown, 1.5);
        k.antenna([0.6, fy + 0.2, -0.6], 1.2);
      }
    },
  },

  housing4: {
    notes: ['A tapering spire of glass terraces', 'Hanging gardens on every terrace', 'A hovering halo and a skybridge pod'],
    build(k, lv) {
      const y = k.foundation(3.8, 3.8, 0.16, M.paver);
      k.cyl(1.75, 0.8, M.hull, [0, y, 0], 32);
      k.cyl(1.77, 0.4, M.windowCool, [0, y + 0.2, 0], 32);
      const tiers = 5 + lv * 2;
      let fy = y + 0.8;
      for (let i = 0; i < tiers; i++) {
        const t = i / tiers;
        const r = 1.45 - t * 0.85;
        k.cyl(r, 0.5, M.glass, [0, fy, 0], 28);
        k.cyl(r + 0.18, 0.12, M.hull, [0, fy + 0.5, 0], 28);
        if (lv >= 2 && i % 2 === 0) {
          for (let j = 0; j < 6; j++) {
            const a = (j / 6) * Math.PI * 2 + i;
            k.blob(0.11, j % 2 ? M.leaf : M.leafLight, [Math.cos(a) * (r + 0.1), fy + 0.66, Math.sin(a) * (r + 0.1)]);
          }
        }
        fy += 0.62;
      }
      // Needle.
      k.taper(0.12, 0.02, 1.6, M.steel, [0, fy, 0], 8);
      k.sphere(0.08, M.red, [0, fy + 1.6, 0]).userData = { blink: 0.6 };
      // Spine of light.
      k.box([0.08, fy - y - 0.8, 0.08], M.cyan, [1.5, y + 0.8, 0]).scale.x = 0.6;
      if (lv >= 3) {
        const halo = k.bobber([0, fy - 0.6, 0], 0.15);
        k.ring(1.0, 0.06, M.violet, [0, 0, 0], Math.PI / 2, halo);
        k.ring(1.15, 0.025, M.cyan, [0, 0.1, 0], Math.PI / 2, halo);
        // A pod docked to the side.
        k.sphere([0.5, 0.35, 0.35], M.hull, [1.2, y + 3.2, 1.0]);
        k.box([0.5, 0.12, 0.38], M.glass, [1.25, y + 3.15, 1.0]);
      }
      for (const [x, z] of [[-1.6, 1.6], [1.6, 1.6], [-1.6, -1.6], [1.6, -1.6]]) k.lamp([x, y, z], 0.9);
    },
  },
};
