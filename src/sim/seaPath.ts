import { CELL } from '../config';
import type { Region } from '../data/buildings';
import type { GameMap } from '../world/map';
import { getTerrain } from '../world/terrain';

/**
 * Sea routing for freighters: A* over open-water cells, kept one cell clear
 * of every platform and scenic island, and inside the region's bounds, then straightened so
 * ships sail in long clean lines instead of grid zig-zags.
 */
export class SeaPath {
  private readonly w: number;
  private readonly h: number;
  /** 1 = blocked, per region. */
  private readonly blocked = new Map<Region, Uint8Array>();
  private readonly cache = new Map<string, [number, number][]>();

  constructor(map: GameMap) {
    this.w = map.widthCells;
    this.h = map.depthCells;
    const terrain = getTerrain(map);
    for (const r of map.regions) {
      const grid = new Uint8Array(this.w * this.h).fill(1);
      const x0 = Math.max(0, Math.floor(r.bounds.minX / CELL)), x1 = Math.min(this.w - 1, Math.ceil(r.bounds.maxX / CELL));
      const z0 = Math.max(0, Math.floor(r.bounds.minZ / CELL)), z1 = Math.min(this.h - 1, Math.ceil(r.bounds.maxZ / CELL));
      for (let x = x0; x <= x1; x++) {
        for (let z = z0; z <= z1; z++) {
          let near = false;
          for (let i = -1; i <= 1 && !near; i++) for (let j = -1; j <= 1 && !near; j++) if (map.tile(x + i, z + j)) near = true;
          if (!near && !terrain.blocksCell(x, z)) grid[z * this.w + x] = 0;
        }
      }
      this.blocked.set(r.id, grid);
    }
  }

  isOpen(region: Region, x: number, z: number) {
    return x >= 0 && z >= 0 && x < this.w && z < this.h && this.blocked.get(region)![z * this.w + x] === 0;
  }

  /** The nearest open cell to a cell, searching outward. */
  nearestOpen(region: Region, x: number, z: number): [number, number] | null {
    for (let r = 0; r < 12; r++) {
      for (let i = -r; i <= r; i++) {
        for (let j = -r; j <= r; j++) {
          if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue;
          if (this.isOpen(region, x + i, z + j)) return [x + i, z + j];
        }
      }
    }
    return null;
  }

  /** World-unit waypoints from one cell to another (both open), or null if unreachable. */
  find(region: Region, from: [number, number], to: [number, number]): [number, number][] | null {
    const key = `${region}:${from}:${to}`;
    const hit = this.cache.get(key);
    if (hit) return hit.map((p) => [...p] as [number, number]);
    const cells = this.astar(region, from, to);
    if (!cells) return null;
    const pts = this.straighten(region, cells).map(([x, z]) => [(x + 0.5) * CELL, (z + 0.5) * CELL] as [number, number]);
    if (this.cache.size > 500) this.cache.clear();
    this.cache.set(key, pts);
    return pts.map((p) => [...p] as [number, number]);
  }

  private astar(region: Region, [sx, sz]: [number, number], [tx, tz]: [number, number]) {
    const W = this.w;
    const start = sz * W + sx, goal = tz * W + tx;
    const g = new Map<number, number>([[start, 0]]);
    const prev = new Map<number, number>();
    const heap = new MinHeap();
    const h = (i: number) => {
      const dx = Math.abs((i % W) - tx), dz = Math.abs(Math.floor(i / W) - tz);
      return Math.max(dx, dz) + 0.414 * Math.min(dx, dz);
    };
    heap.push(start, h(start));
    const closed = new Set<number>();
    while (heap.size) {
      const cur = heap.pop();
      if (cur === goal) break;
      if (closed.has(cur)) continue;
      closed.add(cur);
      const cx = cur % W, cz = Math.floor(cur / W);
      for (let dx = -1; dx <= 1; dx++) {
        for (let dz = -1; dz <= 1; dz++) {
          if (!dx && !dz) continue;
          const nx = cx + dx, nz = cz + dz;
          if (!this.isOpen(region, nx, nz)) continue;
          if (dx && dz && (!this.isOpen(region, cx + dx, cz) || !this.isOpen(region, cx, cz + dz))) continue;
          const n = nz * W + nx;
          const cost = g.get(cur)! + (dx && dz ? 1.414 : 1);
          if (cost < (g.get(n) ?? Infinity)) {
            g.set(n, cost);
            prev.set(n, cur);
            heap.push(n, cost + h(n));
          }
        }
      }
    }
    if (!g.has(goal)) return null;
    const out: [number, number][] = [];
    for (let c: number | undefined = goal; c !== undefined; c = prev.get(c)) out.push([c % W, Math.floor(c / W)]);
    return out.reverse();
  }

  /** Drop waypoints that a straight line can skip. */
  private straighten(region: Region, cells: [number, number][]) {
    if (cells.length <= 2) return cells;
    const out = [cells[0]];
    let i = 0;
    while (i < cells.length - 1) {
      let j = cells.length - 1;
      while (j > i + 1 && !this.clear(region, cells[i], cells[j])) j--;
      out.push(cells[j]);
      i = j;
    }
    return out;
  }

  private clear(region: Region, [ax, az]: [number, number], [bx, bz]: [number, number]) {
    const steps = Math.ceil(Math.hypot(bx - ax, bz - az) * 3);
    for (let s = 1; s < steps; s++) {
      const t = s / steps;
      if (!this.isOpen(region, Math.round(ax + (bx - ax) * t), Math.round(az + (bz - az) * t))) return false;
    }
    return true;
  }
}

class MinHeap {
  private readonly ids: number[] = [];
  private readonly keys: number[] = [];
  get size() {
    return this.ids.length;
  }
  push(id: number, key: number) {
    const ids = this.ids, keys = this.keys;
    let i = ids.length;
    ids.push(id);
    keys.push(key);
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (keys[p] <= keys[i]) break;
      [ids[p], ids[i]] = [ids[i], ids[p]];
      [keys[p], keys[i]] = [keys[i], keys[p]];
      i = p;
    }
  }
  pop() {
    const ids = this.ids, keys = this.keys;
    const top = ids[0];
    const lastId = ids.pop()!, lastKey = keys.pop()!;
    if (ids.length) {
      ids[0] = lastId;
      keys[0] = lastKey;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1, r = l + 1;
        let m = i;
        if (l < ids.length && keys[l] < keys[m]) m = l;
        if (r < ids.length && keys[r] < keys[m]) m = r;
        if (m === i) break;
        [ids[m], ids[i]] = [ids[i], ids[m]];
        [keys[m], keys[i]] = [keys[i], keys[m]];
        i = m;
      }
    }
    return top;
  }
}
