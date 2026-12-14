import { CELL } from '../config';
import { REGION_NAMES, type Region } from '../data/buildings';
import {
  CROSSING_TIME, DOCK_TIME, SHIP_COST, SHIP_SLOTS, SHIP_SLOT_SIZE, SHIP_SPEED, SHIP_UPKEEP,
} from '../data/economy';
import { GOODS, MATERIALS, type Good } from '../data/goods';

/** Building materials an island keeps for itself before a freighter loads them. */
const MATERIAL_RESERVE = 10;
import type { World } from '../world/world';
import type { Economy } from './economy';
import { SeaPath } from './seaPath';

/**
 * Freighters and trade routes, like Anno's ships and route editor.
 * A route is a loop of stops; at each stop a freighter unloads, then loads,
 * the goods listed for it. Islands join routes through a connected Pier.
 * Sailing between regions crosses the open sea, where ships vanish for a while.
 */

export interface RouteStop {
  island: string;
  load: Good[];
  unload: Good[];
}

export interface Route {
  id: number;
  name: string;
  stops: RouteStop[];
}

export interface Cargo {
  good: Good;
  amount: number;
}

export interface Ship {
  id: number;
  name: string;
  route: number | null;
  x: number;
  z: number;
  region: Region;
  cargo: (Cargo | null)[];
  stop: number;
  state: 'idle' | 'sailing' | 'docked' | 'crossing';
  path: [number, number][];
  timer: number;
  /** Island the ship is heading for. */
  target: string | null;
  /** Set while sailing out to the lane before a crossing. */
  crossTo: Region | null;
}

export interface ShippingSave {
  routes: Route[];
  ships: Pick<Ship, 'id' | 'name' | 'route' | 'x' | 'z' | 'region' | 'cargo' | 'stop' | 'state' | 'timer' | 'target' | 'crossTo'>[];
}

const NAMES = ['Tern', 'Gannet', 'Petrel', 'Skua', 'Albatross', 'Shearwater', 'Kittiwake', 'Fulmar', 'Noddy', 'Frigatebird', 'Booby', 'Prion'];

export class Shipping {
  readonly routes: Route[] = [];
  readonly ships: Ship[] = [];
  readonly sea: SeaPath;
  private nextId = 1;
  /** Speed multiplier for a ship (storms slow them down). */
  speedMul: (s: Ship) => number = () => 1;
  /** Bumped whenever routes or the fleet change, so the HUD knows to redraw. */
  version = 0;

  constructor(private readonly world: World, private readonly economy: Economy) {
    this.sea = new SeaPath(world.map);
  }

  // --- Piers -------------------------------------------------------------------

  /** The open-water cell where freighters berth at an island's pier, or null. */
  dockOf(island: string): [number, number] | null {
    const w = this.world;
    for (const b of w.buildings.values()) {
      if (b.type !== 'pier' || w.platformOf(b) !== island || !this.economy.isConnected(b.uid)) continue;
      const region = w.map.regionOf(island);
      for (let i = b.x; i < b.x + b.w; i++) {
        for (let j = b.z; j < b.z + b.d; j++) {
          for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            if (w.map.tile(i + dx, j + dz)) continue;
            const open = this.sea.nearestOpen(region, i + dx * 2, j + dz * 2);
            if (open) return open;
          }
        }
      }
    }
    return null;
  }

  /** Islands with a pier that no walkway links to a Logistics Hub: ships can't call there yet. */
  unlinkedPiers() {
    const w = this.world;
    const ids = new Set<string>();
    for (const b of w.buildings.values()) if (b.type === 'pier' && !this.economy.isConnected(b.uid)) ids.add(w.platformOf(b));
    return w.map.platforms.filter((p) => ids.has(p.id) && !this.dockOf(p.id)).map((p) => ({ id: p.id, name: p.name }));
  }

  /** Called when a freighter leaves a stop empty although its route asks it to load there. */
  onEmpty: (text: string) => void = () => {};
  private emptyWarned = new Map<number, number>();
  private clockS = 0;

  /** Islands that have a working pier, for the route editor. */
  islandsWithPier() {
    return this.world.map.platforms.filter((p) => this.dockOf(p.id)).map((p) => ({ id: p.id, name: p.name, region: p.region }));
  }

  // --- Fleet and routes ---------------------------------------------------------

  buyShip(): { ok: boolean; reason: string } {
    const home = this.world.map.platforms.find((p) => this.dockOf(p.id));
    if (!home) return { ok: false, reason: 'Build a Pier connected to a Logistics Hub first' };
    if (this.world.credits < SHIP_COST) return { ok: false, reason: 'Not enough credits' };
    const [x, z] = this.dockOf(home.id)!;
    this.world.credits -= SHIP_COST;
    const id = this.nextId++;
    this.ships.push({
      id, name: NAMES[(this.ships.length) % NAMES.length] + (this.ships.length >= NAMES.length ? ` ${Math.floor(this.ships.length / NAMES.length) + 1}` : ''),
      route: null, x: (x + 0.5) * CELL, z: (z + 0.5) * CELL, region: home.region,
      cargo: Array(SHIP_SLOTS).fill(null), stop: 0, state: 'idle', path: [], timer: 0, target: null, crossTo: null,
    });
    this.version++;
    return { ok: true, reason: '' };
  }

  sellShip(id: number) {
    const i = this.ships.findIndex((s) => s.id === id);
    if (i < 0) return;
    this.world.credits += Math.floor(SHIP_COST / 2);
    this.ships.splice(i, 1);
    this.version++;
  }

  addRoute() {
    const id = this.nextId++;
    this.routes.push({ id, name: `Route ${this.routes.length + 1}`, stops: [] });
    this.version++;
    return id;
  }

  removeRoute(id: number) {
    const i = this.routes.findIndex((r) => r.id === id);
    if (i < 0) return;
    this.routes.splice(i, 1);
    for (const s of this.ships) if (s.route === id) this.assign(s.id, null);
    this.version++;
  }

  addStop(routeId: number, island: string) {
    const r = this.routes.find((x) => x.id === routeId);
    if (!r) return;
    r.stops.push({ island, load: [], unload: [] });
    this.version++;
  }

  removeStop(routeId: number, index: number) {
    const r = this.routes.find((x) => x.id === routeId);
    if (!r) return;
    r.stops.splice(index, 1);
    for (const s of this.ships) if (s.route === routeId) { s.stop = 0; this.replan(s); }
    this.version++;
  }

  /** Add or remove a good from a stop's load or unload list. */
  toggleGood(routeId: number, index: number, kind: 'load' | 'unload', good: Good) {
    const stop = this.routes.find((x) => x.id === routeId)?.stops[index];
    if (!stop) return;
    const list = stop[kind];
    const i = list.indexOf(good);
    if (i >= 0) list.splice(i, 1);
    else list.push(good);
    this.version++;
  }

  assign(shipId: number, routeId: number | null) {
    const s = this.ships.find((x) => x.id === shipId);
    if (!s) return;
    s.route = routeId;
    s.stop = 0;
    this.replan(s);
    this.version++;
  }

  /** Drop the current leg; the ship picks a new one on its next step. */
  private replan(s: Ship) {
    if (s.state === 'crossing') return; // finish the crossing first
    s.state = 'idle';
    s.path = [];
    s.target = null;
    s.crossTo = null;
  }

  // --- Simulation -----------------------------------------------------------------

  step(dt: number) {
    this.clockS += dt;
    this.economy.extraUpkeepPerMin = this.ships.length * SHIP_UPKEEP;
    for (const s of this.ships) {
      if (s.state === 'idle') this.startLeg(s);
      else if (s.state === 'sailing') this.sail(s, dt);
      else if (s.state === 'crossing') {
        s.timer -= dt * this.speedMul(s);
        this.crossPosition(s);
        if (s.timer <= 0) this.arriveFromCrossing(s);
      } else if (s.state === 'docked') {
        s.timer -= dt;
        if (s.timer <= 0) {
          this.transfer(s);
          const route = this.routes.find((r) => r.id === s.route);
          s.stop = route ? (s.stop + 1) % Math.max(1, route.stops.length) : 0;
          s.state = 'idle';
        }
      }
    }
  }

  private startLeg(s: Ship) {
    const route = this.routes.find((r) => r.id === s.route);
    if (!route || route.stops.filter((st) => this.dockOf(st.island)).length < 2) return;
    // Skip stops whose pier is gone.
    for (let tries = 0; tries < route.stops.length; tries++) {
      const stop = route.stops[s.stop % route.stops.length];
      if (this.dockOf(stop.island)) break;
      s.stop = (s.stop + 1) % route.stops.length;
    }
    const island = route.stops[s.stop % route.stops.length].island;
    s.target = island;
    const region = this.world.map.regionOf(island);
    const from = this.cellOf(s);
    if (region === s.region) {
      s.path = this.sea.find(s.region, from, this.dockOf(island)!) ?? [];
      s.crossTo = null;
    } else {
      const lane = this.sea.nearestOpen(s.region, ...this.world.map.region(s.region).lane)!;
      s.path = this.sea.find(s.region, from, lane) ?? [];
      s.crossTo = region;
    }
    s.state = 'sailing';
  }

  private cellOf(s: Ship): [number, number] {
    const c: [number, number] = [Math.floor(s.x / CELL), Math.floor(s.z / CELL)];
    return this.sea.isOpen(s.region, ...c) ? c : this.sea.nearestOpen(s.region, ...c) ?? c;
  }

  private sail(s: Ship, dt: number) {
    let move = SHIP_SPEED * dt * this.speedMul(s);
    while (move > 0 && s.path.length) {
      const [tx, tz] = s.path[0];
      const d = Math.hypot(tx - s.x, tz - s.z);
      if (d <= move) {
        s.x = tx;
        s.z = tz;
        move -= d;
        s.path.shift();
      } else {
        s.x += ((tx - s.x) / d) * move;
        s.z += ((tz - s.z) / d) * move;
        move = 0;
      }
    }
    if (s.path.length) return;
    if (s.crossTo) {
      s.state = 'crossing';
      s.timer = CROSSING_TIME;
      const [bx, bz] = this.laneWorld(s.crossTo);
      s.path = [[bx, bz]];
    } else {
      s.state = 'docked';
      s.timer = DOCK_TIME;
    }
  }

  /** World position of a region's lane, where ships leave for the other region. */
  private laneWorld(r: Region): [number, number] {
    const [lx, lz] = this.sea.nearestOpen(r, ...this.world.map.region(r).lane)!;
    return [(lx + 0.5) * CELL, (lz + 0.5) * CELL];
  }

  /** Ships stay in sight while crossing: they sail the strait from lane to lane. */
  private crossPosition(s: Ship) {
    if (!s.crossTo) return;
    const [ax, az] = this.laneWorld(s.region), [bx, bz] = this.laneWorld(s.crossTo);
    const k = Math.min(1, Math.max(0, 1 - s.timer / CROSSING_TIME));
    const e = k * k * (3 - 2 * k);
    // A gentle arc, so ships going each way don't sail through each other.
    const nx = -(bz - az), nz = bx - ax, len = Math.hypot(nx, nz) || 1;
    const bow = Math.sin(Math.PI * k) * 10;
    s.x = ax + (bx - ax) * e + (nx / len) * bow;
    s.z = az + (bz - az) * e + (nz / len) * bow;
  }

  private arriveFromCrossing(s: Ship) {
    const region = s.crossTo!;
    const [lx, lz] = this.sea.nearestOpen(region, ...this.world.map.region(region).lane)!;
    s.region = region;
    s.x = (lx + 0.5) * CELL;
    s.z = (lz + 0.5) * CELL;
    s.crossTo = null;
    const dock = s.target ? this.dockOf(s.target) : null;
    if (!dock) { s.state = 'idle'; return; }
    s.path = this.sea.find(region, [lx, lz], dock) ?? [];
    s.state = 'sailing';
  }

  /** Unload, then load, at the current stop. */
  private transfer(s: Ship) {
    const route = this.routes.find((r) => r.id === s.route);
    const stop = route?.stops[s.stop % route.stops.length];
    const isl = stop ? this.economy.islands.get(stop.island) : undefined;
    if (!stop || !isl) return;
    for (let i = 0; i < s.cargo.length; i++) {
      const c = s.cargo[i];
      if (!c || !stop.unload.includes(c.good)) continue;
      const put = Math.min(c.amount, Math.max(0, isl.capacity - isl.storage[c.good]));
      isl.storage[c.good] += put;
      c.amount -= put;
      if (c.amount <= 0) s.cargo[i] = null;
    }
    // Each loaded good fills at most one slot, so a ship carries a mix. Ships
    // only carry what the route's destinations are short of (up to half their
    // storage), and building materials keep a reserve at home.
    for (const g of stop.load) {
      const reserve = MATERIALS.includes(g) ? MATERIAL_RESERVE : 0;
      const avail = Math.floor(isl.storage[g] - reserve);
      let i = s.cargo.findIndex((c) => c?.good === g);
      if (i < 0) i = s.cargo.findIndex((c) => !c);
      if (i < 0 || avail <= 0) continue;
      const have = s.cargo[i]?.amount ?? 0;
      const want = this.shortfall(route!, g) - have;
      const take = Math.min(SHIP_SLOT_SIZE - have, avail, want);
      if (take <= 0) continue;
      s.cargo[i] = { good: g, amount: have + take };
      isl.storage[g] -= take;
    }
    // Tell the player when a load stop has nothing to give, though the route's destinations want it.
    if (stop.load.length && s.cargo.every((c) => !c)) {
      const lacking = stop.load.filter((g) => this.shortfall(route!, g) > 0 && isl.storage[g] - (MATERIALS.includes(g) ? MATERIAL_RESERVE : 0) < 1);
      const last = this.emptyWarned.get(s.id) ?? -1e9;
      if (lacking.length && this.clockS - last > 180) {
        this.emptyWarned.set(s.id, this.clockS);
        const name = this.world.map.platform(stop.island)?.name ?? stop.island;
        this.onEmpty(`${s.name} left ${name} empty: no spare ${lacking.map((g) => GOODS[g].name).join(' or ')} in storage. Build more producers there, or load another good.`);
      }
    }
  }

  /** How much of a good the route's unloading stops could use (up to 80% of their storage). */
  private shortfall(route: Route, g: Good) {
    let need = 0;
    for (const st of route.stops) {
      if (!st.unload.includes(g)) continue;
      const dest = this.economy.islands.get(st.island);
      if (dest) need += Math.max(0, Math.floor(dest.capacity * 0.8 - dest.storage[g]));
    }
    return need;
  }

  // --- Views ------------------------------------------------------------------------

  status(s: Ship) {
    const name = (id: string | null) => (id ? this.world.map.platform(id)?.name ?? id : '');
    const route = this.routes.find((r) => r.id === s.route);
    if (!route) return 'Idle: assign a route';
    if (s.state === 'idle') return 'Waiting: the route needs 2 stops with Piers';
    if (s.state === 'crossing') return `Crossing to ${REGION_NAMES[s.crossTo!]} · ${Math.ceil(s.timer)}s`;
    if (s.state === 'docked') return `At ${name(s.target)}`;
    if (s.crossTo) return `Sailing for ${REGION_NAMES[s.crossTo]}`;
    return `Sailing to ${name(s.target)}`;
  }

  cargoText(s: Ship) {
    const parts = s.cargo.filter((c): c is Cargo => !!c).map((c) => `${c.amount} ${GOODS[c.good].name}`);
    return parts.length ? parts.join(', ') : 'Empty';
  }

  // --- Save / load ------------------------------------------------------------------

  serialize(): ShippingSave {
    return {
      routes: this.routes.map((r) => ({ ...r, stops: r.stops.map((st) => ({ ...st, load: [...st.load], unload: [...st.unload] })) })),
      ships: this.ships.map(({ id, name, route, x, z, region, cargo, stop, state, timer, target, crossTo }) =>
        ({ id, name, route, x, z, region, cargo, stop, state: state === 'sailing' ? 'idle' : state, timer, target, crossTo })),
    };
  }

  load(data: ShippingSave | undefined) {
    if (!data) return;
    this.routes.push(...data.routes);
    for (const s of data.ships) this.ships.push({ ...s, path: [] });
    this.nextId = Math.max(0, ...this.routes.map((r) => r.id), ...this.ships.map((s) => s.id)) + 1;
    this.version++;
  }
}
