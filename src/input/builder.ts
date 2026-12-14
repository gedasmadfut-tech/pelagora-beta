import * as THREE from 'three';
import { CELL, PLATFORM_TOP } from '../config';
import { BUILDING_BY_ID, ERAS, WALKWAY_COST, buildableIn, type BuildingDef, type Era, type Region } from '../data/buildings';
import { POWER_RADIUS, SERVICE_RADIUS, STORM_WALL_RADIUS } from '../data/economy';
import { GOODS, type Good } from '../data/goods';
import { createModel } from '../render/models';
import { footprint, type World } from '../world/world';

export type Mode =
  | { kind: 'select' }
  | { kind: 'place'; def: BuildingDef }
  | { kind: 'walkway' }
  | { kind: 'demolish' };

export interface BuilderEvents {
  modeChanged(mode: Mode): void;
  /** Short status line near the cursor; null hides it. */
  hint(text: string | null, bad?: boolean): void;
  toast(text: string): void;
  /** A building was clicked in select mode (null clears the selection). */
  selected(uid: number | null): void;
  /** The build-menu tab changed (Tab key). */
  tabChanged(era: Era): void;
}

/** Cost line for hints and tooltips: credits plus construction materials. */
export function costText(def: BuildingDef) {
  const mats = Object.entries(def.materials ?? {}).map(([g, n]) => `${n} ${GOODS[g as Good].name}`);
  return [`${def.cost.toLocaleString()} cr`, ...mats].join(' + ');
}

/** Coverage radius in cells for services and generators, and its colour. */
export function rangeOf(type: string): { r: number; color: number } | null {
  if (POWER_RADIUS[type]) return { r: POWER_RADIUS[type], color: 0xffd84a };
  if (SERVICE_RADIUS[type]) return { r: SERVICE_RADIUS[type], color: 0x5ff6ff };
  if (type === 'stormWall') return { r: STORM_WALL_RADIUS, color: 0xb9a3ff };
  return null;
}

const MAX_PATH = 400;

/** Turns mouse and keyboard input into building, walkway and demolish actions. */
export class Builder {
  mode: Mode = { kind: 'select' };
  private rot = 0;
  private hover: { x: number; z: number; wx: number; wz: number } | null = null;
  private ghost: THREE.Group | null = null;
  private ghostValid = true;
  private pathStart: [number, number] | null = null;
  private demolishing = false;
  selectedUid: number | null = null;
  /** Build-menu tab: digit hotkeys pick from this tab. */
  tab: Era = 'settlers';
  /** Region the camera is in: tabs and hotkeys follow it. */
  region: Region = 'shallows';
  /** Tabs the player can open. */
  tabUnlocked: (era: Era) => boolean = () => true;
  private readonly range: THREE.Group;
  /** Rings showing the coverage of existing generators and services while placing. */
  private readonly rings: THREE.Group[] = [];
  /**
   * Coverage that matters for a building being placed: generators for buildings
   * that need power, services for houses. Set by the game; cells, not world units.
   */
  coverage: (type: string) => { x: number; z: number; r: number; color: number }[] = () => [];
  /** Whether a building of this type at this footprint centre would get power (null: it doesn't care). */
  powerAt: (type: string, cx: number, cz: number) => boolean | null = () => null;

  private readonly raycaster = new THREE.Raycaster();
  private readonly ndc = new THREE.Vector2();
  private readonly plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -PLATFORM_TOP);

  private readonly ghostOk = new THREE.MeshStandardMaterial({
    color: 0x7dffc8, emissive: 0x2bd49a, emissiveIntensity: 0.6, transparent: true, opacity: 0.55, depthWrite: false,
  });
  private readonly ghostBad = new THREE.MeshStandardMaterial({
    color: 0xff7a7a, emissive: 0xd43b3b, emissiveIntensity: 0.6, transparent: true, opacity: 0.55, depthWrite: false,
  });
  private readonly footprintMesh: THREE.Mesh;
  private readonly pathMesh: THREE.InstancedMesh;
  private readonly highlight: THREE.Mesh;
  private readonly selection: THREE.Mesh;

  constructor(
    private readonly world: World,
    private readonly camera: THREE.Camera,
    private readonly dom: HTMLElement,
    private readonly scene: THREE.Scene,
    private readonly events: BuilderEvents,
  ) {
    const flat = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    this.footprintMesh = new THREE.Mesh(flat, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.35, depthWrite: false }));
    this.footprintMesh.visible = false;

    this.pathMesh = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(CELL * 0.92, CELL * 0.92).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.6, depthWrite: false }),
      MAX_PATH,
    );
    this.pathMesh.count = 0;
    this.pathMesh.frustumCulled = false;

    this.highlight = new THREE.Mesh(flat, new THREE.MeshBasicMaterial({ color: 0x5ff6ff, transparent: true, opacity: 0.3, depthWrite: false }));
    this.highlight.visible = false;
    this.selection = new THREE.Mesh(flat, new THREE.MeshBasicMaterial({ color: 0x5ff6ff, transparent: true, opacity: 0.45, depthWrite: false }));
    this.selection.visible = false;

    // Coverage ring for services and generators: a soft fill and a bright rim.
    this.range = new THREE.Group();
    this.range.add(
      new THREE.Mesh(new THREE.CircleGeometry(1, 96).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.1, depthWrite: false })),
      new THREE.Mesh(new THREE.RingGeometry(0.985, 1, 128).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.8, depthWrite: false })),
    );
    for (let i = 0; i < 48; i++) {
      const g = new THREE.Group();
      g.add(
        new THREE.Mesh((this.range.children[0] as THREE.Mesh).geometry, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.06, depthWrite: false, depthTest: false })),
        new THREE.Mesh(new THREE.RingGeometry(0.97, 1, 128).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.7, depthWrite: false, depthTest: false })),
      );
      g.visible = false;
      g.children.forEach((c) => (c.renderOrder = 5));
      this.rings.push(g);
      scene.add(g);
    }
    this.range.visible = false;
    this.range.renderOrder = 5;
    this.range.children.forEach((c) => (c.renderOrder = 5));
    scene.add(this.range);

    for (const m of [this.footprintMesh, this.pathMesh, this.highlight, this.selection]) {
      m.renderOrder = 5;
      scene.add(m);
    }

    dom.addEventListener('pointermove', (e) => this.onMove(e));
    dom.addEventListener('pointerdown', (e) => this.onDown(e));
    window.addEventListener('pointerup', (e) => this.onUp(e));
    window.addEventListener('keydown', (e) => this.onKey(e));
  }

  setMode(mode: Mode) {
    this.mode = mode;
    this.rot = mode.kind === 'place' ? this.rot : 0;
    this.pathStart = null;
    this.demolishing = false;
    this.pathMesh.count = 0;
    this.rebuildGhost();
    this.events.modeChanged(mode);
    this.refresh();
  }

  select(uid: number | null) {
    this.selectedUid = uid;
    this.events.selected(uid);
    this.refresh();
  }

  cancel() {
    if (this.mode.kind === 'select' && this.selectedUid !== null) {
      this.select(null);
      return;
    }
    if (this.pathStart) {
      this.pathStart = null;
      this.pathMesh.count = 0;
      this.refresh();
      return;
    }
    this.setMode({ kind: 'select' });
  }

  private rebuildGhost() {
    if (this.ghost) this.scene.remove(this.ghost);
    this.ghost = null;
    if (this.mode.kind !== 'place') return;
    this.ghost = createModel(this.mode.def.id, 1);
    this.ghost.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.castShadow = false;
        o.receiveShadow = false;
        o.renderOrder = 4;
      }
    });
    this.ghostValid = !this.ghostValid; // force the material swap below
    this.scene.add(this.ghost);
  }

  private setGhostMaterial(valid: boolean) {
    if (!this.ghost || valid === this.ghostValid) return;
    this.ghostValid = valid;
    const mat = valid ? this.ghostOk : this.ghostBad;
    this.ghost.traverse((o) => {
      if (o instanceof THREE.Mesh) o.material = mat;
    });
  }

  private pick(e: PointerEvent) {
    const r = this.dom.getBoundingClientRect();
    this.ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    this.raycaster.setFromCamera(this.ndc, this.camera);
    const p = new THREE.Vector3();
    if (!this.raycaster.ray.intersectPlane(this.plane, p)) return null;
    return { x: Math.floor(p.x / CELL), z: Math.floor(p.z / CELL), wx: p.x / CELL, wz: p.z / CELL };
  }

  /** Top-left cell of the building footprint, centred on the cursor. */
  private origin(def: BuildingDef) {
    const [w, d] = footprint(def, this.rot);
    return { x: Math.round(this.hover!.wx - w / 2), z: Math.round(this.hover!.wz - d / 2), w, d };
  }

  private onMove(e: PointerEvent) {
    this.hover = this.pick(e);
    if (this.demolishing && this.hover) this.demolishAt(this.hover.x, this.hover.z);
    this.refresh();
  }

  private onDown(e: PointerEvent) {
    if (e.button !== 0) return;
    this.hover = this.pick(e); // never act on a stale cursor position
    if (!this.hover) return;
    const m = this.mode;
    if (m.kind === 'place') {
      const o = this.origin(m.def);
      const res = this.world.check(m.def, o.x, o.z, this.rot);
      if (res.ok) this.world.place(m.def.id, o.x, o.z, this.rot);
      else this.events.toast(res.reason);
    } else if (m.kind === 'walkway') {
      this.pathStart = [this.hover.x, this.hover.z];
    } else if (m.kind === 'demolish') {
      this.demolishing = true;
      this.demolishAt(this.hover.x, this.hover.z);
    } else if (m.kind === 'select') {
      const o = this.world.occupantAt(this.hover.x, this.hover.z);
      this.select(o?.kind === 'building' ? o.uid : null);
    }
    this.refresh();
  }

  private onUp(e: PointerEvent) {
    if (e.button !== 0) return;
    if (e.target === this.dom) this.hover = this.pick(e);
    this.demolishing = false;
    if (this.mode.kind === 'walkway' && this.pathStart && this.hover) {
      const cells = this.path(this.pathStart, [this.hover.x, this.hover.z]);
      const n = this.world.addWalkways(cells);
      if (!n && cells.some(([x, z]) => this.world.canWalkway(x, z))) this.events.toast('Not enough credits');
      else if (!n) {
        const t = cells.map(([x, z]) => this.world.map.tile(x, z)).find((tile) => tile && this.world.claim?.(tile.platform));
        if (t) this.events.toast(this.world.claim!(t.platform)!);
      }
      this.pathStart = null;
      this.pathMesh.count = 0;
      this.refresh();
    }
  }

  private onKey(e: KeyboardEvent) {
    if (e.code === 'Escape') this.cancel();
    else if (e.code === 'KeyR' && this.mode.kind === 'place') {
      this.rot = (this.rot + 1) % 4;
      this.refresh();
    } else if (e.code === 'KeyF') this.setMode(this.mode.kind === 'walkway' ? { kind: 'select' } : { kind: 'walkway' });
    else if (e.code === 'KeyX' || e.code === 'Delete') this.setMode(this.mode.kind === 'demolish' ? { kind: 'select' } : { kind: 'demolish' });
    else if (e.code === 'Tab') {
      e.preventDefault();
      const open = ERAS.filter((x) => x.region === this.region && this.tabUnlocked(x.id));
      const i = open.findIndex((x) => x.id === this.tab);
      this.tab = open[(i + (e.shiftKey ? open.length - 1 : 1)) % open.length].id;
      this.events.tabChanged(this.tab);
    } else if (/^Digit[0-9]$/.test(e.code)) {
      const n = Number(e.code.slice(5));
      const def = buildableIn(this.tab, this.region)[n === 0 ? 9 : n - 1];
      if (def) this.setMode({ kind: 'place', def });
    }
  }

  private demolishAt(x: number, z: number) {
    const o = this.world.occupantAt(x, z);
    this.world.demolishAt(x, z);
    if (o?.kind === 'building' && o.uid === this.selectedUid) this.select(null);
  }

  /** Anno-style L-shaped path: along the longer axis first, then the other. */
  private path(a: [number, number], b: [number, number]): [number, number][] {
    const [ax, az] = a;
    const [bx, bz] = b;
    const corner: [number, number] = Math.abs(bx - ax) >= Math.abs(bz - az) ? [bx, az] : [ax, bz];
    const cells: [number, number][] = [];
    const line = (p: [number, number], q: [number, number], skipFirst: boolean) => {
      const sx = Math.sign(q[0] - p[0]), sz = Math.sign(q[1] - p[1]);
      const steps = Math.max(Math.abs(q[0] - p[0]), Math.abs(q[1] - p[1]));
      for (let i = skipFirst ? 1 : 0; i <= steps; i++) cells.push([p[0] + sx * i, p[1] + sz * i]);
    };
    line(a, corner, false);
    line(corner, b, true);
    return cells.slice(0, MAX_PATH);
  }

  /** Update ghost, path preview, highlights and the cursor hint. */
  refresh() {
    this.footprintMesh.visible = false;
    this.highlight.visible = false;
    this.selection.visible = false;
    this.range.visible = false;
    if (this.mode.kind !== 'place') this.clearCoverage();
    const sel = this.selectedUid !== null ? this.world.buildings.get(this.selectedUid) : undefined;
    if (sel && this.mode.kind === 'select') {
      this.placeQuad(this.selection, sel.x, sel.z, sel.w, sel.d, 0x5ff6ff);
      this.showRange(sel.type, sel.x + sel.w / 2, sel.z + sel.d / 2);
    }
    if (this.ghost) this.ghost.visible = false;
    const h = this.hover;
    const m = this.mode;
    if (!h) {
      this.events.hint(null);
      return;
    }

    if (m.kind === 'place' && this.ghost) {
      const o = this.origin(m.def);
      const res = this.world.check(m.def, o.x, o.z, this.rot);
      this.setGhostMaterial(res.ok);
      this.ghost.visible = true;
      this.ghost.rotation.y = this.rot * (Math.PI / 2);
      this.ghost.position.set((o.x + o.w / 2) * CELL, PLATFORM_TOP + 0.02, (o.z + o.d / 2) * CELL);
      this.placeQuad(this.footprintMesh, o.x, o.z, o.w, o.d, res.ok ? 0x2bd49a : 0xd43b3b);
      this.showRange(m.def.id, o.x + o.w / 2, o.z + o.d / 2);
      this.showCoverage(m.def.id);
      const power = this.powerAt(m.def.id, o.x + o.w / 2, o.z + o.d / 2);
      const anyPowerRing = this.lastCoverage.some((c) => c.color === 0xffd84a);
      const powerText = power === null ? '' : power ? ' · ⚡ Powered here'
        : anyPowerRing ? ' · No power here: move into a yellow ring' : ' · Needs power: build a Solar Array or Tidal Generator nearby';
      this.events.hint(res.ok ? `${m.def.name} · ${costText(m.def)}${powerText}` : res.reason, !res.ok || power === false);
      return;
    }

    if (m.kind === 'walkway') {
      const cells = this.pathStart ? this.path(this.pathStart, [h.x, h.z]) : [[h.x, h.z] as [number, number]];
      const mat = new THREE.Matrix4();
      const ok = new THREE.Color(0x5ff6ff), bad = new THREE.Color(0xd43b3b);
      let n = 0, cost = 0;
      cells.forEach(([x, z], i) => {
        const valid = this.world.canWalkway(x, z);
        if (valid) cost += WALKWAY_COST;
        mat.makeTranslation((x + 0.5) * CELL, PLATFORM_TOP + 0.13, (z + 0.5) * CELL);
        this.pathMesh.setMatrixAt(i, mat);
        this.pathMesh.setColorAt(i, valid ? ok : bad);
        n++;
      });
      this.pathMesh.count = n;
      this.pathMesh.instanceMatrix.needsUpdate = true;
      if (this.pathMesh.instanceColor) this.pathMesh.instanceColor.needsUpdate = true;
      this.events.hint(this.pathStart ? `Walkway · ${cost.toLocaleString()} cr` : 'Drag to lay walkway · Esc or right-click to stop');
      return;
    }

    const occ = this.world.occupantAt(h.x, h.z);
    if (m.kind === 'demolish') {
      if (!occ) return this.events.hint('Click or drag to demolish · Esc or right-click to stop', true);
      if (occ.kind === 'walkway') this.placeQuad(this.highlight, h.x, h.z, 1, 1, 0xff5a5a);
      else {
        const b = this.world.buildings.get(occ.uid)!;
        this.placeQuad(this.highlight, b.x, b.z, b.w, b.d, 0xff5a5a);
      }
      this.events.hint(`Demolish (50% refund)`, true);
      return;
    }

    // Select mode: show what's under the cursor.
    if (occ?.kind === 'building') {
      const b = this.world.buildings.get(occ.uid)!;
      this.placeQuad(this.highlight, b.x, b.z, b.w, b.d, 0x5ff6ff);
      this.events.hint(BUILDING_BY_ID[b.type].name);
    } else {
      const t = this.world.map.tile(h.x, h.z);
      this.events.hint(t?.deposit ? depositLabel(t.deposit) : null);
    }
  }

  private coverageFor = '';
  private lastCoverage: { x: number; z: number; r: number; color: number }[] = [];
  private clearCoverage() {
    if (!this.coverageFor) return;
    this.coverageFor = '';
    for (const g of this.rings) g.visible = false;
  }

  /** Rings for existing coverage; rebuilt when the placed type changes or the city does. */
  private showCoverage(type: string) {
    const key = `${type}|${this.world.buildings.size}`;
    if (key === this.coverageFor) return;
    this.coverageFor = key;
    const list = this.coverage(type);
    this.lastCoverage = list;
    this.rings.forEach((g, i) => {
      const c = list[i];
      g.visible = !!c;
      if (!c) return;
      g.position.set(c.x * CELL, PLATFORM_TOP + 0.15, c.z * CELL);
      g.scale.setScalar(c.r * CELL);
      for (const m of g.children) ((m as THREE.Mesh).material as THREE.MeshBasicMaterial).color.set(c.color);
    });
  }

  private showRange(type: string, cx: number, cz: number) {
    const r = rangeOf(type);
    if (!r) return;
    this.range.visible = true;
    this.range.position.set(cx * CELL, PLATFORM_TOP + 0.16, cz * CELL);
    this.range.scale.setScalar(r.r * CELL);
    for (const c of this.range.children) ((c as THREE.Mesh).material as THREE.MeshBasicMaterial).color.set(r.color);
  }

  private placeQuad(mesh: THREE.Mesh, x: number, z: number, w: number, d: number, color: number) {
    mesh.visible = true;
    mesh.scale.set(w * CELL, 1, d * CELL);
    mesh.position.set((x + w / 2) * CELL, PLATFORM_TOP + 0.14, (z + d / 2) * CELL);
    (mesh.material as THREE.MeshBasicMaterial).color.set(color);
  }
}

function depositLabel(d: string) {
  return d === 'silica' ? 'Silica shoal' : 'Ruin salvage';
}
