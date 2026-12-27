---
source: src/composables/3d-models/characters/guineaPigBody.ts
source_hash: 0be7d3019c3f2bfb17625deeccbabc219826e822bd9010da0c27a04172b1d06b
doc_class: generated-reference
generated_by: anthropic/claude-sonnet-5
---

# Guinea pig body SDF and shrink-wrapped geometry

`src/composables/3d-models/characters/guineaPigBody.ts`

> Procedurally defines the guinea pig's body shape as a signed distance field (SDF) built from blended ellipsoids, capsules and fine facial features (lips, mouth, nostrils, split), and exposes functions to build a shrink-wrapped sphere mesh conforming to that field for use as the body's base geometry.

The SDF is composed in model space (+Z forward, +Y up, feet at y=0) from hand-tuned ellipsoid lists (TORSO_PARTS, HEAD_PARTS, LIMB_PARTS) smoothly blended via `smin`/`smax`, plus a capsule snout, a face slant plane cut, and a sideways face pinch (`faceWidth`). `sculptSdf` operates in sculpt units and mirrors the left-side-only data across X; `muzzleSdf` scales that up and adds the nose pad and lip flaps. Fine mouth features (lower lip, lip roots, split, nostrils) are laid onto the face surface via `faceDepth` (bisection search) and represented as 'bead paths' (`BeadPath`) of capsule chains (`sdPath`), cached in `cachedParts`/`muzzleParts()`. The mouth can be open (`openBodySdf`, using `closedHeight` to map an open-mouth vertex height back to its closed-mouth position) or closed (`bodySdf`, the main exported SDF combining muzzle, lips, split, nostril carving via smax, and a flat belly cut). `bodyNormal` computes gradients via finite differences; `rayToSurface` raymarches+bisects from an interior point (`BODY_CENTER`) along a direction to find the surface, used both for standalone feature placement (e.g. `nostrilPath`, `lowerTeethTip`) and for the main geometry build. `createBodyGeometry` builds a high-resolution UV sphere (poles reused for nose/tail), warps vertex directions to pack density near the muzzle, shrink-wraps each vertex onto `openBodySdf` via `rayToSurface`, then stores the closed-mouth position plus a per-vertex `mouthDrop` attribute recording how far it must move to reopen the mouth (for runtime animation). The geometry is built once and cached; callers get a clone so they can add per-coat vertex colors.

## Exports

- **Ellipsoid** (type) — `interface Ellipsoid { c: Vec3; r: Vec3 }`: Ellipsoid center and radii used throughout the SDF composition.
- **NOSE_SKIN** (constant) — `const NOSE_SKIN: Ellipsoid`: Bare skin patch around the nostrils, used elsewhere for texturing/coloring.
- **LIP_FLAPS** (constant) — `const LIP_FLAPS: Ellipsoid[]`: Two ellipsoids for the upper-lip flaps (mirrored pair).
- **MOUTH_OPEN** (constant) — `const MOUTH_OPEN: { drop, reach, chin, taper }`: Parameters controlling how far/wide the mouth opens and how the cavity tapers; consumed by animation code elsewhere.
- **MOUTH_SHADOW** (constant) — `const MOUTH_SHADOW: { faceZ, halfWidth, bottom, top, from, to }`: Parameters describing where interior mouth shading fades, for shader/material use.
- **BODY_CENTER** (constant) — `const BODY_CENTER: Vec3`: Interior origin point the body SDF is star-shaped around; used as ray origin for shrink-wrapping and feature placement.
- **HEAD_CENTER** (constant) — `const HEAD_CENTER: Vec3`: Approximate head center for placing eyes, ears, nose.
- **NECK_PIVOT** (constant) — `const NECK_PIVOT: Vec3`: Pivot point the head rotates around for neck animation.
- **sdEllipsoid** (function) — `sdEllipsoid(px, py, pz, e: Ellipsoid): number`: Signed distance approximation from a point to an ellipsoid surface.
- **lowerTeethTip** (function) — `lowerTeethTip(): Vec3`: Computes the position of the lower front teeth tips relative to the mouth edges.
- **nostrilPath** (function) — `nostrilPath(): Vec3[]`: Returns points along the left nostril slit laid onto the face surface.
- **MuzzleDistances** (type) — `interface MuzzleDistances { lowerLip: number; mouth: number; split: number; nostril: number }`: Bundle of signed distances to fine muzzle features at a point.
- **muzzleDistances** (function) — `muzzleDistances(x, y, z): MuzzleDistances`: Computes distances to lower lip, mouth line, split and nostril features for carving/painting.
- **bodySdf** (function) — `bodySdf(x, y, z): number`: Main signed distance function for the full closed-mouth guinea pig body, combining muzzle, lip roots, split, nostril carving and a flat belly cut.
- **bodyNormal** (function) — `bodyNormal(x, y, z, target?: THREE.Vector3): THREE.Vector3`: Computes outward surface normal from the SDF gradient via finite differences.
- **rayToSurface** (function) — `rayToSurface(origin: Vec3, dir: Vec3, target?: THREE.Vector3, sdf?: (x,y,z)=>number): THREE.Vector3`: Raymarches then bisects from an interior origin along a direction to find the first SDF surface crossing; defaults to bodySdf but accepts an alternate SDF (e.g. openBodySdf).
- **createBodyGeometry** (function) — `createBodyGeometry(): THREE.BufferGeometry`: Builds (once, cached) a high-density UV sphere shrink-wrapped onto the open-mouth body SDF, stores closed-mouth vertex positions, computed normals, and a per-vertex 'mouthDrop' attribute for mouth-open animation. Returns a clone of the cached geometry each call.

## Internal dependencies

- `three`

## Notes

- createBodyGeometry and muzzleParts both use module-level caches (cachedGeometry, cachedParts) that are never invalidated; createBodyGeometry returns a clone but the underlying computation only ever runs once per process.
- bodySdf assumes the body is star-shaped around BODY_CENTER; rayToSurface relies on this for correct raymarching results.
- The SDF data (ellipsoid positions/radii) only covers the +X side and is mirrored via Math.abs(x); editing one side's data affects both.
- Fine facial features (lips, split, nostrils, mouth line) are only blended into bodySdf within a bounding box check (z>1.7, 0.9<y<1.6, |x|<0.3) for performance — changes to feature geometry outside that box will be silently ignored.
- closedHeight and openBodySdf are tightly coupled: openBodySdf calls closedHeight to reinterpret an open-mouth y-coordinate against the closed bodySdf, then patches in cavity walls; changing one without the other will desync the open/closed mouth mapping used by the mouthDrop attribute.
- MUZZLE_TILT and the vertex density warping in createBodyGeometry are tuned specifically to the sphere's pole placement (rotateX(PI/2)) and BODY_CENTER; altering BODY_CENTER or HEAD geometry constants could misalign vertex density packing.
