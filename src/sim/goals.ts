import type { World } from '../world/world';
import type { Economy } from './economy';
import type { Shipping } from './shipping';
import type { OceanSystem } from './ocean';
import type { Diplomacy } from './diplomacy';

/**
 * A light guide for new players, like Anno's early quests: a short list of
 * next steps, checked live against the city.
 */

interface Ctx {
  built(type: string): number;
  ships: number;
  sea: OceanSystem;
  /** Connected buildings of a type in Ember Reach. */
  ember(type: string): number;
  /** Routes with at least 2 stops that have Piers, and a ship assigned. */
  workingRoutes: number;
  /** A working route links the two regions. */
  crossRoute: boolean;
  connected(type: string): number;
  pop: Record<string, number>;
  diplo: Diplomacy['stats'];
}

interface Goal {
  text: string;
  /** Progress toward the target, for goals that count something. */
  progress(c: Ctx): [number, number];
}

const count = (type: string, n: number, connected = true) => (c: Ctx): [number, number] =>
  [Math.min(n, connected ? c.connected(type) : c.built(type)), n];

export const GOALS: Goal[] = [
  { text: 'Build Settler Housing', progress: count('housing', 4, false) },
  { text: 'Connect houses to the Logistics Hub with walkways', progress: count('housing', 4) },
  { text: 'Build a Desalinator for Fresh Water', progress: count('desal', 1) },
  { text: 'Build a Kelp Farm at the water’s edge', progress: count('kelp', 1) },
  { text: 'Build a Nutrient Press to make Nutrient Bars', progress: count('press', 1) },
  { text: 'Build a Commons Hall near your houses', progress: count('commons', 1) },
  { text: 'Grow to 60 Settlers', progress: (c) => [Math.min(60, c.pop.settlers + c.pop.operators), 60] },
  { text: 'Build a Tea Dryer: Kelp Tea raises taxes', progress: count('teaDryer', 1) },
  { text: 'Build a Salvage Dredge on ruin salvage for Scrap', progress: count('dredge', 1) },
  { text: 'Upgrade a house to Operators', progress: (c) => [Math.min(1, c.built('housing2')), 1] },
  // Diplomacy opens with Operators
  { text: 'Claim a new platform with Mandate (Diplomacy, P)', progress: (c) => [Math.min(1, c.diplo.claims), 1] },
  { text: 'Sign and fulfil a trade contract with a rival', progress: (c) => [Math.min(1, c.diplo.contractsDone), 1] },
  { text: 'Win an Ocean Council vote', progress: (c) => [Math.min(1, c.diplo.votesWon), 1] },
  // Operators
  { text: 'Build 2 Fish Pens and a Fillet Plant', progress: (c) => [Math.min(2, c.connected('fishPen')) + Math.min(1, c.connected('fillet')), 3] },
  { text: 'Make Workwear: Algae Pond, Fiber Mill, Tailor Shop', progress: (c) => [Math.min(1, c.connected('algaePond')) + Math.min(1, c.connected('fiberMill')) + Math.min(1, c.connected('tailor')), 3] },
  { text: 'Build a Med Bay near Operator houses', progress: count('medBay', 1) },
  { text: 'Grow to 100 Operators', progress: (c) => [Math.min(100, c.pop.operators + c.pop.specialists), 100] },
  { text: 'Build a Recycler to make Alloy Plates', progress: count('recycler', 1) },
  { text: 'Power your city with a Solar Array or Tidal Generator', progress: (c) => [Math.min(1, c.connected('solar') + c.connected('tidal')), 1] },
  { text: 'Upgrade a house to Specialists', progress: (c) => [Math.min(1, c.built('housing3')), 1] },
  // Specialists
  { text: 'Make Smart Glass: Silica Dredge and a powered Glassworks', progress: (c) => [Math.min(1, c.connected('silicaDredge')) + Math.min(1, c.connected('glassworks')), 2] },
  { text: 'Make Bioplastic Goods: Bioplastic Reactor and Moulding Works', progress: (c) => [Math.min(1, c.connected('bioReactor')) + Math.min(1, c.connected('moulding')), 2] },
  { text: 'Grow to 150 Specialists', progress: (c) => [Math.min(150, c.pop.specialists + c.pop.visionaries), 150] },
  // Trade and Ember Reach
  { text: 'Build a Pier on Halcyon Bank', progress: (c) => [Math.min(1, c.connected('pier') - c.ember('pier')), 1] },
  { text: 'Buy a freighter (Trade routes, T)', progress: (c) => [Math.min(1, c.ships), 1] },
  { text: 'Open Ember Reach: build a Logistics Hub and Pier on Cinder Atoll', progress: (c) => [Math.min(1, c.ember('hub')) + Math.min(1, c.ember('pier')), 2] },
  { text: 'Settle 50 Reefborn: Huts, Coral Bakery, Prayer Spire', progress: (c) => [Math.min(50, c.pop.reefborn + c.pop.ventkeepers), 50] },
  { text: 'Run a trade route between the two regions', progress: (c) => [c.crossRoute ? 1 : 0, 1] },
  { text: 'Ship Alloy Plates to Ember Reach and upgrade to Ventkeepers', progress: (c) => [Math.min(1, c.built('ventHouse')), 1] },
  { text: 'Sift Rare Earths and ship them to the Shallows', progress: count('sifter', 1) },
  { text: 'Make Microchips: Wafer Plant and Chip Fab', progress: (c) => [Math.min(1, c.connected('waferPlant')) + Math.min(1, c.connected('chipFab')), 2] },
  { text: 'Upgrade a house to Visionaries', progress: (c) => [Math.min(1, c.built('housing4')), 1] },
  { text: 'Grow to 100 Visionaries', progress: (c) => [Math.min(100, c.pop.visionaries), 100] },
  // The living sea
  { text: 'Plant 2 Kelp Forests to help the Ocean Health', progress: count('kelpForest', 2) },
  { text: 'Raise a Storm Wall before Storm Season', progress: count('stormWall', 1) },
  { text: 'Weather your first storm', progress: (c) => [Math.min(1, c.sea.stormsSeen), 1] },
  { text: 'Build a Reef Restorer', progress: count('reefRestorer', 1) },
  { text: 'Clean the Shallows with a Filtration Plant', progress: count('filtration', 1) },
  { text: 'Bring the Shallows to Ocean Health 80', progress: (c) => [c.built('filtration') ? Math.min(80, Math.floor(c.sea.health.shallows)) : 0, 80] },
  { text: 'Witness a Bloom', progress: (c) => [Math.min(1, c.sea.bloomsSeen), 1] },
  // Rivals
  { text: 'Win a platform auction against a rival', progress: (c) => [Math.min(1, c.diplo.auctionsWon), 1] },
  { text: 'Buy out a rival outpost: own all 5 of its shares', progress: (c) => [Math.min(1, c.diplo.takeovers), 1] },
];

export function goalState(world: World, economy: Economy, shipping: Shipping, sea: OceanSystem, diplomacy: Diplomacy) {
  const types = [...world.buildings.values()];
  const working = shipping.routes.filter((r) =>
    r.stops.filter((s) => shipping.dockOf(s.island)).length >= 2 && shipping.ships.some((s) => s.route === r.id));
  const ctx: Ctx = {
    ships: shipping.ships.length,
    sea,
    ember: (t) => types.filter((b) => b.type === t && world.map.regionOf(world.platformOf(b)) === 'ember' && economy.isConnected(b.uid)).length,
    workingRoutes: working.length,
    crossRoute: working.some((r) => new Set(r.stops.map((s) => world.map.regionOf(s.island))).size > 1),
    built: (t) => types.filter((b) => b.type === t).length,
    connected: (t) => types.filter((b) => b.type === t && economy.isConnected(b.uid)).length,
    pop: economy.population(),
    diplo: diplomacy.stats,
  };
  const items = GOALS.map((g) => {
    const [have, need] = g.progress(ctx);
    return { text: g.text, have, need, done: have >= need };
  });
  return { items, doneCount: items.filter((i) => i.done).length };
}
