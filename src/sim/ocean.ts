import { CELL, cellKey } from '../config';
import { BUILDING_BY_ID, REGION_NAMES, type Region } from '../data/buildings';
import {
  BLOOM_HEALTH, BLOOM_TAX, BLOOM_TIME, BLOOM_YIELD, ECO, MARINE, OCEAN_BASE, OCEAN_FALL, OCEAN_RISE, POWER_RADIUS,
  REPAIR_SHARE, REPAIR_TIME, SEASONS, TIER_BY_HOUSE, STORM_RADIUS, STORM_TIME, STORM_WALL_RADIUS, YEAR, marineYield, unrestTax,
} from '../data/economy';
import { GOODS, type Good } from '../data/goods';
import type { Placed, World } from '../world/world';
import type { Economy } from './economy';

/**
 * The living sea: Ocean Health per region, the storm calendar, storm damage and
 * repairs, and Bloom events. Industry lowers health, clean-tech raises it, and
 * health feeds back into marine yields and residents' mood.
 */

export interface Storm {
  id: number;
  region: Region;
  /** Centre, in cells. */
  x: number;
  z: number;
  /** Game time the storm arrives. */
  at: number;
  /** Chance an unprotected building in its path is damaged. */
  strength: number;
  struck: boolean;
}

interface Damage {
  /** Game time the building was hit. */
  since: number;
  /** Why the repair is waiting, if it is. */
  waiting?: string;
}

export interface OceanSave {
  time: number;
  health: Record<Region, number>;
  storms: Storm[];
  damaged: Record<string, number>;
  bloomUntil: Record<Region, number>;
  scheduledYear: number;
  stormsSeen: number;
  bloomsSeen: number;
  nextId: number;
  operatorsAt?: number | null;
}

const REGIONS: Region[] = ['shallows', 'ember'];
/** Buildings storms never damage. */
const STORMPROOF = new Set(['hub', 'pier', 'stormWall']);

export class OceanSystem {
  time = 0;
  /** Ocean Council bonus to every region's health target. */
  policyBonus: () => number = () => 0;
  readonly health: Record<Region, number> = { shallows: OCEAN_BASE, ember: OCEAN_BASE };
  readonly target: Record<Region, number> = { shallows: OCEAN_BASE, ember: OCEAN_BASE };
  storms: Storm[] = [];
  readonly damaged = new Map<number, Damage>();
  readonly bloomUntil: Record<Region, number> = { shallows: 0, ember: 0 };
  stormsSeen = 0;
  bloomsSeen = 0;
  /** Messages for the player: storm warnings, damage, blooms. */
  onEvent: (text: string, kind: 'good' | 'bad' | 'info') => void = () => {};
  /** Called the moment a storm strikes, for sound. */
  onStorm: (s: Storm) => void = () => {};
  private scheduledYear = -1;
  /** When Operators first appeared (null until then). */
  private operatorsAt: number | null = null;
  private nextId = 1;
  private secAcc = 0;
  /** Hits still to land during an active storm. */
  private pending: { uid: number; at: number }[] = [];
  private warned = new Set<number>();

  constructor(private readonly world: World, private readonly economy: Economy) {
    economy.hooks = {
      yieldOf: (b) => this.yieldOf(b),
      isDamaged: (uid) => this.damaged.has(uid),
      damageText: (uid) => this.damageText(uid),
      taxMul: (platform) => this.taxMul(this.world.map.regionOf(platform)),
    };
  }

  // --- Queries ------------------------------------------------------------------

  regionOf(b: Placed) {
    return this.world.map.regionOf(this.world.platformOf(b));
  }

  blooming(r: Region) {
    return this.time < this.bloomUntil[r];
  }

  yieldOf(b: Placed) {
    if (!MARINE.has(b.type)) return 1;
    const r = this.regionOf(b);
    return marineYield(this.health[r]) * (this.blooming(r) ? BLOOM_YIELD : 1);
  }

  taxMul(r: Region) {
    return unrestTax(this.health[r]) * (this.blooming(r) ? BLOOM_TAX : 1);
  }

  /** The storm overhead now in a region, if any. */
  activeStorm(r?: Region) {
    return this.storms.find((s) => s.struck && this.time < s.at + STORM_TIME && (!r || s.region === r)) ?? null;
  }

  /** True if a world position (world units) is under an active storm. */
  inStorm(region: Region, wx: number, wz: number) {
    const s = this.activeStorm(region);
    return !!s && Math.hypot(wx / CELL - s.x, wz / CELL - s.z) <= STORM_RADIUS;
  }

  /** What is pushing a region's health target, biggest effects first. */
  impacts(r: Region) {
    const by = new Map<string, { type: string; count: number; total: number }>();
    for (const b of this.world.buildings.values()) {
      const e = ECO[b.type];
      if (!e || this.regionOf(b) !== r || !this.counts(b)) continue;
      const row = by.get(b.type) ?? { type: b.type, count: 0, total: 0 };
      row.count++;
      row.total += e;
      by.set(b.type, row);
    }
    return [...by.values()].sort((a, b) => Math.abs(b.total) - Math.abs(a.total));
  }

  /** Only working buildings pollute or clean. */
  private counts(b: Placed) {
    return this.economy.isConnected(b.uid) && !this.economy.isPaused(b.uid) && !this.damaged.has(b.uid);
  }

  season() {
    const t = this.time % YEAR;
    let i = 0;
    for (let k = 0; k < SEASONS.length; k++) if (t >= SEASONS[k].start) i = k;
    const end = i + 1 < SEASONS.length ? SEASONS[i + 1].start : YEAR;
    return { name: SEASONS[i].name, index: i, left: end - t };
  }

  /** Nearest island to a storm, for messages. */
  placeName(s: Storm) {
    let best = REGION_NAMES[s.region], d = Infinity;
    for (const t of this.world.map.tiles.values()) {
      const dd = Math.hypot(t.x - s.x, t.z - s.z);
      if (dd < d) { d = dd; best = this.world.map.platform(t.platform)?.name ?? best; }
    }
    return best;
  }

  forecast() {
    const season = this.season();
    const active = this.activeStorm();
    const next = this.storms.filter((s) => !s.struck).sort((a, b) => a.at - b.at)[0];
    const storm = active
      ? { where: this.placeName(active), region: active.region, active: true, seconds: active.at + STORM_TIME - this.time }
      : next ? { where: this.placeName(next), region: next.region, active: false, seconds: next.at - this.time } : null;
    return {
      season: season.name, seasonLeft: season.left, storm,
      enabled: this.economy.unlocked('operators'),
      damaged: this.damaged.size,
    };
  }

  damageText(uid: number) {
    const d = this.damaged.get(uid);
    if (!d) return '';
    if (this.activeStorm() && this.time - d.since < STORM_TIME) return 'Storm damage: repairs start when the storm passes';
    return d.waiting ? `Storm damage: ${d.waiting}` : 'Storm damage: under repair';
  }

  // --- Simulation ---------------------------------------------------------------

  step(dt: number) {
    this.time += dt;
    // Hits land through the storm, so damage builds up visibly.
    if (this.pending.length) {
      const due = this.pending.filter((p) => p.at <= this.time);
      if (due.length) {
        this.pending = this.pending.filter((p) => p.at > this.time);
        for (const p of due) if (this.world.buildings.has(p.uid)) this.damaged.set(p.uid, { since: this.time });
        this.economy.markDirty();
      }
    }
    this.secAcc += dt;
    while (this.secAcc >= 1) {
      this.secAcc -= 1;
      this.stepSecond();
    }
  }

  private stepSecond() {
    // Ocean Health drifts toward its target.
    for (const r of REGIONS) {
      const sum = this.impacts(r).reduce((s, x) => s + x.total, 0);
      this.target[r] = Math.max(0, Math.min(100, OCEAN_BASE + sum + this.policyBonus()));
      const d = this.target[r] - this.health[r];
      const rate = (d < 0 ? OCEAN_FALL : OCEAN_RISE) / 60;
      this.health[r] += Math.sign(d) * Math.min(Math.abs(d), rate);
      this.warnHealth(r);
    }
    this.blooms();
    this.scheduleStorms();
    this.runStorms();
    this.repairs();
  }

  /** Lowest warning level already given per region (100 = none), so each threshold warns once. */
  private healthWarned: Record<Region, number> = { shallows: 100, ember: 100 };
  private forecastWarnAt: Record<Region, number> = { shallows: -1e9, ember: -1e9 };

  /** Warn when health crosses 50 and 25, and early when the target says it is heading there. */
  private warnHealth(r: Region) {
    if (!this.economy.unlocked('operators')) return;
    const h = this.health[r], name = REGION_NAMES[r];
    const worst = this.impacts(r).filter((i) => i.total < 0).slice(0, 2).map((i) => BUILDING_BY_ID[i.type].name);
    const cause = worst.length ? ` Worst polluters: ${worst.join(' and ')}.` : '';
    const fix = ' Build Kelp Forests, a Reef Restorer or a Filtration Plant, or pause polluters. Press O for the pollution map.';
    for (const level of [50, 25]) {
      if (h < level && this.healthWarned[r] > level) {
        this.healthWarned[r] = level;
        this.onEvent(level === 50
          ? `Ocean Health in ${name} fell below 50: marine farms are losing yield.${cause}${fix}`
          : `Ocean Health in ${name} is critical (below 25): farms collapse and residents pay less tax.${cause}${fix}`, 'bad');
        return;
      }
    }
    // Reset once it recovers, so a later fall warns again.
    if (h > 60) this.healthWarned[r] = 100;
    else if (h > 35 && this.healthWarned[r] < 50) this.healthWarned[r] = 50;
    // Early warning: still healthy, but the target is well below 50.
    if (h >= 50 && this.target[r] < 45 && this.time - this.forecastWarnAt[r] > 300) {
      this.forecastWarnAt[r] = this.time;
      this.onEvent(`Ocean Health in ${name} is falling toward ${Math.round(this.target[r])}.${cause}${fix}`, 'info');
    }
  }

  private blooms() {
    for (const r of REGIONS) {
      if (this.blooming(r) || this.health[r] < BLOOM_HEALTH) continue;
      // A cooldown after each bloom, then about one every 8 minutes on average.
      if (this.time < this.bloomUntil[r] + 360 || Math.random() > 1 / 480) continue;
      if (![...this.world.buildings.values()].some((b) => MARINE.has(b.type) && this.regionOf(b) === r)) continue;
      this.bloomUntil[r] = this.time + BLOOM_TIME;
      this.bloomsSeen++;
      this.onEvent(`Bloom in ${REGION_NAMES[r]}! The sea glows: marine farms +50%, taxes +10% for 4 minutes`, 'good');
    }
  }

  private scheduleStorms() {
    if (!this.economy.unlocked('operators')) return;
    // Give a new Operators economy a full season to prepare before the first storms.
    if (this.operatorsAt === null) this.operatorsAt = this.time;
    if (this.time - this.operatorsAt < 900) return;
    const year = Math.floor(this.time / YEAR);
    const t = this.time % YEAR;
    const stormStart = SEASONS[2].start;
    // The forecast for a storm season arrives five minutes before it starts.
    if (year === this.scheduledYear || t < stormStart - 300 || t > stormStart) return;
    this.scheduledYear = year;
    const regions = REGIONS.filter((r) => [...this.world.buildings.values()].filter((b) => this.regionOf(b) === r).length >= 8);
    if (!regions.length) return;
    const first = this.stormsSeen === 0 && this.storms.length === 0;
    const n = first ? 2 : 2 + (Math.random() < 0.5 ? 1 : 0);
    const base = year * YEAR + stormStart + 60;
    const span = YEAR - stormStart - 180;
    for (let i = 0; i < n; i++) {
      const region = regions[Math.floor(Math.random() * regions.length)];
      const pool = [...this.world.buildings.values()].filter((b) => this.regionOf(b) === region);
      const b = pool[Math.floor(Math.random() * pool.length)];
      this.storms.push({
        id: this.nextId++, region,
        x: b.x + (Math.random() - 0.5) * 16, z: b.z + (Math.random() - 0.5) * 16,
        at: base + (span / n) * (i + 0.2 + Math.random() * 0.6),
        strength: first ? (i === 0 ? 0.1 : 0.2) : 0.3 + Math.random() * 0.15,
        struck: false,
      });
    }
    const s = this.storms.filter((x) => !x.struck).sort((a, b) => a.at - b.at)[0];
    this.onEvent(`Storm Season forecast: ${n} storms. The first hits ${this.placeName(s)} in ${fmtTime(s.at - this.time)}. Build Storm Walls!`, 'bad');
  }

  private runStorms() {
    for (const s of this.storms) {
      if (!s.struck && !this.warned.has(s.id) && s.at - this.time <= 60) {
        this.warned.add(s.id);
        this.onEvent(`Storm reaching ${this.placeName(s)} in 1 minute`, 'bad');
      }
      if (!s.struck && this.time >= s.at) this.strike(s);
    }
    // Forget storms long past.
    const before = this.storms.length;
    this.storms = this.storms.filter((s) => !s.struck || this.time < s.at + STORM_TIME + 5);
    if (this.storms.length < before) this.economy.markDirty();
  }

  /** Is a building inside the shield of a working Storm Wall? */
  private shielded(b: Placed, walls: Placed[]) {
    const cx = b.x + b.w / 2, cz = b.z + b.d / 2;
    return walls.some((w) => Math.hypot(w.x + 0.5 - cx, w.z + 0.5 - cz) <= STORM_WALL_RADIUS);
  }

  private strike(s: Storm) {
    s.struck = true;
    this.stormsSeen++;
    this.onStorm(s);
    const walls = [...this.world.buildings.values()].filter((b) => b.type === 'stormWall' && this.economy.isConnected(b.uid));
    let hits = 0, saved = 0;
    // Nearest buildings first, and at most MAX_HITS: one storm hurts, it
    // shouldn't wipe out a whole city.
    const MAX_HITS = 10;
    const order = [...this.world.buildings.values()].sort((a, b) =>
      Math.hypot(a.x + a.w / 2 - s.x, a.z + a.d / 2 - s.z) - Math.hypot(b.x + b.w / 2 - s.x, b.z + b.d / 2 - s.z));
    for (const b of order) {
      if (STORMPROOF.has(b.type) || this.regionOf(b) !== s.region || this.damaged.has(b.uid)) continue;
      if (Math.hypot(b.x + b.w / 2 - s.x, b.z + b.d / 2 - s.z) > STORM_RADIUS) continue;
      if (this.shielded(b, walls)) { saved++; continue; }
      // Generators are always knocked out; other buildings by chance.
      // Houses are sturdier than machinery.
      const chance = TIER_BY_HOUSE[b.type] ? s.strength * 0.25 : s.strength;
      if (!POWER_RADIUS[b.type] && Math.random() > chance) continue;
      if (hits >= MAX_HITS) continue;
      this.pending.push({ uid: b.uid, at: this.time + Math.random() * STORM_TIME * 0.8 });
      hits++;
    }
    const where = this.placeName(s);
    this.onEvent(hits
      ? `Storm over ${where}! ${hits} building${hits === 1 ? '' : 's'} will be damaged${saved ? `, ${saved} shielded by Storm Walls` : ''}`
      : `Storm over ${where}. ${saved ? `Storm Walls shielded ${saved} buildings` : 'Nothing was in its path'}.`, hits ? 'bad' : 'good');
  }

  private repairs() {
    if (!this.damaged.size) return;
    const busy = this.activeStorm();
    let fixed = 0;
    // Water and food first, then cheapest first, so credits go furthest.
    const first = new Set(['desal', 'kelp', 'press', 'coralGarden', 'bakery']);
    const queue = [...this.damaged].sort(([a], [b]) => {
      const ta = this.world.buildings.get(a)?.type ?? '', tb = this.world.buildings.get(b)?.type ?? '';
      return (first.has(tb) ? 1 : 0) - (first.has(ta) ? 1 : 0) || (BUILDING_BY_ID[ta]?.cost ?? 0) - (BUILDING_BY_ID[tb]?.cost ?? 0);
    });
    for (const [uid, d] of queue) {
      const b = this.world.buildings.get(uid);
      if (!b) { this.damaged.delete(uid); continue; }
      if (busy && busy.region === this.regionOf(b)) continue;
      if (this.time - d.since < REPAIR_TIME) continue;
      const def = BUILDING_BY_ID[b.type];
      const isl = this.economy.islands.get(this.world.platformOf(b))!;
      // Homes are rebuilt by their residents: free, so taxes always come back.
      const credits = TIER_BY_HOUSE[b.type] ? 0 : Math.round(def.cost * REPAIR_SHARE);
      const mats = Object.keys(def.materials ?? {}) as Good[];
      const lacking = mats.find((g) => isl.storage[g] < 1);
      if (lacking) { d.waiting = `needs 1 ${GOODS[lacking].name} to repair`; continue; }
      if (this.world.credits < credits) { d.waiting = `needs ${credits} credits to repair`; continue; }
      for (const g of mats) isl.storage[g] -= 1;
      this.world.credits -= credits;
      this.damaged.delete(uid);
      fixed++;
    }
    if (fixed) {
      this.economy.markDirty();
      if (!this.damaged.size) this.onEvent('Storm repairs complete', 'good');
    }
  }

  /** Dev and test helper: bring the next storm (or a new one) to a spot now. */
  forceStorm(region: Region, x: number, z: number, strength = 0.5, inSeconds = 5) {
    this.storms.push({ id: this.nextId++, region, x, z, at: this.time + inSeconds, strength, struck: false });
  }

  // --- Save / load ------------------------------------------------------------------

  serialize(): OceanSave {
    const damaged: Record<string, number> = {};
    for (const [uid, d] of this.damaged) {
      const b = this.world.buildings.get(uid);
      if (b) damaged[cellKey(b.x, b.z)] = d.since;
    }
    // Hits still on their way count as damage now.
    for (const p of this.pending) {
      const b = this.world.buildings.get(p.uid);
      if (b) damaged[cellKey(b.x, b.z)] = this.time;
    }
    return {
      time: this.time, health: { ...this.health }, storms: this.storms.map((s) => ({ ...s })), damaged,
      bloomUntil: { ...this.bloomUntil }, scheduledYear: this.scheduledYear,
      stormsSeen: this.stormsSeen, bloomsSeen: this.bloomsSeen, nextId: this.nextId, operatorsAt: this.operatorsAt,
    };
  }

  load(data: OceanSave | undefined) {
    if (!data) return;
    this.time = data.time;
    Object.assign(this.health, data.health);
    this.storms = data.storms;
    Object.assign(this.bloomUntil, data.bloomUntil);
    this.scheduledYear = data.scheduledYear;
    this.stormsSeen = data.stormsSeen;
    this.bloomsSeen = data.bloomsSeen;
    this.nextId = data.nextId;
    // Older saves already in the storm cycle keep it.
    this.operatorsAt = data.operatorsAt !== undefined ? data.operatorsAt : data.stormsSeen > 0 || data.scheduledYear >= 0 ? -1e9 : null;
    for (const b of this.world.buildings.values()) {
      const since = data.damaged[cellKey(b.x, b.z)];
      if (since !== undefined) this.damaged.set(b.uid, { since });
    }
    for (const s of this.storms) if (s.at - this.time <= 60) this.warned.add(s.id);
    this.economy.markDirty();
  }
}

export function fmtTime(sec: number) {
  const s = Math.max(0, Math.round(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
