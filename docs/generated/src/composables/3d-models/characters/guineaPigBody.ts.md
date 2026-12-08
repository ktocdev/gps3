---
source: src/composables/3d-models/characters/guineaPigBody.ts
source_hash: a0df55d38d3b5e742a6701778de39937edab9add8edc4277a39f0087277ff01e
doc_class: generated-reference
generated_by: anthropic/claude-sonnet-5
---

# Guinea Pig Body Geometry (SDF Shrink-Wrap)

`src/composables/3d-models/characters/guineaPigBody.ts`

> Generates the base body mesh for the guinea pig 3D character by defining its shape as a signed distance field (SDF) of blended ellipsoids/capsules/boxes and shrink-wrapping a dense sphere onto that field, producing a single continuous, seamless mesh suitable for shell-fur rendering.

The file models the guinea pig torso, rump, shoulders, head, cheeks, chin, snout, nose, lips, mouth and belly as a union of primitive SDFs (`sdEllipsoid`, `sdCapsule`, `sdPitchedRoundBox`) smoothly blended via `smin`/`smax` with per-region blend radii (`BODY_BLEND`, `HEAD_BLEND`, `NECK_BLEND`, `LIP_BLEND`, `BELLY_HEIGHT`). `bodySdf(x,y,z)` evaluates the combined field: body ellipsoids blended together, head ellipsoids + pitched face box blended together, body+head blended at the neck, then nose pad/lip flaps/lower lip blended in, with the philtrum and mouth carved out via `smax` of negated capsule/ellipsoid distances, and a flattened belly clipped with `smax` against a horizontal plane.

`bodyNormal` computes the surface normal via central-difference gradient of `bodySdf`. `rayToSurface` performs sphere-tracing-like marching (fixed step outward then binary search refinement) from an interior origin (`BODY_CENTER`) along a direction to find the zero-crossing surface point — this requires the body to be star-shaped around `BODY_CENTER`.

`createBodyGeometry` builds and caches (module-level singleton `cachedGeometry`) a `THREE.SphereGeometry(1,160,128)` rotated so poles align with +Z (nose/tail axis, avoiding pinching on back/belly), then for every vertex: computes a direction from the sphere, warps the polar angle to pack more rings near the nose pole (face detail density), casts a ray from `BODY_CENTER` via `rayToSurface` to find the matching surface point, computes the normal there via `bodyNormal`, and overwrites the vertex position/normal in place. The result is cached and subsequent calls return `.clone()` so callers can safely add per-instance vertex colors without mutating the shared cached geometry.

Several named constants/points (`NOSE_PAD`, `LIP_FLAPS`, `LOWER_LIP`, `MOUTH`, `PHILTRUM`, `BODY_CENTER`, `HEAD_CENTER`, `NECK_PIVOT`) are exported for reuse by sibling modules placing eyes, ears, or other features relative to this body.

## Exports

- **Ellipsoid** (type) — `interface Ellipsoid { c: Vec3; r: Vec3 }`: Shape descriptor: center `c` and per-axis radii `r` used by `sdEllipsoid` and throughout the body/head part lists.
- **NOSE_PAD** (constant) — `const NOSE_PAD: Ellipsoid`: Ellipsoid defining the rounded nose pad at the snout tip.
- **LIP_FLAPS** (constant) — `const LIP_FLAPS: Ellipsoid[]`: Two ellipsoids for the puffy upper-lip flaps under the nose.
- **LOWER_LIP** (constant) — `const LOWER_LIP: Ellipsoid`: Ellipsoid for the small lower lip tucked under the flaps.
- **MOUTH** (constant) — `const MOUTH: Ellipsoid`: Ellipsoid representing the mouth opening carved between lips.
- **PHILTRUM** (constant) — `const PHILTRUM: { a: Vec3; b: Vec3; r: number }`: Capsule definition (two endpoints + radius) used to carve the vertical split under the nose between the lip flaps.
- **BODY_CENTER** (constant) — `const BODY_CENTER: Vec3`: Interior point the body SDF must be star-shaped around; used as the origin for all surface ray casts in geometry generation.
- **HEAD_CENTER** (constant) — `const HEAD_CENTER: Vec3`: Reference center point for placing eyes, ears, and nose on the head surface (used by other modules).
- **NECK_PIVOT** (constant) — `const NECK_PIVOT: Vec3`: Pivot point the head rotates around for neck articulation.
- **sdEllipsoid** (function) — `function sdEllipsoid(px: number, py: number, pz: number, e: Ellipsoid): number`: Signed distance from a point to an ellipsoid surface (approximate, standard SDF formula).
- **bodySdf** (function) — `function bodySdf(x: number, y: number, z: number): number`: Signed distance from a point to the full guinea pig body surface, combining all body/head/face/lip primitives with smooth min/max blending and belly flattening.
- **bodyNormal** (function) — `function bodyNormal(x: number, y: number, z: number, target?: THREE.Vector3): THREE.Vector3`: Computes outward surface normal at a point via central-difference gradient of `bodySdf`; writes into optional `target` vector.
- **rayToSurface** (function) — `function rayToSurface(origin: Vec3, dir: Vec3, target?: THREE.Vector3): THREE.Vector3`: Marches from `origin` along normalized `dir` to find the first zero-crossing of `bodySdf` (step search then binary refinement), writing the hit point into optional `target`.
- **createBodyGeometry** (function) — `function createBodyGeometry(): THREE.BufferGeometry`: Builds (once, cached module-level) a shrink-wrapped sphere geometry conformed to `bodySdf` with ray-cast positions and SDF-gradient normals; returns a clone of the cached geometry on each call so callers can mutate it (e.g., add vertex colors) independently.

## Internal dependencies

- `three`

## Notes

- `cachedGeometry` is a module-level singleton computed lazily on first `createBodyGeometry()` call; all callers share the same underlying geometry data but receive independent clones, so mutating attributes not already present (like adding a color attribute) is safe, but mutating the shared base would require re-deriving from `bodySdf`.
- `rayToSurface` requires the body to be star-shaped around `BODY_CENTER` (every ray from that point must cross the surface exactly once going outward); the SDF design must preserve this invariant or geometry will be malformed.
- The high-resolution base sphere (160x128 segments) combined with the per-vertex ray marching (step search + 12 binary-search iterations) makes `createBodyGeometry`'s first call computationally expensive; subsequent calls are cheap due to caching/cloning.
- Vertex density is intentionally non-uniform: rings are packed ~2x denser toward the nose pole and looser toward the tail via a polar-angle warp, so UV/visual density is uneven by design.
- Mouth/philtrum carving uses `smax` with negated distances rather than simple boolean subtraction, so the carve depth/sharpness is tunable via the blend constant (0.025/0.02) and interacts with the overall smooth blending of the rest of the field.
