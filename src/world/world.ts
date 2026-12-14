import * as THREE from 'three';
import { CELL, PLATFORM_TOP, REFUND_RATE, START_CREDITS, cellKey } from '../config';
import { BUILDING_BY_ID, ERAS, REGION_NAMES, WALKWAY_COST, regionsOf, type BuildingDef, type Era } from '../data/buildings';
import { GOODS, type Good } from '../data/goods';
import { stageAt, stagesOf, UPGRADE_COST } from '../data/levels';
import { animatedParts, createModel } from '../render/models';
import { buildWalkways } from '../models/walkways';
import type { GameMap } from './map';

export type Occupant = { kind: 'building'; uid: number } | { kind: 'walkway' };

export interface Placed {
  uid: number;
  type: string;
  x: number;
  z: number;
  rot: number;
  /** Upgrade stage, 1-based. Most buildings only have stage 1. */
  level: number;
  w: number;
  d: number;
  group: THREE.Group;
  anims: THREE.Object3D[];
}

export interface SaveData {
  version: 1;
  credits: number;
  buildings: { type: string; x: number; z: number; rot: number; level?: number }[];
  walkways: [number, number][];
}

const MAX_WALKWAYS = 6000;
const seedOf = (x: number, z: number) => x * 7919 + z * 104729;

/** Island storage and unlocks, provided by the economy. */
export interface Stores {
  amount(platform: string, g: Good): number;
  add(platform: string, g: Good, n: number): void;
  unlocked(era: Era): boolean;
  /** Why this building is still locked early on, or null. */
  lockedReason?(id: string): string | null;
}

const materialsOf = (def: BuildingDef) => Object.entries(def.materials ?? {}) as [Good, number][];

/** Footprint size after rotation (90° turns swap width and depth). */
export function footprint(def: BuildingDef, rot: number): [number, number] {
  return rot % 2 ? [def.size[1], def.size[0]] : [def.size[0], def.size[1]];
}

/** Everything placed on the map: buildings, walkways, and the credits balance. */
export class World {
  readonly root = new THREE.Group();
  readonly buildings = new Map<number, Placed>();
  private readonly occ = new Map<string, Occupant>();
  /** Cell keys ("x,z") that hold a walkway. Read-only outside World. */
  readonly walkways = new Set<string>();
  private nextUid = 1;
  credits = START_CREDITS;
  onChange: () => void = () => {};
  stores: Stores | null = null;
  /** Why the player may not build on a platform (unclaimed, a rival's), or null. */
  claim: ((platform: string) => string | null) | null = null;

  private walkGroup: THREE.Group | null = null;

  constructor(readonly map: GameMap) {}

  occupantAt(x: number, z: number) {
    return this.occ.get(cellKey(x, z));
  }

  /** Can this building go here? Returns a player-facing reason if not. */
  check(def: BuildingDef, x: number, z: number, rot: number): { ok: true } | { ok: false; reason: string } {
    const [w, d] = footprint(def, rot);
    let deposit = false;
    let edge = false;
    for (let i = x; i < x + w; i++) {
      for (let j = z; j < z + d; j++) {
        const t = this.map.tile(i, j);
        if (!t) return { ok: false, reason: 'Must be built on a platform' };
        if (this.occ.has(cellKey(i, j))) return { ok: false, reason: 'Space is occupied' };
        if (def.needsDeposit && t.deposit === def.needsDeposit) deposit = true;
        if (def.needsEdge && this.map.isEdge(i, j)) edge = true;
      }
    }
    const why = this.claim?.(this.map.tile(x, z)!.platform);
    if (why) return { ok: false, reason: why };
    const region = this.map.regionOf(this.map.tile(x, z)!.platform);
    const allowed = regionsOf(def);
    if (!allowed.includes(region)) return { ok: false, reason: `Can only be built in ${REGION_NAMES[allowed[0]]}` };
    if (def.needsFertility) {
      const isl = this.map.platform(this.map.tile(x, z)!.platform)!;
      if (!isl.fertility.includes(def.needsFertility)) return { ok: false, reason: `${isl.name} has no ${def.needsFertility}` };
    }
    if (def.needsDeposit && !deposit) return { ok: false, reason: `Needs ${depositName(def.needsDeposit)} under it` };
    if (def.needsEdge && !edge) return { ok: false, reason: 'Must touch open water' };
    if (this.stores && !this.stores.unlocked(def.era)) {
      return { ok: false, reason: def.era === 'reefborn' ? 'Ember Reach opens with your first Specialists' : `Unlocks with your first ${ERAS.find((e) => e.id === def.era)!.name}` };
    }
    const early = this.stores?.lockedReason?.(def.id);
    if (early) return { ok: false, reason: early };
    if (this.credits < def.cost) return { ok: false, reason: 'Not enough credits' };
    if (this.stores) {
      const island = this.map.tile(x, z)!.platform;
      for (const [g, n] of materialsOf(def)) {
        if (this.stores.amount(island, g) < n) return { ok: false, reason: `Needs ${n} ${GOODS[g].name} in this island's storage` };
      }
    }
    return { ok: true };
  }

  place(type: string, x: number, z: number, rot: number, free = false, level = 1): Placed | null {
    const def = BUILDING_BY_ID[type];
    if (!def) return null;
    if (free) {
      // Free placements (loading a save, the starting hub) keep buildings that met
      // older placement rules: only require free platform tiles.
      const [fw, fd] = footprint(def, rot);
      for (let i = x; i < x + fw; i++) {
        for (let j = z; j < z + fd; j++) if (!this.map.tile(i, j) || this.occ.has(cellKey(i, j))) return null;
      }
    } else if (!this.check(def, x, z, rot).ok) {
      return null;
    }

    const [w, d] = footprint(def, rot);
    const uid = this.nextUid++;
    level = Math.max(1, Math.min(stagesOf(type).length, level));
    const group = createModel(type, seedOf(x, z), level);
    group.rotation.y = rot * (Math.PI / 2);
    group.position.set((x + w / 2) * CELL, PLATFORM_TOP, (z + d / 2) * CELL);
    group.userData.uid = uid;
    this.root.add(group);

    const placed: Placed = { uid, type, x, z, rot, level, w, d, group, anims: animatedParts(group) };
    this.buildings.set(uid, placed);
    for (let i = x; i < x + w; i++) for (let j = z; j < z + d; j++) this.occ.set(cellKey(i, j), { kind: 'building', uid });
    if (!free) {
      this.credits -= def.cost;
      for (const [g, n] of materialsOf(def)) this.stores?.add(this.platformOf(placed), g, -n);
    }
    this.onChange();
    return placed;
  }

  /** Demolish whatever is on this cell. Returns what was removed. */
  demolishAt(x: number, z: number): 'building' | 'walkway' | null {
    const o = this.occupantAt(x, z);
    if (!o) return null;
    if (o.kind === 'walkway') {
      this.walkways.delete(cellKey(x, z));
      this.occ.delete(cellKey(x, z));
      this.credits += Math.floor(WALKWAY_COST * REFUND_RATE);
      this.rebuildWalkways();
      this.onChange();
      return 'walkway';
    }
    const b = this.buildings.get(o.uid)!;
    this.root.remove(b.group);
    this.buildings.delete(b.uid);
    for (let i = b.x; i < b.x + b.w; i++) for (let j = b.z; j < b.z + b.d; j++) this.occ.delete(cellKey(i, j));
    const def = BUILDING_BY_ID[b.type];
    this.credits += Math.floor(def.cost * REFUND_RATE);
    for (const [g, n] of materialsOf(def)) this.stores?.add(this.platformOf(b), g, Math.floor(n * REFUND_RATE));
    this.onChange();
    return 'building';
  }

  /** Can this building go up a stage? Returns a player-facing reason if not. */
  levelCheck(uid: number): { ok: boolean; reason: string; cost: number; effect: string } | null {
    const b = this.buildings.get(uid);
    if (!b) return null;
    const st = stagesOf(b.type);
    if (st.length < 2) return null;
    if (b.level >= st.length) return { ok: false, reason: 'Fully upgraded', cost: 0, effect: '' };
    const next = st[b.level];
    const cost = Math.round(BUILDING_BY_ID[b.type].cost * UPGRADE_COST[b.level]);
    const base = { cost, effect: next.effect };
    if (next.requires && this.stores && !this.stores.unlocked(next.requires as Era)) {
      return { ...base, ok: false, reason: `Needs your first ${ERAS.find((e) => e.id === next.requires)?.name ?? next.requires}` };
    }
    if (this.credits < cost) return { ...base, ok: false, reason: 'Not enough credits' };
    return { ...base, ok: true, reason: '' };
  }

  /** Raise a building one stage: new model, costs credits. */
  levelUp(uid: number) {
    const chk = this.levelCheck(uid);
    if (!chk?.ok) return false;
    const b = this.buildings.get(uid)!;
    this.credits -= chk.cost;
    b.level++;
    this.swapModel(b);
    this.onChange();
    return true;
  }

  /** What the current stage of a building gives. */
  stageOf(uid: number) {
    const b = this.buildings.get(uid);
    return b ? stageAt(b.type, b.level) : null;
  }

  private swapModel(b: Placed) {
    this.root.remove(b.group);
    const group = createModel(b.type, seedOf(b.x, b.z), b.level);
    group.rotation.y = b.rot * (Math.PI / 2);
    group.position.copy(b.group.position);
    group.userData.uid = b.uid;
    this.root.add(group);
    b.group = group;
    b.anims = animatedParts(group);
  }

  /** Swap a building for another type with the same footprint (house upgrades). */
  replaceType(uid: number, type: string) {
    const b = this.buildings.get(uid);
    if (!b) return;
    this.root.remove(b.group);
    b.level = 1;
    const group = createModel(type, seedOf(b.x, b.z));
    group.rotation.y = b.rot * (Math.PI / 2);
    group.position.copy(b.group.position);
    group.userData.uid = uid;
    this.root.add(group);
    b.type = type;
    b.group = group;
    b.anims = animatedParts(group);
    this.onChange();
  }

  /** The platform a building stands on. */
  platformOf(b: { x: number; z: number }) {
    return this.map.tile(b.x, b.z)!.platform;
  }

  canWalkway(x: number, z: number, ignoreClaim = false) {
    const t = this.map.tile(x, z);
    return !!t && !this.occ.has(cellKey(x, z)) && (ignoreClaim || !this.claim?.(t.platform));
  }

  /** Lay walkway on every free platform cell given. Returns how many were laid. */
  addWalkways(cells: [number, number][], free = false) {
    let n = 0;
    for (const [x, z] of cells) {
      if (!this.canWalkway(x, z, free) || this.walkways.size >= MAX_WALKWAYS) continue;
      if (!free && this.credits < WALKWAY_COST) break;
      this.walkways.add(cellKey(x, z));
      this.occ.set(cellKey(x, z), { kind: 'walkway' });
      if (!free) this.credits -= WALKWAY_COST;
      n++;
    }
    if (n) {
      this.rebuildWalkways();
      this.onChange();
    }
    return n;
  }

  private rebuildWalkways() {
    if (this.walkGroup) {
      this.root.remove(this.walkGroup);
      this.walkGroup.traverse((o) => { if (o instanceof THREE.InstancedMesh) o.dispose(); });
    }
    const cells = [...this.walkways].map((k) => k.split(',').map(Number) as [number, number]);
    this.walkGroup = buildWalkways(cells, CELL, PLATFORM_TOP);
    this.root.add(this.walkGroup);
  }

  serialize(): SaveData {
    return {
      version: 1,
      credits: this.credits,
      buildings: [...this.buildings.values()].map((b) => ({ type: b.type, x: b.x, z: b.z, rot: b.rot, ...(b.level > 1 ? { level: b.level } : {}) })),
      walkways: [...this.walkways].map((k) => k.split(',').map(Number) as [number, number]),
    };
  }

  load(data: SaveData) {
    for (const b of data.buildings) this.place(b.type, b.x, b.z, b.rot, true, b.level ?? 1);
    this.addWalkways(data.walkways, true);
    this.credits = data.credits;
    this.onChange();
  }
}

export function depositName(d: string) {
  return d === 'silica' ? 'a silica shoal' : 'ruin salvage';
}
