import * as THREE from 'three';

/**
 * Shader additions shared by the terrain, vegetation and building materials:
 * drifting cloud shadows (the slow light-and-shade you see across Anno's
 * islands), fine ground detail, and wind sway for trees.
 */
export const SHARED_UNIFORMS = {
  uTime: { value: 0 },
  /** 0 = no cloud shadows (night), 1 = full. */
  uCloudAmt: { value: 1 },
  /** 1 on the High graphics setting: extra surface detail. At 0 every shader renders exactly as before. */
  uHQ: { value: 0 },
  /** The ocean's depth/pond texture and the world rectangle it covers (minX, minZ, width, depth). */
  uPondTex: { value: null as THREE.Texture | null },
  uPondRect: { value: new THREE.Vector4(0, 0, 1, 1) },
};

export const CLOUD_GLSL = /* glsl */ `
uniform float uTime;
uniform float uCloudAmt;
float cHash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float cNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(cHash(i), cHash(i + vec2(1.0, 0.0)), u.x), mix(cHash(i + vec2(0.0, 1.0)), cHash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float cloudShadow(vec2 p) {
  vec2 q = p * 0.0065 + vec2(uTime * 0.011, uTime * 0.005);
  float n = cNoise(q) * 0.62 + cNoise(q * 2.3 + 3.1) * 0.28 + cNoise(q * 5.1 - 1.7) * 0.1;
  return 1.0 - uCloudAmt * smoothstep(0.5, 0.7, n) * 0.5;
}
`;

/**
 * High-quality terrain colour: blade-scale speckle in grass, wind-blown ripples in beach
 * sand, a darker wet band at the waterline, and layered strata on rock.
 */
const TERRAIN_HQ = /* glsl */ `{
    vec2 wp = vCWorld.xz;
    float near = 1.0 - smoothstep(60.0, 220.0, distance(cameraPosition, vCWorld));
    float g = diffuseColor.g - max(diffuseColor.r, diffuseColor.b);
    float grassy = smoothstep(0.01, 0.06, g);
    // Grass: soft clumps of lighter and darker growth, and a few sun-dried patches.
    float clump = cNoise(wp * 0.55) * 0.6 + cNoise(wp * 1.4 + 3.0) * 0.4;
    diffuseColor.rgb *= mix(1.0, 0.93 + 0.14 * clump, grassy);
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.06, 1.04, 0.86), grassy * smoothstep(0.62, 0.8, cNoise(wp * 0.12 + 7.0)) * 0.5);
    // Sand: fine wind ripples close to the camera, and a darker wet band at the waterline.
    float sandy = smoothstep(0.08, 0.2, diffuseColor.r - diffuseColor.b) * (1.0 - grassy) * (1.0 - smoothstep(0.6, 1.4, vCWorld.y)) * step(-0.25, vCWorld.y);
    float rip = sin(dot(wp, vec2(1.9, 0.95)) + cNoise(wp * 0.35) * 5.0) * 0.5 + 0.5;
    diffuseColor.rgb *= mix(1.0, 0.96 + 0.06 * rip, sandy * near);
    float wet = (1.0 - smoothstep(0.02, 0.3, vCWorld.y)) * step(-0.25, vCWorld.y);
    diffuseColor.rgb *= 1.0 - wet * 0.18;
    // Around inland ponds: a grassy bank with damp, dark soil at the water's edge instead of beach sand.
    vec2 pondUv = (wp - uPondRect.xy) / uPondRect.zw;
    float pondNear = texture2D(uPondTex, pondUv).b;
    vec3 bank = mix(vec3(0.05, 0.07, 0.035), vec3(0.085, 0.19, 0.035) * (0.9 + 0.2 * clump), smoothstep(-0.05, 0.45, vCWorld.y));
    diffuseColor.rgb = mix(diffuseColor.rgb, bank, pondNear * (1.0 - grassy * 0.6) * (1.0 - smoothstep(4.0, 7.0, vCWorld.y)));
    // Rock: faint horizontal strata.
    float grey = 1.0 - smoothstep(0.03, 0.09, abs(diffuseColor.r - diffuseColor.g) + abs(diffuseColor.g - diffuseColor.b));
    float strata = sin(vCWorld.y * 2.2 + cNoise(wp * 0.3) * 3.0) * 0.5 + 0.5;
    diffuseColor.rgb *= mix(1.0, 0.9 + 0.14 * strata, grey * (1.0 - grassy) * (1.0 - sandy));
  }`;

/** High-quality terrain relief: gentle undulation that catches low sun, fading out with distance. */
const TERRAIN_BUMP = /* glsl */ `{
    vec2 wp = vCWorld.xz;
    float near = 1.0 - smoothstep(60.0, 220.0, distance(cameraPosition, vCWorld));
    float e = 0.25;
    float b0 = cNoise(wp * 0.8) * 0.7 + cNoise(wp * 2.1) * 0.3;
    float bx = cNoise((wp + vec2(e, 0.0)) * 0.8) * 0.7 + cNoise((wp + vec2(e, 0.0)) * 2.1) * 0.3;
    float bz = cNoise((wp + vec2(0.0, e)) * 0.8) * 0.7 + cNoise((wp + vec2(0.0, e)) * 2.1) * 0.3;
    vec3 bw = vec3(-(bx - b0) / e, 0.0, -(bz - b0) / e) * 0.18 * near;
    normal = normalize(normal + (viewMatrix * vec4(bw, 0.0)).xyz);
  }`;

/** High-quality trees: each tree its own shade, darker inside the canopy, lit at the crown. */
const TREE_HQ = /* glsl */ `{
    float th = cHash(vTree.xz * 0.37);
    diffuseColor.rgb *= vec3(0.9 + 0.2 * th, 0.92 + 0.16 * cHash(vTree.zx * 0.91), 0.88 + 0.18 * th);
    float lv = cNoise(vCWorld.xz * 7.0 + vCWorld.y * 3.0);
    diffuseColor.rgb *= 0.9 + 0.2 * lv;
    diffuseColor.rgb *= mix(0.72, 1.12, smoothstep(0.0, 2.4, vTree.w));
  }`;

/**
 * High-quality rocks: tinted by where they sit, so they belong to the ground. Moss (or ash on
 * Ember Reach) settles on upward faces, the base fades into the soil, and the rock is sunk a little.
 */
const ROCK_HQ = (splitX: number) => /* glsl */ `{
    vec3 wn = normalize((vec4(vNormal, 0.0) * viewMatrix).xyz);
    float ember = smoothstep(${(splitX - 20).toFixed(1)}, ${(splitX + 20).toFixed(1)}, vCWorld.x + (cNoise(vCWorld.xz * 0.03) - 0.5) * 30.0);
    vec3 moss = mix(vec3(0.085, 0.2, 0.03), vec3(0.2, 0.16, 0.1), ember);
    vec3 soil = mix(vec3(0.11, 0.17, 0.05), vec3(0.17, 0.11, 0.06), ember);
    // Warm the cool grey towards the island's own cliff rock.
    diffuseColor.rgb *= mix(vec3(1.04, 1.0, 0.9), vec3(1.0), ember);
    float up = smoothstep(0.5, 0.92, wn.y);
    float mn = cNoise(vCWorld.xz * 2.3 + vCWorld.y * 1.7) * 0.6 + cNoise(vCWorld.xz * 6.0) * 0.4;
    diffuseColor.rgb = mix(diffuseColor.rgb, moss, up * smoothstep(0.45, 0.7, mn) * 0.45);
    float base = 1.0 - smoothstep(-0.05, 0.4, vTree.w);
    diffuseColor.rgb = mix(diffuseColor.rgb, soil, base * 0.7);
    diffuseColor.rgb *= 0.82 + 0.3 * cNoise(vCWorld.xz * 4.0 + vCWorld.y * 3.0);
  }`;

interface PatchOpts {
  /** Break up flat vertex colours with world-space noise (terrain). */
  detail?: boolean;
  /** Sway with the wind, more towards the top (instanced trees). */
  sway?: boolean;
  /** Rocks: on High, blend into the ground. The value is the world x where Ember Reach begins. */
  rockSplit?: number;
}

/** Add cloud shadows (and optional detail / sway) to a standard material. */
export function patchMaterial(mat: THREE.MeshStandardMaterial, opts: PatchOpts = {}) {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = SHARED_UNIFORMS.uTime;
    shader.uniforms.uCloudAmt = SHARED_UNIFORMS.uCloudAmt;
    shader.uniforms.uHQ = SHARED_UNIFORMS.uHQ;
    if (opts.detail) {
      shader.uniforms.uPondTex = SHARED_UNIFORMS.uPondTex;
      shader.uniforms.uPondRect = SHARED_UNIFORMS.uPondRect;
    }
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nuniform float uTime;\nuniform float uHQ;\nvarying vec3 vCWorld;\nvarying vec4 vTree;`)
      .replace(
        '#include <begin_vertex>',
        opts.sway
          ? `#include <begin_vertex>
#ifdef USE_INSTANCING
  vec3 iPos = instanceMatrix[3].xyz;
  float sw = sin(uTime * 1.4 + iPos.x * 0.21 + iPos.z * 0.17) + 0.4 * sin(uTime * 2.3 + iPos.z * 0.5);
  float bend = max(position.y - 0.4, 0.0);
  transformed.x += sw * 0.03 * bend;
  transformed.z += sw * 0.02 * bend;
#endif`
          : opts.rockSplit !== undefined
            ? `#include <begin_vertex>
  if (uHQ > 0.5) transformed.y -= 0.14;`
            : '#include <begin_vertex>',
      )
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
#ifdef USE_INSTANCING
  vCWorld = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
  // Per-tree position and local height, for colour variation and canopy shading on High.
  vTree = vec4(instanceMatrix[3].xyz, position.y);
#else
  vCWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;
  vTree = vec4(0.0, 0.0, 0.0, position.y);
#endif`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vCWorld;\nvarying vec4 vTree;\nuniform float uHQ;\n${opts.detail ? 'uniform sampler2D uPondTex;\nuniform vec4 uPondRect;' : ''}\n${CLOUD_GLSL}`)
      .replace(
        '#include <color_fragment>',
        opts.detail
          ? `#include <color_fragment>
  float dn = cNoise(vCWorld.xz * 0.43) * 0.55 + cNoise(vCWorld.xz * 1.7) * 0.3 + cNoise(vCWorld.xz * 6.1) * 0.15;
  diffuseColor.rgb *= 0.84 + 0.32 * dn;
  if (uHQ > 0.5) ${TERRAIN_HQ}`
          : opts.sway
            ? `#include <color_fragment>
  if (uHQ > 0.5) ${TREE_HQ}`
            : opts.rockSplit !== undefined
              ? `#include <color_fragment>
  if (uHQ > 0.5) ${ROCK_HQ(opts.rockSplit)}`
              : '#include <color_fragment>',
      )
      .replace(
        '#include <normal_fragment_maps>',
        opts.detail
          ? `#include <normal_fragment_maps>
  if (uHQ > 0.5) ${TERRAIN_BUMP}`
          : '#include <normal_fragment_maps>',
      )
      .replace(
        '#include <roughnessmap_fragment>',
        opts.detail
          ? `#include <roughnessmap_fragment>
  // Wet sand at the waterline catches a soft sheen on High.
  if (uHQ > 0.5) roughnessFactor = mix(roughnessFactor, 0.5, (1.0 - smoothstep(0.02, 0.32, vCWorld.y)) * step(-0.25, vCWorld.y) * (1.0 - texture2D(uPondTex, (vCWorld.xz - uPondRect.xy) / uPondRect.zw).b));`
          : '#include <roughnessmap_fragment>',
      )
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
  float cs = cloudShadow(vCWorld.xz);
  reflectedLight.directDiffuse *= cs;
  reflectedLight.directSpecular *= cs;`,
      );
  };
  mat.customProgramCacheKey = () => `pelagora4:${opts.detail ? 'd' : ''}${opts.sway ? 's' : ''}${opts.rockSplit ?? ''}`;
  mat.needsUpdate = true;
  return mat;
}
