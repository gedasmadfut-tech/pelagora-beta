import type { FactionId } from '../data/diplomacy';
import type { Region } from '../data/buildings';

/**
 * How rival collectives grow. Each rival has a `level`: the number of
 * buildings in its home town. Towns are built in a fixed order per faction,
 * so a town at level 30 is the level-29 town plus one building, and the same
 * level always looks the same (only the level needs saving).
 *
 * Tiers follow the level, like the player's: houses are drawn as the tier's
 * house type, and each tier's production comes after it is reached.
 */

export const RIVAL_TIERS = [
  { name: 'Settlers', house: 'housing', residents: 10, from: 0 },
  { name: 'Operators', house: 'housing2', residents: 16, from: 45 },
  { name: 'Specialists', house: 'housing3', residents: 24, from: 120 },
  { name: 'Visionaries', house: 'housing4', residents: 32, from: 250 },
] as const;

export const HOUSE_TYPES = new Set(['housing', 'housing2', 'housing3', 'housing4', 'reefHut', 'ventHouse']);

/** Buildings per game minute at an even pace. Rubber-banding speeds up rivals who fall behind. */
export const RIVAL_BUILD_RATE = 2.5;
/** How fast each faction builds, relative to the base rate. */
export const RIVAL_PACE: Record<FactionId, number> = { halvorsen: 1.12, choir: 0.92, harbors: 1.0 };

/** The Sector Charter: first collective with this many residents, of them CHARTER_VISIONARIES Visionaries, wins. */
export const CHARTER_POP = 3000;
/**
 * Visionary residents the Charter asks of the player. A rival's whole town turns
 * Visionary at once; the player has to build that tier up house by house, which
 * means Microchips, so Rare Earths from Ember Reach.
 */
export const CHARTER_VISIONARIES = 400;

export function tierOfLevel(level: number) {
  let t = 0;
  for (let i = 0; i < RIVAL_TIERS.length; i++) if (level >= RIVAL_TIERS[i].from) t = i;
  return t;
}

// Production each faction favours, per tier. Houses are added in between.
const PRODUCTION: Record<FactionId, string[][]> = {
  halvorsen: [
    ['desal', 'press', 'kelp', 'dredge', 'commons', 'teaDryer'],
    ['recycler', 'fishPen', 'fillet', 'fiberMill', 'tailor', 'medBay', 'solar', 'brewery', 'tidal'],
    ['silicaDredge', 'glassworks', 'moulding', 'bioReactor', 'filtration', 'solar'],
    ['waferPlant', 'chipFab', 'podAssembly', 'transitHub'],
  ],
  choir: [
    ['desal', 'kelp', 'press', 'teaDryer', 'commons', 'kelpForest'],
    ['fishPen', 'fillet', 'algaePond', 'fiberMill', 'tailor', 'medBay', 'reefRestorer', 'brewery', 'tidal'],
    ['bioReactor', 'filtration', 'moulding', 'silicaDredge', 'glassworks', 'reefRestorer'],
    ['podAssembly', 'waferPlant', 'chipFab', 'transitHub'],
  ],
  harbors: [
    ['desal', 'press', 'kelp', 'commons', 'teaDryer', 'dredge'],
    ['brewery', 'fishPen', 'fillet', 'fiberMill', 'tailor', 'recycler', 'medBay', 'solar', 'brewery'],
    ['glassworks', 'silicaDredge', 'moulding', 'bioReactor', 'filtration', 'solar'],
    ['chipFab', 'waferPlant', 'transitHub', 'podAssembly'],
  ],
};

const EMBER = ['reefHut', 'reefHut', 'coralGarden', 'reefHut', 'bakery', 'prayerSpire', 'reefHut', 'saltcanePlot', 'distillery', 'ventHouse', 'ventHouse', 'clinic', 'gelPond', 'ventHouse', 'suitWorks'];

const cache = new Map<string, string[]>();

/**
 * The order a faction builds its town in, starting with the Logistics Hub.
 * Houses appear as the generic 'housing' and are drawn as the current tier's house.
 */
export function buildOrder(faction: FactionId, region: Region): string[] {
  const key = `${faction}:${region}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const out: string[] = ['hub'];
  if (region === 'ember') {
    for (let i = 0; i < 60; i++) out.push(EMBER[i % EMBER.length]);
  } else {
    PRODUCTION[faction].forEach((prod, tier) => {
      const end = tier + 1 < RIVAL_TIERS.length ? RIVAL_TIERS[tier + 1].from : 360;
      let i = 0;
      while (out.length < end) {
        // About one house per production building, like a real supply chain
        // (it was three houses to two, which let rivals outgrow any real city).
        out.push(i % 2 === 1 ? prod[Math.floor(i / 2) % prod.length] : 'housing');
        i++;
      }
    });
  }
  cache.set(key, out);
  return out;
}
