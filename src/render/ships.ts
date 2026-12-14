import * as THREE from 'three';
import { GOODS } from '../data/goods';
import type { Cargo } from '../sim/shipping';

/** What the renderer needs from a ship: yours or a rival's. */
interface ShipLike {
  id: number;
  x: number;
  z: number;
  path: [number, number][];
  state: string;
  cargo: (Cargo | null)[];
  /** A rival's banner colour. */
  color?: string;
}
import { createModel } from './models';
import { vnoise } from '../world/terrain';

const EMPTY = new THREE.Color(0x3a4650);

/** A soft foam texture drawn once: speckled white, fading along its length and to the edges. */
function foamTexture(w: number, h: number, shape: (u: number, v: number) => number) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(w, h);
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const a = shape(x / (w - 1), y / (h - 1)) * (0.55 + 0.45 * rnd());
    const i = (y * w + x) * 4;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = 255;
    img.data[i + 3] = Math.max(0, Math.min(255, a * 255));
  }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

interface View { g: THREE.Group; bays: THREE.Mesh[]; heading: number; wake: THREE.Mesh; hq?: THREE.Group; radar?: THREE.Object3D; hqWake?: THREE.Mesh[] }

/** Draws freighters: hull, bobbing on the swell, with container bays tinted by cargo. */
export class ShipRenderer {
  readonly group = new THREE.Group();
  private readonly views = new Map<number, View>();
  /** High graphics: extra hull detail, navigation lights, a rotating radar, bow spray and a long foam wake. */
  private hq = false;
  private hqParts?: ReturnType<ShipRenderer['makeHqParts']>;
  private readonly bayGeo = new THREE.BoxGeometry(1.8, 0.9, 1.6);
  private readonly wakeGeo = new THREE.PlaneGeometry(1.6, 6).rotateX(-Math.PI / 2).translate(0, 0, -6);
  private readonly mastGeo = new THREE.CylinderGeometry(0.06, 0.08, 3.4, 6);
  private readonly mastMat = new THREE.MeshStandardMaterial({ color: 0x2b3238, roughness: 0.8 });
  private readonly flagGeo = new THREE.PlaneGeometry(1.4, 0.9).rotateY(Math.PI / 2);
  private readonly wakeMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.18, depthWrite: false });

  update(ships: ShipLike[], t: number, dt: number) {
    const alive = new Set(ships.map((s) => s.id));
    for (const [id, v] of this.views) if (!alive.has(id)) { this.group.remove(v.g); this.views.delete(id); }
    for (const s of ships) {
      let v = this.views.get(s.id);
      if (!v) {
        const g = createModel('ship', s.id);
        const bays = [0, 1, 2].map((i) => {
          const m = new THREE.Mesh(this.bayGeo, new THREE.MeshStandardMaterial({ roughness: 0.6, color: EMPTY }));
          m.position.set(0, 0.83, -1.4 + i * 1.8);
          m.castShadow = true;
          g.add(m);
          return m;
        });
        const wake = new THREE.Mesh(this.wakeGeo, this.wakeMat);
        wake.position.y = 0.6;
        g.add(wake);
        if (s.color) {
          // A rival: a mast with their banner, so you can tell whose ship it is.
          const mast = new THREE.Mesh(this.mastGeo, this.mastMat);
          mast.position.set(0, 2.6, 1.6);
          const flag = new THREE.Mesh(this.flagGeo, new THREE.MeshStandardMaterial({ color: s.color, roughness: 0.7, side: THREE.DoubleSide }));
          flag.position.set(0, 3.8, 1.0);
          g.add(mast, flag);
        }
        this.group.add(g);
        v = { g, bays, heading: 0, wake };
        this.views.set(s.id, v);
      }
      v.g.visible = true;
      // Turn smoothly toward the direction of travel.
      const next = s.path[0];
      if (next && (s.state === 'sailing' || s.state === 'crossing')) {
        const want = Math.atan2(next[0] - s.x, next[1] - s.z);
        let d = want - v.heading;
        d = Math.atan2(Math.sin(d), Math.cos(d));
        v.heading += d * Math.min(1, dt * 3);
      }
      const moving = s.state === 'sailing' || s.state === 'crossing';
      v.wake.visible = moving && !this.hq;
      if (this.hq) {
        if (!v.hq) this.addHq(v);
        v.hq!.visible = true;
        if (v.radar) v.radar.rotation.y = t * 1.6 + s.id;
        for (const m of v.hqWake!) {
          m.visible = moving;
          (m.material as THREE.MeshBasicMaterial).opacity = 0.7 + Math.sin(t * 2.1 + s.id + m.id) * 0.1;
        }
      } else if (v.hq) v.hq.visible = false;
      v.g.position.set(s.x, 0.15 + Math.sin(t * 1.3 + s.id) * 0.12, s.z);
      v.g.rotation.set(Math.sin(t * 0.9 + s.id) * 0.03, v.heading, Math.sin(t * 1.1 + s.id * 2) * 0.04);
      s.cargo.forEach((c, i) => {
        const m = v!.bays[i];
        if (!m) return;
        m.visible = !!c;
        if (c) (m.material as THREE.MeshStandardMaterial).color.set(GOODS[c.good].color);
      });
    }
  }

  setQuality(q: 'high' | 'balanced' | 'low') {
    this.hq = q === 'high';
    if (!this.hq) for (const v of this.views.values()) { if (v.hq) v.hq.visible = false; }
  }

  private makeHqParts() {
    const wakeTex = foamTexture(96, 384, (u, v) => {
      // u across the wake, v along it (0 at the stern): a V that widens, frays and dissolves.
      const n = vnoise(u * 7, v * 22, 3), n2 = vnoise(u * 19, v * 47, 8);
      const half = 0.16 + v * 0.3 + (n - 0.5) * 0.05;
      const edge = Math.abs(u - 0.5);
      const arms = Math.max(0, 1 - Math.abs(edge - half * 0.85) / (0.05 + v * 0.08)) * 0.85;
      const churn = Math.max(0, 1 - edge / (0.1 + v * 0.18)) * 0.75;
      // The end breaks up into patches instead of stopping in a line.
      const fade = Math.min(1, Math.max(0, (1 - v) * 1.7 - 0.25 + (n - 0.5) * 0.9));
      const sides = Math.min(1, Math.max(0, (0.5 - edge) / 0.08));
      return (arms + churn) * fade * fade * sides * (0.5 + n2 * 0.7);
    });
    // The canvas's first row is the stern end.
    wakeTex.flipY = false;
    const bowTex = foamTexture(64, 64, (u, v) => {
      const d = Math.hypot(u - 0.5, (v - 0.35) * 1.4);
      return Math.max(0, 1 - d / 0.5) * (0.6 + 0.4 * Math.max(0, 1 - Math.abs(Math.abs(u - 0.5) - v * 0.45) / 0.15));
    });
    const foam = (map: THREE.Texture) => new THREE.MeshBasicMaterial({ map, transparent: true, opacity: 0.45, depthWrite: false, color: 0xe8f4f4 });
    return {
      wakeGeo: new THREE.PlaneGeometry(6, 30).rotateX(-Math.PI / 2).translate(0, 0, -18.5),
      bowGeo: new THREE.PlaneGeometry(4.2, 3.2).rotateX(-Math.PI / 2).rotateY(Math.PI).translate(0, 0, 4.6),
      wakeTex, bowTex, foam,
      rail: new THREE.MeshStandardMaterial({ color: 0xd8d4c8, roughness: 0.5, metalness: 0.3 }),
      steel: new THREE.MeshStandardMaterial({ color: 0x48525a, roughness: 0.45, metalness: 0.6 }),
      boot: new THREE.MeshStandardMaterial({ color: 0x8c2a22, roughness: 0.7 }),
      boat: new THREE.MeshStandardMaterial({ color: 0xf08a24, roughness: 0.55 }),
      red: new THREE.MeshStandardMaterial({ color: 0xff3020, emissive: 0xff2010, emissiveIntensity: 2.2 }),
      green: new THREE.MeshStandardMaterial({ color: 0x30ff60, emissive: 0x10ff40, emissiveIntensity: 2.2 }),
      railGeo: new THREE.BoxGeometry(0.05, 0.05, 6.4),
      postGeo: new THREE.BoxGeometry(0.05, 0.35, 0.05),
      bootGeo: new THREE.BoxGeometry(2.26, 0.22, 8.06),
      lightGeo: new THREE.SphereGeometry(0.09, 8, 6),
      boatGeo: new THREE.CapsuleGeometry(0.22, 0.8, 3, 8).rotateX(Math.PI / 2),
      mastGeo: new THREE.CylinderGeometry(0.05, 0.06, 1.2, 6),
      dishGeo: new THREE.BoxGeometry(1.0, 0.08, 0.16),
      funnelGeo: new THREE.CylinderGeometry(0.28, 0.34, 1.1, 10),
    };
  }

  /** Builds a ship's High-quality extras the first time they are needed. */
  private addHq(v: View) {
    const P = (this.hqParts ??= this.makeHqParts());
    const hq = new THREE.Group();
    const mesh = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      hq.add(m);
      return m;
    };
    // Red boot-top just above the waterline, and deck rails along both sides.
    mesh(P.bootGeo, P.boot, 0, -0.08, 0);
    for (const side of [-1, 1]) {
      mesh(P.railGeo, P.rail, side * 1.05, 0.62, 0.9);
      for (let i = 0; i < 7; i++) mesh(P.postGeo, P.rail, side * 1.05, 0.45, -2.2 + i * 1.03);
      // Lifeboats hung on the bridge sides.
      mesh(P.boatGeo, P.boat, side * 1.16, 0.95, -3.0);
    }
    // Navigation lights: red to port, green to starboard.
    mesh(P.lightGeo, P.red, -1.05, 1.32, -2.5);
    mesh(P.lightGeo, P.green, 1.05, 1.32, -2.5);
    // Funnel and a radar mast whose bar turns.
    mesh(P.funnelGeo, P.steel, -0.45, 1.75, -3.55);
    mesh(P.mastGeo, P.steel, 0, 2.3, -2.75);
    const radar = mesh(P.dishGeo, P.rail, 0, 2.92, -2.75);
    for (const m of hq.children) m.castShadow = true;
    // Foam: spray at the bow and a long, drifting wake behind the stern.
    const wake = new THREE.Mesh(P.wakeGeo, P.foam(P.wakeTex));
    wake.position.y = 0.42;
    wake.renderOrder = 1;
    const bow = new THREE.Mesh(P.bowGeo, P.foam(P.bowTex));
    bow.position.y = 0.44;
    bow.renderOrder = 1;
    hq.add(wake, bow);
    v.g.add(hq);
    v.hq = hq;
    v.radar = radar;
    v.hqWake = [wake, bow];
  }
}
