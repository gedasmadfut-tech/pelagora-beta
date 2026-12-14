import * as THREE from 'three';
import { BUILDING_BY_ID } from '../data/buildings';
import { Kit, accent, finish, rng } from './kit';
import { HOUSING } from './housing';
import { SETTLERS } from './settlers';
import { OPERATORS } from './operators';
import { SPECIALISTS } from './specialists';
import { EMBER } from './ember';
import { SHALLOWS_V2 } from './v2shallows';
import { EMBER_V2 } from './v2ember';
import { detailPass } from './detail';
import APPROVALS from '../data/approvals.json';
import type { ModelDef } from './types';
import { stagesOf, type Stage } from '../data/levels';

export { animate, animatedParts, setBuildingGlow, allBuildingMaterials } from './kit';

/** Every building's model, by building id. */
export const MODELS: Record<string, ModelDef> = { ...SETTLERS, ...HOUSING, ...OPERATORS, ...SPECIALISTS, ...EMBER };

/** The redesigned "pelagic future" models, used once approved on the review page. */
export const MODELS_V2: Record<string, ModelDef> = { ...SHALLOWS_V2, ...EMBER_V2 };

/** Review decisions: 'yes' uses the new model or icon, 'no' keeps the old one. */
export const approvals = APPROVALS as { buildings: Record<string, 'yes' | 'no'>; icons: Record<string, string> };

export type Style = 'old' | 'new' | 'auto';
const pick = (type: string, style: Style) =>
  style === 'new' || (style === 'auto' && approvals.buildings[type] === 'yes') ? MODELS_V2[type] ?? MODELS[type] : MODELS[type];

export const MAX_LEVEL = 3;

export interface StageInfo extends Stage {
  /** What this stage looks like (the base) or adds (an upgrade). */
  note: string;
}

/** A building's upgrade stages, with what each one looks like. */
export function stages(type: string): StageInfo[] {
  const notes = pick(type, 'auto')?.notes ?? ['', '', ''];
  let prev = 0;
  return stagesOf(type).map((s) => {
    const note = notes.slice(prev, s.look).filter(Boolean).join('. ');
    prev = s.look;
    return { ...s, note };
  });
}

/**
 * Build a building at an upgrade stage (1 up to its stage count; most
 * buildings have just one). The stage picks the model's look. `seed` keeps per-plot
 * variation (house paint, plant placement) stable for a given tile.
 */
export function createBuilding(type: string, seed = 1, level = 1, style: Style = 'auto'): THREE.Group {
  const g = new THREE.Group();
  const def = pick(type, style);
  if (!def) throw new Error(`No model for ${type}`);
  const k = new Kit(g, rng(seed * 31 + 7));
  const st = stagesOf(type);
  const look = st[Math.max(0, Math.min(st.length, level) - 1)].look;
  const acc = accent(BUILDING_BY_ID[type]?.accent ?? '#c9a25a', 0.55);
  def.build(k, look, acc);
  if (def !== MODELS[type]) detailPass(k, acc);
  g.name = `${type}:${level}${def === MODELS[type] ? '' : ':v2'}`;
  liftCoplanar(g);
  return finish(g);
}

/**
 * Where two parts of different materials share a top surface (a pool's
 * water level with its rim, a roof panel with its roof), they flicker as the
 * GPU can't tell which is in front. Lift the smaller one by a centimetre.
 */
function liftCoplanar(g: THREE.Group) {
  for (let pass = 0; pass < 3; pass++) if (!liftOnce(g)) break;
}

function liftOnce(g: THREE.Group) {
  g.updateMatrixWorld(true);
  const parts: { m: THREE.Mesh; b: THREE.Box3; area: number }[] = [];
  g.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || (m as unknown as THREE.InstancedMesh).isInstancedMesh) return;
    const b = new THREE.Box3().setFromObject(m);
    parts.push({ m, b, area: (b.max.x - b.min.x) * (b.max.z - b.min.z) });
  });
  const lifted = new Set<THREE.Mesh>();
  for (let i = 0; i < parts.length; i++) {
    for (let j = i + 1; j < parts.length; j++) {
      const a = parts[i], c = parts[j];
      if (a.m.material === c.m.material || Math.abs(a.b.max.y - c.b.max.y) > 0.002) continue;
      const ox = Math.min(a.b.max.x, c.b.max.x) - Math.max(a.b.min.x, c.b.min.x);
      const oz = Math.min(a.b.max.z, c.b.max.z) - Math.max(a.b.min.z, c.b.min.z);
      if (ox <= 0.02 || oz <= 0.02) continue;
      const small = a.area <= c.area ? a.m : c.m;
      if (lifted.has(small)) continue;
      lifted.add(small);
      const sy = small.parent ? small.parent.getWorldScale(new THREE.Vector3()).y : 1;
      small.position.y += 0.012 / (sy || 1);
    }
  }
  return lifted.size > 0;
}
