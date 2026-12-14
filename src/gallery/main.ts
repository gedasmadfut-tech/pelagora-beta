import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import './gallery.css';
import { BUILDINGS, BUILDING_BY_ID, ERAS, REGION_NAMES, regionsOf } from '../data/buildings';
import { GOODS, type Good } from '../data/goods';
import type { Drone } from '../sim/economy';
import { buildingIconDataUrl } from '../ui/buildingIcons';
import { MAX_LEVEL, MODELS, stages, animate, animatedParts, createBuilding, setBuildingGlow } from '../models';
import { WALKWAY_MATERIALS, buildWalkways } from '../models/walkways';
import { DroneRenderer } from '../models/drones';

/**
 * The building gallery: every model at every upgrade level, on a lawn with
 * walkways and drones, under day, dusk or night light.
 */

type Mode = 'single' | 'compare' | 'all';
type Time = 'day' | 'dusk' | 'night';
const CELL = 2;
const ORDER = BUILDINGS.filter((b) => MODELS[b.id]);

const state = {
  type: ORDER[0]?.id ?? 'hub',
  level: 1,
  mode: 'single' as Mode,
  time: 'day' as Time,
  drones: true,
  spin: false,
};
// Restore from the address bar: #type/level/mode/time
{
  const [t, l, m, tm] = location.hash.slice(1).split('/');
  if (t && MODELS[t]) state.type = t;
  if (l && +l >= 1 && +l <= MAX_LEVEL) state.level = +l;
  if (m === 'single' || m === 'compare' || m === 'all') state.mode = m;
  if (tm === 'day' || tm === 'dusk' || tm === 'night') state.time = tm;
}

// --- Renderer and scene ---------------------------------------------------------------------------

const canvas = document.getElementById('view') as HTMLCanvasElement;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.info.autoReset = false;

const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 2000);
camera.position.set(14, 11, 16);
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.maxPolarAngle = Math.PI * 0.47;
controls.minDistance = 4;
controls.maxDistance = 220;
controls.autoRotateSpeed = 0.8;

const sun = new THREE.DirectionalLight(0xffffff, 2.5);
sun.castShadow = true;
sun.shadow.mapSize.set(4096, 4096);
sun.shadow.bias = -0.0003;
sun.shadow.normalBias = 0.02;
const hemi = new THREE.HemisphereLight(0xbfd8ff, 0x5c6b4a, 0.9);
scene.add(sun, sun.target, hemi);

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.45, 0.5, 0.9);
composer.addPass(bloom);
composer.addPass(new OutputPass());

// Ground: a lawn with some colour variation, a sandy shore and the sea.
{
  const geo = new THREE.CircleGeometry(300, 128, 0, Math.PI * 2);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const col = new Float32Array(pos.count * 3);
  const a = new THREE.Color(0x46702a), b = new THREE.Color(0x62843a), c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const n = 0.5 + 0.25 * Math.sin(x * 0.21 + Math.cos(z * 0.17) * 2) + 0.25 * Math.sin(z * 0.13 - x * 0.07);
    c.copy(a).lerp(b, n);
    const r = Math.hypot(x, z);
    if (r > 290) c.lerp(new THREE.Color(0xd8c79a), Math.min(1, (r - 290) / 6));
    c.toArray(col, i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const ground = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }));
  ground.receiveShadow = true;
  scene.add(ground);
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x1f6f86, roughness: 0.15, metalness: 0.2 }));
  sea.position.y = -0.4;
  scene.add(sea);
}

// --- Lighting presets -------------------------------------------------------------------------------

const LIGHT: Record<Time, { dir: [number, number, number]; color: number; sun: number; sky: number; gnd: number; hemi: number; env: number; bg: number; glow: number; exposure: number }> = {
  day: { dir: [0.8, 1.25, 0.55], color: 0xfff1dc, sun: 3.1, sky: 0xbfd8ff, gnd: 0x4c5a3c, hemi: 0.55, env: 0.3, bg: 0x9cc7dd, glow: 0.15, exposure: 0.95 },
  dusk: { dir: [1, 0.32, -0.35], color: 0xffa060, sun: 2.0, sky: 0xf0a888, gnd: 0x2a2c28, hemi: 0.6, env: 0.28, bg: 0xc98a6c, glow: 0.75, exposure: 1.0 },
  night: { dir: [-0.5, 1, 0.45], color: 0x9fb8ff, sun: 0.8, sky: 0x5a78b0, gnd: 0x1a2430, hemi: 0.6, env: 0.12, bg: 0x0d1826, glow: 1.25, exposure: 1.1 },
};
const walkMats = WALKWAY_MATERIALS();
function applyTime() {
  const p = LIGHT[state.time];
  sun.color.setHex(p.color);
  sun.intensity = p.sun;
  hemi.color.setHex(p.sky);
  hemi.groundColor.setHex(p.gnd);
  hemi.intensity = p.hemi;
  scene.environmentIntensity = p.env;
  scene.background = new THREE.Color(p.bg);
  scene.fog = new THREE.Fog(p.bg, 160, 600);
  renderer.toneMappingExposure = p.exposure;
  setBuildingGlow(p.glow);
  walkMats.guide.emissiveIntensity = 0.7 * p.glow;
  walkMats.lamp.emissiveIntensity = 1.1 * p.glow;
  drones.lightMaterial.color.setScalar(0.25 + p.glow * 0.6);
  bloom.strength = 0.25 + p.glow * 0.35;
}

// --- Exhibits --------------------------------------------------------------------------------------

const exhibit = new THREE.Group();
scene.add(exhibit);
let anims: THREE.Object3D[] = [];
const tags: { el: HTMLElement; at: THREE.Vector3 }[] = [];
const pickables: THREE.Object3D[] = [];
const drones = new DroneRenderer();
scene.add(drones.group);
let droneSims: Sim[] = [];

/** A building placed with its footprint on cells [cx, cx+w) × [cz, cz+d). */
function place(type: string, level: number, cx: number, cz: number, seed = 7) {
  const def = BUILDING_BY_ID[type];
  const [w, d] = def.size;
  const g = createBuilding(type, seed, level);
  g.position.set((cx + w / 2) * CELL, 0, (cz + d / 2) * CELL);
  g.userData.type = type;
  exhibit.add(g);
  anims.push(...animatedParts(g));
  pickables.push(g);
  return { g, w, d, center: new THREE.Vector3((cx + w / 2) * CELL, 0, (cz + d / 2) * CELL) };
}

/** Walkway cells forming a ring around a footprint, with a spur leading away. */
function ring(cx: number, cz: number, w: number, d: number, cells: [number, number][]) {
  for (let x = cx - 1; x <= cx + w; x++) for (let z = cz - 1; z <= cz + d; z++) {
    if (x === cx - 1 || x === cx + w || z === cz - 1 || z === cz + d) cells.push([x, z]);
  }
}

function tag(text: string, at: THREE.Vector3) {
  const el = document.createElement('div');
  el.className = 'g-tag';
  el.textContent = text;
  document.body.append(el);
  tags.push({ el, at });
}

function clear() {
  for (const c of [...exhibit.children]) {
    exhibit.remove(c);
    c.traverse((o) => {
      if (o instanceof THREE.Mesh && !(o instanceof THREE.InstancedMesh)) o.geometry.dispose();
    });
  }
  anims = [];
  pickables.length = 0;
  for (const t of tags) t.el.remove();
  tags.length = 0;
  droneSims = [];
}

let focus = new THREE.Vector3();
let framing = 14;

function rebuild(keepCamera = false) {
  clear();
  const cells: [number, number][] = [];
  const def = BUILDING_BY_ID[state.type];
  const [w, d] = def.size;
  const n = stages(state.type).length;
  if (state.mode !== 'all') state.level = Math.min(state.level, n);
  if (state.mode === 'single') {
    const p = place(state.type, state.level, 0, 0);
    ring(0, 0, w, d, cells);
    for (let x = w + 1; x < w + 5; x++) cells.push([x, Math.floor(d / 2)]);
    focus = p.center.clone();
    framing = 15 + Math.max(w, d) * 3.8;
    spawnDrones(p.center, 5, Math.max(w, d) * CELL * 0.9);
  } else if (state.mode === 'compare') {
    const gap = w + 2;
    for (let l = 1; l <= n; l++) {
      const cx = Math.round((l - (n + 1) / 2) * gap) - Math.floor(w / 2);
      const p = place(state.type, l, cx, 0);
      ring(cx, 0, w, d, cells);
      tag(`Level ${l}`, p.center.clone().setY(0.2).add(new THREE.Vector3(0, 0, d + 1.6)));
    }
    focus = new THREE.Vector3(0, 0, d);
    framing = 20 + gap * 5.6;
    spawnDrones(focus, 6, gap * CELL * 1.4);
  } else {
    // Every building, laid out by era along streets.
    const pitch = 4;
    let row = 0;
    for (const era of ERAS) {
      const list = ORDER.filter((b) => b.era === era.id);
      if (!list.length) continue;
      list.forEach((b, i) => {
        const cx = i * pitch, cz = row * pitch;
        place(b.id, Math.min(state.level, stages(b.id).length), cx + 1, cz + 1, 7 + i);
      });
      for (let x = 0; x <= list.length * pitch; x++) cells.push([x, row * pitch]);
      for (let i = 0; i <= list.length; i++) for (let z = row * pitch + 1; z < (row + 1) * pitch; z++) cells.push([i * pitch, z]);
      tag(era.name, new THREE.Vector3(-3, 0.5, (row * pitch + 2.5) * CELL));
      row++;
    }
    for (let x = 0; x <= 14 * pitch; x++) cells.push([x, row * pitch]);
    focus = new THREE.Vector3(26, 0, row * pitch);
    framing = 95;
    spawnDrones(focus, 24, 60);
  }
  const uniq = new Map(cells.map((c) => [`${c[0]},${c[1]}`, c]));
  exhibit.add(buildWalkways(uniq.values(), CELL, 0));
  // Shadows cover the exhibit.
  const span = state.mode === 'all' ? 120 : framing * 1.2;
  const sc = sun.shadow.camera;
  sc.left = -span; sc.right = span; sc.top = span; sc.bottom = -span; sc.near = 1; sc.far = span * 6;
  sc.updateProjectionMatrix();
  if (!keepCamera) {
    controls.target.copy(focus);
    const dir = new THREE.Vector3(0.75, 0.62, 0.95).normalize();
    camera.position.copy(focus).addScaledVector(dir, framing);
  }
  renderUi();
  location.hash = `${state.type}/${state.level}/${state.mode}/${state.time}`;
}

// --- Demo drones --------------------------------------------------------------------------------------

interface Sim { d: Drone; a: THREE.Vector3; b: THREE.Vector3; t: number; dur: number; c: THREE.Vector3; r: number }
const GOOD_IDS = Object.keys(GOODS) as Good[];
function spawnDrones(center: THREE.Vector3, n: number, radius: number) {
  const rnd = (s: number) => center.clone().add(new THREE.Vector3((Math.random() - 0.5) * s, 0, (Math.random() - 0.5) * s));
  for (let i = 0; i < n; i++) {
    const a = rnd(radius * 2), b = rnd(radius * 2);
    const d = { hub: 0, x: a.x, y: 2, z: a.z, state: 'out', target: 0, good: GOOD_IDS[i % GOOD_IDS.length], amount: i % 3 ? 1 : 0, from: [0, 0, 0], to: [0, 0, 0], wait: 0, hover: 0 } as Drone;
    droneSims.push({ d, a, b, t: Math.random(), dur: 4 + Math.random() * 4, c: center, r: radius });
  }
}
function stepDrones(dt: number) {
  for (const s of droneSims) {
    s.t += dt / s.dur;
    if (s.t >= 1) {
      s.t = 0;
      s.a.copy(s.b);
      s.b.copy(s.c).add(new THREE.Vector3((Math.random() - 0.5) * s.r * 2, 0, (Math.random() - 0.5) * s.r * 2));
      s.dur = 3 + s.a.distanceTo(s.b) / 4;
      s.d.amount = s.d.amount ? 0 : 1;
      s.d.good = GOOD_IDS[Math.floor(Math.random() * GOOD_IDS.length)];
    }
    const e = s.t * s.t * (3 - 2 * s.t);
    s.d.x = s.a.x + (s.b.x - s.a.x) * e;
    s.d.z = s.a.z + (s.b.z - s.a.z) * e;
    s.d.y = 1.2 + Math.sin(s.t * Math.PI) * 3.2;
  }
  drones.update(state.drones ? droneSims.map((s) => s.d) : [], 0.2);
}

// --- Interface ----------------------------------------------------------------------------------------

const ui = document.getElementById('ui')!;
ui.innerHTML = `
  <aside class="g-panel g-side">
    <div class="g-brand"><h1>Building gallery</h1><p>Every PELAGORA structure. ▲ marks the few that upgrade.</p></div>
    <input class="g-search" type="search" placeholder="Find a building" aria-label="Find a building">
    <nav class="g-list"></nav>
  </aside>
  <div class="g-panel g-top">
    <div class="g-group"><span class="g-label">Level</span><div class="g-seg" data-k="level">${[1, 2, 3].map((l) => `<button type="button" data-v="${l}">${l}</button>`).join('')}</div></div>
    <div class="g-group"><span class="g-label">View</span><div class="g-seg" data-k="mode"><button type="button" data-v="single">Single</button><button type="button" data-v="compare">Levels side by side</button><button type="button" data-v="all">Whole sector</button></div></div>
    <div class="g-group"><span class="g-label">Light</span><div class="g-seg" data-k="time"><button type="button" data-v="day">Day</button><button type="button" data-v="dusk">Dusk</button><button type="button" data-v="night">Night</button></div></div>
    <button type="button" class="g-toggle" data-t="drones">Drones</button>
    <button type="button" class="g-toggle" data-t="spin">Turntable</button>
    <span class="g-stats"></span>
  </div>
  <section class="g-panel g-info"></section>
  <div class="g-hint">Drag to orbit · scroll to zoom · ← → building · 1 2 3 level</div>`;
const list = ui.querySelector<HTMLElement>('.g-list')!;
const info = ui.querySelector<HTMLElement>('.g-info')!;
const stats = ui.querySelector<HTMLElement>('.g-stats')!;
const search = ui.querySelector<HTMLInputElement>('.g-search')!;

function renderList() {
  const q = search.value.trim().toLowerCase();
  list.innerHTML = ERAS.map((era) => {
    const items = ORDER.filter((b) => b.era === era.id && (!q || b.name.toLowerCase().includes(q)));
    if (!items.length) return '';
    return `<div class="g-era">${era.name}</div>` + items.map((b) =>
      `<button type="button" class="g-item" data-id="${b.id}" style="--acc:${b.accent ?? '#c9a25a'}" aria-current="${b.id === state.type}"><img class="g-ico" src="${buildingIconDataUrl(b.id)}" alt="">${b.name}${stages(b.id).length > 1 ? ` <b class="g-up" title="Upgrades">▲${stages(b.id).length}</b>` : ''}<span class="sz">${b.size[0]}×${b.size[1]}</span></button>`).join('');
  }).join('');
}

function renderUi() {
  for (const seg of ui.querySelectorAll<HTMLElement>('.g-seg')) {
    const k = seg.dataset.k as 'level' | 'mode' | 'time';
    for (const b of seg.querySelectorAll<HTMLButtonElement>('button')) {
      b.setAttribute('aria-pressed', String(String(state[k]) === b.dataset.v));
      if (k === 'level') b.disabled = state.mode !== 'all' && +b.dataset.v! > stages(state.type).length;
    }
  }
  for (const b of ui.querySelectorAll<HTMLButtonElement>('.g-toggle')) b.setAttribute('aria-pressed', String(state[b.dataset.t as 'drones' | 'spin']));
  for (const b of list.querySelectorAll<HTMLElement>('.g-item')) b.setAttribute('aria-current', String(b.dataset.id === state.type));
  const def = BUILDING_BY_ID[state.type];
  const st = stages(state.type);
  const era = ERAS.find((e) => e.id === def.era)!;
  info.hidden = state.mode === 'all';
  info.innerHTML = `<h2>${def.name}</h2>
    <div class="g-meta">${era.name} · ${regionsOf(def).map((r) => REGION_NAMES[r]).join(' and ')} · ${def.size[0]}×${def.size[1]} tiles</div>
    <p class="g-desc">${def.desc ?? ''}</p>
    ${st.length === 1 ? `<p class="g-desc"><b>Single level.</b> ${st[0].note}.</p>` : `<ul class="g-levels">${st.map((s, i) => `<li data-l="${i + 1}" aria-current="${state.mode === 'compare' || state.level === i + 1}"><b>Level ${i + 1}</b><span>${i ? '+ ' : ''}${s.note}${s.effect ? `<em>${s.effect}${s.requires ? ` · needs ${ERAS.find((e) => e.id === s.requires)?.name ?? s.requires}` : ''}</em>` : ''}</span></li>`).join('')}</ul>`}`;
}

ui.addEventListener('click', (e) => {
  const t = e.target as HTMLElement;
  const item = t.closest<HTMLElement>('.g-item');
  if (item) {
    state.type = item.dataset.id!;
    if (state.mode === 'all') state.mode = 'single';
    return rebuild();
  }
  const seg = t.closest<HTMLElement>('.g-seg button');
  if (seg) {
    const k = seg.parentElement!.dataset.k!;
    if (k === 'level') { state.level = +seg.dataset.v!; return rebuild(state.mode !== 'single'); }
    if (k === 'mode') { state.mode = seg.dataset.v as Mode; return rebuild(); }
    if (k === 'time') { state.time = seg.dataset.v as Time; applyTime(); return renderUi(), (location.hash = `${state.type}/${state.level}/${state.mode}/${state.time}`); }
  }
  const tog = t.closest<HTMLElement>('.g-toggle');
  if (tog) {
    const k = tog.dataset.t as 'drones' | 'spin';
    state[k] = !state[k];
    controls.autoRotate = state.spin;
    return renderUi();
  }
  const lvl = t.closest<HTMLElement>('.g-levels li');
  if (lvl && state.mode === 'single') {
    state.level = +lvl.dataset.l!;
    rebuild(true);
  }
});
search.addEventListener('input', renderList);

addEventListener('keydown', (e) => {
  if (e.target === search) return;
  const i = ORDER.findIndex((b) => b.id === state.type);
  if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
    state.type = ORDER[(i + (e.key === 'ArrowRight' ? 1 : -1) + ORDER.length) % ORDER.length].id;
    if (state.mode === 'all') state.mode = 'single';
    rebuild();
  } else if (['1', '2', '3'].includes(e.key) && (state.mode === 'all' || +e.key <= stages(state.type).length)) {
    state.level = +e.key;
    rebuild(true);
  }
});

// Click a building in the whole-sector view to look at it alone.
const ray = new THREE.Raycaster();
canvas.addEventListener('dblclick', (e) => {
  ray.setFromCamera(new THREE.Vector2((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1), camera);
  const hit = ray.intersectObjects(pickables, true)[0];
  if (!hit) return;
  let o: THREE.Object3D | null = hit.object;
  while (o && !o.userData.type) o = o.parent;
  if (!o) return;
  state.type = o.userData.type;
  state.mode = 'single';
  rebuild();
});

function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  composer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  // Centre the view in the space right of the sidebar.
  camera.setViewOffset(innerWidth, innerHeight, -140, 0, innerWidth, innerHeight);
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

renderList();
applyTime();
rebuild();
controls.autoRotate = state.spin;

// --- Loop ---------------------------------------------------------------------------------------------

const clock = new THREE.Clock();
const v = new THREE.Vector3();
let frames = 0;
renderer.setAnimationLoop(() => {
  const dt = Math.min(0.05, clock.getDelta());
  const t = clock.elapsedTime;
  controls.update();
  animate(anims, t, dt);
  stepDrones(dt);
  const p = LIGHT[state.time];
  sun.position.copy(controls.target).add(v.set(...p.dir).normalize().multiplyScalar(120));
  sun.target.position.copy(controls.target);
  for (const tg of tags) {
    v.copy(tg.at).project(camera);
    tg.el.style.display = v.z < 1 ? '' : 'none';
    tg.el.style.left = `${(v.x * 0.5 + 0.5) * innerWidth}px`;
    tg.el.style.top = `${(-v.y * 0.5 + 0.5) * innerHeight}px`;
  }
  renderer.info.reset();
  composer.render();
  const r0 = { calls: renderer.info.render.calls, tris: renderer.info.render.triangles };
  if (++frames % 20 === 0) {
    stats.textContent = `${r0.calls} draw calls · ${(r0.tris / 1000).toFixed(0)}k triangles`;
  }
});

// For quick checks from the console.
Object.assign(window, { gallery: { state, rebuild, scene, camera, controls, renderer } });
