import type * as THREE from 'three';
import { CELL } from '../config';
import type { World } from '../world/world';
import { bake, unbake, type Baked } from './baker';

/** Grid cells per side of a city chunk. */
const SIZE = 12;
/** Seconds a chunk must stay unchanged before it is merged again. */
const SETTLE = 1;
/** Within this distance of the camera's focus, animated parts stay live; farther out they freeze into the merge. */
const NEAR = 90;

interface Chunk {
  members: Map<number, THREE.Object3D>;
  baked: Baked | null;
  changedAt: number;
  /** The bake includes animated parts (frozen). */
  frozen: boolean;
  cx: number;
  cz: number;
}

/**
 * Keeps the player's city cheap to draw: buildings are merged per chunk of
 * the grid. A chunk goes back to live models the moment anything in it is
 * built, upgraded or demolished, and is merged again once it settles.
 * Near the camera, animated parts (fans, steam, kelp) stay live; far chunks
 * freeze them into the merge.
 */
export class CityBaker {
  private readonly chunks = new Map<string, Chunk>();
  private readonly seen = new Map<number, { group: THREE.Object3D; key: string }>();
  enabled = true;

  constructor(private readonly world: World) {}

  /** Is this building's animation frozen in a far chunk? Then it need not animate. */
  isFrozen(uid: number) {
    const s = this.seen.get(uid);
    const c = s && this.chunks.get(s.key);
    return !!c?.baked && c.frozen;
  }

  update(now: number, focusX = 0, focusZ = 0) {
    const live = new Set<number>();
    for (const b of this.world.buildings.values()) {
      live.add(b.uid);
      const prev = this.seen.get(b.uid);
      if (prev && prev.group === b.group) continue;
      const key = `${Math.floor(b.x / SIZE)},${Math.floor(b.z / SIZE)}`;
      if (prev) this.touch(prev.key, b.uid, null, now);
      this.touch(key, b.uid, b.group, now);
      this.seen.set(b.uid, { group: b.group, key });
    }
    for (const [uid, s] of this.seen) {
      if (live.has(uid)) continue;
      this.touch(s.key, uid, null, now);
      this.seen.delete(uid);
    }
    if (!this.enabled) return;
    // Merge (or re-merge for a new distance) at most one settled chunk a frame.
    for (const c of this.chunks.values()) {
      if (!c.members.size || now - c.changedAt < SETTLE) continue;
      const d = Math.hypot(c.cx - focusX, c.cz - focusZ);
      const far = c.baked ? (c.frozen ? d > NEAR - 15 : d > NEAR + 15) : d > NEAR;
      if (c.baked && c.frozen === far) continue;
      if (c.baked) unbake(c.baked);
      let skip: Set<THREE.Object3D> | undefined;
      if (!far) {
        skip = new Set();
        for (const uid of c.members.keys()) for (const a of this.world.buildings.get(uid)?.anims ?? []) skip.add(a);
      }
      c.baked = bake([...c.members.values()], this.world.root, skip);
      c.frozen = far;
      break;
    }
  }

  private touch(key: string, uid: number, group: THREE.Object3D | null, now: number) {
    let c = this.chunks.get(key);
    if (!c) {
      const [x, z] = key.split(',').map(Number);
      this.chunks.set(key, (c = { members: new Map(), baked: null, changedAt: now, frozen: false, cx: (x + 0.5) * SIZE * CELL, cz: (z + 0.5) * SIZE * CELL }));
    }
    if (c.baked) {
      unbake(c.baked);
      c.baked = null;
    }
    if (group) c.members.set(uid, group);
    else c.members.delete(uid);
    c.changedAt = now;
  }

  /** Back to live models everywhere (for debugging). */
  clear() {
    for (const c of this.chunks.values()) if (c.baked) { unbake(c.baked); c.baked = null; }
  }
}
