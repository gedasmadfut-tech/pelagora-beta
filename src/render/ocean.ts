import * as THREE from 'three';
import { MAX_DEPTH, type Terrain } from '../world/terrain';
import { CLOUD_GLSL } from './shading';

/**
 * Stylised animated ocean. Large, low-frequency swells displace the vertices.
 * Fine ripples only bend the per-pixel normal, so detail stays cheap.
 * The mesh follows the camera, and waves are evaluated in world space, so
 * moving the mesh never shows a seam. A flat ring carries the sea out to the
 * horizon. A depth texture baked from the terrain gives turquoise shallows,
 * visible sand and surf along every coast.
 */

const WAVES = /* glsl */ `
float swell(vec2 p, float t) {
  float h = 0.0;
  h += 0.20 * sin(dot(p, vec2( 0.070,  0.030)) + t * 0.80);
  h += 0.13 * sin(dot(p, vec2(-0.050,  0.110)) + t * 1.05);
  h += 0.08 * sin(dot(p, vec2( 0.160, -0.090)) + t * 1.40);
  h += 0.05 * sin(dot(p, vec2(-0.210, -0.170)) + t * 1.70);
  return h;
}
float ripple(vec2 p, float t) {
  float h = 0.0;
  h += 0.040 * sin(dot(p, vec2( 0.92,  0.53)) + t * 1.9);
  h += 0.032 * sin(dot(p, vec2(-0.71,  1.13)) + t * 2.3);
  h += 0.022 * sin(dot(p, vec2( 2.43, -0.91)) + t * 3.1);
  h += 0.016 * sin(dot(p, vec2(-0.66, -3.21)) + t * 3.7);
  h += 0.010 * sin(dot(p, vec2( 4.10,  2.70)) + t * 4.6);
  return h;
}
`;

// Per-region sea state. Regions split at uSplitX (world x): .x = The Shallows, .y = Ember Reach.
const SEA_STATE = /* glsl */ `
uniform float uSplitX;
uniform vec2 uMurk;
uniform vec2 uBloom;
uniform vec4 uStorm; // x, z, radius, strength 0-1
float regionMix(float x) { return smoothstep(uSplitX - 20.0, uSplitX + 20.0, x); }
float stormAt(vec2 p) {
  if (uStorm.w <= 0.0) return 0.0;
  return uStorm.w * (1.0 - smoothstep(uStorm.z * 0.6, uStorm.z * 1.3, distance(p, uStorm.xy)));
}
uniform sampler2D uDepthTex;
uniform vec4 uDepthRect; // minX, minZ, width, depth (world units)
uniform vec2 uCenter;
float seaDepth(vec2 p) {
  vec2 uv = (p - uDepthRect.xy) / uDepthRect.zw;
  if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) return ${MAX_DEPTH.toFixed(1)};
  return texture2D(uDepthTex, uv).r * ${MAX_DEPTH.toFixed(1)};
}
uniform float uHQ;
float pondAt(vec2 p) {
  vec2 uv = (p - uDepthRect.xy) / uDepthRect.zw;
  if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) return 0.0;
  return texture2D(uDepthTex, uv).g * step(0.5, uHQ);
}
// Waves flatten out near the edge of the moving mesh (where the flat horizon ring takes over) and in the shallows.
// On High, ponds lie almost still.
float waveAmp(vec2 p) {
  return (1.0 - smoothstep(330.0, 470.0, distance(p, uCenter))) * (0.25 + 0.75 * smoothstep(0.0, 5.0, seaDepth(p))) * (1.0 - 0.85 * pondAt(p));
}
float hash21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x), mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x), u.y);
}
`;

const vertexShader = /* glsl */ `
uniform float uTime;
varying vec3 vWorld;
varying float vH;
#include <common>
#include <fog_pars_vertex>
${WAVES}
${SEA_STATE}
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  float h = swell(wp.xz, uTime) * (1.0 + 2.2 * stormAt(wp.xz)) * waveAmp(wp.xz);
  wp.y += h;
  vH = h;
  vWorld = wp.xyz;
  vec4 mvPosition = viewMatrix * wp;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}
`;

const fragmentShader = /* glsl */ `
uniform float uTime;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform vec3 uSky;
uniform vec3 uDeep;
uniform vec3 uShallow;
uniform vec3 uLagoon;
uniform vec3 uSand;
varying vec3 vWorld;
varying float vH;
#include <common>
#include <fog_pars_fragment>
${CLOUD_GLSL.replace('uniform float uTime;', '')}
${WAVES}
${SEA_STATE}
float heightAt(vec2 p, float rf) { return swell(p, uTime) * waveAmp(p) + ripple(p, uTime) * rf; }
void main() {
  float dist = distance(cameraPosition, vWorld);
  float rf = 1.0 - smoothstep(70.0, 300.0, dist);
  float e = 0.15;
  vec2 p = vWorld.xz;
  float h0 = heightAt(p, rf);
  float hx = heightAt(p + vec2(e, 0.0), rf);
  float hz = heightAt(p + vec2(0.0, e), rf);
  vec3 N = normalize(vec3(-(hx - h0) / e, 1.0, -(hz - h0) / e));
  // High: a finer, drifting layer of capillary ripples on top of the waves.
  if (uHQ > 0.5) {
    float fe = 0.06;
    vec2 q = p * 2.2;
    vec2 d1 = vec2(uTime * 0.35, uTime * 0.22), d2 = vec2(-uTime * 0.28, uTime * 0.31);
    float f0 = vnoise(q + d1) + vnoise(q * 1.9 + d2) * 0.6;
    float fx = vnoise(q + vec2(fe, 0.0) + d1) + vnoise((q + vec2(fe, 0.0)) * 1.9 + d2) * 0.6;
    float fz = vnoise(q + vec2(0.0, fe) + d1) + vnoise((q + vec2(0.0, fe)) * 1.9 + d2) * 0.6;
    N = normalize(N + vec3(-(fx - f0), 0.0, -(fz - f0)) / fe * 0.035 * rf);
  }

  vec3 V = normalize(cameraPosition - vWorld);
  float ndv = max(dot(N, V), 0.0);
  float fres = 0.03 + 0.8 * pow(1.0 - ndv, 5.0);

  vec3 R = reflect(-V, N);
  float sd = max(dot(R, uSunDir), 0.0);
  float spec = pow(sd, 600.0) * 2.5 + pow(sd, 60.0) * 0.12;

  float crest = clamp(vH * 1.6 + 0.45, 0.0, 1.0);
  float cloud = cloudShadow(p);
  float sunWrap = (max(dot(N, uSunDir), 0.0) * 0.35 + 0.65) * (0.75 + 0.25 * cloud);
  vec3 body = mix(uDeep, uShallow, crest * 0.55) * sunWrap;

  // Shallows: turquoise over sand banks, the sea floor showing through near the shore.
  float depth = seaDepth(p);
  float lagoon = pow(1.0 - smoothstep(0.0, 11.0, depth), 1.6);
  body = mix(body, uLagoon * sunWrap, lagoon * 0.92);
  float clear = 1.0 - smoothstep(0.0, 1.8, depth);
  float caust = vnoise(p * 0.9 + vec2(uTime * 0.25, uTime * 0.18)) * vnoise(p * 1.3 - vec2(uTime * 0.2, -uTime * 0.12));
  body = mix(body, uSand * sunWrap * (0.85 + caust * 0.5), clear * 0.6);
  fres *= 1.0 - lagoon * 0.4;

  // Ocean Health: polluted water turns a murky olive-brown, with drifting slicks.
  float rm = regionMix(p.x);
  float murk = mix(uMurk.x, uMurk.y, rm);
  float slick = smoothstep(0.62, 0.78, vnoise(p * 0.045 + vec2(uTime * 0.01, -uTime * 0.007))) * smoothstep(0.25, 0.8, murk);
  body = mix(body, vec3(0.16, 0.17, 0.08) * sunWrap, murk * 0.7);
  body = mix(body, vec3(0.05, 0.04, 0.04), slick * 0.75);
  spec *= 1.0 - slick * 0.4;

  // Storms: darker, greyer sea and white foam on the crests.
  float st = stormAt(p);
  body = mix(body, vec3(0.08, 0.11, 0.13), st * 0.6);
  body += vec3(0.6) * st * smoothstep(0.25, 0.6, vH) * 0.5;

  vec3 sky = uSky;
  if (uHQ > 0.5) {
    // Deep water absorbs light; crests let sunlight through; the sky reflection brightens to the horizon.
    body *= mix(1.0, 0.78, smoothstep(6.0, ${MAX_DEPTH.toFixed(1)}, depth));
    body += uLagoon * 0.22 * smoothstep(0.05, 0.45, vH) * (0.5 + 0.5 * max(dot(N, uSunDir), 0.0)) * (1.0 - lagoon);
    body *= 0.92 + 0.16 * caust * (1.0 - smoothstep(0.0, 4.0, depth));
    sky = mix(uSky * 0.82, uSky * 1.12, pow(1.0 - clamp(R.y, 0.0, 1.0), 3.0));
    fres = 0.02 + 0.9 * pow(1.0 - ndv, 5.0);
    fres *= 1.0 - lagoon * 0.4;
    // Glitter: tiny sparks where the ripples face the sun.
    float gl = step(0.993, hash21(floor(p * 6.0) + floor(uTime * 3.0))) * smoothstep(0.975, 0.997, sd) * rf;
    spec += gl * 2.0;
  }
  vec3 col = mix(body, sky, fres) + uSunColor * spec * max(uSunDir.y + 0.15, 0.0) * cloud;

  // Surf: a foam line at the water's edge and waves rolling in over the shallows.
  float fn = vnoise(p * 0.7 + vec2(uTime * 0.2, 0.0));
  float shore = 1.0 - smoothstep(0.05, 0.45 + fn * 0.6, depth);
  float roll = smoothstep(0.78, 1.0, sin(depth * 2.6 - uTime * 1.5 + fn * 3.0));
  roll *= (1.0 - smoothstep(0.4, 2.8, depth)) * smoothstep(0.35, 0.65, vnoise(p * 0.3 - uTime * 0.04));
  float foam = clamp(shore * (0.55 + 0.45 * fn) + roll * 0.7, 0.0, 1.0) * (1.0 - murk * 0.5);
  float pond = pondAt(p);
  if (pond > 0.0) {
    // Ponds: still, clear fresh water. A smooth fade from pale sand at the rim to a deep green-teal,
    // a clean mirror of the sky, and no surf.
    float pd = smoothstep(0.0, 2.6, depth);
    vec3 rim = vec3(0.2, 0.32, 0.22) * sunWrap;
    vec3 midP = vec3(0.06, 0.24, 0.22) * sunWrap;
    vec3 deepP = vec3(0.02, 0.09, 0.1) * sunWrap;
    vec3 pc = mix(rim, midP, smoothstep(0.0, 0.7, depth));
    pc = mix(pc, deepP, pd);
    // Soft drifting light on the surface, so it reads as water rather than paint.
    pc *= 0.93 + 0.14 * vnoise(p * 0.6 + vec2(uTime * 0.05, uTime * 0.03));
    vec3 Np = normalize(mix(N, vec3(0.0, 1.0, 0.0), 0.75));
    float ndvP = max(dot(Np, V), 0.0);
    float fresP = 0.02 + 0.75 * pow(1.0 - ndvP, 5.0);
    vec3 Rp = reflect(-V, Np);
    float sp = pow(max(dot(Rp, uSunDir), 0.0), 900.0) * 2.0;
    vec3 pondCol = mix(pc, uSky * 0.9, fresP * smoothstep(0.1, 0.8, depth)) + uSunColor * sp * max(uSunDir.y + 0.15, 0.0) * cloud;
    col = mix(col, pondCol, pond);
    // A thin damp ring at the edge instead of breaking surf.
    foam *= 1.0 - pond;
    foam += pond * (1.0 - smoothstep(0.0, 0.12 + fn * 0.1, depth)) * 0.35;
  }
  if (uHQ > 0.5) {
    // Lacy foam: broken into cells and threads instead of a flat band, with a soft trailing edge.
    float lace = vnoise(p * 3.4 + vec2(uTime * 0.3, -uTime * 0.2)) * 0.6 + vnoise(p * 7.5 - uTime * 0.25) * 0.4;
    float trail = (1.0 - smoothstep(0.3, 1.4 + fn, depth)) * 0.35;
    foam = clamp(foam * (0.55 + 0.9 * lace) + trail * smoothstep(0.55, 0.8, lace) * (1.0 - pond), 0.0, 1.0) * (1.0 - murk * 0.5);
  }
  vec3 foamCol = mix(uSky, vec3(1.0), 0.55) * (0.55 + 0.45 * sunWrap);
  col = mix(col, foamCol, foam * 0.85);

  // Bloom events: bioluminescent plankton sparkling in the water.
  float bloom = mix(uBloom.x, uBloom.y, rm);
  if (bloom > 0.0) {
    vec2 drift = vec2(uTime * 0.06, uTime * 0.04);
    float n = 0.55 * vnoise(p * 0.08 + drift) + 0.3 * vnoise(p * 0.21 - drift) + 0.15 * vnoise(p * 0.55 + drift * 2.0);
    float glow = smoothstep(0.5, 0.78, n) * bloom;
    // Twinkling points of light inside the glowing patches.
    vec2 cell = floor(p * 1.5);
    float tw = step(0.97, hash21(cell + floor(uTime * 2.0 + hash21(cell) * 7.0)));
    tw *= smoothstep(0.32, 0.08, length(fract(p * 1.5) - 0.5));
    col += vec3(0.15, 0.95, 0.9) * (glow * 0.7 + tw * glow * 1.5) + vec3(0.0, 0.12, 0.14) * bloom;
  }
  gl_FragColor = vec4(col, 1.0);
  #include <fog_fragment>
}
`;

/**
 * Inland ponds: water that cannot reach the open sea. Flood-fills from the map edge through
 * every cell below sea level; what is left unreached is a pond. Blurred so the edge is soft.
 */
function pondMask(h: Float32Array, nx: number, nz: number) {
  const open = new Uint8Array(nx * nz);
  const queue = new Int32Array(nx * nz);
  let head = 0, tail = 0;
  const push = (k: number) => { if (!open[k] && h[k] < 0.05) { open[k] = 1; queue[tail++] = k; } };
  for (let i = 0; i < nx; i++) { push(i); push((nz - 1) * nx + i); }
  for (let j = 0; j < nz; j++) { push(j * nx); push(j * nx + nx - 1); }
  while (head < tail) {
    const k = queue[head++], i = k % nx, j = (k - i) / nx;
    if (i > 0) push(k - 1);
    if (i < nx - 1) push(k + 1);
    if (j > 0) push(k - nx);
    if (j < nz - 1) push(k + nx);
  }
  // Land counts as "not open sea" too; only below-sea-level cells that the fill missed are ponds.
  const m = new Float32Array(nx * nz);
  for (let k = 0; k < m.length; k++) m[k] = !open[k] && h[k] < 0.05 ? 1 : 0;
  // The water mask stays sharp (texture filtering softens it; ponds only meet land), and a wide
  // blur marks the banks around each pond.
  return { water: m, near: blur(m, nx, nz, 9, 2) };
}

/** Separable box blur, `passes` times with radius `r`. */
function blur(src: Float32Array, nx: number, nz: number, r: number, passes: number) {
  let a = src;
  for (let p = 0; p < passes; p++) {
    const tmp = new Float32Array(a.length), out = new Float32Array(a.length);
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      let s = 0, n = 0;
      for (let d = -r; d <= r; d++) { const x = i + d; if (x >= 0 && x < nx) { s += a[j * nx + x]; n++; } }
      tmp[j * nx + i] = s / n;
    }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      let s = 0, n = 0;
      for (let d = -r; d <= r; d++) { const z = j + d; if (z >= 0 && z < nz) { s += tmp[z * nx + i]; n++; } }
      out[j * nx + i] = s / n;
    }
    a = out;
  }
  return a;
}

const SIZE = 1000;
const SEGS = 250;

export class Ocean {
  readonly mesh: THREE.Mesh;
  readonly uniforms = {
    uTime: { value: 0 },
    uSunDir: { value: new THREE.Vector3(0, 1, 0) },
    uSunColor: { value: new THREE.Color(1, 1, 1) },
    uSky: { value: new THREE.Color(0x9ccbe0) },
    uDeep: { value: new THREE.Color(0x0a3644) },
    uShallow: { value: new THREE.Color(0x2b9a9c) },
    uSplitX: { value: 246 },
    uMurk: { value: new THREE.Vector2(0, 0) },
    uBloom: { value: new THREE.Vector2(0, 0) },
    uStorm: { value: new THREE.Vector4(0, 0, 1, 0) },
    uLagoon: { value: new THREE.Color(0x3fc2bc) },
    uSand: { value: new THREE.Color(0xd8c690) },
    uDepthTex: { value: null as THREE.Texture | null },
    uDepthRect: { value: new THREE.Vector4(0, 0, 1, 1) },
    uCenter: { value: new THREE.Vector2() },
    uCloudAmt: { value: 1 },
    uHQ: { value: 0 },
  };
  readonly far: THREE.Mesh;
  /** Depth and pond masks over the terrain grid, shared with the ground shader. */
  depthTex!: THREE.DataTexture;

  constructor(terrain: Terrain, sharedTime: { value: number }, cloudAmt: { value: number }) {
    const geo = new THREE.PlaneGeometry(SIZE, SIZE, SEGS, SEGS);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, this.uniforms]),
      fog: true,
    });
    // UniformsUtils.merge clones: point our handles at the material's copies.
    Object.assign(this.uniforms, {
      uTime: mat.uniforms.uTime,
      uSunDir: mat.uniforms.uSunDir,
      uSunColor: mat.uniforms.uSunColor,
      uSky: mat.uniforms.uSky,
      uDeep: mat.uniforms.uDeep,
      uShallow: mat.uniforms.uShallow,
      uSplitX: mat.uniforms.uSplitX,
      uMurk: mat.uniforms.uMurk,
      uBloom: mat.uniforms.uBloom,
      uStorm: mat.uniforms.uStorm,
      uLagoon: mat.uniforms.uLagoon,
      uSand: mat.uniforms.uSand,
      uDepthTex: mat.uniforms.uDepthTex,
      uDepthRect: mat.uniforms.uDepthRect,
      uCenter: mat.uniforms.uCenter,
      uHQ: mat.uniforms.uHQ,
    });
    // Share the clock and cloud cover with the land, so cloud shadows line up.
    mat.uniforms.uTime = sharedTime;
    mat.uniforms.uCloudAmt = cloudAmt;
    this.uniforms.uTime = sharedTime;
    this.uniforms.uCloudAmt = cloudAmt;

    // Depth below sea level, baked from the terrain heightfield.
    const { nx, nz } = terrain;
    const cells = nx * nz;
    const pond = pondMask(terrain.heights, nx, nz);
    // R: depth. G: pond water. B: near a pond (wider), so the ground can turn into a grassy bank.
    const data = new Uint8Array(cells * 4);
    for (let i = 0; i < cells; i++) {
      data[i * 4] = Math.round(Math.min(1, Math.max(0, -terrain.heights[i] / MAX_DEPTH)) * 255);
      data[i * 4 + 1] = Math.round(pond.water[i] * 255);
      data[i * 4 + 2] = Math.round(Math.min(1, Math.sqrt(pond.near[i]) * 2.2) * 255);
      data[i * 4 + 3] = 255;
    }
    const tex = new THREE.DataTexture(data, nx, nz, THREE.RGBAFormat, THREE.UnsignedByteType);
    tex.magFilter = THREE.LinearFilter;
    tex.minFilter = THREE.LinearFilter;
    tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.needsUpdate = true;
    this.uniforms.uDepthTex.value = tex;
    this.depthTex = tex;
    // Samples sit on integer coords: texel centres span [min, min + n - 1].
    this.uniforms.uDepthRect.value.set(terrain.minX - 0.5, terrain.minZ - 0.5, terrain.nx, terrain.nz);

    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.receiveShadow = false;
    this.mesh.frustumCulled = false;

    // The open sea out to the horizon: flat, so a handful of triangles is enough.
    const ring = new THREE.RingGeometry(SIZE * 0.47, 12000, 96, 6);
    ring.rotateX(-Math.PI / 2);
    this.far = new THREE.Mesh(ring, mat);
    this.far.frustumCulled = false;
    this.far.position.y = -0.02;
  }

  update(_time: number, focus: THREE.Vector3) {
    // Snap to the vertex spacing so the grid does not "swim" as it follows.
    const step = SIZE / SEGS;
    this.mesh.position.set(Math.round(focus.x / step) * step, 0, Math.round(focus.z / step) * step);
    this.far.position.x = this.mesh.position.x;
    this.far.position.z = this.mesh.position.z;
    this.uniforms.uCenter.value.set(this.mesh.position.x, this.mesh.position.z);
  }
}
