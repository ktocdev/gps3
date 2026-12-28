---
source: src/composables/3d-models/characters/shellFur.ts
source_hash: 9866d9fc401c7deaa71413618c16c94c42acb66125f57f9d4ad6aab1001e0585
doc_class: generated-reference
generated_by: anthropic/claude-sonnet-5
---

# shellFur.ts — guinea pig head-bend & shell fur shader patches

`src/composables/3d-models/characters/shellFur.ts`

> Provides shader-patching utilities that implement the v2 guinea pig's head-bend vertex deformation and instanced shell-fur rendering technique, by injecting GLSL into stock Three.js materials via onBeforeCompile.

The file centers on a shared GLSL snippet (HEAD_BEND_GLSL) that rotates vertices around a neck pivot (weighted by a smoothstep on z-position) and applies a mouth-open drop, so a single body mesh can have an articulated head without separate bones. `createHeadBendUniforms` builds the uniform bag (`uHeadRot`, `uNeckPivot`, `uMouthOpen`) shared across materials. `applyHeadBend` patches any THREE.Material's vertex shader to use this bending for position and normal. `applyBodySkin` layers on top of head bend: it tracks model-space position in a varying and, in the fragment shader, computes whether a fragment lies inside the mouth cavity (using MOUTH_SHADOW/BODY_CENTER constants) to darken it, simulating ambient occlusion inside the mouth that real-time shadow maps can't resolve. `createFurVolumeNormalMaterial` builds a MeshNormalMaterial for an AO pass that inflates the body along normals by furLength*furMask to approximate the fur's visual envelope, while keeping head bend. `createHeadBendDepthMaterial` makes a MeshDepthMaterial that also follows head bend so shadow maps match the bent head. `createFurMaterial` is the core: it configures a MeshStandardMaterial rendered as an InstancedMesh (N shell layers via gl_InstanceID), pushing each layer outward along the normal by furLength*furMask*layerFraction plus a droop offset along a flow vector. Fragment shader discards fragments outside a procedural 3D strand grid (based on hashed cell lookups keyed by position*density), creating individual tapered hair strands, with optional thinning (sparser near short fur), tip coloring/sheen, color mixing (roan/brindle speckle), and a special-case hairMark streak pattern for single-color marking strands. Each material sets a unique customProgramCacheKey to avoid Three.js shader cache collisions.

## Exports

- **HeadBendUniforms** (type) — `interface HeadBendUniforms { uHeadRot, uNeckPivot, uMouthOpen }`: Uniform bag type for head-bend shaders: rotation matrix, neck pivot point, and mouth-open scalar (0 closed, 1 open).
- **createHeadBendUniforms** (function) — `(pivot: THREE.Vector3Like) => HeadBendUniforms`: Constructs a fresh HeadBendUniforms object initialized with identity rotation, given pivot point, and mouthOpen=0.
- **applyHeadBend** (function) — `(material: THREE.Material, uniforms: HeadBendUniforms) => void`: Patches a material's onBeforeCompile to inject HEAD_BEND_GLSL and bend vertex position/normal around the neck pivot; sets a cache key 'gp-head-bend'.
- **applyBodySkin** (function) — `(material: THREE.Material, uniforms: HeadBendUniforms) => void`: Builds on applyHeadBend to add mouth-interior shadow darkening computed per-fragment from model-space position relative to MOUTH_SHADOW/BODY_CENTER constants; cache key 'gp-body-skin'.
- **createFurVolumeNormalMaterial** (function) — `(uniforms: HeadBendUniforms, furLength: number) => THREE.MeshNormalMaterial`: Creates a MeshNormalMaterial (no blending) for an AO buffer, inflating the body along its normal by furLength*furMask while following head bend; requires a 'furMask' attribute; cache key 'gp-fur-volume-normal'.
- **createHeadBendDepthMaterial** (function) — `(uniforms: HeadBendUniforms) => THREE.MeshDepthMaterial`: Creates a MeshDepthMaterial (RGBADepthPacking) that follows head bend so shadow maps match the bent head; cache key 'gp-head-bend-depth'.
- **FurOptions** (type) — `interface FurOptions { shellCount, furLength, droop, density, strands, flow?, thinning?, hairMark? }`: Configuration for createFurMaterial: shell layer count, max fur length, droop amount, strand grid density, StrandSettings (sheen/tipColor/tipStrength/mixColor/mixRatio), optional flow direction, thinning share, and optional single-hair marking colors.
- **createFurMaterial** (function) — `(bend: HeadBendUniforms, options: FurOptions) => THREE.MeshStandardMaterial`: Builds the instanced shell-fur MeshStandardMaterial: vertex shader pushes each shell layer (gl_InstanceID) outward along the normal plus droop, combined with head bend; fragment shader procedurally discards non-strand fragments using a 3D hashed grid keyed by uDensity, applies thinning, tip/mix/sheen coloring, and an optional single-hair streak marking pattern; requires geometry with 'furMask', vertex colors, and optional 'hairMark' attribute; cache key 'gp-shell-fur'.

## Internal dependencies

- `three`
- `./guineaPigCoats (StrandSettings type)`
- `./guineaPigBody (BODY_CENTER, MOUTH_SHADOW constants)`

## Notes

- Materials rely on geometry having specific custom attributes ('mouthDrop', 'furMask', 'hairMark') that must be set up elsewhere; missing attributes will break shader compilation.
- createFurMaterial expects to be used with an InstancedMesh since it reads gl_InstanceID in the vertex shader.
- Each patch function overwrites material.customProgramCacheKey and onBeforeCompile; applyBodySkin and createFurVolumeNormalMaterial compose by calling the previously-set onBeforeCompile (bendHead) internally, so call order/composition matters if reused.
- Numeric constants from MOUTH_SHADOW/BODY_CENTER are baked directly into the GLSL string via toFixed(4), so changing those constants requires material recompilation, not just values.
- All uniforms objects are merged into shader.uniforms via Object.assign in onBeforeCompile, so the same HeadBendUniforms instance can be shared/mutated externally to animate head rotation/mouth open across multiple materials simultaneously.
