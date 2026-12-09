---
source: src/composables/3d-models/characters/shellFur.ts
source_hash: 87a28c911cd0e7bdbdc6b86d0eb703e326e0a52ca991a1d82d7879e2942a6409
doc_class: generated-reference
generated_by: anthropic/claude-sonnet-5
---

# shellFur.ts — guinea pig head-bend & shell-fur shader patches

`src/composables/3d-models/characters/shellFur.ts`

> Provides shader-patching utilities that give the v2 guinea pig model a vertex-shader-based head bend and an instanced shell-fur rendering technique, including matching materials for normal (AO), depth (shadow), and standard fur rendering so all passes stay visually consistent.

This module injects GLSL snippets into three.js built-in materials via `onBeforeCompile`, avoiding custom ShaderMaterial maintenance.

**Head bend**: `HEAD_BEND_GLSL` defines `gpHeadWeight` (smoothstep by z position) and `gpBendPoint`/`gpBendNormal`, which rotate vertices/normals around `uNeckPivot` by `uHeadRot` (a Matrix3), weighted toward the front of the mesh (neck/head region). `createHeadBendUniforms(pivot)` builds the uniform pair. `applyHeadBend(material, uniforms)` patches `begin_vertex`/`beginnormal_vertex` to call these functions, assigns a stable `customProgramCacheKey`.

**Fur volume normal material** (`createFurVolumeNormalMaterial`): a `MeshNormalMaterial` with `NoBlending`, used for an AO buffer. Inflates vertices outward along the normal by `uFurVolume * furMask` (requires a `furMask` vertex attribute) and applies head bend, so AO contact shadows match the fur silhouette without rendering shells into AO.

**Head bend depth material** (`createHeadBendDepthMaterial`): `MeshDepthMaterial` with RGBA depth packing patched via `applyHeadBend` so shadow maps follow head rotation.

**Shell fur material** (`createFurMaterial`): a `MeshStandardMaterial` with vertex colors. Vertex shader pushes each instance (via `gl_InstanceID`) outward along the normal by `uFurLength * furMask * layer`, plus a 'droop' offset toward `(0,-0.45,-1)` scaled by `uDroop * layer^2`, then applies head bend; passes `vLayer`, `vFurMask`, `vFurPos`, `vFurNormal` to fragment shader. Fragment shader discards fragments outside a per-cell 3D-grid-defined strand (hashed per grid cell for random height/taper), creating distinct plush strands; applies color mixing (roan/brindle speckle via `uMixColor`/`uMixRatio`), tip coloring (`uTipColor`/`uTipStrength`), sheen (`uSheen`), and root darkening based on `vLayer`. Requires geometry with `furMask` float attribute and vertex colors.

All materials set unique `customProgramCacheKey` strings to prevent three.js from conflating differently-patched programs.

## Exports

- **HeadBendUniforms** (type) — `interface HeadBendUniforms { uHeadRot: { value: THREE.Matrix3 }, uNeckPivot: { value: THREE.Vector3 } }`: Shader uniform pair controlling head rotation and pivot point for head-bend shader patches.
- **createHeadBendUniforms** (function) — `(pivot: THREE.Vector3Like) => HeadBendUniforms`: Creates a fresh HeadBendUniforms object with identity rotation and the given pivot point.
- **applyHeadBend** (function) — `(material: THREE.Material, uniforms: HeadBendUniforms) => void`: Patches a material's onBeforeCompile to bend vertices/normals around the neck pivot using the given uniforms; sets customProgramCacheKey to 'gp-head-bend'.
- **createFurVolumeNormalMaterial** (function) — `(uniforms: HeadBendUniforms, furLength: number) => THREE.MeshNormalMaterial`: Builds a MeshNormalMaterial (NoBlending) that inflates geometry along normals by furLength*furMask and applies head bend, for use in an AO pass buffer.
- **createHeadBendDepthMaterial** (function) — `(uniforms: HeadBendUniforms) => THREE.MeshDepthMaterial`: Builds a MeshDepthMaterial (RGBADepthPacking) patched with head bend for correct shadow-map rendering of the bending head.
- **FurOptions** (type) — `interface FurOptions { shellCount: number; furLength: number; droop: number; density: number; strands: StrandSettings }`: Configuration for the shell-fur material: number of instanced shells, fur length, droop amount, strand grid density per world unit, and strand color/sheen settings.
- **createFurMaterial** (function) — `(bend: HeadBendUniforms, options: FurOptions) => THREE.MeshStandardMaterial`: Builds the instanced shell-fur MeshStandardMaterial with vertex-shader shell offsetting (per gl_InstanceID layer) and fragment-shader strand discarding/coloring (tip color, mix color/ratio, sheen, root darkening). Requires geometry with a 'furMask' float attribute and vertex colors.

## Internal dependencies

- `three`
- `./guineaPigCoats (StrandSettings type)`

## Notes

- Geometry consumed by createFurVolumeNormalMaterial and createFurMaterial must provide a float 'furMask' vertex attribute (0=bare skin,1=full fur); createFurMaterial also requires vertex colors enabled.
- Shell fur is rendered via InstancedMesh relying on gl_InstanceID in the vertex shader; shellCount in FurOptions must match the instance count used when creating the InstancedMesh.
- customProgramCacheKey strings are hardcoded constants (not parameterized by options), so differently-configured materials created with these functions could in theory collide in three.js's program cache if their actual compiled shader differs only by uniform values (uniform values don't affect cache key, only shader code does, so this is fine) — but if GLSL branches were ever made option-dependent this would break caching.
- Head bend weighting (gpHeadWeight) uses hardcoded smoothstep range (0.55,1.1) tied to this specific model's geometry/proportions — not generic.
- Eyes/ears/nose are expected to be bent via a separate transform group in sync with these shader uniforms, per the file's top comment; this file does not handle that itself.
