---
source: src/composables/3d-models/characters/guineaPigEar.ts
source_hash: 258c9a8d18d6c8996d937466fd20589a30b0ba26bdca64324c8d50d13f464ae8
doc_class: generated-reference
generated_by: anthropic/claude-sonnet-5
---

# guineaPigEar.ts – procedural guinea pig ear geometry and materials

`src/composables/3d-models/characters/guineaPigEar.ts`

> Generates the geometry, vertex-colored skin material, and shell-fur material for a guinea pig's ear, deforming a sphere into a soft drooping triangular shape with a smooth fur-to-bare-skin gradient, for use by the v2 guinea pig model builder.

The module builds an ear as a deformed unit sphere mesh in local space (origin at the ear's point, +Y toward the hanging lower edge, +Z away from the head). Key steps in `createEarParts`:

- Create a high-res sphere, strip UV/normal attributes, run `mergeVertices` to dedupe, then remap each vertex's (x,y,z) using `outline(v)` (half-width profile along the ear, triangular near the point via `smoothTriangle`, elliptical/pointed near the lower edge per `LOWER_ROUNDNESS`) and a `drape` function for a slight downward/backward curl.
- `lowerEdge(across)` is the inverse of `outline` used to measure distance from the lower edge (`aboveEdge`) so fur coverage follows the curved edge rather than a straight line.
- Per-vertex color blending (pink inner skin, outer coat color, fringe color, root/head color) computed via smoothstep masks: `rooted` (blends into head fur color near the point), `corner` (fringe near upper corners), `under` (darker on the head-facing side). Produces two color sets: `skinColors` (bare skin mesh) and `furColors` (fur shell mesh), plus a `furMask` controlling shell density tapering toward fine hairs/bare edge.
- Returns `EarParts` with base geometry+skin material (MeshStandardMaterial, vertex colors) and optional fur geometry+material built via `createFurMaterial`/`createHeadBendUniforms` from `./shellFur`, using `strandSettings(coat)` from `./guineaPigCoats`.

`createEar(parts)` assembles a THREE.Group: a shadow-casting/receiving Mesh for skin, plus (if fur present) an InstancedMesh of `furShells` instances for the shell-fur effect, excluded from AO and not frustum-culled.

`earClearance(p)` is a standalone helper used elsewhere (likely the head mesh) to compute a 0–1 factor of how far a point is from being under the ear's bare flap, for trimming head fur beneath the ear.

## Exports

- **earClearance** (function) — `(p: THREE.Vector3) => number`: Given a point in ear local space, returns a smoothstep value (0 near, 1 far) indicating distance from the bare underside region of the ear flap; used to trim adjacent head fur.
- **EarParts** (type) — `interface EarParts { geometry: THREE.BufferGeometry; skin: THREE.Material; fur: THREE.Material | null; furGeometry: THREE.BufferGeometry | null; furShells: number }`: Bundle of geometry and materials needed to build one ear mesh (and optional fur shell mesh).
- **createEarParts** (function) — `(coat: CoatSpec, rootColor: THREE.Color, withFur: boolean) => EarParts`: Builds shared geometry/materials for an ear given a coat spec and the head's root fur color at the join point; optionally includes fur shell geometry/material when withFur is true.
- **createEar** (function) — `(parts: EarParts) => THREE.Group`: Builds a THREE.Group containing the skin mesh and, if present, an InstancedMesh fur shell mesh from the given EarParts, ready to be positioned/rotated by the caller.

## Internal dependencies

- `three`
- `three/examples/jsm/utils/BufferGeometryUtils.js`
- `./guineaPigCoats`
- `./shellFur`

## Notes

- Geometry construction relies on vertex ordering/layout of THREE.SphereGeometry after rotateX and mergeVertices; the mapping from (y) to v and (x,z) to u/face assumes this specific sphere parameterization, so changing sphere segment counts or rotation could break the shape.
- `outline` and `lowerEdge` are inverse functions of each other and must be kept in sync; changing one without the other breaks the fur-edge alignment.
- Fur geometry is a full clone of the skin geometry with added 'color' and 'furMask' attributes; the base geometry's 'color' attribute is overwritten afterward with skinColors, so order of attribute assignment matters.
- createEarParts always builds both skin and (optionally) fur geometries from the same deformed sphere; withFur=false skips fur material/geometry entirely, leaving fur and furGeometry null.
