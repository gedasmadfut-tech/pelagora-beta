import * as THREE from 'three';
import { CELL, PLATFORM_TOP } from '../config';
import { BUILDING_BY_ID } from '../data/buildings';
import { createModel } from './models';
import type { World } from '../world/world';

/**
 * What the camera must stay above: the land, and the roofs of every building,
 * yours and the rivals'. Buildings are stamped into a grid of cells with their
 * model's height, rebuilt (at most twice a second) after the map changes.
 */

type Footprint = { type: string; x: number; z: number; w: number; d: number; level?: number };

const typeHeight = new Map<string, number>();
/** A building model's height above its platform, measured once per type and stage. */
function heightOf(type: string, level = 1) {
  const key = `${type}:${level}`;
  let h = typeHeight.get(key);
  if (h === undefined) {
    const box = new THREE.Box3().setFromObject(createModel(type, 1, level));
    h = Number.isFinite(box.max.y) ? box.max.y : 8;
    typeHeight.set(key, h);
  }
  return h;
}

export class Clearance {
  private roofs = new Map<number, number>();
  private dirty = true;
  private builtAt = 0;

  constructor(
    private ground: (x: number, z: number) => number,
    private world: World,
    private rivalFootprints: () => Footprint[],
  ) {}

  /** The map changed: rebuild the roof grid soon. */
  markDirty() {
    this.dirty = true;
  }

  /** Height of the land (never below the sea) at a world position. */
  groundAt(x: number, z: number) {
    return Math.max(0, this.ground(x, z));
  }

  /** Height the camera's view must clear at a world position: land or roof. */
  topAt(x: number, z: number) {
    this.refresh();
    const roof = this.roofs.get(this.key(Math.floor(x / CELL), Math.floor(z / CELL))) ?? 0;
    return Math.max(this.groundAt(x, z), roof);
  }

  private key(cx: number, cz: number) {
    return (cx + 4096) * 8192 + (cz + 4096);
  }

  private refresh() {
    if (!this.dirty) return;
    const now = performance.now();
    if (now - this.builtAt < 500 && this.roofs.size) return;
    this.dirty = false;
    this.builtAt = now;
    this.roofs.clear();
    const stamp = (f: Footprint) => {
      const top = PLATFORM_TOP + heightOf(f.type, f.level);
      for (let x = f.x; x < f.x + f.w; x++)
        for (let z = f.z; z < f.z + f.d; z++) {
          const k = this.key(x, z);
          if ((this.roofs.get(k) ?? 0) < top) this.roofs.set(k, top);
        }
    };
    for (const b of this.world.buildings.values()) stamp({ type: b.type, x: b.x, z: b.z, w: b.w, d: b.d, level: b.level });
    for (const f of this.rivalFootprints()) stamp(f);
  }
}

/** Footprints of rival town buildings, from their plans (size taken square, since rotation isn't kept). */
export function planFootprints(towns: { plan: { buildings: { type: string; x: number; z: number; rot?: number }[] } }[]): Footprint[] {
  const out: Footprint[] = [];
  for (const t of towns)
    for (const b of t.plan.buildings) {
      const def = BUILDING_BY_ID[b.type];
      if (!def) continue;
      const [w, d] = (b.rot ?? 0) % 2 ? [def.size[1], def.size[0]] : def.size;
      out.push({ type: b.type, x: b.x, z: b.z, w, d });
    }
  return out;
}
