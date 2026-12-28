---
source: src/composables/3d-models/characters/guineaPigV2.ts
source_hash: 7daf5a73f5f8b791d06e89977cc31e8daeecab60979e2264f58b9737bdff9be0
doc_class: generated-reference
generated_by: anthropic/claude-sonnet-5
---

# Guinea Pig V2 Character Model (prototype)

`src/composables/3d-models/characters/guineaPigV2.ts`

> Builds a detailed, animated 3D guinea pig model (body, fur, face features, legs/feet, idle behaviors, and walk cycle) as a THREE.Group for use in a 3D model viewer, driven by coat color/pattern specs.

The main entry point `createGuineaPigV2(coat, options)` assembles a THREE.Group hierarchy:

- **Body**: generated from `createBodyGeometry()` (external geometry builder), with per-vertex colors computed via `coatColorAt`/`whiteHairsAt`, and a `furMask` attribute that trims fur around eyes, ears, muzzle, lips, nostrils, belly. A base skin mesh plus an optional `InstancedMesh` fur shell layer (via `createFurMaterial`) render the plush coat. Head-bend shader uniforms (`createHeadBendUniforms`) let shaders react to head rotation/mouth-open state.
- **Head features**: a `head` Group pivoting at `NECK_PIVOT` holds eyes (procedurally built almond-shaped dome geometries with eyelid rims and catchlights), ears (delegated to `guineaPigEar.ts`, positioned via droop/outward basis matrices), nostril slit linings, lower front teeth (custom chisel-shaped sphere-derived geometry), and whiskers (cylinders fanned from muzzle anchors).
- **Legs/feet**: built outside the body group so they don't bob with breathing; front legs/feet (4 toes) and hind legs/feet (3 toes, longer palm) with tapered color-graded leg meshes, splayed toe groups with claws, and ankle joints. Leg endpoints are registered as `WalkLeg` objects consumed by `createWalkCycle`.
- **Head contact shadow**: a tracked blob-shadow plane that follows head yaw/position so the face always appears grounded.
- **Idle/animation state**: an `IdleState` object drives breathing (body scale pulsing), blinking, nose wiggle/nostril flare, ear twitch, and head look-around (yaw/pitch) with eased interpolation. Walking is delegated to `walk.update()`, influencing head yaw/pitch damping and ear bounce via `stepAngle`.
- Mouth opening is driven by head pitch (chin up triggers lip-part via smoothstep over `LIPS_PART`), animating teeth position/scale/rotation and shader `uMouthOpen` uniform.
- The whole animation is driven by calling `root.userData.update(deltaSeconds)` each frame; `root.userData.walkSpeed`, `holdPose`, `lookUp` are external control knobs, and `root.userData.travelSpeed`/`focusPoints` are outputs for callers (e.g. model viewer).

## Exports

- **GuineaPigV2Options** (type) — `interface GuineaPigV2Options { shellCount?: number }`: Options for model creation; shellCount sets fur shell layer count (0 disables fur).
- **createGuineaPigV2** (function) — `function createGuineaPigV2(coat: CoatSpec, options?: GuineaPigV2Options): THREE.Group`: Builds and returns the full guinea pig THREE.Group, including body, fur, face features, legs/feet, idle animation state, and userData control/update hooks (update, walkSpeed, travelSpeed, holdPose, lookUp, focusPoints).

## Internal dependencies

- `./guineaPigBody`
- `./guineaPigCoats`
- `./guineaPigEar`
- `./guineaPigWalk`
- `../../3d/rendering/contactShadows`
- `./shellFur`

## Notes

- Must call model.userData.update(deltaSeconds) every frame; animation (breathing, blinking, walking, head look, mouth) will not progress otherwise.
- Mouth opens automatically based on head pitch (chin tipped back past LIPS_PART thresholds) rather than any explicit expression control.
- root.userData.lookUp and holdPose are mutually-influencing external flags read each frame; lookUp forces chin-up pose and overrides random look-around until released, then forces a return-to-center before resuming randomness.
- Fur shell count of 0 disables the InstancedMesh fur layer and changes body skin shading (baseShade/lift calculations branch on shellCount > 0).
- Leg/foot meshes are added to a separate legsGroup outside bodyGroup specifically so breathing scale doesn't affect planted feet.
- Eye, tooth, and almond geometries are shared (not cloned) across left/right/instances via shared BufferGeometry references, only materials/transforms differ.
- Head shadow opacity scales down as root.position.y (hop height) increases, assuming caller sets root.position.y for jumps.
