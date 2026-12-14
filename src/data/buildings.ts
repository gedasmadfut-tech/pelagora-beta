import type { Good } from './goods';

export type Region = 'shallows' | 'ember';
export type Deposit = 'silica' | 'ruin' | 'vent' | 'rareEarth';
export type Fertility = 'kelp' | 'fish' | 'coral' | 'saltcane' | 'coffee';

export type Category = 'core' | 'housing' | 'production' | 'power' | 'service' | 'eco';
/** Which build-menu tab a building sits in. It unlocks with that tier's first resident. */
/**
 * At the very start only these Settlers buildings can be placed, so a new
 * player spends money on the first chain. The rest of the Settlers menu opens
 * once a few houses have water and Nutrient Bars (see Economy.foundations).
 */
export const STARTER_BUILDINGS = new Set(['hub', 'housing', 'desal', 'kelp', 'press']);
/** Settler residents needed (with a working Desalinator and Nutrient Press) to open the rest. */
export const FOUNDATION_RESIDENTS = 6;

export type Era = 'settlers' | 'operators' | 'specialists' | 'visionaries' | 'reefborn' | 'ventkeepers';

export interface BuildingDef {
  id: string;
  name: string;
  category: Category;
  era: Era;
  /** Regions it can be built in. Defaults to its era's region. */
  regions?: Region[];
  /** Footprint in cells, unrotated: [width (x), depth (z)]. */
  size: [number, number];
  cost: number;
  /** Construction materials taken from the island's storage. */
  materials?: Partial<Record<Good, number>>;
  desc: string;
  /** At least one footprint cell must sit on this deposit. */
  needsDeposit?: Deposit;
  /** At least one footprint cell must touch open water. */
  needsEdge?: boolean;
  /** The island must have this fertility. */
  needsFertility?: Fertility;
  /** Icon accent colour for the build bar. */
  accent: string;
  /** Not in the build bar: only reached by upgrading. */
  upgradeOnly?: boolean;
}

const BOTH: Region[] = ['shallows', 'ember'];

export const BUILDINGS: BuildingDef[] = [
  // --- Settlers ---
  {
    id: 'hub', name: 'Logistics Hub', category: 'core', era: 'settlers', regions: BOTH, size: [3, 3], cost: 2500, accent: '#ffb04a',
    desc: 'Stores goods. Its cargo drones collect from connected buildings. Each hub adds storage.',
  },
  {
    id: 'pier', name: 'Pier', category: 'core', era: 'settlers', regions: BOTH, size: [2, 3], cost: 1200, accent: '#d8e6ee',
    desc: 'Where freighters load and unload. An island needs a connected Pier to join a trade route.', needsEdge: true,
  },
  {
    id: 'housing', name: 'Settler Housing', category: 'housing', era: 'settlers', size: [2, 2], cost: 150, accent: '#e6ecef',
    desc: 'Home for Settlers, the foundation of civilization. Upgrades to Operator Housing once all basic needs are met.',
  },
  {
    id: 'housing2', name: 'Operator Housing', category: 'housing', era: 'operators', size: [2, 2], cost: 0, accent: '#5fd3d8',
    desc: 'Home for Operators, the industrial workforce.', upgradeOnly: true,
  },
  {
    id: 'housing3', name: 'Specialist Housing', category: 'housing', era: 'specialists', size: [2, 2], cost: 0, accent: '#b48cff',
    desc: 'Home for Specialists, the technical backbone.', upgradeOnly: true,
  },
  {
    id: 'housing4', name: 'Visionary Spire', category: 'housing', era: 'visionaries', size: [2, 2], cost: 0, accent: '#62ffb0',
    desc: 'Home for Visionaries, the architects of progress.', upgradeOnly: true,
  },
  {
    id: 'commons', name: 'Commons Hall', category: 'service', era: 'settlers', size: [3, 3], cost: 1200, accent: '#5fd3d8',
    desc: 'A garden dome where people gather. Covers a basic need for nearby houses.',
  },
  {
    id: 'desal', name: 'Desalinator', category: 'production', era: 'settlers', regions: BOTH, size: [2, 2], cost: 400, accent: '#7fd9ff',
    desc: 'Turns seawater into Fresh Water.',
  },
  {
    id: 'kelp', name: 'Kelp Farm', category: 'production', era: 'settlers', size: [3, 3], cost: 300, accent: '#4fb27a',
    desc: 'Grows Kelp in sea pens.', needsEdge: true, needsFertility: 'kelp',
  },
  {
    id: 'press', name: 'Nutrient Press', category: 'production', era: 'settlers', size: [2, 2], cost: 600, accent: '#f2c46b',
    desc: 'Presses Kelp into Nutrient Bars.',
  },
  {
    id: 'teaDryer', name: 'Tea Dryer', category: 'production', era: 'settlers', size: [2, 2], cost: 450, accent: '#9ed46a',
    desc: 'Dries Kelp into Kelp Tea, a luxury that raises taxes.',
  },
  {
    id: 'dredge', name: 'Salvage Dredge', category: 'production', era: 'settlers', size: [2, 2], cost: 500, accent: '#c2774a',
    desc: 'Pulls Scrap from drowned ruins. Scrap builds and upgrades.', needsDeposit: 'ruin',
  },
  {
    id: 'kelpForest', name: 'Kelp Forest', category: 'eco', era: 'settlers', size: [2, 2], cost: 250, accent: '#3fd49a',
    desc: 'A wild kelp bed seeded off the platform edge. Raises the region\'s Ocean Health by 2.', needsEdge: true, needsFertility: 'kelp',
  },

  // --- Operators ---
  {
    id: 'fishPen', name: 'Fish Pen', category: 'production', era: 'operators', size: [2, 2], cost: 600, materials: { scrap: 2 }, accent: '#8ec5d6',
    desc: 'Raises Fish in seawater tanks.', needsFertility: 'fish',
  },
  {
    id: 'fillet', name: 'Fillet Plant', category: 'production', era: 'operators', size: [2, 2], cost: 900, materials: { scrap: 3 }, accent: '#ff9a8a',
    desc: 'Turns Fish into Protein Fillets.',
  },
  {
    id: 'algaePond', name: 'Algae Pond', category: 'production', era: 'operators', size: [2, 2], cost: 500, materials: { scrap: 2 }, accent: '#6fd18f',
    desc: 'Grows Algae in sunlit tanks.',
  },
  {
    id: 'fiberMill', name: 'Fiber Mill', category: 'production', era: 'operators', size: [2, 2], cost: 800, materials: { scrap: 3 }, accent: '#b9d77a',
    desc: 'Spins Algae into Algae Fiber.',
  },
  {
    id: 'tailor', name: 'Tailor Shop', category: 'production', era: 'operators', size: [2, 2], cost: 1000, materials: { scrap: 3 }, accent: '#8fa3ff',
    desc: 'Sews Algae Fiber into Workwear.',
  },
  {
    id: 'brewery', name: 'Brewery', category: 'production', era: 'operators', size: [2, 2], cost: 900, materials: { scrap: 2 }, accent: '#e8b35a',
    desc: 'Brews Kelp and Fresh Water into Synth-Ale, a luxury that raises taxes.',
  },
  {
    id: 'recycler', name: 'Recycler', category: 'production', era: 'operators', size: [2, 2], cost: 1200, materials: { scrap: 4 }, accent: '#a9b8c6',
    desc: 'Melts Scrap into Alloy Plates, the material for Specialist buildings.',
  },
  {
    id: 'medBay', name: 'Med Bay', category: 'service', era: 'operators', size: [2, 2], cost: 1500, materials: { scrap: 4 }, accent: '#ff6b7a',
    desc: 'A clinic. Covers a basic need for nearby houses.',
  },
  {
    id: 'stormWall', name: 'Storm Wall', category: 'eco', era: 'operators', regions: BOTH, size: [1, 1], cost: 600, accent: '#9fb8ff',
    desc: 'A field mast that shields everything nearby from storm damage. Generators inside keep running through a storm.',
  },
  {
    id: 'reefRestorer', name: 'Reef Restorer', category: 'eco', era: 'operators', regions: BOTH, size: [2, 2], cost: 900, materials: { scrap: 2 }, accent: '#ff8a8a',
    desc: 'Rebuilds the reef below the platform. Raises the region\'s Ocean Health by 5.', needsEdge: true,
  },
  {
    id: 'solar', name: 'Solar Array', category: 'power', era: 'operators', regions: BOTH, size: [2, 2], cost: 800, materials: { scrap: 2 }, accent: '#4a6fd8',
    desc: 'Powers buildings nearby. Powered production runs 50% faster.',
  },
  {
    id: 'tidal', name: 'Tidal Generator', category: 'power', era: 'operators', regions: BOTH, size: [2, 2], cost: 1600, materials: { scrap: 4 }, accent: '#3fb7c4',
    desc: 'Powers a wide area from the currents. Powered production runs 50% faster.', needsEdge: true,
  },

  // --- Specialists ---
  {
    id: 'silicaDredge', name: 'Silica Dredge', category: 'production', era: 'specialists', size: [2, 2], cost: 1200, materials: { alloy: 2 }, accent: '#e6dcc0',
    desc: 'Pumps Silica sand from a shoal.', needsDeposit: 'silica',
  },
  {
    id: 'glassworks', name: 'Glassworks', category: 'production', era: 'specialists', size: [3, 3], cost: 2500, materials: { alloy: 4 }, accent: '#7ff0ff',
    desc: 'Fuses Silica into Smart Glass. Needs power.',
  },
  {
    id: 'bioReactor', name: 'Bioplastic Reactor', category: 'production', era: 'specialists', size: [2, 2], cost: 1800, materials: { alloy: 3 }, accent: '#d49be8',
    desc: 'Ferments Algae into Bioplastic.',
  },
  {
    id: 'moulding', name: 'Moulding Works', category: 'production', era: 'specialists', size: [2, 2], cost: 2000, materials: { alloy: 3 }, accent: '#ff7fc8',
    desc: 'Moulds Bioplastic into everyday Bioplastic Goods.',
  },
  {
    id: 'filtration', name: 'Filtration Plant', category: 'eco', era: 'specialists', size: [2, 2], cost: 2200, materials: { alloy: 2 }, accent: '#7fe8ff',
    desc: 'Scrubs industrial runoff from the sea. Raises the region\'s Ocean Health by 9.', needsEdge: true,
  },

  // --- Visionaries ---
  {
    id: 'waferPlant', name: 'Wafer Plant', category: 'production', era: 'visionaries', size: [2, 2], cost: 3500, materials: { alloy: 2, smartGlass: 2 }, accent: '#c9d2ff',
    desc: 'Grows Silicon Wafers from Silica and Rare Earths from Ember Reach. Needs power.',
  },
  {
    id: 'chipFab', name: 'Chip Fab', category: 'production', era: 'visionaries', size: [3, 3], cost: 5000, materials: { smartGlass: 4 }, accent: '#62ffb0',
    desc: 'Etches Wafers into Microchips. Needs power.',
  },
  {
    id: 'podAssembly', name: 'Pod Assembly', category: 'production', era: 'visionaries', size: [2, 2], cost: 3000, materials: { smartGlass: 2 }, accent: '#9fe8ff',
    desc: 'Builds Climate Pods from Smart Glass and Alloy Plates.',
  },
  {
    id: 'transitHub', name: 'Transit Hub', category: 'service', era: 'visionaries', size: [3, 3], cost: 4000, materials: { alloy: 4, smartGlass: 4 }, accent: '#ffd84a',
    desc: 'A maglev and air-taxi station. Covers a basic need for nearby houses.',
  },

  // --- Ember Reach: Reefborn ---
  {
    id: 'reefHut', name: 'Reefborn Hut', category: 'housing', era: 'reefborn', size: [2, 2], cost: 150, accent: '#ffb27a',
    desc: 'Home for the Reefborn, who farm the warm reefs. Upgrades to a Ventkeeper Lodge.',
  },
  {
    id: 'ventHouse', name: 'Ventkeeper Lodge', category: 'housing', era: 'ventkeepers', size: [2, 2], cost: 0, accent: '#ff6b3a',
    desc: 'Home for Ventkeepers, who tame the geothermal vents.', upgradeOnly: true,
  },
  {
    id: 'prayerSpire', name: 'Prayer Spire', category: 'service', era: 'reefborn', size: [2, 2], cost: 1000, accent: '#ffd27a',
    desc: 'A lantern tower where the Reefborn gather. Covers a basic need for nearby houses.',
  },
  {
    id: 'coralGarden', name: 'Coral Garden', category: 'production', era: 'reefborn', size: [2, 2], cost: 400, accent: '#ff8c6b',
    desc: 'Grows edible Coral.', needsEdge: true, needsFertility: 'coral',
  },
  {
    id: 'bakery', name: 'Coral Bakery', category: 'production', era: 'reefborn', size: [2, 2], cost: 600, accent: '#e9b07a',
    desc: 'Bakes Coral into Coral Bread.',
  },
  {
    id: 'saltcanePlot', name: 'Saltcane Plot', category: 'production', era: 'reefborn', size: [3, 3], cost: 400, accent: '#d6e08a',
    desc: 'Grows salt-tolerant Saltcane.', needsFertility: 'saltcane',
  },
  {
    id: 'distillery', name: 'Rum Distillery', category: 'production', era: 'reefborn', size: [2, 2], cost: 800, accent: '#c46a3a',
    desc: 'Distils Saltcane into Sea-Rum, a luxury that raises taxes.',
  },

  // --- Ember Reach: Ventkeepers ---
  {
    id: 'gelPond', name: 'Gel Pond', category: 'production', era: 'ventkeepers', size: [2, 2], cost: 700, materials: { alloy: 1 }, accent: '#5fe0d0',
    desc: 'Cultures Coolant Gel in cool seawater.', needsEdge: true,
  },
  {
    id: 'suitWorks', name: 'Suit Works', category: 'production', era: 'ventkeepers', size: [2, 2], cost: 1200, materials: { alloy: 2 }, accent: '#4ab0ff',
    desc: 'Stitches Coolant Gel into Cooling Suits.',
  },
  {
    id: 'clinic', name: 'Vent Clinic', category: 'service', era: 'ventkeepers', size: [2, 2], cost: 1500, materials: { alloy: 2 }, accent: '#ff6b7a',
    desc: 'Treats burns and heat sickness. Covers a basic need for nearby houses.',
  },
  {
    id: 'ventTap', name: 'Geothermal Tap', category: 'power', era: 'ventkeepers', size: [2, 2], cost: 1800, materials: { alloy: 2 }, accent: '#ff6b3a',
    desc: 'Powers a wide area from a vent. Must sit on a geothermal vent.', needsDeposit: 'vent',
  },
  {
    id: 'sifter', name: 'Rare Earth Sifter', category: 'production', era: 'reefborn', size: [2, 2], cost: 1500, materials: { alloy: 2 }, accent: '#b07cff',
    desc: 'Sifts Rare Earths from a seam. Visionaries depend on them.', needsDeposit: 'rareEarth',
  },
  {
    id: 'coffeeFarm', name: 'Coffee Terraces', category: 'production', era: 'ventkeepers', size: [3, 3], cost: 800, accent: '#d8463c',
    desc: 'Grows Coffee Cherries on warm volcanic soil.', needsFertility: 'coffee',
  },
  {
    id: 'roastery', name: 'Roastery', category: 'production', era: 'ventkeepers', size: [2, 2], cost: 1400, materials: { alloy: 1 }, accent: '#8a5a3c',
    desc: 'Roasts Coffee Cherries into Heirloom Coffee, a Visionary luxury.',
  },
];

export const BUILDING_BY_ID: Record<string, BuildingDef> = Object.fromEntries(
  BUILDINGS.map((b) => [b.id, b]),
);

export const ERAS: { id: Era; name: string; region: Region }[] = [
  { id: 'settlers', name: 'Settlers', region: 'shallows' },
  { id: 'operators', name: 'Operators', region: 'shallows' },
  { id: 'specialists', name: 'Specialists', region: 'shallows' },
  { id: 'visionaries', name: 'Visionaries', region: 'shallows' },
  { id: 'reefborn', name: 'Reefborn', region: 'ember' },
  { id: 'ventkeepers', name: 'Ventkeepers', region: 'ember' },
];

export const REGION_NAMES: Record<Region, string> = { shallows: 'The Shallows', ember: 'Ember Reach' };

/** Regions a building can stand in. */
export const regionsOf = (def: BuildingDef): Region[] => def.regions ?? [ERAS.find((e) => e.id === def.era)!.region];

/**
 * Build-menu buildings for a tab in a region, in hotkey order (1–9, then 0).
 * Shared buildings (hub, pier, desalinator…) appear in the region's first tab.
 */
export function buildableIn(era: Era, region: Region) {
  const first = ERAS.find((e) => e.region === region)!.id;
  // Grouped by kind, like a build menu: core, homes, services, production, power, ecology.
  const order: Category[] = ['core', 'housing', 'service', 'production', 'power', 'eco'];
  return BUILDINGS.filter((b) => {
    if (b.upgradeOnly || !regionsOf(b).includes(region)) return false;
    if (b.era === era) return true;
    // Shared Settler-era buildings show up in Ember's first tab, and shared power in Ventkeepers.
    if (region === 'ember' && b.regions === BOTH) {
      return (b.era === 'settlers' && era === first) || (b.era === 'operators' && era === 'ventkeepers');
    }
    return false;
  }).sort((a, b) => order.indexOf(a.category) - order.indexOf(b.category));
}

export const WALKWAY_COST = 10;
