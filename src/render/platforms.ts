import * as THREE from 'three';
import { CELL, PLATFORM_TOP } from '../config';
import type { GameMap } from '../world/map';
import { MAT } from './materials';

/**
 * The build grid over buildable ground, plus drowned ruins and vent cones in
 * the sea. The ground itself is natural terrain (see terrainMesh.ts).
 */
export function buildPlatforms(map: GameMap) {
  const group = new THREE.Group();
  const tiles = [...map.tiles.values()];

  // Grid overlay: each cell's top/left edge, plus right/bottom where the platform ends.
  const pts: number[] = [];
  const y = PLATFORM_TOP + 0.015;
  const seg = (x1: number, z1: number, x2: number, z2: number) => pts.push(x1 * CELL, y, z1 * CELL, x2 * CELL, y, z2 * CELL);
  for (const t of tiles) {
    seg(t.x, t.z, t.x + 1, t.z);
    seg(t.x, t.z, t.x, t.z + 1);
    if (!map.tile(t.x + 1, t.z)) seg(t.x + 1, t.z, t.x + 1, t.z + 1);
    if (!map.tile(t.x, t.z + 1)) seg(t.x, t.z + 1, t.x + 1, t.z + 1);
  }
  const gridGeo = new THREE.BufferGeometry();
  gridGeo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  const gridMat = new THREE.LineBasicMaterial({ color: 0x1d2a14, transparent: true, opacity: 0.05, depthWrite: false });
  const grid = new THREE.LineSegments(gridGeo, gridMat);
  grid.visible = false;
  group.add(grid);

  for (const p of map.props) {
    if (p.type === 'ruinTower') group.add(ruinTower(p.x, p.z, p.h, p.w, p.tilt));
    if (p.type === 'ventPlume') group.add(ventPlume(p.x, p.z, p.h, p.w));
  }

  return {
    group,
    /** Show the grid only while building, as in Anno. */
    setGridEmphasis(on: boolean) {
      grid.visible = on;
      gridMat.opacity = 0.3;
      gridMat.color.set(0xf4f0d8);
    },
  };
}

/** A volcanic vent cone rising from the sea, glowing at its crater. */
function ventPlume(cx: number, cz: number, h: number, w: number) {
  const g = new THREE.Group();
  const cone = new THREE.Mesh(new THREE.ConeGeometry(w * CELL, h, 10, 1, true), MAT.basalt);
  cone.position.y = h / 2 - 1;
  g.add(cone);
  const crater = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.32, w * 0.32, 0.3, 10), MAT.magma);
  crater.position.y = h * 0.62 - 1;
  g.add(crater);
  for (let i = 0; i < 3; i++) {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), MAT.steam);
    puff.scale.setScalar(0.9 + i * 0.5);
    puff.position.set(i * 0.4, h * 0.62 + 1 + i * 1.6, -i * 0.3);
    puff.userData = { bob: 0.4, baseY: puff.position.y, phase: i * 2 };
    g.add(puff);
  }
  g.position.set(cx * CELL, 0, cz * CELL);
  g.traverse((o) => {
    if (o instanceof THREE.Mesh && o.material !== MAT.steam) o.castShadow = true;
  });
  return g;
}

/** A drowned skyscraper leaning out of the sea. */
function ruinTower(cx: number, cz: number, h: number, w: number, tiltDeg: number) {
  const g = new THREE.Group();
  const W = w * CELL * 0.8;
  const body = new THREE.Mesh(new THREE.BoxGeometry(W, h, W), MAT.concrete);
  body.position.y = h / 2 - 6;
  g.add(body);
  // Dark window bands.
  for (let y = -4; y < h - 7; y += 2.2) {
    const band = new THREE.Mesh(new THREE.BoxGeometry(W + 0.08, 0.7, W + 0.08), MAT.concreteDark);
    band.position.y = y;
    g.add(band);
  }
  // Broken top: an offset, smaller block and an exposed rusty frame.
  const top = new THREE.Mesh(new THREE.BoxGeometry(W * 0.6, 3, W * 0.7), MAT.concrete);
  top.position.set(W * 0.18, h - 6 + 1.5, -W * 0.1);
  top.rotation.z = 0.12;
  g.add(top);
  const beam = new THREE.Mesh(new THREE.BoxGeometry(0.3, 4, 0.3), MAT.rust);
  beam.position.set(-W * 0.35, h - 6 + 2, W * 0.35);
  beam.rotation.x = 0.3;
  g.add(beam);

  g.position.set(cx * CELL, 0, cz * CELL);
  g.rotation.set(THREE.MathUtils.degToRad(tiltDeg * 0.6), (cx * 0.37) % Math.PI, THREE.MathUtils.degToRad(tiltDeg));
  g.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  return g;
}
