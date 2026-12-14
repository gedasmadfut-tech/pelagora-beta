import * as THREE from 'three';
import { CELL, PLATFORM_TOP } from '../config';
import { BUILDING_BY_ID } from '../data/buildings';
import { FACTIONS, type FactionId } from '../data/diplomacy';
import type { TownPlan } from '../sim/diplomacy';
import { bake, unbake, type Baked } from './baker';
import { MAT } from './materials';
import { animate, animatedParts, createModel } from './models';

interface Town {
  key: string;
  group: THREE.Group;
  faction: FactionId;
  /** One model per planned building, in plan order. */
  models: { type: string; x: number; z: number; obj: THREE.Group; anims: THREE.Object3D[] }[];
  walk: THREE.Group;
  walkCount: number;
  walkCells: [number, number][];
  flag: THREE.Mesh | null;
  /** Merged meshes per chunk of CHUNK buildings; null while the chunk is live models. */
  chunks: (Baked | null)[];
  /** performance.now() of the last change, so a part-filled last chunk bakes once growth pauses. */
  changedAt: number;
}

/**
 * Rival towns are static scenery with hundreds of buildings, so finished
 * chunks of this many buildings are merged into one mesh per material. That
 * turns thousands of draw calls into a few dozen per town.
 */
const CHUNK = 20;

export class RivalRenderer {
  readonly group = new THREE.Group();
  private readonly towns = new Map<string, Town>();
  private readonly slab = new THREE.BoxGeometry(CELL * 0.96, 0.1, CELL * 0.96);
  private readonly dot = new THREE.CylinderGeometry(0.09, 0.09, 0.04, 8);
  private readonly lights = new Map<FactionId, THREE.MeshStandardMaterial>();
  private readonly cloth = new Map<FactionId, THREE.MeshStandardMaterial>();

  private light(f: FactionId) {
    let m = this.lights.get(f);
    if (!m) {
      const c = new THREE.Color(FACTIONS[f].color);
      m = new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 1.4, roughness: 0.4 });
      this.lights.set(f, m);
    }
    return m;
  }

  private banner(f: FactionId) {
    let m = this.cloth.get(f);
    if (!m) {
      const c = new THREE.Color(FACTIONS[f].color);
      m = new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.25, roughness: 0.7, side: THREE.DoubleSide });
      this.cloth.set(f, m);
    }
    return m;
  }

  /**
   * Show exactly these towns. Towns that grew only get their new or upgraded
   * buildings added, so growth never rebuilds a whole town.
   */
  sync(list: { platform: string; faction: FactionId; plan: TownPlan }[]) {
    const keep = new Set<string>();
    for (const t of list) {
      const key = `${t.platform}:${t.faction}`;
      keep.add(key);
      let town = this.towns.get(key);
      if (!town) {
        const group = new THREE.Group();
        group.name = `rival:${key}`;
        const walk = new THREE.Group();
        group.add(walk);
        town = { key, group, faction: t.faction, models: [], walk, walkCount: -1, walkCells: [], flag: null, chunks: [], changedAt: 0 };
        this.group.add(group);
        this.towns.set(key, town);
      }
      this.update1(town, t.plan);
    }
    for (const [key, town] of this.towns) {
      if (keep.has(key)) continue;
      this.group.remove(town.group);
      this.towns.delete(key);
    }
  }

  private update1(town: Town, plan: TownPlan) {
    plan.buildings.forEach((b, i) => {
      const cur = town.models[i];
      if (cur && cur.type === b.type && cur.x === b.x && cur.z === b.z) return;
      this.unbake(town, Math.floor(i / CHUNK));
      town.changedAt = performance.now();
      if (cur) town.group.remove(cur.obj);
      const def = BUILDING_BY_ID[b.type];
      const [w, d] = b.rot % 2 ? [def.size[1], def.size[0]] : def.size;
      const m = createModel(b.type, b.x * 7919 + b.z * 104729);
      m.rotation.y = b.rot * (Math.PI / 2);
      m.position.set((b.x + w / 2) * CELL, PLATFORM_TOP, (b.z + d / 2) * CELL);
      town.group.add(m);
      town.models[i] = { type: b.type, x: b.x, z: b.z, obj: m, anims: animatedParts(m) };
      if (b.type === 'hub' && !town.flag) town.flag = this.banner1(town, b.x, b.z);
    });
    for (let i = plan.buildings.length; i < town.models.length; i++) {
      this.unbake(town, Math.floor(i / CHUNK));
      town.group.remove(town.models[i].obj);
    }
    town.models.length = plan.buildings.length;

    town.walkCells = plan.walkways;
    const n = plan.walkways.length;
    if (n !== town.walkCount) {
      town.walkCount = n;
      town.walk.clear();
      if (n) {
        const slabs = new THREE.InstancedMesh(this.slab, MAT.slate, n);
        const dots = new THREE.InstancedMesh(this.dot, this.light(town.faction), n);
        slabs.receiveShadow = true;
        const mx = new THREE.Matrix4();
        plan.walkways.forEach(([x, z], i) => {
          mx.makeTranslation((x + 0.5) * CELL, PLATFORM_TOP + 0.05, (z + 0.5) * CELL);
          slabs.setMatrixAt(i, mx);
          mx.makeTranslation((x + 0.5) * CELL, PLATFORM_TOP + 0.12, (z + 0.5) * CELL);
          dots.setMatrixAt(i, mx);
        });
        town.walk.add(slabs, dots);
      }
    }
  }

  /** A tall banner beside the hub, so you can tell whose town it is from afar. */
  private banner1(town: Town, bx: number, bz: number) {
    const f = town.faction;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.15, 12, 8), MAT.alloy);
    pole.position.set(bx * CELL - 0.4, PLATFORM_TOP + 6, bz * CELL - 0.4);
    pole.castShadow = true;
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 2.2, 8, 1), this.banner(f));
    flag.geometry.translate(1.8, 0, 0);
    flag.position.set(bx * CELL - 0.4, PLATFORM_TOP + 10.7, bz * CELL - 0.4);
    flag.castShadow = true;
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 8), this.light(f));
    cap.position.set(bx * CELL - 0.4, PLATFORM_TOP + 12.1, bz * CELL - 0.4);
    town.group.add(pole, flag, cap);
    return flag;
  }

  /** Put a chunk back to live models (one of its buildings changed). */
  private unbake(town: Town, c: number) {
    const baked = town.chunks[c];
    if (!baked) return;
    unbake(baked);
    town.chunks[c] = null;
  }

  /**
   * Merge one full chunk into a few draw calls. Rival towns are scenery, so
   * their animated parts are frozen into the merge too.
   */
  private bake(town: Town, c: number) {
    const models = town.models.slice(c * CHUNK, (c + 1) * CHUNK);
    town.chunks[c] = bake(models.map((m) => m.obj), town.group);
  }

  /** Cells covered by rival buildings and walkways, so trees can be cleared there. */
  occupied() {
    const cells = new Set<string>();
    for (const t of this.towns.values()) {
      for (const m of t.models) {
        const def = BUILDING_BY_ID[m.type];
        for (let i = 0; i < def.size[0]; i++) for (let j = 0; j < def.size[1]; j++) cells.add(`${m.x + i},${m.z + j}`);
      }
      for (const [x, z] of t.walkCells) cells.add(`${x},${z}`);
    }
    return cells;
  }

  update(time: number, dt: number) {
    // Bake at most one finished chunk a frame, so growth never stutters.
    let baked = false;
    for (const t of this.towns.values()) {
      const settled = performance.now() - t.changedAt > 4000;
      for (let c = 0; !baked && c * CHUNK < t.models.length; c++) {
        if ((c + 1) * CHUNK > t.models.length && !settled) continue;
        if (t.chunks[c] || t.models.slice(c * CHUNK, (c + 1) * CHUNK).some((m) => !m)) continue;
        this.bake(t, c);
        baked = true;
      }
    }
    for (const t of this.towns.values()) {
      t.models.forEach((m, i) => { if (m && !t.chunks[Math.floor(i / CHUNK)]) animate(m.anims, time, dt); });
      if (!t.flag) continue;
      // The banner ripples in the wind.
      const pos = t.flag.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        pos.setZ(i, Math.sin(time * 3 + x * 1.6) * 0.18 * (x / 3.6));
      }
      pos.needsUpdate = true;
    }
  }
}
