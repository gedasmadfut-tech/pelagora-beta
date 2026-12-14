import { CELL } from '../config';
import type { Region } from '../data/buildings';
import { FACTION_IDS, type FactionId } from '../data/diplomacy';
import { SHIP_SPEED } from '../data/economy';
import type { Good } from '../data/goods';
import type { World } from '../world/world';
import type { Cargo } from './shipping';
import type { SeaPath } from './seaPath';

/**
 * Rival freighters, sailing for real. Every trade with a rival is carried by
 * one of their ships: it leaves their port, docks at your pier, loads or
 * unloads, and sails home. Between jobs their ships ply between their own
 * islands, so the sea is busy with all four collectives.
 */

export type Job =
  | { kind: 'roam' }
  | { kind: 'contract'; id: number }
  | { kind: 'trader' }
  | { kind: 'request'; good: Good; amount: number };

export interface RivalShip {
  id: number;
  faction: FactionId;
  color: string;
  region: Region;
  x: number;
  z: number;
  path: [number, number][];
  state: 'sailing' | 'docked' | 'idle';
  /** Leg of the trip: out to the destination, or back to port. */
  leg: 'out' | 'back';
  timer: number;
  job: Job;
  /** Island the ship is calling at (a player island for trade jobs). */
  dest: string;
  cargo: (Cargo | null)[];
}

/** What a docked ship does at a player pier; returns the cargo to show on the way home. */
export type DockHandler = (s: RivalShip) => (Cargo | null)[];

const DOCK = 8;

export class RivalFleet {
  readonly ships: RivalShip[] = [];
  private nextId = 10_000;
  private readonly ports = new Map<string, [number, number] | null>();
  /** Speed multiplier (storms). */
  speedMul: (s: RivalShip) => number = () => 1;
  onDock: DockHandler = () => [null, null, null];

  constructor(
    private readonly world: World,
    private readonly sea: SeaPath,
    private readonly playerDock: (island: string) => [number, number] | null,
  ) {}

  /** The open-water cell a rival uses as its harbour on a platform. */
  portOf(platform: string): [number, number] | null {
    if (this.ports.has(platform)) return this.ports.get(platform)!;
    const map = this.world.map;
    const p = map.platform(platform);
    let port: [number, number] | null = null;
    if (p) {
      const reg = map.region(p.region).bounds;
      const mid: [number, number] = [(reg.minX + reg.maxX) / 2 / CELL, (reg.minZ + reg.maxZ) / 2 / CELL];
      // The edge tile facing the middle of the region, where the shipping is.
      const edges = p.tiles.filter((t) => map.isEdge(t.x, t.z))
        .sort((a, b) => Math.hypot(a.x - mid[0], a.z - mid[1]) - Math.hypot(b.x - mid[0], b.z - mid[1]));
      for (const t of edges.slice(0, 20)) {
        const o = this.sea.nearestOpen(p.region, t.x, t.z);
        if (o) { port = o; break; }
      }
    }
    this.ports.set(platform, port);
    return port;
  }

  /** A port for a faction in a region: one of its own islands, or the strait lane if it has none there. */
  private homePort(f: FactionId, region: Region, owned: string[]): [number, number] | null {
    const map = this.world.map;
    for (const p of owned) if (map.regionOf(p) === region) { const port = this.portOf(p); if (port) return port; }
    return this.sea.nearestOpen(region, ...map.region(region).lane);
  }

  /** Is a ship already working this job? */
  busy(test: (j: Job) => boolean) {
    return this.ships.some((s) => test(s.job));
  }

  /** Send a ship from the faction's port to a player island's pier. False if there is no way there. */
  dispatch(f: FactionId, color: string, owned: string[], dest: string, job: Job): boolean {
    const region = this.world.map.regionOf(dest);
    const to = this.playerDock(dest);
    const from = this.homePort(f, region, owned);
    if (!to || !from) return false;
    const path = this.sea.find(region, from, to);
    if (!path) return false;
    this.ships.push({
      id: this.nextId++, faction: f, color, region, x: (from[0] + 0.5) * CELL, z: (from[1] + 0.5) * CELL,
      path, state: 'sailing', leg: 'out', timer: 0, job, dest, cargo: [null, null, null],
    });
    return true;
  }

  /** Keep each faction's own traffic between its islands going. */
  private roam(owned: Record<FactionId, string[]>, colors: Record<FactionId, string>, want: Record<FactionId, number>) {
    for (const f of FACTION_IDS) {
      const roaming = this.ships.filter((s) => s.faction === f && s.job.kind === 'roam').length;
      if (roaming >= want[f]) continue;
      const isles = owned[f].filter((p) => this.world.map.regionOf(p) === 'shallows');
      if (!isles.length) continue;
      const a = isles[Math.floor(Math.random() * isles.length)];
      const from = this.portOf(a);
      if (!from) continue;
      // To another of their islands, or out to sea and back.
      const others = isles.filter((p) => p !== a);
      let to = others.length ? this.portOf(others[Math.floor(Math.random() * others.length)]) : null;
      if (!to) {
        const b = this.world.map.region('shallows').bounds;
        to = this.sea.nearestOpen('shallows', Math.floor((b.minX + Math.random() * (b.maxX - b.minX)) / CELL), Math.floor((b.minZ + Math.random() * (b.maxZ - b.minZ)) / CELL));
      }
      if (!to) continue;
      const path = this.sea.find('shallows', from, to);
      if (!path || path.length < 2) continue;
      const goods: Good[] = ['scrap', 'alloy', 'kelp', 'fish', 'workwear', 'smartGlass'];
      this.ships.push({
        id: this.nextId++, faction: f, color: colors[f], region: 'shallows', x: (from[0] + 0.5) * CELL, z: (from[1] + 0.5) * CELL,
        path, state: 'sailing', leg: 'out', timer: 0, job: { kind: 'roam' }, dest: a,
        cargo: [0, 1, 2].map((i) => (Math.random() < 0.7 ? { good: goods[(this.nextId + i) % goods.length], amount: 20 } : null)),
      });
    }
  }

  step(dt: number, owned: Record<FactionId, string[]>, colors: Record<FactionId, string>, want: Record<FactionId, number>) {
    if (Math.random() < dt / 6) this.roam(owned, colors, want);
    for (const s of this.ships) {
      if (s.state === 'sailing') {
        let move = SHIP_SPEED * dt * this.speedMul(s);
        while (move > 0 && s.path.length) {
          const [tx, tz] = s.path[0];
          const d = Math.hypot(tx - s.x, tz - s.z);
          if (d <= move) { s.x = tx; s.z = tz; move -= d; s.path.shift(); } else {
            s.x += ((tx - s.x) / d) * move;
            s.z += ((tz - s.z) / d) * move;
            move = 0;
          }
        }
        if (s.path.length) continue;
        if (s.leg === 'back' || s.job.kind === 'roam') { s.state = 'idle'; continue; }
        s.state = 'docked';
        s.timer = DOCK;
      } else if (s.state === 'docked') {
        s.timer -= dt;
        if (s.timer > 0) continue;
        s.cargo = this.onDock(s);
        // Home again.
        const from: [number, number] = [Math.floor(s.x / CELL), Math.floor(s.z / CELL)];
        const start = this.sea.isOpen(s.region, ...from) ? from : this.sea.nearestOpen(s.region, ...from);
        const home = this.homePort(s.faction, s.region, owned[s.faction]);
        const path = start && home ? this.sea.find(s.region, start, home) : null;
        s.leg = 'back';
        s.path = path ?? [];
        s.state = path ? 'sailing' : 'idle';
      }
    }
    // Ships that made it home (or could not) leave the map.
    for (let i = this.ships.length - 1; i >= 0; i--) if (this.ships[i].state === 'idle') this.ships.splice(i, 1);
  }

  /** Cancel the trips for jobs that no longer exist; ships already out just sail home empty. */
  recall(test: (j: Job) => boolean) {
    for (const s of this.ships) {
      if (!test(s.job) || s.leg === 'back') continue;
      s.job = { kind: 'roam' };
    }
  }

  /** The faction's ship currently sailing for a contract, for the panel. */
  contractShip(id: number) {
    return this.ships.find((s) => s.job.kind === 'contract' && s.job.id === id) ?? null;
  }
}
