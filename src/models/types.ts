import type * as THREE from 'three';
import type { Kit } from './kit';

/** A building's model: one builder for all levels, plus what each level adds. */
export interface ModelDef {
  /** What the building looks like at levels 1, 2 and 3. */
  notes: [string, string, string];
  /** Build the model for level 1 to 3. `acc` is the building's accent colour. */
  build(k: Kit, level: number, acc: THREE.MeshStandardMaterial): void;
}
