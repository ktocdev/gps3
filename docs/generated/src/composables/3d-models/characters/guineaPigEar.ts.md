---
source: src/composables/3d-models/characters/guineaPigEar.ts
source_hash: f9b6240cf80d71729f77ed542b890536775020f67cf04008ab414aeb23cf2d27
doc_class: generated-reference
generated_by: anthropic/claude-sonnet-5
---

# Guinea Pig Ear Geometry & Material Generator

`src/composables/3d-models/characters/guineaPigEar.ts`

> Procedurally generates the geometry, vertex coloring, and fur-shell materials for a guinea pig's ear mesh, used by the v2 guinea pig model builder to construct front/back ear pairs with correct shape, shading, and fur falloff.

Builds an ear shape by deforming a sphere: a `SphereGeometry` is rotated, stripped of UV/normal attributes, merged for shared vertices, then each vertex is remapped using parametric functions (`smoothTriangle`, `roundness`, `outline`, `lowerEdge`) that define a soft triangular outline with a curved lower edge and a folding crease along its length (`FOLD` settings) to create the cupped, scooped shape.

Per-vertex, the code computes two color buffers (`skinColors` and `furColors`) blending pink inner-ear, outer coat color, fringe color, and the head's root fur color based on position (how close to the ear's point/root, how near the edges/corners, and which face is 'under' toward the head). A `furMask` float attribute controls fur density/length tapering, thinning near the bare lower edge.

`createEarParts` returns shared geometry/materials usable for both ears (to avoid duplicate computation): a skin mesh geometry/material and, optionally, a cloned fur geometry plus a fur `InstancedMesh`-compatible material built via `createFurMaterial`/`createHeadBendUniforms` from `shellFur.ts`, parameterized with shell count, droop, flow direction, density, and thinning tied to the coat's strand settings.

`createEar` instantiates the actual THREE.Group for one ear from shared `EarParts`: a skin `Mesh` plus an optional fur `InstancedMesh` (one instance per shell), with shadow/frustum settings and an `aoExclude` userData flag. Mirroring (for the opposite ear) is done by negating X scale on all children after creation.

`earClearance` is a standalone helper exported for use elsewhere (likely the head/body fur generator) to determine how far a given point in ear-local space is from the ear's bare patch, used to trim overlapping head fur.

## Exports

- **earClearance** (function) — `(p: THREE.Vector3) => number`: Given a point in ear-local space, returns 0 if under the ear's bare lower region, ramping to 1 when clear of it; used to suppress head fur beneath the ear.
- **EarParts** (type) — `interface EarParts { geometry: THREE.BufferGeometry; skin: THREE.Material; fur: THREE.Material | null; furGeometry: THREE.BufferGeometry | null; furShells: number }`: Bundle of shared geometry/materials produced once and reused for both ears of a guinea pig.
- **createEarParts** (function) — `(coat: CoatSpec, rootColor: THREE.Color, withFur: boolean) => EarParts`: Builds the deformed sphere geometry, computes vertex colors/fur mask, and optionally constructs fur geometry/material. rootColor is the head's fur color at the ear-head join, used to blend the ear base seamlessly.
- **createEar** (function) — `(parts: EarParts, mirrored: boolean) => THREE.Group`: Creates a THREE.Group containing a skin Mesh and optional fur InstancedMesh from shared EarParts; mirrored=true negates X scale for the opposite-side ear.

## Internal dependencies

- `three`
- `three/examples/jsm/utils/BufferGeometryUtils.js`
- `./guineaPigCoats`
- `./shellFur`

## Notes

- createEarParts disposes the intermediate sphere but not the merged geometry; callers are responsible for disposing returned geometries/materials.
- EarParts is meant to be shared/computed once and reused between the left and right ear via createEar with mirrored flag, to avoid duplicate geometry generation.
- Mirroring is done by scaling child meshes' X by -1 post-hoc rather than mirroring geometry data, which relies on material/lighting not caring about winding order flip (front/back face culling could be affected if not handled elsewhere).
- furMask and vertex color blending logic encodes very specific tuned constants (HALF_WIDTH, LENGTH, FOLD, WIDEST, LOWER_ROUNDNESS) — changing these requires re-tuning the visual shape/fur falloff together.
