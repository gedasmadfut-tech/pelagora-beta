import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import './review.css';
import { BUILDINGS, ERAS } from '../data/buildings';
import { MODELS_V2, animate, animatedParts, createBuilding, setBuildingGlow } from '../models';
import { stagesOf } from '../data/levels';
import { buildingIconDataUrl } from '../ui/buildingIcons';
import { SHARED_UNIFORMS } from '../render/shading';

/**
 * Review page: every redesigned building and icon next to the current one,
 * with Approve / Deny. Decisions are saved to src/data/approvals.json by the
 * dev server, and the game uses an approved model or icon on its next load.
 */

type Verdict = 'yes' | 'no' | 'a' | 'b';
type Kind = 'buildings' | 'icons';
const decisions: Record<Kind, Record<string, Verdict>> = { buildings: {}, icons: {} };
const LIST = BUILDINGS.filter((b) => MODELS_V2[b.id]);
const TOOLS = [{ id: 'walkway', name: 'Walkway' }, { id: 'demolish', name: 'Demolish' }];
let filter: 'all' | 'pending' | 'yes' | 'no' = 'all';
let tab: Kind = 'buildings';

// --- Lighting shared by the thumbnail and the inspector --------------------------------------------

function stage(renderer: THREE.WebGLRenderer) {
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.32;
  const sun = new THREE.DirectionalLight(0xfff1dc, 3.0);
  sun.position.set(8, 12, 5.5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.02;
  const s = sun.shadow.camera;
  s.left = s.bottom = -9;
  s.right = s.top = 9;
  scene.add(sun, new THREE.HemisphereLight(0xbfd8ff, 0x4c5a3c, 0.6));
  const ground = new THREE.Mesh(new THREE.CircleGeometry(40, 48).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x55793a, roughness: 0.95 }));
  ground.position.y = -0.01;
  ground.receiveShadow = true;
  scene.add(ground);
  return scene;
}

function setup(renderer: THREE.WebGLRenderer) {
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.95;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
}
setBuildingGlow(0.15);

/** Frame a camera on an object from a three-quarter view. */
function frame(cam: THREE.PerspectiveCamera, obj: THREE.Object3D, pad = 1.15) {
  const box = new THREE.Box3().setFromObject(obj);
  const sphere = box.getBoundingSphere(new THREE.Sphere());
  const dist = (sphere.radius * pad) / Math.sin(THREE.MathUtils.degToRad(cam.fov / 2));
  const dir = new THREE.Vector3(1, 0.85, 1.15).normalize();
  cam.position.copy(sphere.center).addScaledVector(dir, dist);
  cam.lookAt(sphere.center);
  return sphere.center;
}

// --- Thumbnails --------------------------------------------------------------------------------------

const thumbRenderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
setup(thumbRenderer);
const TW = 360, TH = 260;
thumbRenderer.setPixelRatio(1);
thumbRenderer.setSize(TW, TH);
const thumbScene = stage(thumbRenderer);
thumbScene.background = new THREE.Color(0xa9cde0);
const thumbCam = new THREE.PerspectiveCamera(30, TW / TH, 0.1, 200);
const thumbs = new Map<string, string>();

function thumb(id: string, style: 'old' | 'new') {
  const key = `${id}:${style}`;
  let url = thumbs.get(key);
  if (url) return url;
  const level = stagesOf(id).length;
  const g = createBuilding(id, 3, level, style);
  thumbScene.add(g);
  frame(thumbCam, g, 0.95);
  thumbRenderer.render(thumbScene, thumbCam);
  url = thumbRenderer.domElement.toDataURL('image/jpeg', 0.88);
  thumbScene.remove(g);
  thumbs.set(key, url);
  return url;
}

// --- Saving --------------------------------------------------------------------------------------------

const status = (msg: string) => {
  const el = document.getElementById('save-state');
  if (el) el.textContent = msg;
};
let saveTimer = 0;
function save() {
  localStorage.setItem('pelagora.review', JSON.stringify(decisions));
  clearTimeout(saveTimer);
  status('Saving…');
  saveTimer = window.setTimeout(async () => {
    try {
      const r = await fetch('/__approvals', { method: 'POST', body: JSON.stringify(decisions) });
      status(r.ok ? 'Saved to the game' : 'Saved in this browser only');
    } catch {
      status('Saved in this browser only');
    }
  }, 250);
}

async function load() {
  try {
    const r = await fetch('/__approvals');
    if (r.ok && r.headers.get('content-type')?.includes('json')) {
      const d = await r.json();
      Object.assign(decisions.buildings, d.buildings ?? {});
      Object.assign(decisions.icons, d.icons ?? {});
      return;
    }
  } catch { /* fall back to the browser copy */ }
  const local = localStorage.getItem('pelagora.review');
  if (local) {
    const d = JSON.parse(local);
    Object.assign(decisions.buildings, d.buildings ?? {});
    Object.assign(decisions.icons, d.icons ?? {});
  }
}

// --- Page -----------------------------------------------------------------------------------------------

const app = document.getElementById('app')!;
const eraName = (e: string) => ERAS.find((x) => x.id === e)?.name ?? e;

function counts(kind: Kind) {
  const ids = kind === 'buildings' ? LIST.map((b) => b.id) : [...LIST.map((b) => b.id), ...TOOLS.map((t) => t.id)];
  const d = decisions[kind];
  const yes = ids.filter((i) => d[i] && d[i] !== 'no').length, no = ids.filter((i) => d[i] === 'no').length;
  return { total: ids.length, yes, no, pending: ids.length - yes - no };
}

function verdictButtons(kind: Kind, id: string) {
  const v = decisions[kind][id];
  if (kind === 'icons') return `<div class="verdict three">
    <button class="no ${v === 'no' ? 'on' : ''}" data-kind="icons" data-id="${id}" data-v="no">Current</button>
    <button class="yes ${v === 'a' ? 'on' : ''}" data-kind="icons" data-id="${id}" data-v="a">Crest</button>
    <button class="yes ${v === 'b' ? 'on' : ''}" data-kind="icons" data-id="${id}" data-v="b">Porthole</button>
  </div>`;
  return `<div class="verdict">
    <button class="no ${v === 'no' ? 'on' : ''}" data-kind="${kind}" data-id="${id}" data-v="no">✕ Keep old</button>
    <button class="yes ${v === 'yes' ? 'on' : ''}" data-kind="${kind}" data-id="${id}" data-v="yes">✓ Use new</button>
  </div>`;
}

const shown = (kind: Kind, id: string) => {
  const v = decisions[kind][id];
  return filter === 'all' || (filter === 'pending' ? !v : filter === 'yes' ? !!v && v !== 'no' : v === filter);
};

function buildingCards() {
  let html = '';
  for (const era of ERAS) {
    const list = LIST.filter((b) => b.era === era.id && shown('buildings', b.id));
    if (!list.length) continue;
    html += `<h2>${era.name} <span>${list.length}</span></h2><div class="grid">`;
    for (const b of list) {
      const v = decisions.buildings[b.id];
      const note = MODELS_V2[b.id].notes.filter(Boolean).join('. ');
      html += `<article class="card ${v ?? ''}" data-id="${b.id}">
        <header><img class="ico" src="${buildingIconDataUrl(b.id, decisions.icons[b.id] === 'a' || decisions.icons[b.id] === 'b' ? decisions.icons[b.id] as 'a' | 'b' : 'old')}" alt=""><div><h3>${b.name}</h3><p>${eraName(b.era)} · ${b.size[0]}×${b.size[1]}${stagesOf(b.id).length > 1 ? ` · ${stagesOf(b.id).length} stages (top shown)` : ''}</p></div></header>
        <div class="pair">
          <figure><img data-thumb="${b.id}:old" alt="Current ${b.name}"><figcaption>Current</figcaption></figure>
          <figure class="new"><img data-thumb="${b.id}:new" alt="New ${b.name}"><figcaption>New</figcaption></figure>
        </div>
        <p class="note">${note}</p>
        <div class="row"><button class="inspect" data-inspect="${b.id}">Rotate &amp; compare</button>${verdictButtons('buildings', b.id)}</div>
      </article>`;
    }
    html += '</div>';
  }
  return html || `<p class="empty">Nothing here.</p>`;
}

function iconCards() {
  const all = [...LIST.map((b) => ({ id: b.id, name: b.name })), ...TOOLS].filter((x) => shown('icons', x.id));
  if (!all.length) return `<p class="empty">Nothing here.</p>`;
  return `<div class="icon-grid">${all.map((x) => {
    const v = decisions.icons[x.id];
    return `<article class="icard ${v ?? ''}">
      <h3>${x.name}</h3>
      <div class="ipair three">
        ${(['old', 'a', 'b'] as const).map((st) => `<figure class="${st !== 'old' ? 'new' : ''} ${v === st || (st === 'old' && v === 'no') ? 'picked' : ''}"><img src="${buildingIconDataUrl(x.id, st)}" width="64" height="64" alt=""><img src="${buildingIconDataUrl(x.id, st)}" width="30" height="30" alt=""><figcaption>${{ old: 'Current', a: 'Crest', b: 'Porthole' }[st]}</figcaption></figure>`).join('')}
      </div>
      ${verdictButtons('icons', x.id)}
    </article>`;
  }).join('')}</div>`;
}

function render() {
  const c = counts(tab);
  const cb = counts('buildings'), ci = counts('icons');
  app.innerHTML = `
    <div class="top">
      <div class="brand"><h1>Review the new look</h1><p>Approve each redesigned building and icon. Approved ones replace the current version in the game.</p></div>
      <nav class="tabs">
        <button data-tab="buildings" class="${tab === 'buildings' ? 'on' : ''}">Buildings <b>${cb.yes + cb.no}/${cb.total}</b></button>
        <button data-tab="icons" class="${tab === 'icons' ? 'on' : ''}">Icons <b>${ci.yes + ci.no}/${ci.total}</b></button>
      </nav>
    </div>
    <div class="bar">
      <div class="filters">${(['all', 'pending', 'yes', 'no'] as const).map((f) => `<button data-filter="${f}" class="${filter === f ? 'on' : ''}">${{ all: 'All', pending: `To review (${c.pending})`, yes: `Using new (${c.yes})`, no: `Keeping old (${c.no})` }[f]}</button>`).join('')}</div>
      <div class="bulk"><span id="save-state"></span><button data-bulk="yes">Use new for all remaining</button><button data-bulk="reset">Clear decisions</button></div>
    </div>
    <main>${tab === 'buildings' ? buildingCards() : iconCards()}</main>`;
  if (tab === 'buildings') queueThumbs();
}

/** Render thumbnails a few at a time so the page stays responsive. */
let queue: HTMLImageElement[] = [];
let pumping = false;
function queueThumbs() {
  queue = [...app.querySelectorAll<HTMLImageElement>('img[data-thumb]')];
  for (const img of queue) {
    const cached = thumbs.get(img.dataset.thumb!);
    if (cached) img.src = cached;
  }
  queue = queue.filter((i) => !i.src);
  if (!pumping) pump();
}
function pump() {
  pumping = queue.length > 0;
  if (!pumping) return;
  const t0 = performance.now();
  while (queue.length && performance.now() - t0 < 30) {
    const img = queue.shift()!;
    const [id, style] = img.dataset.thumb!.split(':') as [string, 'old' | 'new'];
    img.src = thumb(id, style);
  }
  requestAnimationFrame(pump);
}

app.addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest('button');
  if (!b) return;
  if (b.dataset.tab) { tab = b.dataset.tab as Kind; filter = 'all'; render(); return; }
  if (b.dataset.filter) { filter = b.dataset.filter as typeof filter; render(); return; }
  if (b.dataset.inspect) { inspect(b.dataset.inspect); return; }
  if (b.dataset.bulk === 'yes') {
    const ids = tab === 'buildings' ? LIST.map((x) => x.id) : [...LIST.map((x) => x.id), ...TOOLS.map((t) => t.id)];
    for (const id of ids) decisions[tab][id] ??= tab === 'icons' ? 'a' : 'yes';
    save(); render(); return;
  }
  if (b.dataset.bulk === 'reset') {
    if (!confirm(`Clear every ${tab === 'buildings' ? 'building' : 'icon'} decision?`)) return;
    decisions[tab] = {};
    save(); render(); return;
  }
  if (b.dataset.v) {
    const kind = b.dataset.kind as Kind, id = b.dataset.id!;
    const v = b.dataset.v as Verdict;
    if (decisions[kind][id] === v) delete decisions[kind][id];
    else decisions[kind][id] = v;
    save();
    const y = scrollY;
    render();
    scrollTo(0, y);
  }
});

// --- Inspector: both versions side by side, orbitable, animated -------------------------------------

const dlg = document.createElement('dialog');
dlg.className = 'inspector';
dlg.innerHTML = `<div class="ihead"><h3></h3><div class="stages"></div><button class="close" aria-label="Close">✕</button></div>
  <div class="iview"><canvas></canvas><span class="lab l">Current</span><span class="lab r">New</span></div>
  <div class="ifoot"></div>`;
document.body.appendChild(dlg);
const canvas = dlg.querySelector('canvas')!;
let viewer: { renderer: THREE.WebGLRenderer; scene: THREE.Scene; cam: THREE.PerspectiveCamera; controls: OrbitControls } | null = null;
let shownGroup: THREE.Group | null = null;
let anims: THREE.Object3D[] = [];
let shownLevel = 1;
let current = '';
let view: 'both' | 'old' | 'new' = 'both';

function inspect(id: string, level?: number) {
  current = id;
  const b = LIST.find((x) => x.id === id)!;
  const n = stagesOf(id).length;
  const lv = level ?? n;
  if (!viewer) {
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    setup(renderer);
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    const scene = stage(renderer);
    scene.background = new THREE.Color(0xa9cde0);
    const cam = new THREE.PerspectiveCamera(32, 1, 0.1, 300);
    const controls = new OrbitControls(cam, canvas);
    controls.enableDamping = true;
    controls.maxPolarAngle = Math.PI * 0.48;
    viewer = { renderer, scene, cam, controls };
  }
  if (shownGroup) viewer.scene.remove(shownGroup);
  const pair = new THREE.Group();
  const w = b.size[0] * 2;
  const old = createBuilding(id, 3, lv, 'old');
  const neu = createBuilding(id, 3, lv, 'new');
  old.position.x = -(w / 2 + 1);
  neu.position.x = w / 2 + 1;
  pair.add(old, neu);
  old.visible = view !== 'new';
  neu.visible = view !== 'old';
  if (view !== 'both') old.position.x = neu.position.x = 0;
  viewer.scene.add(pair);
  shownGroup = pair;
  anims = animatedParts(pair);
  dlg.querySelector('h3')!.textContent = b.name;
  shownLevel = lv;
  dlg.querySelector('.stages')!.innerHTML = (n > 1
    ? Array.from({ length: n }, (_, i) => `<button data-lv="${i + 1}" class="${i + 1 === lv ? 'on' : ''}">Stage ${i + 1}</button>`).join('')
    : '') + `<span class="sep"></span>` + (['both', 'old', 'new'] as const).map((v) => `<button data-view="${v}" class="${view === v ? 'on' : ''}">${{ both: 'Both', old: 'Current', new: 'New' }[v]}</button>`).join('');
  dlg.querySelector<HTMLElement>('.lab.l')!.style.display = view === 'both' ? '' : 'none';
  dlg.querySelector<HTMLElement>('.lab.r')!.style.display = view === 'both' ? '' : 'none';
  dlg.querySelector('.ifoot')!.innerHTML = verdictButtons('buildings', id);
  if (!dlg.open) dlg.showModal();
  resize();
  const c = frame(viewer.cam, view === 'old' ? old : view === 'new' ? neu : pair, view === 'both' ? 0.9 : 0.75);
  viewer.controls.target.copy(c);
  viewer.controls.update();
}

function resize() {
  if (!viewer) return;
  const r = canvas.parentElement!.getBoundingClientRect();
  viewer.renderer.setSize(r.width, r.height, false);
  viewer.cam.aspect = r.width / r.height;
  viewer.cam.updateProjectionMatrix();
}
addEventListener('resize', resize);

dlg.addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest('button');
  if (e.target === dlg || b?.classList.contains('close')) { dlg.close(); return; }
  if (b?.dataset.lv) inspect(current, +b.dataset.lv);
  if (b?.dataset.view) { view = b.dataset.view as typeof view; inspect(current, shownLevel); }
  if (b?.dataset.v) {
    const v = b.dataset.v as Verdict;
    if (decisions.buildings[current] === v) delete decisions.buildings[current];
    else decisions.buildings[current] = v;
    save();
    dlg.querySelector('.ifoot')!.innerHTML = verdictButtons('buildings', current);
    const y = scrollY;
    render();
    scrollTo(0, y);
  }
});

let last = performance.now();
function loop(now: number) {
  requestAnimationFrame(loop);
  if (!viewer || !dlg.open) return;
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  SHARED_UNIFORMS.uTime.value = now / 1000;
  animate(anims, now / 1000, dt);
  viewer.controls.update();
  viewer.renderer.render(viewer.scene, viewer.cam);
}
requestAnimationFrame(loop);

load().then(render);
