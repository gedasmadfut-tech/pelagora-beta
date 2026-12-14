import { BUILDING_BY_ID } from './buildings';

/**
 * Building upgrade balance.
 *
 * Rules
 * - Housing never upgrades: the housing tiers themselves are the progression.
 * - Most buildings have one level. Only buildings that are a real bottleneck
 *   (logistics, water, power, health, transport) can upgrade, so an upgrade is
 *   a decision, not a chore repeated on every plot.
 * - Each upgrade costs `UPGRADE_COST[n]` x the building's own build cost and
 *   needs the resident tier in `requires` to be unlocked.
 * - Looks follow tech: every building is drawn at its era's look, and an
 *   upgrade always steps to a newer, more high-tech look.
 *
 * `look` is the model detail level (1 rustic/early, 2 industrial, 3 high-tech).
 */
export interface Stage {
  look: 1 | 2 | 3;
  /** What the upgrade gives in play (empty for the base stage). */
  effect: string;
  /** Resident tier that must be unlocked to reach this stage. */
  requires?: string;
  /** Production speed multiplier. */
  output?: number;
  /** Service or power radius multiplier. */
  radius?: number;
  /** Island storage added (on top of the hub's base capacity). */
  storage?: number;
  /** Extra drones on a hub. */
  drones?: number;
}

/** Cost multiplier of the build cost for reaching stage 2 and stage 3. */
export const UPGRADE_COST = [0, 0.75, 1.5];

/** The look a one-level building is drawn at, by era. */
export const ERA_LOOK: Record<string, 1 | 2 | 3> = {
  settlers: 1, operators: 2, specialists: 3, visionaries: 3, reefborn: 1, ventkeepers: 2,
};

const UPGRADES: Record<string, Stage[]> = {
  hub: [
    { look: 1, effect: '' },
    { look: 2, effect: '+25 storage, +1 drone', requires: 'operators', storage: 25, drones: 1 },
    { look: 3, effect: '+50 storage, +2 drones', requires: 'specialists', storage: 50, drones: 2 },
  ],
  pier: [
    { look: 1, effect: '' },
    { look: 3, effect: '+40 island storage', requires: 'operators', storage: 40 },
  ],
  desal: [
    { look: 1, effect: '' },
    { look: 3, effect: '+60% water output', requires: 'operators', output: 1.6 },
  ],
  fillet: [
    { look: 2, effect: '' },
    { look: 3, effect: '+50% output', requires: 'specialists', output: 1.5 },
  ],
  recycler: [
    { look: 2, effect: '' },
    { look: 3, effect: '+50% output', requires: 'specialists', output: 1.5 },
  ],
  medBay: [
    { look: 2, effect: '' },
    { look: 3, effect: '+50% coverage radius', requires: 'specialists', radius: 1.5 },
  ],
  solar: [
    { look: 2, effect: '' },
    { look: 3, effect: '+50% power radius', requires: 'specialists', radius: 1.5 },
  ],
  tidal: [
    { look: 2, effect: '' },
    { look: 3, effect: '+40% power radius', requires: 'specialists', radius: 1.4 },
  ],
  glassworks: [
    { look: 2, effect: '' },
    { look: 3, effect: '+50% output', requires: 'visionaries', output: 1.5 },
  ],
  filtration: [
    { look: 2, effect: '' },
    { look: 3, effect: '+50% output', requires: 'visionaries', output: 1.5 },
  ],
  chipFab: [
    { look: 2, effect: '' },
    { look: 3, effect: '+50% output', requires: 'visionaries', output: 1.5 },
  ],
  transitHub: [
    { look: 1, effect: '' },
    { look: 2, effect: '+30% coverage radius', requires: 'visionaries', radius: 1.3 },
    { look: 3, effect: '+60% coverage radius', requires: 'visionaries', radius: 1.6 },
  ],
  prayerSpire: [
    { look: 1, effect: '' },
    { look: 3, effect: '+50% coverage radius', requires: 'ventkeepers', radius: 1.5 },
  ],
  clinic: [
    { look: 1, effect: '' },
    { look: 3, effect: '+50% coverage radius', requires: 'ventkeepers', radius: 1.5 },
  ],
  ventTap: [
    { look: 1, effect: '' },
    { look: 2, effect: '+25% power radius', requires: 'ventkeepers', radius: 1.25 },
    { look: 3, effect: '+50% power radius', requires: 'ventkeepers', radius: 1.5 },
  ],
};

/** The stages a building can reach, in order. One-level buildings have one. */
export function stagesOf(id: string): Stage[] {
  const up = UPGRADES[id];
  if (up) return up;
  const era = BUILDING_BY_ID[id]?.era ?? 'settlers';
  return [{ look: ERA_LOOK[era] ?? 1, effect: '' }];
}

export const UPGRADABLE = Object.keys(UPGRADES);

/** The stage a building is at (level is 1-based and clamped). */
export function stageAt(id: string, level = 1): Stage {
  const st = stagesOf(id);
  return st[Math.max(1, Math.min(st.length, level)) - 1];
}
