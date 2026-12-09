import * as THREE from 'three'
import type { StrandSettings } from './guineaPigCoats'

/**
 * Shader patches for the v2 guinea pig.
 *
 * Head bend: the body is one mesh, so the head turns in the vertex shader.
 * Vertices are rotated around the neck pivot, weighted by how far forward
 * they are, so the neck stretches smoothly. Body and fur share the same
 * uniforms, so they always move together. Eyes, ears and nose live in a
 * group with the same rotation.
 *
 * Shell fur: the body geometry is drawn N extra times as an InstancedMesh.
 * Each instance is pushed out along the normal a little further (and droops
 * with "gravity"). Fragments are kept only where a strand exists at that
 * height: strands are cells of a 3D grid in model space, each with a random
 * height, tapering toward the tip.
 */

export interface HeadBendUniforms {
  uHeadRot: { value: THREE.Matrix3 }
  uNeckPivot: { value: THREE.Vector3 }
}

export function createHeadBendUniforms(pivot: THREE.Vector3Like): HeadBendUniforms {
  return {
    uHeadRot: { value: new THREE.Matrix3() },
    uNeckPivot: { value: new THREE.Vector3(pivot.x, pivot.y, pivot.z) },
  }
}

const HEAD_BEND_GLSL = /* glsl */ `
uniform mat3 uHeadRot;
uniform vec3 uNeckPivot;
float gpHeadWeight(vec3 p) { return smoothstep(0.55, 1.1, p.z); }
vec3 gpBendPoint(vec3 p) {
  return mix(p, uNeckPivot + uHeadRot * (p - uNeckPivot), gpHeadWeight(p));
}
vec3 gpBendNormal(vec3 p, vec3 n) {
  return normalize(mix(n, uHeadRot * n, gpHeadWeight(p)));
}
`

/** Patch a material so its mesh follows the head bend */
export function applyHeadBend(material: THREE.Material, uniforms: HeadBendUniforms): void {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${HEAD_BEND_GLSL}`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\nobjectNormal = gpBendNormal(position, objectNormal);`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\ntransformed = gpBendPoint(position);`)
  }
  material.customProgramCacheKey = () => 'gp-head-bend'
}

/**
 * Normal material for the ambient-occlusion buffer (see OpaqueGTAOPass):
 * the body as the AO should see it, following the head bend and inflated
 * out to most of the fur's length, so contact darkening hugs the visible
 * fur outline. The shells themselves stay out of the AO buffer.
 */
export function createFurVolumeNormalMaterial(uniforms: HeadBendUniforms, furLength: number): THREE.MeshNormalMaterial {
  const material = new THREE.MeshNormalMaterial()
  material.blending = THREE.NoBlending
  const volumeUniforms = { uFurVolume: { value: furLength } }
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms, volumeUniforms)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${HEAD_BEND_GLSL}\nattribute float furMask;\nuniform float uFurVolume;`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\nobjectNormal = gpBendNormal(position, objectNormal);`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\ntransformed = gpBendPoint(position + normal * uFurVolume * furMask);`)
  }
  material.customProgramCacheKey = () => 'gp-fur-volume-normal'
  return material
}

/**
 * Shadow-map material that follows the head bend. Without it three.js
 * renders the body's shadow with the default depth material, so the head's
 * shadow stays pointing straight ahead while the head itself turns.
 */
export function createHeadBendDepthMaterial(uniforms: HeadBendUniforms): THREE.MeshDepthMaterial {
  const material = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking })
  applyHeadBend(material, uniforms)
  material.customProgramCacheKey = () => 'gp-head-bend-depth'
  return material
}

export interface FurOptions {
  shellCount: number
  furLength: number
  droop: number
  /** Strand cells per world unit */
  density: number
  strands: StrandSettings
}

/**
 * Material for the fur shells. Needs a geometry with a float "furMask"
 * attribute (0 = bare skin, 1 = full-length fur) and vertex colors.
 */
export function createFurMaterial(bend: HeadBendUniforms, options: FurOptions): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.85,
    metalness: 0,
  })

  const furUniforms = {
    uShellCount: { value: options.shellCount },
    uFurLength: { value: options.furLength },
    uDroop: { value: options.droop },
    uDensity: { value: options.density },
    uSheen: { value: options.strands.sheen },
    uTipColor: { value: options.strands.tipColor },
    uTipStrength: { value: options.strands.tipStrength },
    uMixColor: { value: options.strands.mixColor },
    uMixRatio: { value: options.strands.mixRatio },
  }

  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, bend, furUniforms)

    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', /* glsl */ `#include <common>
${HEAD_BEND_GLSL}
attribute float furMask;
uniform float uShellCount;
uniform float uFurLength;
uniform float uDroop;
varying float vLayer;
varying float vFurMask;
varying vec3 vFurPos;
varying vec3 vFurNormal;
`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\nobjectNormal = gpBendNormal(position, objectNormal);`)
      .replace('#include <begin_vertex>', /* glsl */ `#include <begin_vertex>
float gpLayer = float(gl_InstanceID + 1) / uShellCount;
vLayer = gpLayer;
vFurMask = furMask;
vFurPos = position;
vFurNormal = normal;
float gpLen = uFurLength * furMask;
vec3 gpDroop = normalize(vec3(0.0, -0.45, -1.0)); // fur lies back toward the tail
vec3 gpShell = position + normal * gpLen * gpLayer + gpDroop * gpLen * uDroop * gpLayer * gpLayer;
transformed = gpBendPoint(gpShell);
`)

    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', /* glsl */ `#include <common>
uniform float uDensity;
uniform float uSheen;
uniform vec3 uTipColor;
uniform float uTipStrength;
uniform vec3 uMixColor;
uniform float uMixRatio;
varying float vLayer;
varying float vFurMask;
varying vec3 vFurPos;
varying vec3 vFurNormal;
float gpHash(vec3 p) {
  p = fract(p * 0.3183099 + 0.1);
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}
`)
      .replace('#include <color_fragment>', /* glsl */ `#include <color_fragment>
if (vFurMask < 0.03) discard;
vec3 gpCellPos = vFurPos * uDensity;
vec3 gpCell = floor(gpCellPos);
vec3 gpLocal = fract(gpCellPos) - 0.5;
vec3 gpN = normalize(vFurNormal);
gpLocal -= dot(gpLocal, gpN) * gpN; // distance measured along the skin
float gpHeight = mix(0.55, 1.0, gpHash(gpCell));
if (vLayer > gpHeight) discard;
float gpT = vLayer / gpHeight;
// Gentle taper: soft, blunt plush strands rather than spikes
if (length(gpLocal) > 0.64 * (1.0 - 0.5 * gpT)) discard;
// Mixed-color hairs (roan, brindle) as a fine speckle that doesn't follow
// strand boundaries, so contrasting strands don't stand out as spikes
float gpMix = step(gpHash(floor(vFurPos * uDensity * 2.6) + 17.31), uMixRatio);
diffuseColor.rgb = mix(diffuseColor.rgb, uMixColor, gpMix * mix(0.35, 0.6, gpT));
diffuseColor.rgb = mix(diffuseColor.rgb, uTipColor, uTipStrength * gpT * gpT);
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0), uSheen * gpT * gpT);
diffuseColor.rgb *= mix(0.6, 1.0, vLayer); // roots sit in shadow
`)
  }
  material.customProgramCacheKey = () => 'gp-shell-fur'

  return material
}
