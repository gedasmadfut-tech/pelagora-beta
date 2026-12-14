import * as THREE from 'three';
import { CELL, PLATFORM_TOP } from '../config';
import { ECO } from '../data/economy';
import type { World } from '../world/world';

const MAX = 600;

/**
 * The pollution map: a disc on every building that moves Ocean Health, red for
 * polluters and green for cleaners, sized by how strongly. Toggle with O.
 */
export class EcoOverlay {
  readonly group = new THREE.Group();
  private readonly discs: THREE.InstancedMesh;
  private readonly rims: THREE.InstancedMesh;
  private key = '';
  visible = false;

  constructor(private readonly world: World, private readonly counts: (uid: number) => boolean) {
    const disc = new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2);
    const rim = new THREE.RingGeometry(0.9, 1, 48).rotateX(-Math.PI / 2);
    const mat = (opacity: number) => new THREE.MeshBasicMaterial({ transparent: true, opacity, depthWrite: false, depthTest: false, toneMapped: false });
    this.discs = new THREE.InstancedMesh(disc, mat(0.32), MAX);
    this.rims = new THREE.InstancedMesh(rim, mat(0.9), MAX);
    for (const m of [this.discs, this.rims]) {
      m.count = 0;
      m.frustumCulled = false;
      m.renderOrder = 6;
      this.group.add(m);
    }
    this.group.visible = false;
  }

  toggle(on = !this.visible) {
    this.visible = on;
    this.group.visible = on;
    this.key = '';
  }

  /** Rebuild when the city changes; cheap enough to check every HUD tick. */
  update() {
    if (!this.visible) return;
    const live = [...this.world.buildings.values()].filter((b) => ECO[b.type]);
    const key = live.map((b) => `${b.uid}${this.counts(b.uid) ? 1 : 0}`).join(',');
    if (key === this.key) return;
    this.key = key;
    const m = new THREE.Matrix4(), c = new THREE.Color();
    let n = 0;
    for (const b of live) {
      if (n >= MAX) break;
      const e = ECO[b.type];
      const active = this.counts(b.uid);
      const r = (Math.max(b.w, b.d) * 0.55 + Math.min(4, Math.abs(e)) * 0.45) * CELL;
      m.makeScale(r, 1, r).setPosition((b.x + b.w / 2) * CELL, PLATFORM_TOP + 0.25, (b.z + b.d / 2) * CELL);
      c.set(!active ? 0x8a9aa0 : e < 0 ? 0xff4a3a : 0x3fe08a);
      for (const mesh of [this.discs, this.rims]) {
        mesh.setMatrixAt(n, m);
        mesh.setColorAt(n, c);
      }
      n++;
    }
    for (const mesh of [this.discs, this.rims]) {
      mesh.count = n;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }
}
