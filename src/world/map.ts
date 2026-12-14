import { CELL, cellKey } from '../config';
import type { Deposit, Fertility, Region } from '../data/buildings';

export interface MapFile {
  name: string;
  size: [number, number];
  start: [number, number];
  platforms: { id: string; name: string; region?: Region; origin: [number, number]; fertility?: Fertility[]; rows: string[]; rival?: string }[];
  regions?: { id: Region; name: string; bounds: [number, number, number, number]; start: [number, number]; lane: [number, number] }[];
  props: { type: string; x: number; z: number; h: number; w: number; tilt: number }[];
}

export interface Tile {
  x: number;
  z: number;
  platform: string;
  deposit?: Deposit;
}

export interface Platform {
  id: string;
  name: string;
  region: Region;
  /** What grows around this island, like Anno's fertilities. */
  fertility: Fertility[];
  tiles: Tile[];
  /** Centre in world units. */
  center: [number, number];
  /** Home platform of a rival collective (its faction id). */
  rival?: string;
}

const DEPOSIT_CHARS: Record<string, Deposit> = { s: 'silica', r: 'ruin', v: 'vent', e: 'rareEarth' };

export interface RegionInfo {
  id: Region;
  name: string;
  /** World-unit bounds the camera stays inside. */
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  /** Camera start, world units. */
  start: [number, number];
  /** Cell where freighters leave for, and arrive from, the other region. */
  lane: [number, number];
}

/** A hand-crafted map, parsed from ASCII rows into grid tiles. */
export class GameMap {
  readonly name: string;
  readonly tiles = new Map<string, Tile>();
  readonly platforms: Platform[] = [];
  readonly widthCells: number;
  readonly depthCells: number;
  readonly start: [number, number];
  readonly props: MapFile['props'];
  readonly regions: RegionInfo[];
  /** True for cells of dry scenic land (mountains), set once the terrain is generated. */
  isScenicLand: (x: number, z: number) => boolean = () => false;

  constructor(file: MapFile) {
    this.name = file.name;
    [this.widthCells, this.depthCells] = file.size;
    this.start = [file.start[0] * CELL, file.start[1] * CELL];
    this.props = file.props;
    this.regions = (file.regions ?? [{ id: 'shallows', name: file.name, bounds: [0, 0, file.size[0], file.size[1]], start: file.start, lane: [0, 0] }])
      .map((r) => ({
        id: r.id, name: r.name, lane: r.lane,
        bounds: { minX: r.bounds[0] * CELL, minZ: r.bounds[1] * CELL, maxX: r.bounds[2] * CELL, maxZ: r.bounds[3] * CELL },
        start: [r.start[0] * CELL, r.start[1] * CELL] as [number, number],
      }));

    for (const p of file.platforms) {
      const tiles: Tile[] = [];
      p.rows.forEach((row, dz) => {
        [...row].forEach((ch, dx) => {
          if (ch === '.' || ch === ' ') return;
          const t: Tile = { x: p.origin[0] + dx, z: p.origin[1] + dz, platform: p.id, deposit: DEPOSIT_CHARS[ch] };
          tiles.push(t);
          this.tiles.set(cellKey(t.x, t.z), t);
        });
      });
      const cx = tiles.reduce((s, t) => s + t.x + 0.5, 0) / tiles.length;
      const cz = tiles.reduce((s, t) => s + t.z + 0.5, 0) / tiles.length;
      this.platforms.push({ id: p.id, name: p.name, region: p.region ?? 'shallows', fertility: p.fertility ?? [], tiles, center: [cx * CELL, cz * CELL], rival: p.rival });
    }
  }

  platform(id: string) {
    return this.platforms.find((p) => p.id === id);
  }

  region(id: Region) {
    return this.regions.find((r) => r.id === id)!;
  }

  /** The region a platform belongs to. */
  regionOf(platformId: string): Region {
    return this.platform(platformId)?.region ?? 'shallows';
  }

  /** The region whose bounds contain this world position. */
  regionAt(wx: number, wz: number): Region {
    for (const r of this.regions) {
      const b = r.bounds;
      if (wx >= b.minX && wx <= b.maxX && wz >= b.minZ && wz <= b.maxZ) return r.id;
    }
    return this.regions[0].id;
  }

  tile(x: number, z: number) {
    return this.tiles.get(cellKey(x, z));
  }

  /** True if the cell is on a platform and at least one neighbour is open water. */
  isEdge(x: number, z: number) {
    const water = (a: number, b: number) => !this.tile(a, b) && !this.isScenicLand(a, b);
    return !!this.tile(x, z) && (water(x + 1, z) || water(x - 1, z) || water(x, z + 1) || water(x, z - 1));
  }
}
