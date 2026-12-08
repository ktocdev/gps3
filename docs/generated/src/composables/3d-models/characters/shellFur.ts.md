---
source: src/composables/3d-models/characters/shellFur.ts
source_hash: 5716faae70572b0a541a3ad50953976b538f31448e7e96d7d07b560b09d8de75
doc_class: generated-reference
generated_by: anthropic/claude-sonnet-5
---

# shellFur.ts — head bend & shell-fur shader patches

`src/composables/3d-models/characters/shellFur.ts`

> Provides GLSL shader patching utilities that give a guinea pig 3D model a bendable head (via vertex shader rotation around a neck pivot) and a procedural shell-fur effect rendered as instanced extruded shells with strand-like masking, used by the v2 guinea pig character rendering composables.

Exposes two independent material-patching features that both hook into `onBeforeCompile` of a `THREE.MeshStandardMaterial`.

**Head bend**: `createHeadBendUniforms(pivot)` builds a small uniform set (`uHeadRot` matrix3, `uNeckPivot` vec3). `HEAD_BEND_GLSL` defines `gpHeadWeight` (smoothstep on local z to find how 'forward'/toward-head a vertex is), `gpBendPoint` (mixes original position with position rotated around the neck pivot), and `gpBendNormal` (same mix applied to normals). `applyHeadBend` injects this GLSL into `#include <common>`, `#include <beginnormal_vertex>`, and `#include <begin_vertex>` chunks, and sets a `customProgramCacheKey` so three.js doesn't collide cache entries with unpatched materials.

**Shell fur**: `createFurMaterial(bend, options)` creates a `MeshStandardMaterial` with vertex colors enabled, then patches both vertex and fragment shaders. Vertex shader: reuses the head-bend GLSL/uniforms, adds a `furMask` attribute (per-vertex fur amount) and shell uniforms (`uShellCount`, `uFurLength`, `uDroop`). For each instance (via `gl_InstanceID`, expecting an `InstancedMesh`), it computes a normalized `gpLayer` (0..1 across shell count), extrudes the vertex outward along its normal by `furLength*furMask*layer`, and adds a droop offset biased toward -y/-z, then applies the head bend to the final shell position. Fragment shader: adds a hash-based 3D noise function (`gpHash`) to simulate a grid of fur strands in model space. For each pixel it computes a grid cell position (`vFurPos * uDensity`), derives a random per-cell strand height, discards fragments beyond strand height or outside a tapering circular strand radius, and blends base color with mix-color speckling, tip color, and sheen based on how close to the tip (`gpT`) the fragment is; roots are darkened.

Both functions assume the consuming geometry has required attributes (`furMask`, vertex colors) and that the mesh is drawn as an `InstancedMesh` with `shellCount` instances for the fur material.

## Exports

- **HeadBendUniforms** (type) — `interface HeadBendUniforms { uHeadRot: { value: THREE.Matrix3 }, uNeckPivot: { value: THREE.Vector3 } }`: Uniform shape used to drive head-bend vertex rotation; shared between body/fur/eye-ear-nose group materials.
- **createHeadBendUniforms** (function) — `createHeadBendUniforms(pivot: THREE.Vector3Like): HeadBendUniforms`: Builds a fresh HeadBendUniforms object with identity rotation matrix and the given neck pivot point.
- **applyHeadBend** (function) — `applyHeadBend(material: THREE.MeshStandardMaterial, uniforms: HeadBendUniforms): void`: Patches a standard material's onBeforeCompile to rotate vertices/normals around the neck pivot based on forward-weight, enabling smooth head bending; sets a stable customProgramCacheKey ('gp-head-bend').
- **FurOptions** (type) — `interface FurOptions { shellCount: number; furLength: number; droop: number; density: number; strands: StrandSettings }`: Configuration for the shell fur material: number of instanced shells, max fur length, droop amount, strand grid density (cells per world unit), and strand appearance settings (sheen, tip/mix color, ratios) imported from guineaPigCoats.
- **createFurMaterial** (function) — `createFurMaterial(bend: HeadBendUniforms, options: FurOptions): THREE.MeshStandardMaterial`: Creates and returns a MeshStandardMaterial (vertexColors enabled, roughness 0.85, metalness 0) patched to render instanced extruded fur shells with per-strand masking, tip/mix coloring and sheen; requires geometry with a 'furMask' float attribute and vertex colors, and is intended to be drawn via InstancedMesh with instance count equal to options.shellCount.

## Internal dependencies

- `three`
- `./guineaPigCoats (StrandSettings type)`

## Notes

- createFurMaterial's vertex shader relies on gl_InstanceID, so the material only works correctly when applied to an InstancedMesh with instance count matching uShellCount; using it on a regular Mesh will break the shell offset logic.
- Both applyHeadBend and createFurMaterial set a fixed customProgramCacheKey ('gp-head-bend' / 'gp-shell-fur'); reusing the same key across materials with different uniform shapes could cause three.js shader cache collisions if options vary structurally.
- Geometry consumed by createFurMaterial must provide a 'furMask' vertex attribute and vertex colors or the shader patch will fail to compile/bind.
- Shader string patching depends on exact three.js built-in chunk names (#include <common>, <beginnormal_vertex>, <begin_vertex>, <color_fragment>); upgrading three.js could silently break these replacements if chunk contents change incompatibly.
