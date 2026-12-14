import * as THREE from 'three';

const std = (color: number, roughness: number, metalness = 0, extra: THREE.MeshStandardMaterialParameters = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });

/** Shared material library: composite white, teal glass, amber light, rust scrap. */
export const MAT = {
  white: std(0xc4ccd0, 0.7, 0.05),
  offwhite: std(0xa9b3b8, 0.7, 0.05),
  dark: std(0x2a333d, 0.45, 0.6),
  slate: std(0x4c5b64, 0.7, 0.2),
  glass: std(0x2f8f9c, 0.08, 0.4, { emissive: 0x0a3a40, emissiveIntensity: 0.5 }),
  dome: std(0x7fd0d8, 0.05, 0.2, { transparent: true, opacity: 0.45, depthWrite: false }),
  pool: std(0x1d6f73, 0.1, 0.1),
  kelp: std(0x2f7d55, 0.8),
  leaf: std(0x4fae6a, 0.8),
  rust: std(0x8a5236, 0.9, 0.2),
  hazard: std(0xe0a030, 0.5, 0.3),
  solar: std(0x1b2a4a, 0.22, 0.7),
  concrete: std(0x6f6b66, 0.95),
  concreteDark: std(0x4a4744, 0.95),
  sand: std(0xd9cfa8, 0.9),
  teal: std(0x3fb7c4, 0.4, 0.2),
  coral: std(0xe07a5f, 0.6),
  sea: std(0x1f5a6b, 0.15, 0.1),
  copper: std(0xb8743f, 0.35, 0.7),
  alloy: std(0x9aa8b4, 0.3, 0.8),
  indigo: std(0x4d5bd6, 0.5, 0.1),
  pink: std(0xe36aae, 0.55),
  basalt: std(0x3a3532, 0.95),
  clay: std(0xb46a48, 0.85),
  thatch: std(0xc9a36a, 0.9),
  steam: std(0xe8e4dc, 1, 0, { transparent: true, opacity: 0.35, depthWrite: false }),
  // Emissive (light-emitting) materials. Their glow is scaled by time of day.
  amber: std(0xffb04a, 0.4, 0, { emissive: 0xff9a2e, emissiveIntensity: 1 }),
  window: std(0x3a3020, 0.3, 0, { emissive: 0xffb45a, emissiveIntensity: 1 }),
  cyan: std(0x5ff6ff, 0.3, 0, { emissive: 0x3ce8ff, emissiveIntensity: 1 }),
  beacon: std(0xff4a4a, 0.3, 0, { emissive: 0xff3030, emissiveIntensity: 1 }),
  violet: std(0xb48cff, 0.3, 0, { emissive: 0x9a6cff, emissiveIntensity: 1 }),
  algae: std(0x3fae5a, 0.2, 0, { emissive: 0x2fd86a, emissiveIntensity: 1 }),
  smartGlass: std(0x7ff0ff, 0.05, 0.3, { emissive: 0x2fb8d0, emissiveIntensity: 1, transparent: true, opacity: 0.8 }),
  magma: std(0xff6a2a, 0.5, 0, { emissive: 0xff4a10, emissiveIntensity: 1 }),
  lantern: std(0xffd27a, 0.4, 0, { emissive: 0xffb84a, emissiveIntensity: 1 }),
  chip: std(0x62ffb0, 0.3, 0.2, { emissive: 0x2fd890, emissiveIntensity: 1 }),
  shield: std(0xc8b8ff, 0.3, 0.1, { emissive: 0x8a6aff, emissiveIntensity: 1, transparent: true, opacity: 0.85 }),
};

/** Emissive materials and their base glow, so time of day can scale them. */
export const EMISSIVE: [THREE.MeshStandardMaterial, number][] = [
  [MAT.amber, 1.0],
  [MAT.window, 1.0],
  [MAT.cyan, 0.7],
  [MAT.beacon, 1.5],
  [MAT.glass, 0.5],
  [MAT.violet, 0.8],
  [MAT.algae, 0.35],
  [MAT.smartGlass, 0.5],
  [MAT.magma, 1.6],
  [MAT.lantern, 1.0],
  [MAT.chip, 0.8],
  [MAT.shield, 1.0],
];

export function setGlow(level: number) {
  for (const [m, base] of EMISSIVE) m.emissiveIntensity = base * level;
}
