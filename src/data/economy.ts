import type { Region } from './buildings';
import type { Good } from './goods';

/**
 * Economy balance data. All times are in game seconds and all rates are per
 * game minute, so balancing never needs code changes.
 */

export type TierId = 'settlers' | 'operators' | 'specialists' | 'visionaries' | 'reefborn' | 'ventkeepers';
export const TIER_IDS: TierId[] = ['settlers', 'operators', 'specialists', 'visionaries', 'reefborn', 'ventkeepers'];

/** Shared buildings (desalinators…) are staffed by the local people in Ember Reach. */
export function workerTier(tier: TierId, region: Region): TierId {
  if (region !== 'ember') return tier;
  return tier === 'settlers' ? 'reefborn' : tier === 'operators' ? 'ventkeepers' : tier;
}

export interface ProducerDef {
  output: Good;
  /** Seconds per cycle at 100% productivity. Each cycle makes one unit. */
  cycle: number;
  inputs: Partial<Record<Good, number>>;
  workforce: { tier: TierId; amount: number };
  /** Stops without power. */
  needsPower?: boolean;
}

const p = (output: Good, cycle: number, inputs: Partial<Record<Good, number>>, tier: TierId, amount: number, needsPower = false): ProducerDef =>
  ({ output, cycle, inputs, workforce: { tier, amount }, needsPower });

export const PRODUCERS: Record<string, ProducerDef> = {
  // Settlers
  desal: p('water', 20, {}, 'settlers', 5),
  kelp: p('kelp', 30, {}, 'settlers', 5),
  press: p('nutrientBars', 30, { kelp: 1 }, 'settlers', 10),
  teaDryer: p('kelpTea', 45, { kelp: 1 }, 'settlers', 5),
  dredge: p('scrap', 30, {}, 'settlers', 10),
  // Operators: 2 fish pens feed a fillet plant; pond, mill and tailor run 1:1:1.
  fishPen: p('fish', 60, {}, 'settlers', 5),
  fillet: p('proteinFillets', 30, { fish: 1 }, 'operators', 15),
  algaePond: p('algae', 45, {}, 'settlers', 5),
  fiberMill: p('fiber', 45, { algae: 1 }, 'operators', 10),
  tailor: p('workwear', 45, { fiber: 1 }, 'operators', 15),
  brewery: p('synthAle', 45, { kelp: 1, water: 1 }, 'operators', 10),
  recycler: p('alloy', 60, { scrap: 1 }, 'operators', 15),
  // Specialists
  silicaDredge: p('silica', 45, {}, 'operators', 10),
  glassworks: p('smartGlass', 60, { silica: 1 }, 'specialists', 10, true),
  bioReactor: p('bioplastic', 45, { algae: 1 }, 'operators', 15),
  moulding: p('bioGoods', 45, { bioplastic: 1 }, 'specialists', 10),
  // Visionaries: Microchips need Rare Earths shipped from Ember Reach.
  waferPlant: p('wafers', 60, { silica: 1, rareEarths: 1 }, 'specialists', 15, true),
  chipFab: p('microchips', 60, { wafers: 1 }, 'visionaries', 15, true),
  podAssembly: p('climatePods', 60, { smartGlass: 1, alloy: 1 }, 'specialists', 15),
  // Ember Reach
  coralGarden: p('coral', 45, {}, 'reefborn', 5),
  bakery: p('coralBread', 30, { coral: 1 }, 'reefborn', 10),
  saltcanePlot: p('saltcane', 45, {}, 'reefborn', 5),
  distillery: p('seaRum', 45, { saltcane: 1 }, 'reefborn', 10),
  gelPond: p('coolantGel', 45, {}, 'reefborn', 5),
  suitWorks: p('coolingSuits', 45, { coolantGel: 1 }, 'ventkeepers', 10),
  sifter: p('rareEarths', 45, {}, 'reefborn', 10),
  coffeeFarm: p('coffeeCherries', 45, {}, 'reefborn', 5),
  roastery: p('heirloomCoffee', 45, { coffeeCherries: 1 }, 'ventkeepers', 10),
};

/** Credits per game minute to keep a building running. */
export const UPKEEP: Record<string, number> = {
  hub: 20, commons: 15, desal: 10, kelp: 5, press: 15, teaDryer: 10, dredge: 15,
  fishPen: 10, fillet: 25, algaePond: 10, fiberMill: 20, tailor: 25, brewery: 20, recycler: 30,
  medBay: 40, solar: 10, tidal: 25,
  silicaDredge: 30, glassworks: 60, bioReactor: 45, moulding: 50,
  pier: 15, waferPlant: 80, chipFab: 120, podAssembly: 70, transitHub: 90,
  prayerSpire: 15, coralGarden: 5, bakery: 15, saltcanePlot: 5, distillery: 20,
  gelPond: 10, suitWorks: 25, clinic: 35, ventTap: 25, sifter: 30, coffeeFarm: 10, roastery: 30,
  kelpForest: 4, stormWall: 8, reefRestorer: 20, filtration: 45,
};

// --- Ocean Health and storms (M5) ----------------------------------------------

/**
 * How each working building shifts its region's Ocean Health target.
 * Health drifts toward OCEAN_BASE plus the sum of these. Paused or
 * unconnected buildings have no effect.
 */
export const ECO: Record<string, number> = {
  // Polluters
  dredge: -2, silicaDredge: -3, recycler: -2, glassworks: -4, brewery: -1, bioReactor: -3, moulding: -2,
  fillet: -1, tailor: -1, waferPlant: -4, chipFab: -6, podAssembly: -3, fishPen: -1,
  distillery: -1, suitWorks: -2, ventTap: -3, sifter: -3, roastery: -1,
  // Cleaners
  kelp: 1, algaePond: 1, coralGarden: 1, kelpForest: 2, reefRestorer: 5, filtration: 9,
};
export const OCEAN_BASE = 80;
/** Points per minute that health moves toward its target. */
export const OCEAN_FALL = 1.5;
export const OCEAN_RISE = 1;
/** Marine producers: their yield follows Ocean Health. */
export const MARINE = new Set(['kelp', 'fishPen', 'algaePond', 'coralGarden', 'gelPond']);
/** Marine yield: full at OCEAN_GOOD and above, falling to 30% at 0. */
export const OCEAN_GOOD = 60;
export const marineYield = (h: number) => Math.min(1, 0.3 + (0.7 * h) / OCEAN_GOOD);
/** Below this, residents grumble about the sea and pay less tax. */
export const OCEAN_UNREST = 40;
export const unrestTax = (h: number) => (h >= OCEAN_UNREST ? 1 : 0.75 + (0.25 * h) / OCEAN_UNREST);
/** Bloom events: possible at or above this health. */
export const BLOOM_HEALTH = 80;
export const BLOOM_TIME = 240;
export const BLOOM_YIELD = 1.5;
export const BLOOM_TAX = 1.1;

/** A year is 30 game minutes: Calm, Trade Winds, then Storm Season. */
export const YEAR = 1800;
export const SEASONS = [
  { name: 'Calm Season', start: 0 },
  { name: 'Trade Winds', start: 600 },
  { name: 'Storm Season', start: 1200 },
];
export const STORM_TIME = 90;
export const STORM_RADIUS = 24;
export const STORM_WALL_RADIUS = 10;
/** Seconds after a storm before a damaged building is back, if repairs can be paid. */
export const REPAIR_TIME = 30;
/** Share of build credits a repair costs. Materials: 1 of each the building needs. */
export const REPAIR_SHARE = 0.2;
/** Ships caught in a storm crawl at this share of their speed. */
export const STORM_SHIP_SPEED = 0.35;

/** Share of upkeep a paused building still costs. */
export const PAUSED_UPKEEP = 0.5;

/** Units a producer can hold before a drone must collect them. */
export const PRODUCER_BUFFER = 4;
/** Island storage per good, per Logistics Hub. */
export const HUB_CAPACITY = 50;
export const DRONES_PER_HUB = 4;
/** World units per game second. */
export const DRONE_SPEED = 13;
export const DRONE_LOAD = 4;

/** Service buildings cover houses within this many cells (centre to centre). */
export const SERVICE_RADIUS: Record<string, number> = { commons: 14, medBay: 12, transitHub: 14, prayerSpire: 12, clinic: 12 };
/** Generators power buildings within this many cells (centre to centre). */
export const POWER_RADIUS: Record<string, number> = { solar: 8, tidal: 13, ventTap: 14 };
/** Speed multiplier for powered production. */
export const POWER_BOOST = 1.5;

export type Need =
  | { kind: 'good'; good: Good; perMin: number; basic: boolean; taxBonus?: number }
  | { kind: 'service'; building: string; name: string; basic: boolean; taxBonus?: number }
  | { kind: 'power'; name: string; basic: boolean; taxBonus?: number };

export interface TierDef {
  id: TierId;
  name: string;
  house: string;
  /** Residents with no needs met. Each basic need met adds `perNeed`. */
  base: number;
  perNeed: number;
  /** Credits per resident per game minute, before luxury bonuses. */
  tax: number;
  needs: Need[];
  upgrade?: { to: TierId; credits: number; goods: Partial<Record<Good, number>> };
}

const good = (g: Good, perMin: number, basic = true, taxBonus?: number): Need => ({ kind: 'good', good: g, perMin, basic, taxBonus });

export const TIERS: Record<TierId, TierDef> = {
  settlers: {
    id: 'settlers', name: 'Settlers', house: 'housing', base: 1, perNeed: 3, tax: 1.6,
    needs: [
      good('water', 0.03),
      good('nutrientBars', 0.025),
      { kind: 'service', building: 'commons', name: 'Commons Hall', basic: true },
      good('kelpTea', 0.02, false, 0.5),
    ],
    upgrade: { to: 'operators', credits: 300, goods: { scrap: 3 } },
  },
  operators: {
    // Max 20 residents. One full chain of each good serves about 8 houses.
    id: 'operators', name: 'Operators', house: 'housing2', base: 2, perNeed: 3, tax: 3.0,
    needs: [
      good('water', 0.04),
      good('nutrientBars', 0.02),
      { kind: 'service', building: 'commons', name: 'Commons Hall', basic: true },
      good('proteinFillets', 0.0125),
      good('workwear', 0.008),
      { kind: 'service', building: 'medBay', name: 'Med Bay', basic: true },
      good('synthAle', 0.008, false, 0.4),
      good('kelpTea', 0.01, false, 0.15),
    ],
    upgrade: { to: 'specialists', credits: 400, goods: { alloy: 2 } },
  },
  specialists: {
    // Max 30 residents. Specialists drop Nutrient Bars and the Commons Hall.
    id: 'specialists', name: 'Specialists', house: 'housing3', base: 2, perNeed: 4, tax: 4.5,
    needs: [
      good('water', 0.04),
      good('proteinFillets', 0.012),
      good('workwear', 0.008),
      { kind: 'service', building: 'medBay', name: 'Med Bay', basic: true },
      { kind: 'power', name: 'Power', basic: true },
      good('bioGoods', 0.01),
      good('smartGlass', 0.005),
      good('synthAle', 0.01, false, 0.35),
      good('heirloomCoffee', 0.006, false, 0.3),
    ],
    upgrade: { to: 'visionaries', credits: 1200, goods: { smartGlass: 2, alloy: 2 } },
  },
  visionaries: {
    // Max 39 residents. Microchips need Rare Earths from Ember Reach.
    id: 'visionaries', name: 'Visionaries', house: 'housing4', base: 3, perNeed: 4, tax: 8,
    needs: [
      good('water', 0.04),
      good('proteinFillets', 0.01),
      good('bioGoods', 0.01),
      good('smartGlass', 0.004),
      { kind: 'power', name: 'Power', basic: true },
      { kind: 'service', building: 'medBay', name: 'Med Bay', basic: true },
      { kind: 'service', building: 'transitHub', name: 'Transit Hub', basic: true },
      good('microchips', 0.006),
      good('climatePods', 0.004),
      good('heirloomCoffee', 0.01, false, 0.5),
      good('synthAle', 0.006, false, 0.2),
    ],
  },
  reefborn: {
    // Ember Reach, tier 1. Max 10 residents.
    id: 'reefborn', name: 'Reefborn', house: 'reefHut', base: 1, perNeed: 3, tax: 1.2,
    needs: [
      good('water', 0.03),
      good('coralBread', 0.025),
      { kind: 'service', building: 'prayerSpire', name: 'Prayer Spire', basic: true },
      good('seaRum', 0.02, false, 0.5),
    ],
    upgrade: { to: 'ventkeepers', credits: 300, goods: { alloy: 2 } },
  },
  ventkeepers: {
    // Ember Reach, tier 2. Max 17 residents.
    id: 'ventkeepers', name: 'Ventkeepers', house: 'ventHouse', base: 2, perNeed: 3, tax: 2.4,
    needs: [
      good('water', 0.04),
      good('coralBread', 0.02),
      { kind: 'service', building: 'prayerSpire', name: 'Prayer Spire', basic: true },
      good('coolingSuits', 0.01),
      { kind: 'service', building: 'clinic', name: 'Vent Clinic', basic: true },
      good('seaRum', 0.01, false, 0.3),
      good('heirloomCoffee', 0.008, false, 0.3),
    ],
  },
};

export const TIER_BY_HOUSE: Record<string, TierId> = {
  housing: 'settlers', housing2: 'operators', housing3: 'specialists', housing4: 'visionaries', reefHut: 'reefborn', ventHouse: 'ventkeepers',
};

// --- Shipping -------------------------------------------------------------------
export const SHIP_COST = 2500;
export const SHIP_UPKEEP = 25;
/** Cargo slots per freighter, and units per slot. */
export const SHIP_SLOTS = 3;
export const SHIP_SLOT_SIZE = 25;
/** World units per game second. */
export const SHIP_SPEED = 7;
/** Game seconds spent at each pier. */
export const DOCK_TIME = 4;
/** Game seconds to cross the open sea between regions, each way. */
export const CROSSING_TIME = 30;

export const maxResidents = (t: TierDef) => t.base + t.perNeed * t.needs.filter((n) => n.basic).length;

/** Goods a brand-new sandbox starts with on the home platform. */
export const START_GOODS: Partial<Record<Good, number>> = { water: 15, nutrientBars: 15, scrap: 10 };
export const HOME_PLATFORM = 'halcyon';
