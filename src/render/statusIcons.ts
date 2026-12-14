import * as THREE from 'three';
import { CELL, PLATFORM_TOP } from '../config';
import type { World } from '../world/world';

export type AlertKind = 'warn' | 'input' | 'full' | 'storm' | 'power';

const STYLE: Record<AlertKind, { color: string; glyph: string }> = {
  warn: { color: '#ff5a5a', glyph: '!' },
  input: { color: '#ffb04a', glyph: '?' },
  full: { color: '#5fb8ff', glyph: '■' },
  storm: { color: '#b9a3ff', glyph: '⚡' },
  power: { color: '#ffd84a', glyph: '⚡' },
};

function makeTexture(kind: AlertKind) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  g.fillStyle = 'rgba(6,20,28,0.85)';
  g.beginPath();
  g.arc(32, 32, 28, 0, Math.PI * 2);
  g.fill();
  g.lineWidth = 5;
  g.strokeStyle = STYLE[kind].color;
  g.stroke();
  g.fillStyle = STYLE[kind].color;
  g.font = `bold ${kind === 'full' ? 22 : 36}px Segoe UI, sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(STYLE[kind].glyph, 32, 34);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Small floating badges above buildings that have a problem. */
export class StatusIcons {
  readonly group = new THREE.Group();
  private readonly mats: Record<AlertKind, THREE.SpriteMaterial>;
  private readonly sprites = new Map<number, THREE.Sprite>();

  constructor(private readonly world: World) {
    this.mats = {
      warn: new THREE.SpriteMaterial({ map: makeTexture('warn'), depthTest: false }),
      input: new THREE.SpriteMaterial({ map: makeTexture('input'), depthTest: false }),
      full: new THREE.SpriteMaterial({ map: makeTexture('full'), depthTest: false }),
      storm: new THREE.SpriteMaterial({ map: makeTexture('storm'), depthTest: false }),
      power: new THREE.SpriteMaterial({ map: makeTexture('power'), depthTest: false }),
    };
  }

  update(alerts: { uid: number; kind: AlertKind }[], time: number, zoom01: number) {
    const seen = new Set<number>();
    const size = 1.0 + zoom01 * 1.4;
    for (const a of alerts) {
      const b = this.world.buildings.get(a.uid);
      if (!b) continue;
      // Zoomed out, only real problems show; minor ones wait until you look closer.
      if (zoom01 > 0.5 && (a.kind === 'input' || a.kind === 'full')) continue;
      seen.add(a.uid);
      let s = this.sprites.get(a.uid);
      if (!s) {
        s = new THREE.Sprite(this.mats[a.kind]);
        s.renderOrder = 10;
        this.sprites.set(a.uid, s);
        this.group.add(s);
      }
      s.material = this.mats[a.kind];
      s.scale.setScalar(size);
      s.position.set((b.x + b.w / 2) * CELL, PLATFORM_TOP + 5 + Math.sin(time * 2 + a.uid) * 0.15, (b.z + b.d / 2) * CELL);
    }
    for (const [uid, s] of this.sprites) {
      if (!seen.has(uid)) {
        this.group.remove(s);
        this.sprites.delete(uid);
      }
    }
  }
}
