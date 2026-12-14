import { CELL, cellKey } from '../config';
import { BUILDING_BY_ID, regionsOf, type Region } from '../data/buildings';
import { ECO, MARINE, TIER_IDS } from '../data/economy';
import {
  ALLIANCE_PERK, HOSTILE_ACT, HOSTILE_EVERY, INDUSTRY, REQUEST_EVERY, REQUEST_TIME, TRADER_EVERY, TREATIES, type TreatyId,
  AUCTION_EVERY, AUCTION_TIME, CONTRACT_TIME, FACTIONS, FACTION_IDS, GOOD_VALUE, HOME_SHARES, LINES, LOBBY_COST,
  MANDATE_BASE, MANDATE_PER_RESIDENT, OFFER_TIME, RESOLUTIONS, RESOLUTION_IDS, SEASON_LENGTH, SHARES, SHARE_DIVIDEND,
  START_MANDATE, VOTE_COST, claimPrice, type FactionId, type ResolutionId,
} from '../data/diplomacy';
import { GOODS, GOOD_IDS, type Good } from '../data/goods';
import type { GameMap } from '../world/map';
import type { World } from '../world/world';
import type { Economy } from './economy';
import type { OceanSystem } from './ocean';
import { RivalFleet, type RivalShip } from './rivalFleet';
import type { Cargo, Shipping } from './shipping';
import { CHARTER_POP, CHARTER_VISIONARIES, HOUSE_TYPES, RIVAL_BUILD_RATE, RIVAL_PACE, RIVAL_TIERS, buildOrder, tierOfLevel } from './rivalGrowth';

export type Owner = 'player' | FactionId;

/** Council projects the player can fund with Mandate. Each use raises the price by 35%. */
export const PROJECTS = {
  restore: { name: 'Sea Restoration', cost: 450, effect: '+20 Ocean Health here now; it drifts back unless polluters are dealt with', done: 'Restoration crews seed reefs and kelp: Ocean Health +20' },
  grant: { name: 'Development Grant', cost: 600, effect: '+4,000 credits from the Council treasury', done: 'The Council grants you 4,000 credits' },
  ship: { name: 'Commission a freighter', cost: 900, effect: 'A free freighter at your first Pier', done: 'The Council commissions a freighter for you. Give it a route (T).' },
} as const;
type Stance = 'for' | 'against';
type Result = { ok: true; text?: string } | { ok: false; reason: string };

interface Rival {
  attitude: number;
  mandate: number;
  embargo: boolean;
  sanction: boolean;
  nextOffer: number;
  met: boolean;
  /** Buildings in the home town; grows over time (see rivalGrowth.ts). */
  level: number;
  /** Progress toward the next building. */
  growAcc: number;
  /** Game time of the last gift you sent. */
  giftAt?: number;
  /** Treaty signed with you. */
  treaty: TreatyId;
  /** An open request for help. */
  request: Request | null;
  nextRequest: number;
  nextTrader: number;
  nextHostile: number;
}

interface Request {
  good: Good;
  amount: number;
  island: string;
  expires: number;
  /** Credits they pay on delivery. */
  pay: number;
}

interface Offer {
  id: number;
  faction: FactionId;
  /** export: you deliver to them. import: they deliver to you. */
  kind: 'export' | 'import';
  good: Good;
  amount: number;
  /** Credits per unit. */
  price: number;
  island: string;
  exclusive: boolean;
  expires: number;
}

interface Contract extends Offer {
  done: number;
  ends: number;
  slipped: boolean;
  /** Game time the next freighter run may leave. */
  nextRun?: number;
}

interface Auction {
  platform: string;
  faction: FactionId;
  high: number;
  leader: Owner;
  ends: number;
  respondAt: number;
  max: number;
}

interface Vote {
  resolution: ResolutionId;
  season: number;
  stance: Stance | null;
  bought: number;
  lobbied: FactionId[];
}

export interface TownPlan {
  buildings: { type: string; x: number; z: number; rot: number }[];
  walkways: [number, number][];
}

export interface DiplomacySave {
  projectsUsed?: Partial<Record<'restore' | 'grant' | 'ship', number>>;
  raceNoted?: Partial<Record<FactionId, number>>;
  time: number;
  mandate: number;
  owners: Record<string, Owner>;
  rivals: Record<FactionId, Rival>;
  offers: Offer[];
  contracts: Contract[];
  auction: Auction | null;
  nextAuction: number;
  shares: Record<string, number>;
  vote: Vote | null;
  inForce: { resolution: ResolutionId; until: number } | null;
  lastResolution: ResolutionId | null;
  stats: Diplomacy['stats'];
  nextId: number;
  charter?: { winner: Owner; time: number } | null;
}

/** Seeded random numbers, so a platform's town always looks the same. */
function rng(seed: string) {
  let h = 2166136261;
  for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

/**
 * Lays out a rival town on a platform: a walkway spine, a Logistics Hub beside
 * it, then the faction's buildings along the walkways. The same platform and
 * faction always give the same town, so only ownership needs saving.
 */
export function planTown(map: GameMap, platformId: string, faction: FactionId, limit: number, tier = 0): TownPlan {
  const plat = map.platform(platformId)!;
  const rand = rng(platformId + faction);
  const cells = new Set(plat.tiles.map((t) => cellKey(t.x, t.z)));
  const used = new Set<string>();
  const free = (x: number, z: number) => cells.has(cellKey(x, z)) && !used.has(cellKey(x, z));
  const xs = plat.tiles.map((t) => t.x), zs = plat.tiles.map((t) => t.z);
  const minX = Math.min(...xs), maxX = Math.max(...xs), minZ = Math.min(...zs), maxZ = Math.max(...zs);
  const midX = Math.round((minX + maxX) / 2), midZ = Math.round((minZ + maxZ) / 2);
  const walkways: [number, number][] = [];
  const walk = new Set<string>();
  const lay = (x: number, z: number) => {
    if (!free(x, z)) return;
    used.add(cellKey(x, z));
    walk.add(cellKey(x, z));
    walkways.push([x, z]);
  };
  // A street grid, so towns can fill the whole platform: east-west streets every
  // 7 rows (a 3-deep building on each side) and north-south ones every 13 columns.
  for (let z = midZ - 7 * Math.floor((midZ - minZ) / 7); z <= maxZ; z += 7) for (let x = minX; x <= maxX; x++) lay(x, z);
  if (maxX - minX >= 11 && maxZ - minZ >= 8) {
    for (let x = midX - 13 * Math.floor((midX - minX) / 13); x <= maxX; x += 13) for (let z = minZ; z <= maxZ; z++) lay(x, z);
  }

  const region = plat.region;
  const fits = (x: number, z: number, w: number, d: number) => {
    for (let i = x; i < x + w; i++) for (let j = z; j < z + d; j++) if (!free(i, j)) return false;
    for (let i = x; i < x + w; i++) if (walk.has(cellKey(i, z - 1)) || walk.has(cellKey(i, z + d))) return true;
    for (let j = z; j < z + d; j++) if (walk.has(cellKey(x - 1, j)) || walk.has(cellKey(x + w, j))) return true;
    return false;
  };
  const buildings: TownPlan['buildings'] = [];
  const put = (type: string, x: number, z: number) => {
    const [w, d] = BUILDING_BY_ID[type].size;
    for (let i = x; i < x + w; i++) for (let j = z; j < z + d; j++) used.add(cellKey(i, j));
    buildings.push({ type, x, z, rot: 0 });
  };
  // Spots nearest the centre first, with a little jitter so towns differ.
  const spots = plat.tiles
    .map((t) => ({ x: t.x, z: t.z, d: Math.hypot(t.x - midX, t.z - midZ) + rand() * 2.5 }))
    .sort((a, b) => a.d - b.d);
  // Cells only ever fill up, so a spot that can't take a size never will: each
  // size resumes its search where it last stopped.
  const from = new Map<string, number>();
  const first = (w: number, d: number) => {
    const k = `${w}x${d}`;
    for (let i = from.get(k) ?? 0; i < spots.length; i++) {
      if (fits(spots[i].x, spots[i].z, w, d)) { from.set(k, i); return spots[i]; }
    }
    from.set(k, spots.length);
    return undefined;
  };
  const hub = first(3, 3);
  if (hub) put('hub', hub.x, hub.z);

  // The rest in the faction's build order; houses drawn as the current tier's house.
  const order = buildOrder(faction, region).slice(1);
  const house = RIVAL_TIERS[tier].house;
  let misses = 0;
  for (let i = 0; buildings.length < limit && i < order.length && misses < 40; i++) {
    let type = order[i];
    if (type === 'housing') type = house;
    const def = BUILDING_BY_ID[type];
    if (!def || !regionsOf(def).includes(region)) continue;
    const [w, d] = def.size;
    const s = first(w, d);
    if (s) { put(type, s.x, s.z); misses = 0; } else misses++;
  }
  // Only show the walkways that lead somewhere: near a building.
  const near = (x: number, z: number) => buildings.some((b) => {
    const [w, d] = BUILDING_BY_ID[b.type].size;
    return x >= b.x - 2 && x <= b.x + w + 1 && z >= b.z - 2 && z <= b.z + d + 1;
  });
  const shown = walkways.filter(([x, z]) => near(x, z));
  return { buildings, walkways: shown };
}

const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w)\}/g, (_, k) => String(v[k] ?? ''));
/** Seconds between gifts to the same rival. */
const GIFT_COOLDOWN = 180;

/**
 * Rival collectives and the Ocean Council. Owns platform ownership, Mandate,
 * contracts, auctions, shares, embargoes and the seasonal vote.
 */
export class Diplomacy {
  time = 0;
  mandate = START_MANDATE;
  readonly owners = new Map<string, Owner>();
  readonly rivals = {} as Record<FactionId, Rival>;
  offers: Offer[] = [];
  contracts: Contract[] = [];
  auction: Auction | null = null;
  private nextAuction = 120;
  readonly shares = new Map<string, number>();
  vote: Vote | null = null;
  inForce: { resolution: ResolutionId; until: number } | null = null;
  private lastResolution: ResolutionId | null = null;
  private nextId = 1;
  private secAcc = 0;
  private readonly starting = new Set<string>();
  private readonly plans = new Map<string, { limit: number; tier: number; plan: TownPlan }>();
  private lastSaid = new Map<FactionId, number>();
  /** How often each Mandate project was funded: each use costs more. */
  projectsUsed: Partial<Record<'restore' | 'grant' | 'ship', number>> = {};
  stats = { claims: 0, contractsDone: 0, votesWon: 0, auctionsWon: 0, takeovers: 0, sharesBought: 0 };
  /** A leader speaks. */
  onComment: (faction: FactionId, text: string, kind: 'good' | 'bad' | 'info', clip?: string) => void = () => {};
  /** Platform ownership changed (rival towns appear or are taken over). */
  onOwners: () => void = () => {};
  /** Rival towns grew (a new building or a tier upgrade). */
  onTowns: () => void = () => {};
  /** Who won the Sector Charter, and when (game seconds). */
  charter: { winner: Owner; time: number } | null = null;
  /** Something worth a toast, from the player's side. */
  onNotice: (text: string, kind: 'good' | 'bad' | 'info') => void = () => {};
  /** Rival freighters; set once shipping exists (attachShipping). */
  fleet: RivalFleet | null = null;
  private shipping: Shipping | null = null;
  private warnedPier = false;

  constructor(private readonly world: World, private readonly economy: Economy, private readonly sea: OceanSystem) {
    const map = world.map;
    for (const f of FACTION_IDS) {
      this.rivals[f] = {
        attitude: FACTIONS[f].baseAttitude, mandate: 40, embargo: false, sanction: false, nextOffer: 40 + FACTION_IDS.indexOf(f) * 45, met: false, level: 1, growAcc: 0,
        treaty: 'none', request: null, nextRequest: 300 + FACTION_IDS.indexOf(f) * 140, nextTrader: 0, nextHostile: HOSTILE_EVERY,
      };
    }
    for (const r of map.regions) {
      const t = map.tile(Math.floor(r.start[0] / CELL), Math.floor(r.start[1] / CELL));
      if (t) this.starting.add(t.platform);
    }
    this.resetOwners();
  }

  /** Rival trade travels by ship: give the fleet the sea and your piers. */
  attachShipping(shipping: Shipping) {
    this.shipping = shipping;
    this.fleet = new RivalFleet(this.world, shipping.sea, (island) => shipping.dockOf(island));
    this.fleet.onDock = (s) => this.dock(s);
  }

  private ownedBy(f: FactionId) {
    return [...this.owners].filter(([, o]) => o === f).map(([p]) => p);
  }

  private resetOwners() {
    this.owners.clear();
    for (const p of this.world.map.platforms) {
      if (p.rival) this.owners.set(p.id, p.rival as FactionId);
      else if (this.starting.has(p.id)) this.owners.set(p.id, 'player');
    }
  }

  get map() {
    return this.world.map;
  }

  /** Diplomacy opens with your first Operators, like the storms. */
  get open() {
    return this.economy.unlocked('operators');
  }

  owner(platform: string): Owner | null {
    return this.owners.get(platform) ?? null;
  }

  ownedByPlayer() {
    return [...this.owners].filter(([, o]) => o === 'player').map(([p]) => p);
  }

  /** Why the player cannot build on a platform, or null if they can. */
  claimReason(platform: string): string | null {
    const o = this.owner(platform);
    if (o === 'player') return null;
    const name = this.map.platform(platform)?.name ?? platform;
    if (o) return `${name} belongs to ${FACTIONS[o].name}`;
    return `${name} is unclaimed: claim it in Diplomacy (P)`;
  }

  claimCost() {
    const extra = this.ownedByPlayer().filter((p) => !this.starting.has(p)).length;
    return claimPrice(extra);
  }

  mandateRate() {
    const pop = this.economy.population();
    let r = MANDATE_BASE;
    for (const t of TIER_IDS) r += pop[t] * MANDATE_PER_RESIDENT[t];
    for (const f of FACTION_IDS) if (this.allied(f)) r += 1;
    return r;
  }

  /** Mandate not tied up in your standing bid. */
  available() {
    return this.mandate - (this.auction?.leader === 'player' ? this.auction.high : 0);
  }

  // --- Policies from the Ocean Council -------------------------------------------------------

  inEffect(id: ResolutionId) {
    return this.inForce?.resolution === id;
  }
  upkeepMul(type: string) {
    let m = this.inEffect('housingBond') ? 1.05 : 1;
    if (this.inEffect('dredgeTax') && (ECO[type] ?? 0) < 0) m *= 1.25;
    if (INDUSTRY.has(type)) {
      if (this.allied('halvorsen')) m *= 0.8;
      if (this.hostile('halvorsen')) m *= 1.2;
    }
    return m;
  }
  prodMul(type: string) {
    let m = this.inEffect('reefZone') && (type === 'dredge' || type === 'silicaDredge') ? 0.75 : 1;
    if (MARINE.has(type)) {
      if (this.allied('choir')) m *= 1.15;
      if (this.hostile('choir')) m *= 0.8;
    }
    return m;
  }
  /** Allied with this rival under a signed Alliance. */
  allied(f: FactionId) {
    return this.rivals[f].treaty === 'alliance';
  }
  /** Hostile enough to act against you. */
  hostile(f: FactionId) {
    return this.open && this.rivals[f].met && this.rivals[f].attitude <= -50;
  }
  taxMul() {
    return this.inEffect('housingBond') ? 1.1 : 1;
  }
  oceanBonus() {
    return (this.inEffect('reefZone') ? 10 : 0) + (this.allied('choir') ? 10 : 0);
  }
  shipSpeedMul() {
    return (this.inEffect('openLanes') ? 1.25 : 1) * (this.allied('harbors') ? 1.25 : 1);
  }
  private contractBonus(f?: FactionId) {
    const pact = f && this.rivals[f].treaty !== 'none' ? 1.15 : 1;
    return (this.inEffect('openLanes') ? 1.1 : 1) * (this.inEffect('freePort') ? 1.2 : 1) * pact;
  }
  private claimsFrozen() {
    return this.inEffect('moratorium');
  }

  // --- Voices -----------------------------------------------------------------------------------

  private say(f: FactionId, key: string, vars: Record<string, string | number> = {}, kind: 'good' | 'bad' | 'info' = 'info', force = false) {
    const lines = LINES[f][key];
    if (!lines?.length) return;
    const last = this.lastSaid.get(f) ?? -Infinity;
    if (!force && this.time - last < 12) return;
    this.lastSaid.set(f, this.time);
    const i = Math.floor(Math.random() * lines.length);
    this.onComment(f, fill(lines[i], vars), kind, `${key}-${i}`);
  }

  private nudge(f: FactionId, d: number) {
    const r = this.rivals[f];
    r.attitude = Math.max(-100, Math.min(100, r.attitude + d));
  }

  // --- Simulation ---------------------------------------------------------------------------------

  step(dt: number) {
    this.time += dt;
    this.mandate += (this.mandateRate() / 60) * dt;
    if (this.fleet) {
      const owned = {} as Record<FactionId, string[]>, colors = {} as Record<FactionId, string>, want = {} as Record<FactionId, number>;
      for (const f of FACTION_IDS) {
        owned[f] = this.ownedBy(f);
        colors[f] = FACTIONS[f].color;
        want[f] = Math.min(4, 1 + Math.floor(this.rivals[f].level / 70));
      }
      this.fleet.step(dt, owned, colors, want);
    }
    this.secAcc += dt;
    while (this.secAcc >= 1) {
      this.secAcc -= 1;
      this.stepSecond();
    }
  }

  private stepSecond() {
    const t = this.time;
    // Rivals grow their Mandate, and their moods drift back toward their nature.
    for (const f of FACTION_IDS) {
      const r = this.rivals[f];
      const outposts = [...this.owners.values()].filter((o) => o === f).length - 1;
      r.mandate = Math.min(400, r.mandate + (FACTIONS[f].mandatePerMin + 0.5 * outposts) / 60);
      const base = f === 'choir' ? this.choirMood() : FACTIONS[f].baseAttitude;
      const target = r.embargo ? Math.min(base, -40) : base;
      const rate = (f === 'choir' ? 2 : 0.5) / 60;
      r.attitude += Math.sign(target - r.attitude) * Math.min(Math.abs(target - r.attitude), rate);
    }

    this.stepGrowth();

    // Dividends from shares.
    let div = 0;
    for (const [p, n] of this.shares) div += n * this.shareBase(p) * SHARE_DIVIDEND / 60;
    this.world.credits += div;
    this.economy.extraIncomePerMin = div * 60;

    if (!this.open) return;

    // Leaders introduce themselves, one after another.
    FACTION_IDS.forEach((f, i) => {
      const r = this.rivals[f];
      if (!r.met && t >= (this.metAt ??= t) + i * 25) {
        r.met = true;
        this.say(f, 'hello', {}, 'info', true);
      }
    });

    this.stepChoir();
    this.stepTreaties();
    this.stepRequests();
    this.stepTraders();
    this.stepHostile();
    this.stepOffers();
    this.stepContracts();
    this.stepAuction();
    this.stepCouncil();
  }
  private metAt: number | undefined;

  // --- Rival growth and the Sector Charter --------------------------------------------------------

  /** Total residents in the player's houses. */
  playerPop() {
    const pop = this.economy.population();
    return Object.values(pop).reduce((a, b) => a + b, 0);
  }

  rivalTier(f: FactionId) {
    return tierOfLevel(this.rivals[f].level);
  }

  /** Residents across a rival's towns. */
  rivalPop(f: FactionId) {
    let n = 0;
    for (const [p, o] of this.owners) {
      if (o !== f) continue;
      const plan = this.plan(p);
      if (!plan) continue;
      const per = this.map.platform(p)?.region === 'ember' ? 12 : RIVAL_TIERS[this.rivalTier(f)].residents;
      n += plan.buildings.filter((b) => HOUSE_TYPES.has(b.type)).length * per;
    }
    return n;
  }

  /**
   * Rivals build up their towns alongside you. Each has its own pace, and they
   * speed up when far behind you and ease off when far ahead, so the race for
   * the Charter stays open.
   */
  private stepGrowth() {
    const mine = this.playerPop();
    let changed = false;
    for (const f of FACTION_IDS) {
      const r = this.rivals[f];
      if (r.level >= buildOrder(f, 'shallows').length) continue;
      const ratio = (this.rivalPop(f) + 25) / (mine + 25);
      // Far ahead of you, a rival coasts; far behind, it hurries. The race stays readable.
      const band = Math.min(1.7, Math.max(0.3, 1.6 - 0.65 * ratio));
      const wobble = 0.75 + 0.5 * Math.sin(this.time / 97 + FACTION_IDS.indexOf(f) * 2.1);
      r.growAcc += (RIVAL_BUILD_RATE / 60) * RIVAL_PACE[f] * band * wobble * (r.embargo ? 0.85 : 1) * (r.sanction ? 0.9 : 1);
      if (r.growAcc < 1) continue;
      r.growAcc -= 1;
      const before = this.rivalTier(f);
      r.level++;
      changed = true;
      const after = this.rivalTier(f);
      if (after > before) this.onNotice(`${FACTIONS[f].name} now house ${RIVAL_TIERS[after].name}`, 'info');
    }
    if (changed) this.onTowns();
    this.checkCharter(mine);
  }

  /** Highest Charter milestone (0.5, 0.75, 0.9) already announced per rival. */
  private raceNoted: Partial<Record<FactionId, number>> = {};
  private raceQuiet = false;

  private checkCharter(mine: number) {
    if (this.charter) return;
    // Make the race readable: say when a rival crosses half, three quarters and 90% of the way.
    const quiet = this.raceQuiet;
    this.raceQuiet = false;
    const rows = this.standings();
    const you = rows.find((r) => r.id === 'player')!;
    for (const r of rows) {
      if (r.id === 'player') continue;
      const f = r.id as FactionId;
      const mark = [0.9, 0.75, 0.5].find((m) => r.progress >= m);
      if (!mark || (this.raceNoted[f] ?? 0) >= mark) continue;
      this.raceNoted[f] = mark;
      if (quiet) continue;
      const lead = r.progress > you.progress ? 'ahead of you' : 'behind you';
      this.onNotice(`${FACTIONS[f].name} are ${Math.round(mark * 100)}% of the way to the Sector Charter (${r.tier}, ${Math.round(r.pop).toLocaleString()} residents), ${lead}. Visit their town from Diplomacy (P).`, mark >= 0.75 && r.progress > you.progress ? 'bad' : 'info');
    }
    if (this.economy.population().visionaries >= CHARTER_VISIONARIES && mine >= CHARTER_POP) {
      this.charter = { winner: 'player', time: this.time };
      this.onNotice('Your collective wins the Sector Charter! The Ocean Council names you first among the collectives.', 'good');
      return;
    }
    for (const f of FACTION_IDS) {
      if (this.rivalTier(f) >= 3 && this.rivalPop(f) >= CHARTER_POP) {
        this.charter = { winner: f, time: this.time };
        this.onNotice(`${FACTIONS[f].name} win the Sector Charter. You can keep building, but the race is theirs.`, 'bad');
        return;
      }
    }
  }

  /** Everyone's progress toward the Charter, leader first. */
  standings() {
    const mine = this.playerPop();
    const pop = this.economy.population();
    const tierIdx = pop.visionaries > 0 ? 3 : pop.specialists > 0 ? 2 : pop.operators > 0 ? 1 : 0;
    const rows = [
      {
        id: 'player' as Owner, name: 'Your collective', color: '#D8B46A', pop: mine, tier: RIVAL_TIERS[tierIdx].name, tierIdx,
        islands: this.ownedByPlayer().length, buildings: this.world.buildings.size,
      },
      ...FACTION_IDS.map((f) => ({
        id: f as Owner, name: FACTIONS[f].name, color: FACTIONS[f].color, pop: this.rivalPop(f), tier: RIVAL_TIERS[this.rivalTier(f)].name,
        tierIdx: this.rivalTier(f), islands: [...this.owners.values()].filter((o) => o === f).length, buildings: this.rivals[f].level,
        home: this.map.platforms.find((p) => p.rival === f)?.id,
      })),
    ];
    // Progress: half for reaching Visionaries, half for population.
    return rows
      .map((r) => {
        // The player's last tier step counts only as their Visionaries reach the Charter's number.
        const tierPart = r.id === 'player' && r.tierIdx === 3 ? (2 + Math.min(1, pop.visionaries / CHARTER_VISIONARIES)) / 3 : r.tierIdx / 3;
        return { ...r, progress: Math.min(1, tierPart * 0.5 + Math.min(1, r.pop / CHARTER_POP) * 0.5) };
      })
      .sort((a, b) => b.progress - a.progress);
  }

  private oceanHealth() {
    const ember = [...this.world.buildings.values()].some((b) => this.map.regionOf(this.world.platformOf(b)) === 'ember');
    return ember ? (this.sea.health.shallows + this.sea.health.ember) / 2 : this.sea.health.shallows;
  }

  private choirMood() {
    return Math.max(-60, Math.min(70, (this.oceanHealth() - 60) * 1.5 + 10));
  }

  private stepChoir() {
    const r = this.rivals.choir;
    const h = this.oceanHealth();
    if (!r.sanction && h < 45) {
      r.sanction = true;
      this.cancelWith('choir');
      this.say('choir', 'sanction', {}, 'bad', true);
    } else if (r.sanction && h >= 55) {
      r.sanction = false;
      this.say('choir', 'forgive', {}, 'good', true);
    }
  }

  private cancelWith(f: FactionId) {
    this.offers = this.offers.filter((o) => o.faction !== f);
    const gone = new Set(this.contracts.filter((c) => c.faction === f).map((c) => c.id));
    this.contracts = this.contracts.filter((c) => c.faction !== f);
    this.fleet?.recall((j) => j.kind === 'contract' && gone.has(j.id));
    this.rivals[f].request = null;
  }

  private playerIslands() {
    return this.ownedByPlayer().map((p) => this.economy.islands.get(p)!).filter((i) => i && i.hubs > 0);
  }

  private exclusiveHolder(): FactionId | null {
    return this.contracts.find((c) => c.exclusive)?.faction ?? null;
  }

  private stepOffers() {
    const t = this.time;
    this.offers = this.offers.filter((o) => o.expires > t);
    const excl = this.exclusiveHolder();
    for (const f of FACTION_IDS) {
      const r = this.rivals[f];
      if (!r.met || r.embargo || r.sanction || t < r.nextOffer) continue;
      if (excl && excl !== f) continue;
      r.nextOffer = t + 110 + Math.random() * 60;
      if (this.offers.some((o) => o.faction === f) || this.contracts.filter((c) => c.faction === f).length >= 2) continue;
      const offer = this.makeOffer(f);
      if (offer) {
        this.offers.push(offer);
        this.say(f, offer.exclusive ? 'exclusive' : 'offer', { g: GOODS[offer.good].name });
      }
    }
  }

  /** Your islands a rival freighter can reach: they need a connected Pier. */
  private tradeIslands() {
    return this.playerIslands().filter((i) => !this.shipping || this.shipping.dockOf(i.id));
  }

  private makeOffer(f: FactionId): Offer | null {
    const isles = this.tradeIslands();
    if (!isles.length) {
      if (!this.warnedPier) {
        this.warnedPier = true;
        this.onNotice('Rivals want to trade, but their freighters need a connected Pier on one of your islands.', 'info');
      }
      return null;
    }
    // Friends pay a little more and charge a little less.
    const warm = 1 + this.rivals[f].attitude / 500;
    const made = new Map<Good, number>();
    const short: { good: Good; island: string; need: number }[] = [];
    for (const isl of isles) {
      for (const g of GOOD_IDS) {
        if (isl.producedPerMin[g] > 0) made.set(g, (made.get(g) ?? 0) + isl.producedPerMin[g]);
        if (isl.demandPerMin[g] > 0 && isl.supply[g] < 0.97) short.push({ good: g, island: isl.id, need: isl.demandPerMin[g] * (1 - isl.supply[g]) });
      }
    }
    const fac = FACTIONS[f];
    const round5 = (n: number) => Math.max(10, Math.round(n / 5) * 5);
    const wantExport = made.size > 0 && (short.length === 0 || Math.random() < 0.6);
    if (wantExport) {
      const goods = [...made];
      const [good, perMin] = goods[Math.floor(Math.random() * goods.length)];
      const exclusive = f === 'halvorsen' && !this.inEffect('freePort') && Math.random() < 0.35;
      const amount = Math.min(150, round5(perMin * (CONTRACT_TIME / 60) * 0.45));
      const best = isles.reduce((a, b) => (b.producedPerMin[good] > a.producedPerMin[good] ? b : a));
      return {
        id: this.nextId++, faction: f, kind: 'export', good, amount, island: best.id, exclusive,
        price: Math.round(GOOD_VALUE[good] * fac.buyMul * warm * (exclusive ? 1.3 : 1) * 10) / 10, expires: this.time + OFFER_TIME,
      };
    }
    const pick = short.filter((x) => isles.some((i) => i.id === x.island)).sort((a, b) => b.need - a.need)[0]
      ?? { good: 'scrap' as Good, island: isles.reduce((a, b) => (b.capacity > a.capacity ? b : a)).id, need: 4 };
    return {
      id: this.nextId++, faction: f, kind: 'import', good: pick.good, island: pick.island, exclusive: false,
      amount: Math.min(120, round5(Math.max(pick.need, 3) * (CONTRACT_TIME / 60) * 0.6)),
      price: Math.round((GOOD_VALUE[pick.good] * fac.sellMul) / warm * 10) / 10, expires: this.time + OFFER_TIME,
    };
  }

  /**
   * Contracts travel by freighter: a rival ship leaves for your pier about every
   * 1.5 minutes and loads (or unloads) a third of the deal when it docks.
   */
  private stepContracts() {
    const t = this.time;
    for (const c of this.contracts) {
      const left = c.amount - c.done;
      const fleet = this.fleet;
      const out = fleet?.busy((j) => j.kind === 'contract' && j.id === c.id);
      if (fleet && left > 0.5 && !out && t >= (c.nextRun ?? 0) && t < c.ends - 20) {
        if (fleet.dispatch(c.faction, FACTIONS[c.faction].color, this.ownedBy(c.faction), c.island, { kind: 'contract', id: c.id })) c.nextRun = t + 90;
        else c.nextRun = t + 15;
      }
      if (!fleet && left > 0.001) this.deliver(c, (c.amount / CONTRACT_TIME) * 1); // headless fallback: a trickle
      const done = c.done >= c.amount - 0.001;
      if (done || (t >= c.ends && !out)) this.finish(c);
    }
    this.contracts = this.contracts.filter((c) => {
      const out = this.fleet?.busy((j) => j.kind === 'contract' && j.id === c.id);
      return c.done < c.amount - 0.001 && (t < c.ends || out);
    });
  }

  /** Move up to `max` units of a contract between your storage and theirs. */
  private deliver(c: Contract, max: number) {
    const left = c.amount - c.done;
    const isl = this.economy.islands.get(c.island);
    if (!isl || left <= 0) return 0;
    if (c.kind === 'export') {
      const n = Math.max(0, Math.min(left, max, Math.floor(isl.storage[c.good])));
      isl.storage[c.good] -= n;
      c.done += n;
      this.world.credits += n * c.price * this.contractBonus(c.faction);
      return n;
    }
    const room = Math.max(0, isl.capacity - isl.storage[c.good]);
    const n = Math.min(left, max, room);
    isl.storage[c.good] += n;
    c.done += n;
    this.world.credits -= n * c.price;
    return n;
  }

  /** A rival freighter has docked at one of your piers. Returns the cargo it sails home with. */
  private dock(s: RivalShip): (Cargo | null)[] {
    const f = s.faction;
    const empty: (Cargo | null)[] = [null, null, null];
    if (s.job.kind === 'contract') {
      const id = s.job.id;
      const c = this.contracts.find((x) => x.id === id);
      if (!c) return empty;
      if (c.kind === 'import' && FACTIONS[f].unreliable > 0 && Math.random() < FACTIONS[f].unreliable * (this.rivals[f].treaty === 'none' ? 1 : 0.5)) {
        if (!c.slipped) this.say(f, 'slip', {}, 'bad', true);
        c.slipped = true;
        return empty;
      }
      const batch = Math.ceil(c.amount / 3);
      const n = this.deliver(c, batch);
      const name = this.map.platform(c.island)?.name ?? c.island;
      if (c.kind === 'export') {
        if (n < batch * 0.5) this.onNotice(`${FACTIONS[f].short}'s freighter left ${name} short: only ${Math.floor(n)} ${GOODS[c.good].name} in storage`, 'bad');
        return n > 0 ? [{ good: c.good, amount: Math.floor(n) }, null, null] : empty;
      }
      return empty;
    }
    if (s.job.kind === 'trader') return this.trade(f, s.dest);
    if (s.job.kind === 'request') {
      this.onNotice(`${FACTIONS[f].short}'s freighter collected ${s.job.amount} ${GOODS[s.job.good].name}`, 'good');
      return [{ good: s.job.good, amount: s.job.amount }, null, null];
    }
    return empty;
  }

  // --- Treaties, requests, traders and hostility ---------------------------------------------------

  treatyCheck(f: FactionId, kind: Exclude<TreatyId, 'none'>): Result {
    const r = this.rivals[f];
    const tr = TREATIES[kind];
    if (!this.open || !r.met) return { ok: false, reason: 'You have not met them yet' };
    if (r.embargo || r.sanction) return { ok: false, reason: 'Not while trade between you is cut' };
    if (kind === 'alliance' && r.treaty !== 'trade') return { ok: false, reason: 'Sign a Trade Pact first' };
    if (kind === 'trade' && r.treaty !== 'none') return { ok: false, reason: 'Already signed' };
    if (r.attitude < tr.minAttitude) return { ok: false, reason: `Needs a relationship of ${tr.minAttitude} or better` };
    if (this.available() < tr.cost) return { ok: false, reason: `Costs ${tr.cost} Mandate` };
    return { ok: true };
  }

  signTreaty(f: FactionId, kind: Exclude<TreatyId, 'none'>): Result {
    const ok = this.treatyCheck(f, kind);
    if (!ok.ok) return ok;
    this.mandate -= TREATIES[kind].cost;
    this.rivals[f].treaty = kind;
    this.rivals[f].nextTrader = this.time + 30;
    this.nudge(f, 5);
    this.say(f, kind === 'trade' ? 'pact' : 'alliance', {}, 'good', true);
    return { ok: true, text: `${TREATIES[kind].name} signed with ${FACTIONS[f].name}` };
  }

  /** Treaties lapse when relations sour. */
  private stepTreaties() {
    for (const f of FACTION_IDS) {
      const r = this.rivals[f];
      if (r.treaty === 'none') continue;
      const tr = TREATIES[r.treaty];
      if (r.attitude >= tr.breakBelow && !r.embargo && !r.sanction) continue;
      const was = tr.name;
      r.treaty = r.treaty === 'alliance' && !r.embargo && !r.sanction && r.attitude >= TREATIES.trade.breakBelow ? 'trade' : 'none';
      this.say(f, 'broken', {}, 'bad', true);
      this.onNotice(`${FACTIONS[f].short} tore up your ${was}`, 'bad');
    }
  }

  private stepRequests() {
    const t = this.time;
    for (const f of FACTION_IDS) {
      const r = this.rivals[f];
      if (r.request && t >= r.request.expires) {
        r.request = null;
        this.nudge(f, -6);
        this.onNotice(`You ignored ${FACTIONS[f].short}'s request. They noticed.`, 'bad');
      }
      if (r.request || !r.met || r.embargo || r.sanction || this.hostile(f) || t < r.nextRequest) continue;
      r.nextRequest = t + REQUEST_EVERY * (0.8 + Math.random() * 0.5);
      // Something you make and keep in stock.
      const isles = this.tradeIslands();
      const opts: { good: Good; island: string }[] = [];
      for (const isl of isles) for (const g of GOOD_IDS) if (isl.producedPerMin[g] > 0 && isl.storage[g] >= 12) opts.push({ good: g, island: isl.id });
      if (!opts.length) continue;
      const pick = opts[Math.floor(Math.random() * opts.length)];
      const amount = Math.max(10, Math.min(40, Math.round((this.economy.islands.get(pick.island)!.storage[pick.good] * 0.6) / 5) * 5));
      r.request = { ...pick, amount, expires: t + REQUEST_TIME, pay: Math.round(amount * GOOD_VALUE[pick.good] * 0.8) };
      this.say(f, 'request', { g: GOODS[pick.good].name }, 'info', true);
    }
  }

  /** Send what a rival asked for: goods leave now, a freighter comes to collect them. */
  fulfil(f: FactionId): Result {
    const r = this.rivals[f];
    const q = r.request;
    if (!q) return { ok: false, reason: 'No request is open' };
    const isl = this.economy.islands.get(q.island);
    if (!isl || isl.storage[q.good] < q.amount) return { ok: false, reason: `Needs ${q.amount} ${GOODS[q.good].name} on ${this.map.platform(q.island)?.name}` };
    isl.storage[q.good] -= q.amount;
    this.world.credits += q.pay;
    this.mandate += 8;
    this.nudge(f, 15);
    r.request = null;
    this.fleet?.dispatch(f, FACTIONS[f].color, this.ownedBy(f), q.island, { kind: 'request', good: q.good, amount: q.amount });
    this.say(f, 'thanks', {}, 'good', true);
    return { ok: true, text: `Sent ${q.amount} ${GOODS[q.good].name} to ${FACTIONS[f].short}: +15 relationship, +8 Mandate, +${q.pay} credits` };
  }

  refuse(f: FactionId) {
    if (!this.rivals[f].request) return;
    this.rivals[f].request = null;
    this.nudge(f, -4);
  }

  /** Under a Trade Pact, their traders call at your piers. */
  private stepTraders() {
    const t = this.time;
    for (const f of FACTION_IDS) {
      const r = this.rivals[f];
      if (r.treaty === 'none' || r.embargo || t < r.nextTrader || !this.fleet) continue;
      r.nextTrader = t + TRADER_EVERY * (0.8 + Math.random() * 0.4);
      if (this.fleet.busy((j) => j.kind === 'trader') && this.fleet.ships.some((s) => s.faction === f && s.job.kind === 'trader')) continue;
      const isles = this.tradeIslands();
      if (!isles.length) continue;
      const isl = isles[Math.floor(Math.random() * isles.length)];
      this.fleet.dispatch(f, FACTIONS[f].color, this.ownedBy(f), isl.id, { kind: 'trader' });
    }
  }

  /** A trader buys your biggest surplus and sells you your worst shortage. */
  private trade(f: FactionId, island: string): (Cargo | null)[] {
    const isl = this.economy.islands.get(island);
    if (!isl) return [null, null, null];
    const fac = FACTIONS[f];
    const lift = this.allied('harbors') ? 1.15 : 1;
    const bits: string[] = [];
    let cargo: Cargo | null = null;
    // Buy: a good filling most of your storage.
    const surplus = GOOD_IDS.filter((g) => isl.storage[g] >= isl.capacity * 0.6 && isl.storage[g] >= 15)
      .sort((a, b) => isl.storage[b] / isl.capacity - isl.storage[a] / isl.capacity)[0];
    if (surplus) {
      const n = Math.min(20, Math.floor(isl.storage[surplus] - isl.capacity * 0.4));
      if (n > 0) {
        const pay = Math.round(n * GOOD_VALUE[surplus] * fac.buyMul * 0.85 * lift);
        isl.storage[surplus] -= n;
        this.world.credits += pay;
        cargo = { good: surplus, amount: n };
        bits.push(`bought ${n} ${GOODS[surplus].name} (+${pay})`);
      }
    }
    // Sell: the good your residents miss most, if you can pay.
    const short = GOOD_IDS.filter((g) => isl.demandPerMin[g] > 0 && isl.supply[g] < 0.9 && isl.storage[g] < 10)
      .sort((a, b) => isl.supply[a] - isl.supply[b])[0];
    if (short) {
      const n = Math.min(15, Math.max(0, Math.floor(isl.capacity - isl.storage[short])));
      const cost = Math.round(n * GOOD_VALUE[short] * fac.sellMul);
      if (n > 0 && this.world.credits >= cost) {
        isl.storage[short] += n;
        this.world.credits -= cost;
        bits.push(`sold you ${n} ${GOODS[short].name} (−${cost})`);
      }
    }
    if (bits.length) {
      this.onNotice(`${fac.short} trader at ${this.map.platform(island)?.name}: ${bits.join(', ')}`, 'info');
      this.nudge(f, 1);
    }
    return [cargo, null, null];
  }

  /** Hostile rivals act against you. */
  private stepHostile() {
    const t = this.time;
    for (const f of FACTION_IDS) {
      const r = this.rivals[f];
      if (!this.hostile(f)) { r.nextHostile = Math.max(r.nextHostile, t + 60); continue; }
      if (t < r.nextHostile) continue;
      r.nextHostile = t + HOSTILE_EVERY * (0.8 + Math.random() * 0.4);
      this.say(f, 'hostile', {}, 'bad', true);
      if (f === 'harbors') {
        const ship = this.shipping?.ships.find((s) => s.state === 'sailing' && s.cargo.some((c) => c && c.amount > 0));
        const slot = ship?.cargo.findIndex((c) => c && c.amount > 0) ?? -1;
        if (ship && slot >= 0) {
          const c = ship.cargo[slot]!;
          const n = Math.ceil(c.amount / 2);
          c.amount -= n;
          if (c.amount <= 0) ship.cargo[slot] = null;
          this.onNotice(`Nine Harbors crews skimmed ${n} ${GOODS[c.good].name} off your freighter ${ship.name}`, 'bad');
        } else {
          const n = Math.min(1500, Math.round(Math.max(0, this.world.credits) * 0.03));
          this.world.credits -= n;
          this.onNotice(`Nine Harbors smugglers cost you ${n} credits`, 'bad');
        }
      } else {
        this.onNotice(`${HOSTILE_ACT[f].name}: ${HOSTILE_ACT[f].effect}`, 'bad');
      }
    }
  }

  private finish(c: Contract) {
    const name = GOODS[c.good].name;
    if (c.kind === 'export' && c.done < c.amount - 0.5) {
      const fine = Math.round((c.amount - c.done) * c.price * 0.5);
      this.world.credits -= fine;
      this.nudge(c.faction, -20);
      this.say(c.faction, 'failed', {}, 'bad', true);
      this.onNotice(`Contract broken: ${Math.floor(c.done)} of ${c.amount} ${name} delivered. Penalty ${fine.toLocaleString()} credits`, 'bad');
      return;
    }
    if (c.kind === 'export') {
      this.nudge(c.faction, c.faction === 'halvorsen' ? 15 : 12);
      this.mandate += 5;
      this.stats.contractsDone++;
      this.say(c.faction, 'done', {}, 'good', true);
      this.onNotice(`Contract fulfilled: ${c.amount} ${name} for ${FACTIONS[c.faction].short}. +5 Mandate`, 'good');
    } else if (!c.slipped && c.done >= c.amount * 0.5) {
      this.nudge(c.faction, 6);
      this.stats.contractsDone++;
    }
  }

  // --- Auctions ------------------------------------------------------------------------------------

  /**
   * Platforms rivals may bid for. Until the player is well along, the last free
   * platform in each region stays out of auctions, so there is always room to grow.
   */
  private candidates() {
    const free = this.map.platforms.filter((p) => !this.owners.has(p.id) && (p.region === 'shallows' || this.economy.unlocked('reefborn')));
    // Two kept free until your Specialists (one in Ember Reach until Ventkeepers), then one until Visionaries.
    const reserve = (r: string) => r === 'shallows'
      ? (this.economy.unlocked('visionaries') ? 0 : this.economy.unlocked('specialists') ? 1 : 2)
      : (this.economy.unlocked('ventkeepers') ? 0 : 1);
    return free.filter((p) => free.filter((q) => q.region === p.region).length > reserve(p.region));
  }

  // --- Spending Mandate on projects ------------------------------------------------------------

  projectCost(kind: 'restore' | 'grant' | 'ship') {
    const used = this.projectsUsed[kind] ?? 0;
    return Math.round(PROJECTS[kind].cost * (1 + 0.35 * used));
  }

  /** Pay Mandate for a Council project; the caller applies ship purchases. */
  fundProject(kind: 'restore' | 'grant' | 'ship', region: Region): Result {
    const cost = this.projectCost(kind);
    if (this.available() < cost) return { ok: false, reason: `${PROJECTS[kind].name} needs ${cost} Mandate` };
    if (kind === 'restore') {
      if (this.sea.health[region] >= 95) return { ok: false, reason: 'The sea there is already healthy' };
      this.sea.health[region] = Math.min(100, this.sea.health[region] + 20);
    } else if (kind === 'grant') {
      this.world.credits += 4000;
    }
    this.mandate -= cost;
    this.projectsUsed[kind] = (this.projectsUsed[kind] ?? 0) + 1;
    return { ok: true, text: PROJECTS[kind].done };
  }

  private stepAuction() {
    const t = this.time;
    const a = this.auction;
    if (!a) {
      if (t < this.nextAuction || this.claimsFrozen()) return;
      this.nextAuction = t + AUCTION_EVERY;
      const pool = this.candidates();
      if (!pool.length) return;
      const plat = pool[Math.floor(Math.random() * pool.length)];
      const deposits = plat.tiles.some((x) => x.deposit);
      const score = (f: FactionId) => Math.random() * 2
        + (f === 'halvorsen' && deposits ? 2 : 0)
        + (f === 'choir' && plat.fertility.some((x) => x === 'kelp' || x === 'coral') ? 2 : 0)
        + (f === 'harbors' ? 1 : 0);
      const f = [...FACTION_IDS].sort((x, y) => score(y) - score(x))[0];
      const r = this.rivals[f];
      const price = this.claimCost();
      const max = Math.round(Math.min(r.mandate, price * FACTIONS[f].bidReach * (r.embargo ? 1.25 : 1) * (this.hostile(f) ? 1.3 : 1) * (1 - r.attitude / 300)));
      const high = Math.min(max, Math.round(price * 0.5));
      if (high < 5) return;
      this.auction = { platform: plat.id, faction: f, high, leader: f, ends: t + AUCTION_TIME, respondAt: Infinity, max };
      this.say(f, 'auction', { p: plat.name }, 'info', true);
      return;
    }
    if (a.leader === 'player' && t >= a.respondAt) {
      const next = a.high + this.bidStep(a.high);
      if (next <= a.max && next <= this.rivals[a.faction].mandate) {
        a.high = next;
        a.leader = a.faction;
        a.respondAt = Infinity;
        a.ends = Math.max(a.ends, t + 15);
        this.say(a.faction, 'outbid', { p: this.map.platform(a.platform)!.name });
      } else a.respondAt = Infinity;
    }
    if (t >= a.ends) this.closeAuction();
  }

  private bidStep(high: number) {
    return Math.max(5, Math.round(high * 0.12));
  }

  nextBid() {
    return this.auction ? this.auction.high + this.bidStep(this.auction.high) : 0;
  }

  bid(): Result {
    const a = this.auction;
    if (!a) return { ok: false, reason: 'No auction is running' };
    if (a.leader === 'player') return { ok: false, reason: 'You already hold the highest bid' };
    const n = this.nextBid();
    if (this.mandate < n) return { ok: false, reason: `Bidding ${n} needs ${n} Mandate` };
    a.high = n;
    a.leader = 'player';
    a.respondAt = this.time + 3 + Math.random() * 5;
    a.ends = Math.max(a.ends, this.time + 15);
    return { ok: true };
  }

  private closeAuction() {
    const a = this.auction!;
    this.auction = null;
    const name = this.map.platform(a.platform)!.name;
    if (a.leader === 'player') {
      this.mandate -= a.high;
      this.owners.set(a.platform, 'player');
      this.stats.auctionsWon++;
      this.stats.claims++;
      this.nudge(a.faction, a.faction === 'harbors' ? -2 : -6);
      this.say(a.faction, 'lostAuction', { p: name }, 'good', true);
      this.onNotice(`You won ${name} for ${a.high} Mandate. Build a Logistics Hub there.`, 'good');
    } else {
      this.rivals[a.faction].mandate -= a.high;
      this.owners.set(a.platform, a.faction);
      this.say(a.faction, 'wonAuction', { p: name }, 'bad', true);
    }
    this.onOwners();
  }

  // --- Claims ----------------------------------------------------------------------------------------

  claim(platform: string): Result {
    const p = this.map.platform(platform);
    if (!p) return { ok: false, reason: 'No such platform' };
    if (this.owners.has(platform)) return { ok: false, reason: `${p.name} is already held` };
    if (p.region === 'ember' && !this.economy.unlocked('reefborn')) return { ok: false, reason: 'Ember Reach opens with your first Specialists' };
    if (this.claimsFrozen()) return { ok: false, reason: 'The Platform Moratorium forbids claims this season' };
    if (this.auction?.platform === platform) return { ok: false, reason: `${p.name} is being auctioned: bid for it instead` };
    const cost = this.claimCost();
    if (this.available() < cost) return { ok: false, reason: `Claiming ${p.name} needs ${cost} Mandate` };
    this.mandate -= cost;
    this.owners.set(platform, 'player');
    this.stats.claims++;
    this.onOwners();
    return { ok: true, text: `${p.name} claimed. Build a Logistics Hub to use it.` };
  }

  // --- Contracts ---------------------------------------------------------------------------------------

  accept(id: number): Result {
    const o = this.offers.find((x) => x.id === id);
    if (!o) return { ok: false, reason: 'That offer has expired' };
    const excl = this.exclusiveHolder();
    if (excl && excl !== o.faction) return { ok: false, reason: `Your exclusive deal with ${FACTIONS[excl].short} forbids other contracts` };
    if (o.exclusive && this.contracts.some((c) => c.faction !== o.faction)) return { ok: false, reason: 'Finish your other contracts before signing an exclusive deal' };
    this.offers = this.offers.filter((x) => x !== o);
    this.contracts.push({ ...o, done: 0, ends: this.time + CONTRACT_TIME, slipped: false });
    if (o.exclusive) this.offers = [];
    return { ok: true, text: `Contract signed with ${FACTIONS[o.faction].short}` };
  }

  decline(id: number) {
    const o = this.offers.find((x) => x.id === id);
    if (!o) return;
    this.offers = this.offers.filter((x) => x !== o);
    this.nudge(o.faction, -1);
  }

  // --- Embargo, lobbying and votes -----------------------------------------------------------------------

  toggleEmbargo(f: FactionId): Result {
    const r = this.rivals[f];
    r.embargo = !r.embargo;
    if (r.embargo) {
      this.cancelWith(f);
      this.nudge(f, -30);
      this.say(f, 'embargo', {}, 'bad', true);
      return { ok: true, text: `Embargo on ${FACTIONS[f].name}: their shares are 25% cheaper and they lose a Council vote` };
    }
    this.nudge(f, 5);
    this.say(f, 'lift', {}, 'info', true);
    return { ok: true, text: `Embargo on ${FACTIONS[f].short} lifted` };
  }

  /** Credits for a goodwill gift, rising as the rival grows. */
  giftCost(f: FactionId) {
    return Math.round((400 + this.rivals[f].level * 25) / 50) * 50;
  }

  giftWait(f: FactionId) {
    const at = this.rivals[f].giftAt;
    return at === undefined ? 0 : Math.max(0, at + GIFT_COOLDOWN - this.time);
  }

  /** Send credits as a gift: their attitude warms, then drifts back over half an hour. */
  gift(f: FactionId): Result {
    const r = this.rivals[f];
    if (r.embargo) return { ok: false, reason: 'Lift your embargo first' };
    if (this.giftWait(f) > 0) return { ok: false, reason: `${FACTIONS[f].short} received a gift recently` };
    const cost = this.giftCost(f);
    if (this.world.credits < cost) return { ok: false, reason: `A gift costs ${cost} credits` };
    this.world.credits -= cost;
    r.giftAt = this.time;
    this.nudge(f, 15);
    this.say(f, 'gift', {}, 'good', true);
    return { ok: true, text: `Gift sent to ${FACTIONS[f].short}: +15 attitude` };
  }

  /** Ask a leader for a word: what they say depends on their mood. */
  hail(f: FactionId) {
    const a = this.rivals[f].attitude;
    this.say(f, a >= 20 ? 'friendly' : a <= -20 ? 'cold' : 'hello', {}, 'info', true);
  }

  setStance(s: Stance | null) {
    if (this.vote) this.vote.stance = s;
  }

  voteCost() {
    return VOTE_COST + 5 * (this.vote?.bought ?? 0);
  }

  buyVote(): Result {
    const v = this.vote;
    if (!v) return { ok: false, reason: 'No vote is open' };
    const cost = this.voteCost();
    if (this.available() < cost) return { ok: false, reason: `An extra vote costs ${cost} Mandate` };
    this.mandate -= cost;
    v.bought++;
    return { ok: true };
  }

  lobby(f: FactionId): Result {
    const v = this.vote;
    if (!v) return { ok: false, reason: 'No vote is open' };
    if (!v.stance) return { ok: false, reason: 'Choose For or Against first' };
    if (v.lobbied.includes(f)) return { ok: false, reason: `${FACTIONS[f].short} already promised their vote` };
    const r = this.rivals[f];
    if (r.sanction) return { ok: false, reason: 'The Coral Choir will not listen while they sanction you' };
    if (this.available() < LOBBY_COST) return { ok: false, reason: `Lobbying costs ${LOBBY_COST} Mandate` };
    this.mandate -= LOBBY_COST;
    const res = RESOLUTIONS[v.resolution];
    const want = v.stance === 'for' ? 1 : -1;
    const opposed = res.stance[f] === -want;
    const chance = Math.max(0.05, Math.min(0.95, (0.45 + r.attitude / 160) * (opposed ? 0.5 : 1) * (r.embargo ? 0.3 : 1)));
    const name = res.name;
    if (Math.random() < chance) {
      v.lobbied.push(f);
      this.say(f, 'lobbyYes', { p: name }, 'good', true);
      return { ok: true };
    }
    this.nudge(f, -5);
    this.say(f, 'lobbyNo', { p: name }, 'bad', true);
    return { ok: false, reason: `${FACTIONS[f].short} refused (${Math.round(chance * 100)}% chance)` };
  }

  playerVotes() {
    const pop = Object.values(this.economy.population()).reduce((s, n) => s + n, 0);
    return 1 + Math.min(4, Math.floor(pop / 250)) + (this.vote?.bought ?? 0);
  }

  rivalVotes(f: FactionId) {
    const outposts = [...this.owners.values()].filter((o) => o === f).length - 1;
    return Math.max(1, FACTIONS[f].votes + outposts - (this.rivals[f].embargo ? 1 : 0));
  }

  /** How a rival will vote right now: +1, −1 or 0. */
  rivalPosition(f: FactionId): -1 | 0 | 1 {
    const v = this.vote;
    if (!v) return 0;
    const mine = v.stance === 'for' ? 1 : v.stance === 'against' ? -1 : 0;
    const r = this.rivals[f];
    if (mine && (v.lobbied.includes(f) || this.allied(f))) return mine;
    if (mine && f === 'choir' && r.sanction) return -mine as -1 | 1;
    const own = RESOLUTIONS[v.resolution].stance[f];
    if (own) return own;
    if (!mine) return 0;
    if (r.attitude >= 25) return mine;
    if (r.attitude <= -25) return -mine as -1 | 1;
    return 0;
  }

  tally() {
    let yes = 0, no = 0;
    const v = this.vote;
    if (v?.stance === 'for') yes += this.playerVotes();
    if (v?.stance === 'against') no += this.playerVotes();
    for (const f of FACTION_IDS) {
      const p = this.rivalPosition(f);
      if (p > 0) yes += this.rivalVotes(f);
      if (p < 0) no += this.rivalVotes(f);
    }
    return { yes, no };
  }

  private season() {
    return Math.floor(this.sea.time / SEASON_LENGTH);
  }

  private stepCouncil() {
    const s = this.season();
    if (this.inForce && this.sea.time >= this.inForce.until) this.inForce = null;
    if (this.vote && s > this.vote.season) this.closeVote();
    if (!this.vote) {
      const pool = RESOLUTION_IDS.filter((r) => r !== this.lastResolution && r !== this.inForce?.resolution);
      const resolution = pool[Math.floor(Math.random() * pool.length)];
      this.vote = { resolution, season: s, stance: null, bought: 0, lobbied: [] };
      this.onNotice(`Ocean Council: a vote on the ${RESOLUTIONS[resolution].name} closes at the end of this season`, 'info');
    }
  }

  private closeVote() {
    const v = this.vote!;
    const res = RESOLUTIONS[v.resolution];
    const { yes, no } = this.tally();
    const passed = yes > no;
    this.vote = null;
    this.lastResolution = v.resolution;
    if (passed) this.inForce = { resolution: v.resolution, until: (v.season + 2) * SEASON_LENGTH };
    const won = v.stance !== null && (v.stance === 'for') === passed;
    if (won) this.stats.votesWon++;
    // Rivals remember whether you sided with them.
    if (v.stance) {
      const mine = v.stance === 'for' ? 1 : -1;
      for (const f of FACTION_IDS) if (res.stance[f]) this.nudge(f, res.stance[f] === mine ? 5 : -4);
    }
    this.onNotice(`Ocean Council: the ${res.name} ${passed ? 'passed' : 'failed'}, ${yes} to ${no}.${v.stance ? (won ? ' Your side won.' : ' Your side lost.') : ''}`, won ? 'good' : v.stance ? 'bad' : 'info');
    // The rival who cared most has something to say.
    const vocal = FACTION_IDS.find((f) => res.stance[f] !== 0);
    if (vocal) this.say(vocal, (res.stance[vocal] > 0) === passed ? 'voteWon' : 'voteLost', {}, 'info', true);
  }

  // --- Shares and takeovers ---------------------------------------------------------------------------------

  private isHome(platform: string) {
    return !!this.map.platform(platform)?.rival;
  }

  plan(platform: string) {
    const o = this.owner(platform);
    if (!o || o === 'player') return null;
    const level = this.rivals[o].level;
    const tier = this.rivalTier(o);
    const limit = this.isHome(platform) ? level : Math.min(45, 4 + Math.floor(level / 6));
    const key = `${platform}:${o}`;
    const cached = this.plans.get(key);
    if (cached && cached.limit === limit && cached.tier === tier) return cached.plan;
    const plan = planTown(this.map, platform, o, limit, tier);
    this.plans.set(key, { limit, tier, plan });
    return plan;
  }

  private shareBase(platform: string) {
    if (this.isHome(platform)) return 16000 / SHARES;
    return (5000 + 700 * (this.plan(platform)?.buildings.length ?? 0)) / SHARES;
  }

  maxShares(platform: string) {
    return this.isHome(platform) ? HOME_SHARES : SHARES;
  }

  sharePrice(platform: string) {
    const o = this.owner(platform);
    const emb = o && o !== 'player' && this.rivals[o].embargo ? 0.75 : 1;
    return Math.round(this.shareBase(platform) * (1 + 0.15 * (this.shares.get(platform) ?? 0)) * emb / 10) * 10;
  }

  dividendPerMin(platform: string) {
    return (this.shares.get(platform) ?? 0) * this.shareBase(platform) * SHARE_DIVIDEND;
  }

  buyShare(platform: string): Result {
    const o = this.owner(platform);
    if (!o || o === 'player') return { ok: false, reason: 'Only rival platforms have shares' };
    const have = this.shares.get(platform) ?? 0;
    if (have >= this.maxShares(platform)) return { ok: false, reason: `${FACTIONS[o].short} keep the rest of their home platform` };
    const price = this.sharePrice(platform);
    if (this.world.credits < price) return { ok: false, reason: `A share costs ${price.toLocaleString()} credits` };
    this.world.credits -= price;
    this.shares.set(platform, have + 1);
    this.stats.sharesBought++;
    this.nudge(o, -FACTIONS[o].shareAnger);
    const name = this.map.platform(platform)!.name;
    if (have + 1 >= SHARES && !this.isHome(platform)) return this.takeOver(platform, o);
    this.say(o, 'share', { p: name }, 'info');
    return { ok: true, text: `You now hold ${have + 1} of ${SHARES} shares in ${name}` };
  }

  sellShare(platform: string): Result {
    const have = this.shares.get(platform) ?? 0;
    if (!have) return { ok: false, reason: 'You hold no shares there' };
    this.shares.set(platform, have - 1);
    const price = Math.round((this.sharePrice(platform) * 0.8) / 10) * 10;
    this.world.credits += price;
    return { ok: true, text: `Share sold for ${price.toLocaleString()} credits` };
  }

  /** 100% of an outpost: its town becomes yours, buildings and all. */
  private takeOver(platform: string, from: FactionId): Result {
    const plan = this.plan(platform)!;
    this.shares.delete(platform);
    this.owners.set(platform, 'player');
    this.plans.delete(`${platform}:${from}`);
    for (const b of plan.buildings) this.world.place(b.type, b.x, b.z, b.rot, true);
    this.world.addWalkways(plan.walkways, true);
    this.stats.takeovers++;
    this.nudge(from, -30);
    const name = this.map.platform(platform)!.name;
    this.say(from, 'takeover', { p: name }, 'bad', true);
    this.onOwners();
    return { ok: true, text: `Takeover complete: ${name} and its ${plan.buildings.length} buildings are yours` };
  }

  /** Rival towns to draw: one per rival-held platform. */
  towns() {
    const out: { platform: string; faction: FactionId; plan: TownPlan }[] = [];
    for (const [p, o] of this.owners) if (o !== 'player') out.push({ platform: p, faction: o, plan: this.plan(p)! });
    return out;
  }

  // --- Save / load ----------------------------------------------------------------------------------------

  serialize(): DiplomacySave {
    return {
      time: this.time, mandate: this.mandate, owners: Object.fromEntries(this.owners), rivals: this.rivals,
      offers: this.offers, contracts: this.contracts, auction: this.auction, nextAuction: this.nextAuction,
      shares: Object.fromEntries(this.shares), vote: this.vote, inForce: this.inForce, lastResolution: this.lastResolution,
      stats: this.stats, nextId: this.nextId, charter: this.charter, projectsUsed: this.projectsUsed, raceNoted: this.raceNoted,
    };
  }

  load(data: DiplomacySave | undefined) {
    if (data) {
      this.time = data.time;
      this.mandate = data.mandate;
      this.owners.clear();
      for (const [p, o] of Object.entries(data.owners)) if (this.map.platform(p)) this.owners.set(p, o);
      for (const f of FACTION_IDS) if (data.rivals[f]) Object.assign(this.rivals[f], data.rivals[f]);
      this.offers = data.offers;
      this.contracts = data.contracts;
      this.auction = data.auction;
      this.nextAuction = data.nextAuction;
      for (const [p, n] of Object.entries(data.shares)) this.shares.set(p, n);
      this.vote = data.vote;
      this.inForce = data.inForce;
      this.lastResolution = data.lastResolution;
      this.projectsUsed = data.projectsUsed ?? {};
      this.raceNoted = data.raceNoted ?? {};
      this.raceQuiet = !data.raceNoted; // older saves: note where rivals stand without announcing it
      Object.assign(this.stats, data.stats);
      this.nextId = data.nextId;
      for (const p of this.map.platforms) if (p.rival && !this.owners.has(p.id)) this.owners.set(p.id, p.rival as FactionId);
      this.charter = data.charter ?? null;
      // Saves from before rivals grew: start them level with the player's city.
      const start = Math.max(1, Math.min(60, Math.round(this.world.buildings.size * 0.8)));
      for (const f of FACTION_IDS) {
        if (!data.rivals[f] || data.rivals[f].level === undefined) this.rivals[f].level = Math.max(1, Math.round(start * RIVAL_PACE[f]));
        this.rivals[f].growAcc ??= 0;
      }
    } else {
      // A city from before diplomacy: its existing platforms are its own, and it
      // starts with enough Mandate for one claim.
      this.mandate = START_MANDATE + 20;
    }
    for (const b of this.world.buildings.values()) {
      const p = this.world.platformOf(b);
      const o = this.owners.get(p);
      if (!o || (o !== 'player' && !this.isHome(p))) this.owners.set(p, 'player');
    }
    this.onOwners();
  }

  // --- View for the HUD -------------------------------------------------------------------------------------

  view() {
    const t = this.time;
    const platName = (p: string) => this.map.platform(p)?.name ?? p;
    const v = this.vote;
    const tally = this.tally();
    return {
      open: this.open,
      mandate: this.mandate,
      available: this.available(),
      rate: this.mandateRate(),
      claimCost: this.claimCost(),
      frozen: this.claimsFrozen(),
      rivals: FACTION_IDS.map((f) => {
        const r = this.rivals[f];
        const fac = FACTIONS[f];
        return {
          id: f, name: fac.name, leader: fac.leader, title: fac.title, color: fac.color, emblem: fac.emblem, blurb: fac.blurb,
          attitude: Math.round(r.attitude), embargo: r.embargo, sanction: r.sanction, votes: this.rivalVotes(f),
          mandate: Math.floor(r.mandate),
          level: r.level, tier: RIVAL_TIERS[this.rivalTier(f)].name, pop: this.rivalPop(f),
          giftCost: this.giftCost(f), giftWait: this.giftWait(f),
          treaty: r.treaty, perk: ALLIANCE_PERK[f], hostileAct: HOSTILE_ACT[f], hostile: this.hostile(f),
          canTrade: this.treatyCheck(f, 'trade'), canAlly: this.treatyCheck(f, 'alliance'),
          request: r.request && {
            ...r.request, name: GOODS[r.request.good].name, left: r.request.expires - t, islandName: platName(r.request.island),
            have: Math.floor(this.economy.islands.get(r.request.island)?.storage[r.request.good] ?? 0),
          },
          ships: this.fleet?.ships.filter((s) => s.faction === f).length ?? 0,
          platforms: [...this.owners].filter(([, o]) => o === f).map(([p]) => platName(p)),
        };
      }),
      offers: this.offers.map((o) => ({ ...o, left: o.expires - t, islandName: platName(o.island), total: Math.round(o.amount * o.price * (o.kind === 'export' ? this.contractBonus() : 1)) })),
      contracts: this.contracts.map((c) => {
        const ship = this.fleet?.contractShip(c.id);
        const status = !this.shipping?.dockOf(c.island) ? 'No pier: their freighter cannot dock'
          : ship ? (ship.state === 'docked' ? 'Freighter docked, loading' : ship.leg === 'out' ? 'Freighter on its way' : 'Freighter sailing home')
          : `Next freighter in ${Math.max(0, Math.ceil((c.nextRun ?? 0) - t))} s`;
        return { ...c, left: c.ends - t, islandName: platName(c.island), due: Math.min(1, (CONTRACT_TIME - (c.ends - t)) / CONTRACT_TIME), status };
      }),
      effects: FACTION_IDS.flatMap((f) => {
        const out: { faction: FactionId; kind: 'pos' | 'neg'; name: string; effect: string }[] = [];
        const r = this.rivals[f];
        if (r.treaty === 'alliance') out.push({ faction: f, kind: 'pos', name: ALLIANCE_PERK[f].name, effect: ALLIANCE_PERK[f].effect });
        if (r.treaty !== 'none') out.push({ faction: f, kind: 'pos', name: TREATIES.trade.name, effect: 'Trader ships call at your piers; contracts pay 15% more.' });
        if (this.hostile(f)) out.push({ faction: f, kind: 'neg', name: HOSTILE_ACT[f].name, effect: HOSTILE_ACT[f].effect });
        if (r.sanction) out.push({ faction: f, kind: 'neg', name: 'Sanctions', effect: 'No trade with the Choir, and they vote against you.' });
        return out;
      }),
      treaties: TREATIES,
      auction: this.auction && {
        platform: this.auction.platform, name: platName(this.auction.platform), faction: this.auction.faction,
        high: this.auction.high, leader: this.auction.leader, left: this.auction.ends - t, next: this.nextBid(),
      },
      nextAuction: this.auction ? null : Math.max(0, this.nextAuction - t),
      platforms: this.map.platforms.map((p) => {
        const o = this.owner(p.id);
        return {
          id: p.id, name: p.name, region: p.region, owner: o, home: !!p.rival,
          locked: p.region === 'ember' && !this.economy.unlocked('reefborn'),
          shares: this.shares.get(p.id) ?? 0, maxShares: this.maxShares(p.id),
          sharePrice: o && o !== 'player' ? this.sharePrice(p.id) : 0,
          dividend: this.dividendPerMin(p.id),
          fertility: p.fertility, deposits: [...new Set(p.tiles.map((x) => x.deposit).filter(Boolean))] as string[],
        };
      }),
      vote: v && {
        resolution: RESOLUTIONS[v.resolution], stance: v.stance, bought: v.bought, lobbied: v.lobbied,
        left: (v.season + 1) * SEASON_LENGTH - this.sea.time, yes: tally.yes, no: tally.no,
        mine: this.playerVotes(), voteCost: this.voteCost(),
        positions: FACTION_IDS.map((f) => ({ id: f, pos: this.rivalPosition(f), votes: this.rivalVotes(f) })),
      },
      inForce: this.inForce && { ...RESOLUTIONS[this.inForce.resolution], left: this.inForce.until - this.sea.time },
      lobbyCost: LOBBY_COST,
      projects: (Object.keys(PROJECTS) as (keyof typeof PROJECTS)[]).map((k) => ({ id: k, ...PROJECTS[k], cost: this.projectCost(k) })),
      standings: this.standings(),
      charter: this.charter && { winner: this.charter.winner, name: this.charter.winner === 'player' ? 'Your collective' : FACTIONS[this.charter.winner].name },
      charterPop: CHARTER_POP,
      charterVisionaries: CHARTER_VISIONARIES,
      visionaries: this.economy.population().visionaries,
      credits: this.world.credits,
    };
  }
}

export type DiplomacyView = ReturnType<Diplomacy['view']>;
