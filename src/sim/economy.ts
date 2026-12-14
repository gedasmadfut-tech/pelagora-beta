import { stageAt, stagesOf } from '../data/levels';
import { CELL, PLATFORM_TOP, cellKey } from '../config';
import { BUILDING_BY_ID, FOUNDATION_RESIDENTS, STARTER_BUILDINGS, regionsOf, type Era } from '../data/buildings';
import {
  DRONES_PER_HUB, DRONE_LOAD, DRONE_SPEED, HOME_PLATFORM, HUB_CAPACITY, PAUSED_UPKEEP, POWER_BOOST, POWER_RADIUS, PRODUCERS, PRODUCER_BUFFER,
  SERVICE_RADIUS, START_GOODS, ECO, STORM_WALL_RADIUS, TIERS, TIER_BY_HOUSE, TIER_IDS, UPKEEP, maxResidents, workerTier, type Need, type TierId,
} from '../data/economy';
import { GOODS, GOOD_IDS, type Good } from '../data/goods';
import type { Placed, Stores, World } from '../world/world';

/** Island supply of a basic good that lets houses upgrade. */
const UPGRADE_SUPPLY = 0.82;

/**
 * The economy simulation: production cycles, island storage, cargo drones,
 * resident needs, workforce, taxes and upkeep. It reads the World's layout but
 * never touches rendering. Call `step(dt)` with game-time seconds.
 */

export type Status = 'ok' | 'paused' | 'disconnected' | 'damaged' | 'noInput' | 'noPower' | 'full' | 'lowWorkers' | 'noWorkers';

/** How the living sea (sim/ocean.ts) bends the economy. */
export interface OceanHooks {
  /** Output multiplier for a producer (marine yields, blooms). */
  yieldOf(b: Placed): number;
  isDamaged(uid: number): boolean;
  damageText(uid: number): string;
  /** Tax multiplier for houses on a platform (unrest, blooms). */
  taxMul(platform: string): number;
}

interface ProdState {
  progress: number;
  /** True once this cycle's inputs have been taken from storage. */
  started: boolean;
  buffer: number;
  status: Status;
  productivity: number;
  missing?: Good;
  reserved: boolean;
  paused: boolean;
}

interface HouseState {
  residents: number;
  /** Residents the house is heading toward, given its met needs. */
  goal: number;
  growth: number;
  services: Record<string, boolean>;
  powered: boolean;
}

type Storage = Record<Good, number>;

export interface Island {
  id: string;
  name: string;
  storage: Storage;
  capacity: number;
  hubs: number;
  workforce: Record<TierId, { avail: number; req: number }>;
  productivity: Record<TierId, number>;
  /** Productivity of essential producers (basic food and water), which get workers first. */
  essential: Record<TierId, number>;
  /** Smoothed share of demand that was met, 0–1, per good. */
  supply: Storage;
  demandPerMin: Storage;
  producedPerMin: Storage;
}

export interface Drone {
  hub: number;
  x: number; y: number; z: number;
  state: 'idle' | 'out' | 'back';
  target: number;
  good: Good | null;
  amount: number;
  from: [number, number, number];
  to: [number, number, number];
  wait: number;
  hover: number;
  slot: number;
}

export interface InspectView {
  title: string;
  subtitle: string;
  status: string;
  bad: boolean;
  rows: { label: string; value: string; color?: string }[];
  progress?: number;
  needs?: { name: string; ratio: number; basic: boolean; color?: string }[];
  upgrade?: { label: string; enabled: boolean; reason: string; warn?: string };
  /** Producers: whether production is paused. */
  paused?: boolean;
  /** A bar under the status, for hub load. */
  meter?: { label: string; ratio: number; text: string; bad: boolean };
}

export interface EconomySave {
  islands: Record<string, Partial<Storage>>;
  buildings: Record<string, { buffer?: number; progress?: number; started?: boolean; residents?: number; paused?: boolean }>;
  /** Tiers that have ever had residents: their buildings stay unlocked. */
  reached?: TierId[];
  /** The first steps are done: the whole Settlers menu is open. */
  foundations?: boolean;
  /** Tiers held back from Upgrade all, as `island:tier`. */
  held?: string[];
  /** Smoothed supply per island, so meters don't dip after loading. */
  supply?: Record<string, Partial<Storage>>;
}

const zeroTiers = <T>(v: () => T) => Object.fromEntries(TIER_IDS.map((t) => [t, v()])) as Record<TierId, T>;

const emptyStorage = (): Storage => Object.fromEntries(GOOD_IDS.map((g) => [g, 0])) as Storage;
/** Producers of basic food and water: they are staffed first. */
const ESSENTIAL = new Set(['desal', 'kelp', 'press', 'coralGarden', 'bakery']);
const lvl = (b: Placed) => stageAt(b.type, b.level);
/** Cells within which idle drones help another hub's backed-up producers. */
const HELP_RANGE = 40;
const radiusOf = (table: Record<string, number>, b: Placed) => (table[b.type] ?? 0) * (lvl(b).radius ?? 1);
const center = (b: Placed): [number, number] => [(b.x + b.w / 2) * CELL, (b.z + b.d / 2) * CELL];
const HUB_PAD_Y = PLATFORM_TOP + 3.2;
const DROP_Y = PLATFORM_TOP + 3.2;

export class Economy implements Stores {
  readonly islands = new Map<string, Island>();
  /** Buildings inside a working generator's radius. */
  private readonly powered = new Set<number>();
  private readonly reached = new Set<TierId>(['settlers']);
  /** `island:tier` pairs the player has held back: Upgrade all skips them. */
  readonly held = new Set<string>();
  /** Called when a tier's first resident unlocks its buildings. */
  onUnlock: (tier: TierId) => void = () => {};
  /** Called once, when the first steps open the rest of the Settlers menu. */
  onFoundations: () => void = () => {};
  /** First steps done (houses with water and Nutrient Bars): all Settlers buildings open. */
  foundations = false;

  /** Why a building can't be placed yet, or null. Only the early Settlers lock. */
  lockedReason(id: string): string | null {
    const def = BUILDING_BY_ID[id];
    if (this.foundations || !def || def.era !== 'settlers' || STARTER_BUILDINGS.has(id)) return null;
    return `Opens once ${FOUNDATION_RESIDENTS} Settlers live in houses with Fresh Water and Nutrient Bars`;
  }
  private readonly prod = new Map<number, ProdState>();
  private readonly houses = new Map<number, HouseState>();
  private readonly hubOf = new Map<number, number | null>();
  readonly drones: Drone[] = [];
  incomePerMin = 0;
  upkeepPerMin = 0;
  hooks: OceanHooks = { yieldOf: () => 1, isDamaged: () => false, damageText: () => '', taxMul: () => 1 };
  private dirty = true;
  private secAcc = 0;
  private producedAcc = new Map<string, Storage>();
  private minuteAcc = 0;

  constructor(private readonly world: World) {
    for (const p of world.map.platforms) {
      this.islands.set(p.id, {
        id: p.id, name: p.name, storage: emptyStorage(), capacity: 0, hubs: 0,
        workforce: zeroTiers(() => ({ avail: 0, req: 0 })),
        productivity: zeroTiers(() => 1),
        essential: zeroTiers(() => 1),
        supply: emptyStorage(), demandPerMin: emptyStorage(), producedPerMin: emptyStorage(),
      });
      this.producedAcc.set(p.id, emptyStorage());
    }
  }

  /** A new sandbox: give the home platform its starting goods. */
  seedStart() {
    const home = this.islands.get(HOME_PLATFORM);
    if (home) for (const [g, n] of Object.entries(START_GOODS)) home.storage[g as Good] = n!;
  }

  // --- Stores: what the World asks before building --------------------------

  amount(platform: string, g: Good) {
    return this.islands.get(platform)?.storage[g] ?? 0;
  }

  add(platform: string, g: Good, n: number) {
    const isl = this.islands.get(platform);
    if (isl) isl.storage[g] = Math.max(0, Math.min(isl.capacity, isl.storage[g] + n));
  }

  unlocked(era: Era) {
    // Ember Reach opens with the first Specialists, like Anno's New World.
    if (era === 'reefborn') return this.reached.has('specialists') || this.reached.has('reefborn');
    return this.reached.has(era);
  }

  /** Extra upkeep per game minute from outside the layout (freighters). */
  extraUpkeepPerMin = 0;
  /** Extra income per game minute from outside the layout (share dividends, paid elsewhere). */
  extraIncomePerMin = 0;
  /** Ocean Council policies. */
  policy = { upkeepMul: (_type: string) => 1, prodMul: (_type: string) => 1, taxMul: () => 1 };

  /** The layout changed: recompute connections, coverage and drones on the next step. */
  markDirty() {
    this.dirty = true;
  }

  // --- Layout analysis -----------------------------------------------------

  private rebuild() {
    this.dirty = false;
    const w = this.world;

    // Keep state only for buildings that still exist.
    for (const uid of [...this.prod.keys()]) if (!w.buildings.has(uid) || !PRODUCERS[w.buildings.get(uid)!.type]) this.prod.delete(uid);
    for (const uid of [...this.houses.keys()]) if (!w.buildings.has(uid) || !TIER_BY_HOUSE[w.buildings.get(uid)!.type]) this.houses.delete(uid);
    for (const b of w.buildings.values()) {
      if (PRODUCERS[b.type] && !this.prod.has(b.uid)) {
        this.prod.set(b.uid, { progress: 0, started: false, buffer: 0, status: 'ok', productivity: 1, reserved: false, paused: false });
      }
      if (TIER_BY_HOUSE[b.type] && !this.houses.has(b.uid)) {
        this.houses.set(b.uid, { residents: TIERS[TIER_BY_HOUSE[b.type]].base, goal: TIERS[TIER_BY_HOUSE[b.type]].base, growth: 0, services: {}, powered: false });
      }
    }

    // Walkway networks: flood-fill outward from every hub, labelling cells with that hub.
    const label = new Map<string, number>();
    const queue: [number, number, number][] = [];
    const hubs = [...w.buildings.values()].filter((b) => b.type === 'hub');
    for (const h of hubs) {
      for (const [x, z] of ring(h)) {
        const k = cellKey(x, z);
        if (w.walkways.has(k) && !label.has(k)) {
          label.set(k, h.uid);
          queue.push([x, z, h.uid]);
        }
      }
    }
    for (let i = 0; i < queue.length; i++) {
      const [x, z, hub] = queue[i];
      for (const [nx, nz] of [[x + 1, z], [x - 1, z], [x, z + 1], [x, z - 1]]) {
        const k = cellKey(nx, nz);
        if (w.walkways.has(k) && !label.has(k)) {
          label.set(k, hub);
          queue.push([nx, nz, hub]);
        }
      }
    }

    this.hubOf.clear();
    for (const b of w.buildings.values()) {
      if (b.type === 'hub') {
        this.hubOf.set(b.uid, b.uid);
        continue;
      }
      let hub: number | null = null;
      for (const [x, z] of ring(b)) {
        const viaWalk = label.get(cellKey(x, z));
        if (viaWalk !== undefined) { hub = viaWalk; break; }
        const o = w.occupantAt(x, z);
        if (o?.kind === 'building' && w.buildings.get(o.uid)?.type === 'hub') { hub = o.uid; break; }
      }
      this.hubOf.set(b.uid, hub);
    }

    // Island storage capacity from hub count.
    for (const isl of this.islands.values()) {
      isl.hubs = hubs.filter((h) => w.platformOf(h) === isl.id).length;
      isl.capacity = isl.hubs * HUB_CAPACITY + [...w.buildings.values()].reduce((s, b) => s + (w.platformOf(b) === isl.id && this.hubOf.get(b.uid) != null ? lvl(b).storage ?? 0 : 0), 0);
      for (const g of GOOD_IDS) isl.storage[g] = Math.min(isl.storage[g], Math.max(isl.capacity, 0));
    }

    // Power: every building within a connected generator's radius, on the same platform.
    this.powered.clear();
    const gens = [...w.buildings.values()].filter((b) => POWER_RADIUS[b.type] && this.hubOf.get(b.uid) != null && !this.hooks.isDamaged(b.uid));
    for (const b of w.buildings.values()) {
      const [bx, bz] = center(b);
      for (const g of gens) {
        if (w.platformOf(g) !== w.platformOf(b)) continue;
        const [gx, gz] = center(g);
        if (Math.hypot(gx - bx, gz - bz) <= radiusOf(POWER_RADIUS, g) * CELL) { this.powered.add(b.uid); break; }
      }
    }

    // Service coverage for each house.
    const services = [...w.buildings.values()].filter((b) => SERVICE_RADIUS[b.type] && this.hubOf.get(b.uid) != null && !this.hooks.isDamaged(b.uid));
    for (const [uid, hs] of this.houses) {
      const h = w.buildings.get(uid)!;
      const [hx, hz] = center(h);
      hs.services = {};
      hs.powered = this.powered.has(uid);
      for (const s of services) {
        if (w.platformOf(s) !== w.platformOf(h)) continue;
        const [sx, sz] = center(s);
        if (Math.hypot(sx - hx, sz - hz) <= radiusOf(SERVICE_RADIUS, s) * CELL) hs.services[s.type] = true;
      }
    }

    // Drones: DRONES_PER_HUB per hub.
    for (let i = this.drones.length - 1; i >= 0; i--) if (!w.buildings.has(this.drones[i].hub)) this.drones.splice(i, 1);
    for (const h of hubs) {
      const have = this.drones.filter((d) => d.hub === h.uid).length;
      const [cx, cz] = center(h);
      for (let i = have; i < DRONES_PER_HUB + (lvl(h).drones ?? 0); i++) {
        this.drones.push({
          hub: h.uid, x: cx, y: HUB_PAD_Y, z: cz, state: 'idle', target: 0, good: null, amount: 0,
          from: [cx, HUB_PAD_Y, cz], to: [cx, HUB_PAD_Y, cz], wait: i * 0.7, hover: 0, slot: i,
        });
      }
    }
    // Release reservations for drones that no longer exist.
    const busy = new Set(this.drones.filter((d) => d.state === 'out').map((d) => d.target));
    for (const [uid, st] of this.prod) st.reserved = busy.has(uid);
  }

  // --- Simulation ------------------------------------------------------------

  step(dt: number) {
    if (this.dirty) this.rebuild();
    const w = this.world;

    // Workforce and productivity per island.
    for (const isl of this.islands.values()) isl.workforce = zeroTiers(() => ({ avail: 0, req: 0 }));
    const essReq = new Map<string, Record<TierId, number>>();
    for (const [uid, hs] of this.houses) {
      const b = w.buildings.get(uid)!;
      if (this.hubOf.get(uid) == null) continue;
      this.islands.get(w.platformOf(b))!.workforce[TIER_BY_HOUSE[b.type]].avail += hs.residents;
    }
    for (const [uid, st] of this.prod) {
      const b = w.buildings.get(uid)!;
      if (this.hubOf.get(uid) == null || st.paused) continue;
      const wf = PRODUCERS[b.type].workforce;
      const plat = w.platformOf(b);
      const tier = workerTier(wf.tier, w.map.regionOf(plat));
      this.islands.get(plat)!.workforce[tier].req += wf.amount;
      if (ESSENTIAL.has(b.type)) {
        let e = essReq.get(plat);
        if (!e) essReq.set(plat, (e = zeroTiers(() => 0)));
        e[tier] += wf.amount;
      }
    }
    // Basic food and water get workers first, so a shortage can't starve the
    // very buildings that would end it.
    for (const isl of this.islands.values()) {
      const e = essReq.get(isl.id);
      for (const t of TIER_IDS) {
        const { avail, req } = isl.workforce[t];
        const er = e?.[t] ?? 0;
        isl.essential[t] = er > 0 ? Math.min(1, avail / er) : 1;
        isl.productivity[t] = req - er > 0 ? Math.min(1, Math.max(0, avail - er) / (req - er)) : 1;
      }
    }

    // Production.
    for (const [uid, st] of this.prod) {
      const b = w.buildings.get(uid)!;
      const def = PRODUCERS[b.type];
      const isl = this.islands.get(w.platformOf(b))!;
      st.missing = undefined;
      if (this.hubOf.get(uid) == null) { st.status = 'disconnected'; st.productivity = 0; continue; }
      if (st.paused) { st.status = 'paused'; st.productivity = 0; continue; }
      if (this.hooks.isDamaged(uid)) { st.status = 'damaged'; st.productivity = 0; continue; }
      if (st.buffer >= PRODUCER_BUFFER) { st.status = 'full'; st.productivity = 0; continue; }
      if (!st.started) {
        const lacking = (Object.entries(def.inputs) as [Good, number][]).find(([g, n]) => isl.storage[g] < n);
        if (lacking) { st.status = 'noInput'; st.missing = lacking[0]; st.productivity = 0; continue; }
        for (const [g, n] of Object.entries(def.inputs) as [Good, number][]) isl.storage[g] -= n;
        st.started = true;
      }
      const powered = this.powered.has(uid);
      if (def.needsPower && !powered) { st.status = 'noPower'; st.productivity = 0; continue; }
      const wt = workerTier(def.workforce.tier, w.map.regionOf(isl.id));
      const workers = ESSENTIAL.has(b.type) ? isl.essential[wt] : isl.productivity[wt];
      const p = workers * (powered ? POWER_BOOST : 1) * this.hooks.yieldOf(b) * this.policy.prodMul(b.type) * (lvl(b).output ?? 1);
      st.productivity = p;
      if (workers <= 0.001) { st.status = 'noWorkers'; continue; }
      st.status = workers < 0.999 ? 'lowWorkers' : 'ok';
      st.progress += (dt * p) / def.cycle;
      if (st.progress >= 1) {
        st.progress = 0;
        st.started = false;
        st.buffer += 1;
        this.producedAcc.get(isl.id)![def.output] += 1;
      }
    }

    this.stepDrones(dt);

    this.secAcc += dt;
    while (this.secAcc >= 1) {
      this.secAcc -= 1;
      this.stepSecond();
    }
  }

  private stepDrones(dt: number) {
    const w = this.world;
    for (const d of this.drones) {
      const hub = w.buildings.get(d.hub);
      if (!hub) continue;
      const [hx, hz] = center(hub);
      const isl = this.islands.get(w.platformOf(hub))!;

      if (d.state === 'idle') {
        // Circle gently above the pad while waiting.
        d.hover += dt;
        const a = slotAngle(d.slot) + d.hover * 0.6;
        d.x = hx + Math.cos(a) * 1.1;
        d.z = hz + Math.sin(a) * 1.1;
        d.y = HUB_PAD_Y + 0.15 * Math.sin(d.hover * 2 + d.slot);
        d.wait += dt;
        if (d.wait < 1) continue;
        const target = this.pickPickup(d.hub, isl, hx, hz);
        if (target) {
          this.prod.get(target.uid)!.reserved = true;
          const [tx, tz] = center(target);
          d.state = 'out';
          d.target = target.uid;
          d.from = [d.x, d.y, d.z];
          d.to = [tx, DROP_Y, tz];
        } else {
          d.wait = 0.5; // look again shortly
        }
        continue;
      }

      const target = w.buildings.get(d.target);
      if (d.state === 'out' && !target) this.sendBack(d, hx, hz);

      if (this.fly(d, dt)) {
        if (d.state === 'out') {
          const st = this.prod.get(d.target);
          if (st) {
            const amount = Math.min(st.buffer, DRONE_LOAD);
            st.buffer -= amount;
            st.reserved = false;
            d.amount = amount;
            d.good = PRODUCERS[target!.type].output;
          }
          this.sendBack(d, hx, hz);
        } else {
          if (d.good) isl.storage[d.good] = Math.min(isl.capacity, isl.storage[d.good] + d.amount);
          d.good = null;
          d.amount = 0;
          d.state = 'idle';
          d.wait = 0;
        }
      }
    }
  }

  private sendBack(d: Drone, hx: number, hz: number) {
    d.state = 'back';
    d.from = [d.x, d.y, d.z];
    d.to = [hx, HUB_PAD_Y, hz];
  }

  /** Move a drone along its leg with a cruise arc. Returns true on arrival. */
  private fly(d: Drone, dt: number) {
    const [fx, fy, fz] = d.from;
    const [tx, ty, tz] = d.to;
    const len = Math.hypot(tx - fx, tz - fz) || 0.001;
    const dx = tx - d.x, dz = tz - d.z;
    const remain = Math.hypot(dx, dz);
    const stepLen = DRONE_SPEED * dt;
    if (remain <= stepLen) {
      d.x = tx; d.z = tz; d.y = ty;
      return true;
    }
    d.x += (dx / remain) * stepLen;
    d.z += (dz / remain) * stepLen;
    const t = 1 - (remain - stepLen) / len;
    const base = fy + (ty - fy) * t;
    const cruise = Math.max(fy, ty) + 3.5;
    const lift = Math.min(1, (t * len) / 5, ((1 - t) * len) / 5);
    d.y = base + (cruise - base) * lift;
    return false;
  }

  /** The fullest producer on this hub's network that has goods and storage room. */
  /**
   * How busy a hub's drones are: goods its producers make per minute against what
   * its drones can fly back per minute. Over 1 means goods pile up.
   */
  hubLoad(hubUid: number) {
    if (this.dirty) this.rebuild();
    const hub = this.world.buildings.get(hubUid);
    if (!hub) return { load: 0, producers: 0, waiting: 0 };
    const [hx, hz] = center(hub);
    let made = 0, producers = 0, waiting = 0, dist = 0;
    for (const [uid, st] of this.prod) {
      if (this.hubOf.get(uid) !== hubUid || st.paused) continue;
      const b = this.world.buildings.get(uid)!;
      producers++;
      made += (60 / PRODUCERS[b.type].cycle) * Math.max(st.productivity, st.status === 'full' ? 1 : 0);
      if (st.buffer >= 2) waiting++;
      const [x, z] = center(b);
      dist += Math.hypot(x - hx, z - hz);
    }
    const drones = this.drones.filter((d) => d.hub === hubUid).length || DRONES_PER_HUB;
    const avg = producers ? dist / producers : 0;
    // A round trip: there and back plus a second of loading; each trip carries up to DRONE_LOAD.
    const trip = (2 * avg) / DRONE_SPEED + 1.5;
    const perMin = drones * (60 / trip) * Math.min(DRONE_LOAD, 2);
    return { load: made / Math.max(1, perMin), producers, waiting };
  }

  /** The busiest hub on an island, for the island card and the advisor. */
  private readonly sharedLoad = new Map<number, number>();
  islandLogistics(islandId: string) {
    let worst = { uid: -1, load: 0, waiting: 0 };
    let waiting = 0;
    const hubs = [...this.world.buildings.values()].filter((b) => b.type === 'hub' && this.world.platformOf(b) === islandId);
    const loads = new Map(hubs.map((b) => [b.uid, this.hubLoad(b.uid)]));
    for (const b of hubs) {
      const l = loads.get(b.uid)!;
      waiting += l.waiting;
      // Spare drones at hubs within helping range share the work.
      const [hx, hz] = center(b);
      let spare = 0;
      for (const o of hubs) {
        if (o === b) continue;
        const [ox, oz] = center(o);
        if (Math.hypot(ox - hx, oz - hz) <= HELP_RANGE * CELL) spare += Math.max(0, 1 - loads.get(o.uid)!.load);
      }
      const shared = l.load / (1 + spare);
      this.sharedLoad.set(b.uid, shared);
      if (shared > worst.load) worst = { uid: b.uid, load: shared, waiting: l.waiting };
    }
    return { worst, waiting };
  }

  private pickPickup(hubUid: number, isl: Island, hx: number, hz: number): Placed | null {
    let best: Placed | null = null;
    let bestScore = -Infinity;
    for (const [uid, st] of this.prod) {
      if (st.reserved || st.buffer < 1 || this.hubOf.get(uid) !== hubUid) continue;
      const b = this.world.buildings.get(uid)!;
      if (isl.storage[PRODUCERS[b.type].output] >= isl.capacity) continue;
      const [x, z] = center(b);
      const score = st.buffer * 100 - Math.hypot(x - hx, z - hz);
      if (score > bestScore) { bestScore = score; best = b; }
    }
    if (best) return best;
    // Nothing of its own to fetch: help a nearby hub on the same island whose producers are backing up.
    const hub = this.world.buildings.get(hubUid);
    if (!hub) return null;
    const island = this.world.platformOf(hub);
    for (const [uid, st] of this.prod) {
      if (st.reserved || st.buffer < 2 || this.hubOf.get(uid) == null || this.hubOf.get(uid) === hubUid) continue;
      const b = this.world.buildings.get(uid)!;
      if (this.world.platformOf(b) !== island || isl.storage[PRODUCERS[b.type].output] >= isl.capacity) continue;
      const [x, z] = center(b);
      const d = Math.hypot(x - hx, z - hz);
      if (d > HELP_RANGE * CELL) continue;
      const score = st.buffer * 100 - d;
      if (score > bestScore) { bestScore = score; best = b; }
    }
    return best;
  }

  /** Once per game second: consumption, population, taxes and upkeep. */
  private stepSecond() {
    const w = this.world;
    const demand = new Map<string, Storage>();
    for (const id of this.islands.keys()) demand.set(id, emptyStorage());

    for (const [uid, hs] of this.houses) {
      if (this.hubOf.get(uid) == null) continue;
      const b = w.buildings.get(uid)!;
      const tier = TIERS[TIER_BY_HOUSE[b.type]];
      const dem = demand.get(w.platformOf(b))!;
      for (const n of tier.needs) if (n.kind === 'good') dem[n.good] += (hs.residents * n.perMin) / 60;
    }

    for (const isl of this.islands.values()) {
      const dem = demand.get(isl.id)!;
      for (const g of GOOD_IDS) {
        const d = dem[g];
        const have = isl.storage[g];
        const used = Math.min(d, have);
        isl.storage[g] = have - used;
        const ratio = d > 0 ? used / d : have > 0.01 ? 1 : 0;
        isl.supply[g] = isl.supply[g] * 0.95 + ratio * 0.05;
        isl.demandPerMin[g] = d * 60;
      }
    }

    // Residents move in or out toward what their met needs allow.
    let income = 0;
    for (const [uid, hs] of this.houses) {
      const b = w.buildings.get(uid)!;
      const tier = TIERS[TIER_BY_HOUSE[b.type]];
      const isl = this.islands.get(w.platformOf(b))!;
      const connected = this.hubOf.get(uid) != null;
      let target = tier.base;
      let taxMul = 1;
      if (connected) {
        for (const n of tier.needs) {
          const met = this.needMet(n, hs, isl);
          if (n.basic) target += tier.perNeed * met;
          else taxMul += (n.taxBonus ?? 0) * met;
        }
      }
      const goal = Math.round(target);
      hs.goal = goal;
      hs.growth += 1;
      // Residents move in quickly but leave slowly, so a short shortage (a storm,
      // a late freighter) doesn't empty the city.
      const wait = goal > hs.residents ? 6 : 30;
      if (hs.growth >= wait && hs.residents !== goal) {
        hs.residents += Math.sign(goal - hs.residents);
        hs.growth = 0;
      }
      if (connected && !this.hooks.isDamaged(uid)) income += (hs.residents * tier.tax * taxMul * this.hooks.taxMul(isl.id) * this.policy.taxMul()) / 60;
    }

    // First steps: enough Settlers, with a working Desalinator and Nutrient Press.
    if (!this.foundations) {
      let settlers = 0;
      for (const [uid, hs] of this.houses) if (TIER_BY_HOUSE[w.buildings.get(uid)!.type] === 'settlers') settlers += hs.residents;
      const working = (type: string) => [...this.prod].some(([uid, st]) => w.buildings.get(uid)?.type === type && st.status === 'ok');
      if (settlers >= FOUNDATION_RESIDENTS && working('desal') && working('press')) {
        this.foundations = true;
        this.onFoundations();
      }
    }

    // A tier's first resident unlocks its buildings for good.
    for (const [uid, hs] of this.houses) {
      const t = TIER_BY_HOUSE[w.buildings.get(uid)!.type];
      if (hs.residents > 0 && !this.reached.has(t)) {
        this.reached.add(t);
        this.onUnlock(t);
      }
    }

    let upkeep = this.extraUpkeepPerMin / 60;
    for (const b of w.buildings.values()) upkeep += ((UPKEEP[b.type] ?? 0) * (this.prod.get(b.uid)?.paused ? PAUSED_UPKEEP : 1) * this.policy.upkeepMul(b.type)) / 60;
    w.credits += income - upkeep;
    // Smoothed over ~15 s so drone deliveries don't make the readout jump.
    const k = this.incomePerMin === 0 && this.upkeepPerMin === 0 ? 1 : 0.07;
    this.incomePerMin += ((income * 60 + this.extraIncomePerMin) - this.incomePerMin) * k;
    this.upkeepPerMin += (upkeep * 60 - this.upkeepPerMin) * k;

    // Production rates, averaged over the last minute.
    this.minuteAcc += 1;
    if (this.minuteAcc >= 60) {
      for (const isl of this.islands.values()) {
        const acc = this.producedAcc.get(isl.id)!;
        for (const g of GOOD_IDS) { isl.producedPerMin[g] = acc[g]; acc[g] = 0; }
      }
      this.minuteAcc = 0;
    }
  }

  /** How well a need is met, 0–1 (1 from 95% supply). */
  private needMet(n: Need, hs: HouseState, isl: Island) {
    if (n.kind === 'service') return hs.services[n.building] ? 1 : 0;
    if (n.kind === 'power') return hs.powered ? 1 : 0;
    const s = isl.supply[n.good];
    return s >= 0.95 ? 1 : s;
  }

  // --- Upgrades --------------------------------------------------------------

  upgradeCheck(uid: number): { ok: boolean; reason: string } {
    if (this.dirty) this.rebuild();
    const b = this.world.buildings.get(uid);
    const hs = this.houses.get(uid);
    if (!b || !hs) return { ok: false, reason: '' };
    const tier = TIERS[TIER_BY_HOUSE[b.type]];
    const up = tier.upgrade;
    if (!up) return { ok: false, reason: 'Highest tier available in this build' };
    if (this.hubOf.get(uid) == null) return { ok: false, reason: 'Needs a walkway to a Logistics Hub' };
    const isl = this.islands.get(this.world.platformOf(b))!;
    // Goods count as met for upgrading from UPGRADE_SUPPLY: a city that hovers near full
    // supply still climbs, instead of stalling at 94%.
    const unmet = tier.needs.filter((n) => n.basic && this.needMet(n, hs, isl) < (n.kind === 'good' ? UPGRADE_SUPPLY : 1));
    if (unmet.length) return { ok: false, reason: `Needs ${unmet.map(needName).join(', ')}` };
    if (hs.residents < maxResidents(tier)) return { ok: false, reason: 'House must be full first' };
    for (const [g, n] of Object.entries(up.goods) as [Good, number][]) {
      if (isl.storage[g] < n) return { ok: false, reason: `Needs ${n} ${GOODS[g].name} in storage` };
    }
    if (this.world.credits < up.credits) return { ok: false, reason: 'Not enough credits' };
    return { ok: true, reason: '' };
  }

  upgrade(uid: number) {
    if (!this.upgradeCheck(uid).ok) return false;
    const b = this.world.buildings.get(uid)!;
    const tier = TIERS[TIER_BY_HOUSE[b.type]];
    const up = tier.upgrade!;
    const isl = this.islands.get(this.world.platformOf(b))!;
    for (const [g, n] of Object.entries(up.goods) as [Good, number][]) isl.storage[g] -= n;
    this.world.credits -= up.credits;
    const residents = this.houses.get(uid)!.residents;
    this.world.replaceType(uid, TIERS[up.to].house);
    this.rebuild();
    this.houses.get(uid)!.residents = residents;
    if (!this.reached.has(up.to)) {
      this.reached.add(up.to);
      this.onUnlock(up.to);
    }
    return true;
  }

  /**
   * Eligible houses that can upgrade without leaving their tier short of workers.
   * Like Anno, you still need the lower tier to run its buildings.
   */
  safeUpgrades(islandId: string) {
    if (this.dirty) this.rebuild();
    const isl = this.islands.get(islandId)!;
    const spare = zeroTiers(() => 0);
    for (const t of TIER_IDS) spare[t] = isl.workforce[t].avail - isl.workforce[t].req;
    const out: number[] = [];
    let blocked = 0;
    for (const [uid, hs] of this.houses) {
      const b = this.world.buildings.get(uid)!;
      if (this.world.platformOf(b) !== islandId || !this.upgradeCheck(uid).ok) continue;
      const t = TIER_BY_HOUSE[b.type];
      if (this.held.has(`${islandId}:${t}`)) continue;
      if (spare[t] - hs.residents < 0) { blocked++; continue; }
      spare[t] -= hs.residents;
      out.push(uid);
    }
    return { uids: out, blocked };
  }

  /** Coverage circles (in cells) of connected generators and services that pass `want`. */
  ranges(want: (type: string) => boolean) {
    if (this.dirty) this.rebuild();
    const out: { x: number; z: number; r: number; type: string; power: boolean }[] = [];
    for (const b of this.world.buildings.values()) {
      if (!want(b.type) || this.hubOf.get(b.uid) == null || this.hooks.isDamaged(b.uid)) continue;
      const power = !!POWER_RADIUS[b.type];
      const r = radiusOf(power ? POWER_RADIUS : SERVICE_RADIUS, b);
      if (r > 0) out.push({ x: b.x + b.w / 2, z: b.z + b.d / 2, r, type: b.type, power });
    }
    return out;
  }

  /** Hold a tier back from Upgrade all on one island (or release it). */
  toggleHold(islandId: string, tier: TierId) {
    const k = `${islandId}:${tier}`;
    if (!this.held.delete(k)) this.held.add(k);
  }

  /** Pause or resume a producer. Paused buildings free their workers and cost half upkeep. */
  togglePause(uid: number) {
    const st = this.prod.get(uid);
    if (!st) return;
    st.paused = !st.paused;
  }

  /** Upgrade every eligible house that keeps the workforce whole. Returns how many upgraded. */
  upgradeAll(islandId: string) {
    let n = 0;
    for (const uid of this.safeUpgrades(islandId).uids) if (this.upgrade(uid)) n++;
    return n;
  }

  // --- Views for the HUD ------------------------------------------------------

  population() {
    const pop = zeroTiers(() => 0);
    for (const [uid, hs] of this.houses) pop[TIER_BY_HOUSE[this.world.buildings.get(uid)!.type]] += hs.residents;
    return pop;
  }

  /** Buildings with problems, for the floating status icons. */
  /**
   * Goods that houses need but are running short, each with the building
   * that would fix it, traced back through the chain (short Nutrient Bars
   * because the presses lack Kelp: build a Kelp Farm).
   */
  advice(islandId: string): { good: Good; supply: number; text: string }[] {
    if (this.dirty) this.rebuild();
    const isl = this.islands.get(islandId);
    if (!isl) return [];
    const w = this.world;
    const out: { good: Good; supply: number; text: string }[] = [];
    const producerOf = (g: Good) => Object.keys(PRODUCERS).find((t) => PRODUCERS[t].output === g && regionsOf(BUILDING_BY_ID[t]).includes(w.map.regionOf(islandId)));
    const name = (t: string | undefined) => (t ? BUILDING_BY_ID[t].name : 'a trade route');
    for (const g of GOOD_IDS) {
      if (isl.demandPerMin[g] <= 0 || isl.supply[g] >= 0.9) continue;
      const mine = [...this.prod].filter(([uid]) => {
        const b = w.buildings.get(uid)!;
        return PRODUCERS[b.type].output === g && w.platformOf(b) === islandId;
      }).map(([, st]) => st);
      const short = `${GOODS[g].name} is short (${Math.round(isl.supply[g] * 100)}%)`;
      let text: string;
      if (!mine.length) text = `${short}: build a ${name(producerOf(g))}.`;
      else {
        const starved = mine.filter((st) => st.status === 'noInput');
        const crew = mine.filter((st) => st.status === 'lowWorkers' || st.status === 'noWorkers');
        const cut = mine.filter((st) => st.status === 'disconnected');
        const waiting = mine.filter((st) => st.status === 'full' || st.buffer >= PRODUCER_BUFFER - 1);
        const upstream = this.chainGap(islandId, g);
        if (waiting.length * 2 >= mine.length) {
          text = `${short}: its producers are full and waiting for drones. Build another Logistics Hub near them.`;
        } else if (cut.length * 2 >= mine.length) {
          text = `${short}: connect your ${name(producerOf(g))} to a Logistics Hub.`;
        } else if (upstream) {
          text = `${short}: the chain lacks ${GOODS[upstream.good].name} (${upstream.made} made of ${upstream.need} needed per min). Build another ${name(producerOf(upstream.good))}.`;
        } else if (starved.length * 2 >= mine.length && starved[0].missing) {
          const m = starved[0].missing;
          text = `${short}: its producers lack ${GOODS[m].name}. Build another ${name(producerOf(m))}.`;
        } else if (crew.length * 2 >= mine.length) text = `${short}: not enough workers. Build more houses.`;
        else if (cut.length) text = `${short}: build another ${name(producerOf(g))}, and reconnect the ${cut.length} cut off from a hub (red !).`;
        else text = `${short}: build another ${name(producerOf(g))}.`;
      }
      out.push({ good: g, supply: isl.supply[g], text });
    }
    return out.sort((a, b) => a.supply - b.supply);
  }

  /** Services that houses on an island lack, with how many houses each blocks. */
  serviceAdvice(islandId: string): { building: string; houses: number; tier: string }[] {
    if (this.dirty) this.rebuild();
    const by = new Map<string, { building: string; houses: number; tier: string }>();
    for (const [uid, hs] of this.houses) {
      const b = this.world.buildings.get(uid)!;
      if (this.world.platformOf(b) !== islandId || this.hubOf.get(uid) == null) continue;
      const tier = TIERS[TIER_BY_HOUSE[b.type]];
      for (const n of tier.needs) {
        if (n.kind !== 'service' || !n.basic || hs.services[n.building]) continue;
        const row = by.get(n.building) ?? { building: n.building, houses: 0, tier: tier.name };
        row.houses++;
        by.set(n.building, row);
      }
    }
    return [...by.values()].sort((a, b) => b.houses - a.houses);
  }

  /**
   * Walk a good's chain upstream: the first input whose producers on this island make
   * under 90% of what its consumers there need. Null when every input keeps up.
   */
  private chainGap(islandId: string, g: Good, depth = 0): { good: Good; made: number; need: number } | null {
    if (depth > 3) return null;
    const w = this.world;
    const need = new Map<Good, number>(), made = new Map<Good, number>();
    for (const [uid, st] of this.prod) {
      const b = w.buildings.get(uid)!;
      if (w.platformOf(b) !== islandId || st.paused) continue;
      const def = PRODUCERS[b.type];
      const rate = 60 / def.cycle;
      made.set(def.output, (made.get(def.output) ?? 0) + rate * (this.hooks.yieldOf(b) || 1));
      for (const [inp, n] of Object.entries(def.inputs) as [Good, number][]) need.set(inp, (need.get(inp) ?? 0) + rate * n);
    }
    const producer = Object.keys(PRODUCERS).find((t) => PRODUCERS[t].output === g && regionsOf(BUILDING_BY_ID[t]).includes(w.map.regionOf(islandId)));
    if (!producer) return null;
    for (const inp of Object.keys(PRODUCERS[producer].inputs) as Good[]) {
      const n = need.get(inp) ?? 0, m = made.get(inp) ?? 0;
      if (n > 0 && m < n * 0.9) return this.chainGap(islandId, inp, depth + 1) ?? { good: inp, made: Math.round(m * 10) / 10, need: Math.round(n * 10) / 10 };
    }
    return null;
  }

  alerts() {
    if (this.dirty) this.rebuild();
    const out: { uid: number; kind: 'warn' | 'input' | 'full' | 'storm' | 'power' }[] = [];
    const flagged = new Set<number>();
    for (const [uid, st] of this.prod) {
      if (st.status === 'disconnected') out.push({ uid, kind: 'warn' });
      else if (st.status === 'damaged') out.push({ uid, kind: 'storm' });
      else if (st.status === 'noPower') out.push({ uid, kind: 'power' });
      else if (st.status === 'noInput' || st.status === 'noWorkers') out.push({ uid, kind: 'input' });
      else if (st.status === 'full') out.push({ uid, kind: 'full' });
    }
    for (const a of out) flagged.add(a.uid);
    for (const [uid, hs] of this.houses) {
      if (this.hubOf.get(uid) == null) { out.push({ uid, kind: 'warn' }); continue; }
      const tier = TIERS[TIER_BY_HOUSE[this.world.buildings.get(uid)!.type]];
      if (!hs.powered && tier.needs.some((n) => n.kind === 'power')) out.push({ uid, kind: 'power' });
    }
    // Damaged houses, services and generators (producers are flagged above).
    for (const b of this.world.buildings.values()) {
      if (!flagged.has(b.uid) && this.hooks.isDamaged(b.uid)) out.push({ uid: b.uid, kind: 'storm' });
    }
    for (const b of this.world.buildings.values()) {
      if (SERVICE_RADIUS[b.type] && this.hubOf.get(b.uid) == null) out.push({ uid: b.uid, kind: 'warn' });
    }
    return out;
  }

  isPaused(uid: number) {
    return this.prod.get(uid)?.paused ?? false;
  }

  /** True if the building reaches a Logistics Hub. */
  isConnected(uid: number) {
    if (this.dirty) this.rebuild();
    return this.hubOf.get(uid) != null;
  }

  islandIdOf(uid: number) {
    const b = this.world.buildings.get(uid);
    return b ? this.world.platformOf(b) : null;
  }

  inspect(uid: number): InspectView | null {
    if (this.dirty) this.rebuild();
    const w = this.world;
    const b = w.buildings.get(uid);
    if (!b) return null;
    const def = BUILDING_BY_ID[b.type];
    const isl = this.islands.get(w.platformOf(b))!;
    const connected = this.hubOf.get(uid) != null;
    const upkeep = UPKEEP[b.type] ?? 0;
    const view: InspectView = {
      title: def.name, subtitle: isl.name, status: connected ? 'Working' : 'No walkway to a Logistics Hub', bad: !connected, rows: [],
    };

    const prod = this.prod.get(uid);
    if (prod) {
      const p = PRODUCERS[b.type];
      const wt = workerTier(p.workforce.tier, w.map.regionOf(isl.id));
      const out = GOODS[p.output];
      const full = isl.storage[p.output] >= isl.capacity;
      const statusText: Record<Status, string> = {
        ok: 'Working',
        paused: 'Paused',
        disconnected: 'No walkway to a Logistics Hub',
        damaged: this.hooks.damageText(uid),
        noInput: `Missing ${prod.missing ? GOODS[prod.missing].name : 'input'}`,
        noPower: 'No power: build a generator nearby',
        full: full ? `Storage full of ${out.name}` : 'Output full, waiting for a drone',
        lowWorkers: `Short of ${TIERS[wt].name}`,
        noWorkers: `No ${TIERS[wt].name} to work here`,
      };
      view.status = statusText[prod.status];
      view.bad = prod.status !== 'ok' && prod.status !== 'paused';
      view.progress = prod.progress;
      view.paused = prod.paused;
      const inputs = Object.entries(p.inputs).map(([g, n]) => `${n} ${GOODS[g as Good].name}`).join(', ');
      const powered = this.powered.has(uid);
      view.rows.push(
        { label: 'Produces', value: `${out.name} (1 per ${p.cycle}s)`, color: out.color },
        ...(inputs ? [{ label: 'Consumes', value: `${inputs} per cycle` }] : []),
        { label: 'Productivity', value: `${Math.round(prod.productivity * 100)}%` },
        ...(this.hooks.yieldOf(b) !== 1 ? [{ label: 'Ocean yield', value: `${Math.round(this.hooks.yieldOf(b) * 100)}%`, color: this.hooks.yieldOf(b) > 1 ? '#5ff6c0' : '#ff9a6a' }] : []),
        { label: 'Power', value: powered ? `Powered (+${Math.round((POWER_BOOST - 1) * 100)}%)` : p.needsPower ? 'Required' : 'None', color: powered ? '#ffd84a' : undefined },
        { label: 'Waiting for pickup', value: `${prod.buffer} / ${PRODUCER_BUFFER}` },
        { label: 'Workforce', value: `${p.workforce.amount} ${TIERS[wt].name}` },
      );
    }

    const hs = this.houses.get(uid);
    if (hs) {
      const tier = TIERS[TIER_BY_HOUSE[b.type]];
      const taxBonus = tier.needs.reduce((s, n) => s + (n.basic ? 0 : (n.taxBonus ?? 0) * this.needMet(n, hs, isl)), 0);
      view.subtitle = `${tier.name} · ${isl.name}`;
      view.rows.push(
        { label: 'Residents', value: `${hs.residents} / ${maxResidents(tier)}` },
        { label: 'Taxes', value: connected ? `${(hs.residents * tier.tax * (1 + taxBonus)).toFixed(1)} cr / min` : '0 cr / min', color: '#ffb04a' },
      );
      view.needs = tier.needs.map((n) => ({
        name: needName(n) + (n.basic ? '' : ' (luxury)'),
        ratio: connected ? this.needMet(n, hs, isl) : 0,
        basic: n.basic,
        color: n.kind === 'good' ? GOODS[n.good].color : n.kind === 'power' ? '#ffd84a' : '#5fd3d8',
      }));
      const up = tier.upgrade;
      if (up) {
        const chk = this.upgradeCheck(uid);
        const cost = [`${up.credits} cr`, ...Object.entries(up.goods).map(([g, n]) => `${n} ${GOODS[g as Good].name}`)].join(' + ');
        const t = TIER_BY_HOUSE[b.type];
        const wf = isl.workforce[workerTier(t, w.map.regionOf(isl.id))];
        const after = wf.avail - hs.residents - wf.req;
        const warn = after < 0 ? `Leaves ${Math.min(-after, hs.residents)} ${tier.name} jobs unfilled: production that needs ${tier.name} will slow. Build more ${tier.name} houses first.` : undefined;
        view.upgrade = { label: `Upgrade to ${TIERS[up.to].name} (${cost})`, enabled: chk.ok, reason: chk.reason, warn };
      }
      if (connected) {
        const unmet = tier.needs.filter((n) => n.basic && this.needMet(n, hs, isl) < 0.999).map(needName);
        if (hs.residents >= maxResidents(tier)) view.status = 'Fully occupied';
        else if (hs.residents < hs.goal) view.status = 'Residents moving in';
        else if (hs.residents > hs.goal) { view.status = `Residents leaving: needs ${unmet.join(', ')}`; view.bad = true; }
        else { view.status = `Waiting for ${unmet.join(', ')}`; view.bad = true; }
      }
    }

    const eco = ECO[b.type];
    if (eco) view.rows.push({ label: 'Ocean Health', value: `${eco > 0 ? '+' : ''}${eco}${connected ? '' : ' (when connected)'}`, color: eco > 0 ? '#5ff6c0' : '#ff9a6a' });
    if (b.type === 'stormWall') view.rows.push({ label: 'Shields buildings within', value: `${STORM_WALL_RADIUS} tiles` });
    // Building stages (the few buildings that upgrade).
    const lc = w.levelCheck(uid);
    if (lc) {
      const total = stagesOf(b.type).length;
      view.subtitle = `Level ${b.level} of ${total} · ${view.subtitle}`;
      if (b.level < total) view.upgrade = { label: `Upgrade to level ${b.level + 1} (${lc.cost} cr): ${lc.effect}`, enabled: lc.ok, reason: lc.reason };
    }
    if (this.hooks.isDamaged(uid) && !prod) { view.status = this.hooks.damageText(uid); view.bad = true; }

    if (b.type === 'hub') {
      view.rows.push(
        { label: 'Island storage', value: `${isl.capacity} per good` },
        { label: 'Cargo drones', value: `${this.drones.filter((d) => d.hub === uid).length}` },
      );
      const hl = this.hubLoad(uid);
      this.islandLogistics(isl.id);
      hl.load = this.sharedLoad.get(uid) ?? hl.load;
      const pct = Math.round(hl.load * 100);
      view.rows.push({ label: 'Drone load', value: `${pct}% · ${hl.producers} producers`, color: hl.load > 1 ? '#ff9a6a' : hl.load > 0.8 ? '#ffb04a' : '#5ff6c0' });
      view.meter = { label: 'Drone load', ratio: Math.min(1.5, hl.load) / 1.5, text: `${pct}%`, bad: hl.load > 1 };
      if (hl.load > 1) { view.status = `Drones overloaded: goods wait for pickup. Build another Logistics Hub nearby.`; view.bad = true; }
    }
    if (SERVICE_RADIUS[b.type]) view.rows.push({ label: 'Covers houses within', value: `${Math.round(radiusOf(SERVICE_RADIUS, b))} tiles` });
    if (upkeep) view.rows.push({ label: 'Upkeep', value: `${upkeep} cr / min` });
    if (POWER_RADIUS[b.type]) {
      const reach = [...this.powered].filter((u) => {
        const o = w.buildings.get(u);
        if (!o || o.uid === uid || !this.prod.has(u) && !this.houses.has(u)) return false;
        const [ox, oz] = center(o), [gx, gz] = center(b);
        return Math.hypot(ox - gx, oz - gz) <= radiusOf(POWER_RADIUS, b) * CELL;
      }).length;
      view.status = connected ? `Powering ${reach} building${reach === 1 ? '' : 's'}` : view.status;
      view.rows.push({ label: 'Power radius', value: `${Math.round(radiusOf(POWER_RADIUS, b))} tiles` });
    }
    return view;
  }

  islandView(id: string) {
    if (this.dirty) this.rebuild();
    const isl = this.islands.get(id)!;
    const shown = GOOD_IDS.filter((g) => isl.storage[g] > 0.01 || isl.demandPerMin[g] > 0 || isl.producedPerMin[g] > 0);
    const fertility = this.world.map.platform(id)?.fertility ?? [];
    return {
      name: isl.name,
      fertility: fertility.map((f) => f[0].toUpperCase() + f.slice(1)),
      capacity: isl.capacity,
      hubs: isl.hubs,
      goods: shown.map((g) => ({
        id: g, name: GOODS[g].name, color: GOODS[g].color, amount: isl.storage[g],
        demand: isl.demandPerMin[g], produced: isl.producedPerMin[g],
        supply: isl.demandPerMin[g] > 0 ? isl.supply[g] : null,
      })),
      workforce: TIER_IDS
        .filter((t) => isl.workforce[t].avail > 0 || isl.workforce[t].req > 0)
        .map((t) => ({ id: t, name: TIERS[t].name, held: this.held.has(`${id}:${t}`), upgrades: !!TIERS[t].upgrade, ...isl.workforce[t] })),
      logistics: this.islandLogistics(id),
      upgradable: this.safeUpgrades(id).uids.length,
      upgradeBlocked: this.safeUpgrades(id).blocked,
    };
  }

  // --- Save / load -----------------------------------------------------------

  serialize(): EconomySave {
    const islands: EconomySave['islands'] = {};
    for (const isl of this.islands.values()) islands[isl.id] = { ...isl.storage };
    const buildings: EconomySave['buildings'] = {};
    for (const b of this.world.buildings.values()) {
      const p = this.prod.get(b.uid);
      const h = this.houses.get(b.uid);
      if (p) buildings[cellKey(b.x, b.z)] = { buffer: p.buffer, progress: p.progress, started: p.started, ...(p.paused ? { paused: true } : {}) };
      if (h) buildings[cellKey(b.x, b.z)] = { residents: h.residents };
    }
    const supply: EconomySave['supply'] = {};
    for (const isl of this.islands.values()) supply[isl.id] = { ...isl.supply };
    return { islands, buildings, reached: [...this.reached], supply, ...(this.foundations ? { foundations: true } : {}), ...(this.held.size ? { held: [...this.held] } : {}) };
  }

  load(data: EconomySave) {
    this.rebuild();
    for (const t of data.reached ?? []) this.reached.add(t);
    this.held.clear();
    for (const k of data.held ?? []) this.held.add(k);
    // Saves from before the starter lock, or past it: keep everything open.
    this.foundations = !!data.foundations || this.reached.has('operators') ||
      [...this.world.buildings.values()].some((b) => BUILDING_BY_ID[b.type]?.era === 'settlers' && !STARTER_BUILDINGS.has(b.type));
    // Older saves: any house of a tier counts as having reached it.
    for (const b of this.world.buildings.values()) if (TIER_BY_HOUSE[b.type]) this.reached.add(TIER_BY_HOUSE[b.type]);
    for (const [id, st] of Object.entries(data.islands)) {
      const isl = this.islands.get(id);
      if (isl) for (const [g, n] of Object.entries(st)) if (g in isl.storage) isl.storage[g as Good] = n ?? 0;
    }
    for (const [id, st] of Object.entries(data.supply ?? {})) {
      const isl = this.islands.get(id);
      if (isl) for (const [g, n] of Object.entries(st)) if (g in isl.supply) isl.supply[g as Good] = n ?? 0;
    }
    for (const b of this.world.buildings.values()) {
      const s = data.buildings[cellKey(b.x, b.z)];
      if (!s) continue;
      const p = this.prod.get(b.uid);
      if (p) Object.assign(p, { buffer: s.buffer ?? 0, progress: s.progress ?? 0, started: s.started ?? false, paused: s.paused ?? false });
      const h = this.houses.get(b.uid);
      if (h && s.residents !== undefined) h.residents = s.residents;
    }
  }
}

/** Cells that touch a building's footprint from outside. */
function ring(b: { x: number; z: number; w: number; d: number }) {
  const cells: [number, number][] = [];
  for (let i = b.x; i < b.x + b.w; i++) cells.push([i, b.z - 1], [i, b.z + b.d]);
  for (let j = b.z; j < b.z + b.d; j++) cells.push([b.x - 1, j], [b.x + b.w, j]);
  return cells;
}

function needName(n: Need) {
  return n.kind === 'good' ? GOODS[n.good].name : n.name;
}

function slotAngle(slot: number) {
  return (slot / DRONES_PER_HUB) * Math.PI * 2;
}
