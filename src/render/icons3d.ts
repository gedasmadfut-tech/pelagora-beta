import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EMISSIVE, MAT } from './materials';
import { createModel } from './models';

/**
 * Build-menu icons rendered from the game's own 3D models: a three-quarter view,
 * a warm key light and a cool rim, on a transparent background. Rendered once on
 * demand into a small offscreen canvas and cached as data URLs.
 */

const SIZE = 160;
let ctx: { renderer: THREE.WebGLRenderer; scene: THREE.Scene; camera: THREE.PerspectiveCamera } | null = null;
const cache = new Map<string, string>();

function setup() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(SIZE, SIZE, false);
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.55;
  scene.add(new THREE.HemisphereLight(0xfff1dc, 0x23303a, 1.1));
  const key = new THREE.DirectionalLight(0xffe2b8, 2.6);
  key.position.set(-4, 7, 5);
  const rim = new THREE.DirectionalLight(0x9fd8ff, 1.6);
  rim.position.set(5, 3, -6);
  scene.add(key, rim);
  const camera = new THREE.PerspectiveCamera(24, 1, 0.1, 200);
  ctx = { renderer, scene, camera };
  return ctx;
}

/** Frame an object from the classic three-quarter angle and render it. */
function shoot(obj: THREE.Object3D) {
  const { renderer, scene, camera } = ctx ?? setup();
  // Emissive parts glow at a fixed, gentle level whatever the time of day.
  const saved = EMISSIVE.map(([m]) => m.emissiveIntensity);
  for (const [m, base] of EMISSIVE) m.emissiveIntensity = base * 0.7;

  scene.add(obj);
  const box = new THREE.Box3().setFromObject(obj);
  const sphere = box.getBoundingSphere(new THREE.Sphere());
  const dir = new THREE.Vector3(1, 0.78, 1.25).normalize();
  const dist = (sphere.radius / Math.sin(THREE.MathUtils.degToRad(camera.fov / 2))) * 0.84;
  camera.position.copy(sphere.center).addScaledVector(dir, dist);
  camera.lookAt(sphere.center);
  camera.updateProjectionMatrix();
  renderer.render(scene, camera);
  const url = renderer.domElement.toDataURL('image/png');
  scene.remove(obj);

  EMISSIVE.forEach(([m], i) => (m.emissiveIntensity = saved[i]));
  return url;
}

/** Extra props that are not buildings: the walkway and the demolish hammer. */
function tool(id: string) {
  const g = new THREE.Group();
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, rz = 0, ry = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.set(0, ry, rz);
    g.add(m);
  };
  if (id === 'walkway') {
    for (let i = 0; i < 5; i++) add(new THREE.BoxGeometry(0.34, 0.08, 1.4), MAT.concrete, -0.9 + i * 0.45, 0.3, 0);
    add(new THREE.BoxGeometry(2.4, 0.08, 0.08), MAT.hazard, 0, 0.36, 0.66);
    add(new THREE.BoxGeometry(2.4, 0.08, 0.08), MAT.hazard, 0, 0.36, -0.66);
    for (const x of [-1, 0, 1]) for (const z of [-0.55, 0.55]) add(new THREE.CylinderGeometry(0.06, 0.06, 0.6, 8), MAT.slate, x, 0, z);
    add(new THREE.BoxGeometry(2.8, 0.02, 2), MAT.sea, 0, -0.25, 0);
  } else {
    add(new THREE.CylinderGeometry(0.07, 0.08, 2, 10), MAT.copper, 0, 0, 0, -0.6);
    add(new THREE.BoxGeometry(0.9, 0.36, 0.36), MAT.alloy, -0.56, 0.84, 0, -0.6);
    add(new THREE.BoxGeometry(0.2, 0.42, 0.42), MAT.dark, -0.98, 0.56, 0, -0.6);
  }
  return g;
}

/** Shapes for goods: each good gets a recognisable prop, tinted with its colour. */
type Shape = 'barrel' | 'fronds' | 'bars' | 'cup' | 'bottle' | 'fish' | 'slab' | 'spool' | 'cloth' | 'scrap' | 'plates'
  | 'sand' | 'pane' | 'pellets' | 'vase' | 'wafer' | 'chip' | 'pod' | 'gems' | 'cherries' | 'loaf' | 'coral' | 'cane' | 'crate';
const GOOD_SHAPE: Record<string, Shape> = {
  water: 'barrel', kelp: 'fronds', nutrientBars: 'bars', kelpTea: 'cup', scrap: 'scrap', fish: 'fish', proteinFillets: 'slab',
  algae: 'pellets', fiber: 'spool', workwear: 'cloth', synthAle: 'bottle', alloy: 'plates', silica: 'sand', smartGlass: 'pane',
  bioplastic: 'pellets', bioGoods: 'vase', wafers: 'wafer', microchips: 'chip', climatePods: 'pod', coral: 'coral',
  coralBread: 'loaf', saltcane: 'cane', seaRum: 'bottle', coolantGel: 'barrel', coolingSuits: 'cloth', rareEarths: 'gems',
  coffeeCherries: 'cherries', heirloomCoffee: 'cup',
};

function goodModel(id: string, color: string) {
  const g = new THREE.Group();
  const tint = new THREE.MeshStandardMaterial({ color: new THREE.Color(color), roughness: 0.5, metalness: 0.05 });
  const shiny = new THREE.MeshStandardMaterial({ color: new THREE.Color(color), roughness: 0.15, metalness: 0.3 });
  const glow = new THREE.MeshStandardMaterial({ color: new THREE.Color(color), roughness: 0.3, emissive: new THREE.Color(color), emissiveIntensity: 0.45 });
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s: [number, number, number] = [1, 1, 1]) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    m.scale.set(...s);
    g.add(m);
    return m;
  };
  const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
  const cyl = (rt: number, rb: number, h: number, n = 20) => new THREE.CylinderGeometry(rt, rb, h, n);
  const sph = (r: number) => new THREE.SphereGeometry(r, 20, 14);
  switch (GOOD_SHAPE[id] ?? 'crate') {
    case 'barrel':
      add(cyl(0.45, 0.45, 1.1), tint, 0, 0.55);
      for (const y of [0.15, 0.55, 0.95]) add(cyl(0.47, 0.47, 0.08), MAT.dark, 0, y);
      add(cyl(0.12, 0.12, 0.1), MAT.alloy, 0.18, 1.12);
      break;
    case 'fronds':
      for (let i = 0; i < 5; i++) add(new THREE.ConeGeometry(0.12, 1.3, 8), tint, Math.cos(i * 1.3) * 0.25, 0.6, Math.sin(i * 1.3) * 0.25, Math.sin(i) * 0.3, 0, Math.cos(i * 2) * 0.3);
      add(cyl(0.4, 0.45, 0.15), MAT.concrete, 0, 0.05);
      break;
    case 'bars':
      for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) add(box(0.32, 0.2, 1), tint, -0.18 + j * 0.36, 0.1 + i * 0.22, 0, 0, i % 2 ? 0.08 : -0.05);
      add(box(0.74, 0.04, 0.6), MAT.white, 0, 0.7, 0);
      break;
    case 'cup':
      add(cyl(0.42, 0.32, 0.7), MAT.white, 0, 0.35);
      add(cyl(0.4, 0.4, 0.04), tint, 0, 0.71);
      add(new THREE.TorusGeometry(0.18, 0.05, 8, 16), MAT.white, 0.45, 0.38, 0, 0, 0, 0);
      add(cyl(0.6, 0.6, 0.05), MAT.offwhite, 0, 0.02);
      break;
    case 'bottle':
      add(cyl(0.3, 0.3, 0.8), shiny, 0, 0.4);
      add(cyl(0.1, 0.3, 0.3), shiny, 0, 0.95);
      add(cyl(0.1, 0.1, 0.3), shiny, 0, 1.25);
      add(cyl(0.12, 0.12, 0.08), MAT.dark, 0, 1.42);
      add(cyl(0.31, 0.31, 0.3), MAT.white, 0, 0.45);
      break;
    case 'fish':
      add(sph(0.5), tint, 0, 0.45, 0, 0, 0, 0, [1.4, 0.65, 0.5]);
      add(new THREE.ConeGeometry(0.35, 0.5, 4), tint, -0.85, 0.45, 0, 0, 0, Math.PI / 2, [1, 1, 0.3]);
      add(sph(0.07), MAT.dark, 0.5, 0.55, 0.2);
      break;
    case 'slab':
      add(box(1.1, 0.25, 0.7), tint, 0, 0.14, 0, 0, 0.3);
      add(box(1.0, 0.04, 0.6), MAT.white, 0, 0.29, 0, 0, 0.3);
      add(box(1.3, 0.06, 0.95), MAT.offwhite, 0, 0.0, 0, 0, 0.3);
      break;
    case 'spool':
      add(cyl(0.5, 0.5, 0.12), MAT.copper, 0, 0.06);
      add(cyl(0.38, 0.38, 0.8), tint, 0, 0.5);
      add(cyl(0.5, 0.5, 0.12), MAT.copper, 0, 0.96);
      break;
    case 'cloth':
      for (let i = 0; i < 3; i++) add(box(1.0, 0.18, 0.8), tint, 0, 0.1 + i * 0.2, 0, 0, i * 0.12 - 0.12);
      add(box(0.3, 0.05, 0.3), MAT.white, 0.2, 0.62, 0.1);
      break;
    case 'scrap':
      add(box(0.6, 0.35, 0.4), tint, -0.2, 0.18, 0.1, 0, 0.5, 0.1);
      add(box(0.5, 0.15, 0.6), MAT.rust, 0.25, 0.1, -0.1, 0, -0.3);
      add(cyl(0.12, 0.12, 0.9), MAT.alloy, 0.05, 0.45, 0, 0.2, 0, 0.9);
      add(box(0.3, 0.3, 0.3), MAT.rust, 0.1, 0.45, 0.2, 0.4, 0.3);
      break;
    case 'plates':
      for (let i = 0; i < 4; i++) add(box(1.0, 0.1, 0.7), shiny, i * 0.03, 0.06 + i * 0.12, 0, 0, i * 0.06);
      break;
    case 'sand':
      add(new THREE.ConeGeometry(0.75, 0.65, 24), tint, 0, 0.32);
      break;
    case 'pane':
      add(box(0.9, 1.1, 0.06), new THREE.MeshStandardMaterial({ color: new THREE.Color(color), roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.75, emissive: new THREE.Color(color), emissiveIntensity: 0.2 }), 0, 0.62);
      add(box(1.0, 0.08, 0.12), MAT.alloy, 0, 0.06);
      add(box(1.0, 0.08, 0.12), MAT.alloy, 0, 1.18);
      break;
    case 'pellets':
      for (let i = 0; i < 9; i++) add(sph(0.2), shiny, Math.cos(i * 2.4) * 0.35 * (i % 3 ? 1 : 0.3), 0.18 + (i > 5 ? 0.25 : 0), Math.sin(i * 2.4) * 0.35 * (i % 3 ? 1 : 0.3));
      break;
    case 'vase':
      add(sph(0.45), shiny, 0, 0.45, 0, 0, 0, 0, [1, 1.1, 1]);
      add(cyl(0.18, 0.25, 0.35), shiny, 0, 1.0);
      break;
    case 'wafer':
      add(cyl(0.62, 0.62, 0.06, 40), shiny, 0, 0.3, 0, 0.5);
      add(cyl(0.45, 0.45, 0.1), MAT.dark, 0, 0.05);
      break;
    case 'chip':
      add(box(0.8, 0.12, 0.8), MAT.dark, 0, 0.1);
      add(box(0.45, 0.05, 0.45), glow, 0, 0.18);
      for (let i = 0; i < 4; i++) for (const s of [-1, 1]) {
        add(box(0.06, 0.04, 0.2), MAT.copper, -0.3 + i * 0.2, 0.06, s * 0.48);
        add(box(0.2, 0.04, 0.06), MAT.copper, s * 0.48, 0.06, -0.3 + i * 0.2);
      }
      break;
    case 'pod':
      add(cyl(0.55, 0.6, 0.25), MAT.white, 0, 0.12);
      add(new THREE.SphereGeometry(0.5, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), glow, 0, 0.25);
      break;
    case 'gems':
      add(new THREE.OctahedronGeometry(0.4), shiny, 0, 0.45, 0, 0, 0.4, 0, [1, 1.3, 1]);
      add(new THREE.OctahedronGeometry(0.25), shiny, 0.45, 0.25, 0.2, 0.3);
      add(new THREE.OctahedronGeometry(0.2), shiny, -0.4, 0.2, 0.25, 0.5);
      break;
    case 'cherries':
      for (let i = 0; i < 6; i++) add(sph(0.22), shiny, Math.cos(i) * 0.3, 0.2 + (i % 2) * 0.22, Math.sin(i) * 0.3);
      add(new THREE.ConeGeometry(0.15, 0.5, 6), MAT.leaf, 0, 0.7, 0, 0, 0, 0.6, [1, 1, 0.3]);
      break;
    case 'loaf':
      add(new THREE.CapsuleGeometry(0.35, 0.6, 6, 16), tint, 0, 0.35, 0, 0, 0, Math.PI / 2, [1, 1, 1.1]);
      for (const x of [-0.25, 0, 0.25]) add(box(0.05, 0.06, 0.5), MAT.white, x, 0.68, 0, 0, 0.4);
      break;
    case 'coral':
      add(cyl(0.08, 0.12, 0.9), tint, 0, 0.45);
      add(cyl(0.06, 0.08, 0.6), tint, 0.22, 0.65, 0, 0, 0, -0.6);
      add(cyl(0.06, 0.08, 0.55), tint, -0.22, 0.6, 0, 0, 0, 0.7);
      for (const [x, y] of [[0, 0.92], [0.42, 0.85], [-0.4, 0.8]]) add(sph(0.1), tint, x, y, 0);
      break;
    case 'cane':
      for (let i = 0; i < 5; i++) add(cyl(0.07, 0.07, 1.2), tint, -0.3 + i * 0.15, 0.25, 0, Math.PI / 2 - 0.15, 0.3 + i * 0.05);
      add(cyl(0.1, 0.1, 0.5), MAT.thatch, 0, 0.25, 0, 0, 0, Math.PI / 2);
      break;
    default: {
      add(box(1, 0.9, 1), tint, 0, 0.45);
      for (const y of [0.06, 0.84]) add(box(1.04, 0.1, 1.04), MAT.dark, 0, y);
    }
  }
  return g;
}

/** Data URL of a building's icon (or 'walkway' / 'demolish'). */
export function buildingIconUrl(type: string) {
  let url = cache.get(type);
  if (!url) {
    try {
      url = shoot(type === 'walkway' || type === 'demolish' ? tool(type) : createModel(type, 7));
    } catch (err) {
      console.error(`icon ${type}:`, err);
      url = '';
    }
    cache.set(type, url);
  }
  return url;
}

/** Data URL of a good's icon. */
export function goodIconUrl(id: string, color: string) {
  const key = `good:${id}`;
  let url = cache.get(key);
  if (!url) {
    url = shoot(goodModel(id, color));
    cache.set(key, url);
  }
  return url;
}
