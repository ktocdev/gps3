---
source: src/composables/3d-models/characters/shellFur.ts
source_hash: aa85da7c5f7a966c526c7df1b8c23b352088f7881afda46d40eacf9b608ea713
doc_class: generated-reference
generated_by: anthropic/claude-sonnet-5
---

# shellFur.ts — guinea pig head-bend & shell-fur shader patches

`src/composables/3d-models/characters/shellFur.ts`

> Provides shader-patching utilities that give the v2 guinea pig model a vertex-shader head bend (since body and head are one mesh) and an instanced 'shell fur' rendering technique, including supporting materials for AO and shadow passes.

The file works by injecting GLSL snippets into stock three.js materials via `material.onBeforeCompile`, keyed with `customProgramCacheKey` to avoid shader cache collisions.

- `createHeadBendUniforms` builds a uniform set (`uHeadRot`, `uNeckPivot`, `uMouthOpen`) shared across body/fur/eye materials so everything bends together.
- `HEAD_BEND_GLSL` is a shared GLSL block defining `gpHeadWeight` (smoothstep weight by forward z), `gpBendPoint` (rotates vertex around neck pivot, applies mouth-drop offset) and `gpBendNormal`.
- `applyHeadBend` patches a material's vertex shader to use these functions for `transformed` position and `objectNormal`.
- `applyBodySkin` layers on top of `applyHeadBend`: adds a varying `vSkinPos`, and in the fragment shader computes a per-pixel mouth-interior shadow by projecting the skin position onto rays from `BODY_CENTER` toward `MOUTH_SHADOW.faceZ`, darkening `outgoingLight` inside the mouth bounds.
- `createFurVolumeNormalMaterial` builds a `MeshNormalMaterial` for an AO pass, inflating vertices outward by `furMask * furLength` so AO hugs the visible fur silhouette (actual shell meshes excluded from AO).
- `createHeadBendDepthMaterial` builds a `MeshDepthMaterial` (RGBA depth packing) with head bend applied, for shadow maps.
- `FurOptions` config (shellCount, furLength, droop, density, strand settings, flow, thinning) drives `createFurMaterial`, which builds a `MeshStandardMaterial` rendered as an InstancedMesh (N shells). Vertex shader pushes each instance's vertices outward along the normal scaled by `furMask`/layer index, with droop along a flow vector. Fragment shader uses a 3D hash-based grid (strand cells) to discard fragments outside a strand's tapered radius/height, creating a random instance-independent plush strand pattern, blends in tip color/sheen/mix color by layer depth, and discards thinning fraction of strands where `furMask` is low (sparser near skin).

## Exports

- **HeadBendUniforms** (type) — `interface HeadBendUniforms { uHeadRot, uNeckPivot, uMouthOpen }`: Uniform value bag shared by all materials that must follow the head bend/mouth open animation.
- **createHeadBendUniforms** (function) — `(pivot: THREE.Vector3Like) => HeadBendUniforms`: Creates a fresh HeadBendUniforms object initialized with identity rotation and given neck pivot.
- **applyHeadBend** (function) — `(material: THREE.Material, uniforms: HeadBendUniforms) => void`: Patches material.onBeforeCompile to rotate vertices/normals around the neck pivot per uniforms; sets customProgramCacheKey 'gp-head-bend'.
- **applyBodySkin** (function) — `(material: THREE.Material, uniforms: HeadBendUniforms) => void`: Wraps applyHeadBend and adds a per-pixel mouth-interior shadow in the fragment shader using BODY_CENTER/MOUTH_SHADOW constants; cache key 'gp-body-skin'.
- **createFurVolumeNormalMaterial** (function) — `(uniforms: HeadBendUniforms, furLength: number) => THREE.MeshNormalMaterial`: Builds a normal material for the AO pass that inflates vertices by furMask*furLength and applies head bend; cache key 'gp-fur-volume-normal'.
- **createHeadBendDepthMaterial** (function) — `(uniforms: HeadBendUniforms) => THREE.MeshDepthMaterial`: Builds an RGBA-depth-packed MeshDepthMaterial with head bend applied for correct shadow-map rendering; cache key 'gp-head-bend-depth'.
- **FurOptions** (type) — `interface FurOptions { shellCount, furLength, droop, density, strands: StrandSettings, flow?, thinning? }`: Configuration for the shell fur material: shell layer count, fur length, droop amount, strand grid density, strand color/sheen settings, flow direction, and thinning fraction.
- **createFurMaterial** (function) — `(bend: HeadBendUniforms, options: FurOptions) => THREE.MeshStandardMaterial`: Builds the instanced shell-fur material: vertex shader offsets each instance outward/droops by layer index using gl_InstanceID; fragment shader discards fragments outside hashed strand cells to form tapered plush strands, blends tip/mix colors and sheen, darkens roots. Requires geometry with a 'furMask' float attribute and vertex colors. Cache key 'gp-shell-fur'.

## Internal dependencies

- `three`
- `./guineaPigCoats (StrandSettings)`
- `./guineaPigBody (BODY_CENTER, MOUTH_SHADOW)`

## Notes

- Relies on three.js internal shader chunk names (#include <common>, <begin_vertex>, <beginnormal_vertex>, <color_fragment>, <opaque_fragment>) staying stable across the three.js version used; upgrading three could break these string replacements silently.
- createFurMaterial requires the geometry to have a 'furMask' float attribute and vertex colors, and is intended to be used with an InstancedMesh (relies on gl_InstanceID) with instance count == options.shellCount.
- All patched materials set customProgramCacheKey to a fixed string, so two materials sharing the same key but different uniform sets/options would incorrectly share a compiled shader program — callers must ensure distinct options map to distinct material instances appropriately (cache key doesn't vary with furLength/shellCount/etc.).
- applyBodySkin and createFurVolumeNormalMaterial depend on exact constant values from guineaPigBody (BODY_CENTER, MOUTH_SHADOW) baked into the shader as literals via toFixed(4), so changing those constants requires material recreation, not just uniform updates.
