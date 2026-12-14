import * as THREE from 'three';
import { PLATFORM_TOP } from '../config';
import { FACTIONS } from '../data/diplomacy';
import type { Owner } from '../sim/diplomacy';
import type { GameMap } from '../world/map';
import type { Terrain } from '../world/terrain';

type OwnerOf = (platform: string) => Owner | null;

const PLAYER_COLOR = '#D8B46A';
const ownerColor = (o: Owner | null) => (o === 'player' ? PLAYER_COLOR : o ? FACTIONS[o].color : null);
const ownerName = (o: Owner | null) => (o === 'player' ? 'Your island' : o ? FACTIONS[o].name : 'Unclaimed');

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = '') => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
};

/**
 * Name plates floating over every island when zoomed out, coloured by owner,
 * so rival collectives' islands are easy to spot. Click one to fly there.
 */
export class IslandLabels {
  private readonly items: { id: string; pos: THREE.Vector3; btn: HTMLButtonElement; dot: HTMLElement; own: HTMLElement; owner: Owner | null | undefined }[] = [];
  private readonly v = new THREE.Vector3();

  constructor(root: HTMLElement, map: GameMap, onClick: (platform: string) => void) {
    const layer = el('div', 'isle-labels');
    root.prepend(layer);
    for (const p of map.platforms) {
      const btn = el('button', 'isle-label');
      btn.type = 'button';
      const dot = el('span', 'isle-label-dot');
      const text = el('span', 'isle-label-text');
      const own = el('span', 'isle-label-own');
      text.append(el('span', 'isle-label-name', p.name), own);
      btn.append(dot, text);
      btn.addEventListener('click', () => onClick(p.id));
      layer.append(btn);
      this.items.push({ id: p.id, pos: new THREE.Vector3(p.center[0], PLATFORM_TOP + 6, p.center[1]), btn, dot, own, owner: undefined });
    }
  }

  update(camera: THREE.Camera, zoom01: number, ownerOf: OwnerOf, w: number, h: number) {
    // Fade in as the camera pulls back; close up the islands speak for themselves.
    const alpha = Math.min(1, Math.max(0, (zoom01 - 0.18) / 0.2));
    for (const it of this.items) {
      const o = ownerOf(it.id);
      if (o !== it.owner) {
        it.owner = o;
        const c = ownerColor(o);
        it.dot.style.background = c ?? 'transparent';
        it.dot.classList.toggle('unowned', !c);
        it.own.textContent = ownerName(o);
        it.btn.style.setProperty('--owner', c ?? 'rgba(255,246,228,0.35)');
        it.btn.dataset.owner = o ?? 'none';
      }
      this.v.copy(it.pos).project(camera);
      const on = alpha > 0 && this.v.z < 1 && Math.abs(this.v.x) < 1.05 && Math.abs(this.v.y) < 1.05;
      it.btn.hidden = !on;
      if (!on) continue;
      it.btn.style.opacity = String(alpha);
      it.btn.style.transform = `translate(${((this.v.x + 1) / 2) * w}px, ${((1 - this.v.y) / 2) * h}px) translate(-50%, -100%)`;
    }
  }
}

// Map extent shown on the minimap (world units).
const MX0 = -30, MZ0 = -30, MX1 = 750, MZ1 = 630;
const MAP_W = 196;
const MAP_H = Math.round((MAP_W * (MZ1 - MZ0)) / (MX1 - MX0));

/**
 * A small chart of the whole sector: land, shallows, every island tinted by
 * who holds it, and the camera's view. Click or drag on it to fly there.
 */
export class Minimap {
  readonly panel: HTMLElement;
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly base: HTMLCanvasElement;
  private readonly isles: { id: string; path: Path2D }[] = [];
  private readonly ray = new THREE.Raycaster();
  private readonly plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private readonly legend: HTMLElement;
  private legendKey = '';

  constructor(root: HTMLElement, terrain: Terrain, map: GameMap, onJump: (x: number, z: number) => void) {
    this.panel = el('section', 'panel minimap');
    const head = el('div', 'minimap-head');
    head.append(el('span', 'minimap-title', map.name));
    const toggle = el('button', 'ibtn minimap-toggle', '–');
    toggle.type = 'button';
    toggle.title = 'Hide map (M)';
    head.append(toggle);
    this.canvas = el('canvas', 'minimap-canvas');
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = MAP_W * dpr;
    this.canvas.height = MAP_H * dpr;
    this.canvas.style.width = `${MAP_W}px`;
    this.canvas.style.height = `${MAP_H}px`;
    this.ctx = this.canvas.getContext('2d')!;
    this.ctx.scale(dpr, dpr);
    this.legend = el('div', 'minimap-legend');
    this.panel.append(head, this.canvas, this.legend);
    root.append(this.panel);

    const setOpen = (open: boolean) => {
      this.panel.classList.toggle('collapsed', !open);
      toggle.textContent = open ? '–' : '+';
      toggle.title = open ? 'Hide map (M)' : 'Show map (M)';
    };
    toggle.addEventListener('click', () => setOpen(this.panel.classList.contains('collapsed')));
    window.addEventListener('keydown', (e) => {
      if (e.code === 'KeyM' && !(e.target instanceof HTMLInputElement)) setOpen(this.panel.classList.contains('collapsed'));
    });

    let dragging = false;
    const jump = (e: PointerEvent) => {
      const r = this.canvas.getBoundingClientRect();
      const x = MX0 + ((e.clientX - r.left) / r.width) * (MX1 - MX0);
      const z = MZ0 + ((e.clientY - r.top) / r.height) * (MZ1 - MZ0);
      onJump(x, z);
    };
    this.canvas.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      dragging = true;
      this.canvas.setPointerCapture(e.pointerId);
      jump(e);
    });
    this.canvas.addEventListener('pointermove', (e) => dragging && jump(e));
    this.canvas.addEventListener('pointerup', () => (dragging = false));

    this.base = this.paintBase(terrain);
    const sx = MAP_W / (MX1 - MX0), sz = MAP_H / (MZ1 - MZ0);
    const byPlatform = new Map<string, Path2D>();
    for (const t of map.tiles.values()) {
      let p = byPlatform.get(t.platform);
      if (!p) byPlatform.set(t.platform, (p = new Path2D()));
      p.rect((t.x * 2 - MX0) * sx, (t.z * 2 - MZ0) * sz, 2 * sx + 0.3, 2 * sz + 0.3);
    }
    for (const [id, path] of byPlatform) this.isles.push({ id, path });
  }

  /** Land and sea, painted once from the heightfield. */
  private paintBase(t: Terrain) {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = MAP_W * dpr, H = MAP_H * dpr;
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const ctx = c.getContext('2d')!;
    const img = ctx.createImageData(W, H);
    const lerp = (a: number[], b: number[], k: number) => a.map((v, i) => v + (b[i] - v) * Math.min(1, Math.max(0, k)));
    const deep = [22, 62, 92], shallow = [58, 160, 165], sand = [214, 198, 146];
    const grass = [98, 134, 60], hill = [70, 104, 50], rock = [150, 144, 130];
    const soil = [128, 98, 64], basalt = [72, 64, 60];
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const wx = MX0 + (x / W) * (MX1 - MX0), wz = MZ0 + (y / H) * (MZ1 - MZ0);
        const h = t.heightAt(wx, wz);
        let col: number[];
        if (h < 0) col = lerp(shallow, deep, -h / 9);
        else if (h < 0.7) col = sand;
        else if (wx > t.splitX) col = lerp(soil, basalt, (h - 4) / 30);
        else col = lerp(lerp(grass, hill, (h - 2) / 12), rock, (h - 26) / 18);
        // Hill shading from the north-west, so mountains read as mountains.
        const sh = (t.heightAt(wx - 1.5, wz - 1.5) - h) * -0.05;
        const k = h > 0 ? 1 + Math.max(-0.25, Math.min(0.25, sh)) : 1;
        const o = (y * W + x) * 4;
        img.data[o] = col[0] * k; img.data[o + 1] = col[1] * k; img.data[o + 2] = col[2] * k; img.data[o + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    return c;
  }

  /** Ships to mark on the chart: yours in gold, rivals' in their colour. */
  ships: () => { x: number; z: number; color: string; mine: boolean }[] = () => [];

  draw(camera: THREE.Camera, ownerOf: OwnerOf) {
    if (this.panel.classList.contains('collapsed')) return;
    const ctx = this.ctx;
    ctx.drawImage(this.base, 0, 0, MAP_W, MAP_H);
    const owners = new Set<string>();
    for (const isle of this.isles) {
      const o = ownerOf(isle.id);
      const c = ownerColor(o);
      if (c) {
        owners.add(o!);
        ctx.globalAlpha = 0.75;
        ctx.fillStyle = c;
        ctx.fill(isle.path);
        ctx.globalAlpha = 1;
      } else {
        ctx.globalAlpha = 0.25;
        ctx.fillStyle = '#fff6e4';
        ctx.fill(isle.path);
        ctx.globalAlpha = 1;
      }
    }

    // The camera's footprint on the sea.
    const sx = MAP_W / (MX1 - MX0), sz = MAP_H / (MZ1 - MZ0);
    const pts: [number, number][] = [];
    const hit = new THREE.Vector3();
    for (const [nx, ny] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
      this.ray.setFromCamera(new THREE.Vector2(nx, ny), camera);
      if (!this.ray.ray.intersectPlane(this.plane, hit) || hit.distanceTo(camera.position) > 1500) {
        hit.copy(this.ray.ray.direction).setY(0).normalize().multiplyScalar(900).add(camera.position);
      }
      pts.push([(hit.x - MX0) * sx, (hit.z - MZ0) * sz]);
    }
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    ctx.fillStyle = 'rgba(255, 246, 228, 0.12)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 246, 228, 0.9)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    for (const s of this.ships()) {
      const x = (s.x - MX0) * sx, y = (s.z - MZ0) * sz;
      ctx.beginPath();
      ctx.arc(x, y, s.mine ? 2.6 : 1.9, 0, Math.PI * 2);
      ctx.fillStyle = s.color;
      ctx.fill();
      ctx.lineWidth = 1;
      ctx.strokeStyle = 'rgba(10, 9, 8, 0.85)';
      ctx.stroke();
    }

    const key = [...owners].sort().join(',');
    if (key !== this.legendKey) {
      this.legendKey = key;
      this.legend.replaceChildren();
      const order: Owner[] = ['player', ...([...owners].filter((o) => o !== 'player') as Owner[])];
      for (const o of order) {
        if (o !== 'player' && !owners.has(o)) continue;
        const item = el('span', 'minimap-key');
        const dot = el('span', 'isle-label-dot');
        dot.style.background = ownerColor(o)!;
        item.append(dot, el('span', '', o === 'player' ? 'You' : FACTIONS[o as Exclude<Owner, 'player'>].short));
        this.legend.append(item);
      }
      const free = el('span', 'minimap-key');
      const dot = el('span', 'isle-label-dot unowned');
      free.append(dot, el('span', '', 'Unclaimed'));
      this.legend.append(free);
    }
  }
}
