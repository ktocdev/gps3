---
source: src/composables/3d-models/characters/guineaPigV2.ts
source_hash: 51689d7a9178fe77995a7252c02a7cf3d98c6128126fbe942ddc93709ab137b6
doc_class: generated-reference
generated_by: anthropic/claude-sonnet-5
---

# Guinea Pig v2 3D Model

`src/composables/3d-models/characters/guineaPigV2.ts`

> Builds a procedurally-generated, animated guinea pig character mesh (body, fur, face features, ears, legs/feet) for use in a Three.js scene, intended currently for a model viewer prototype.

The module exports `createGuineaPigV2(coat, options)` which assembles a THREE.Group hierarchy: a root containing a bodyGroup (breathing-scaled plush body with shell fur), a head group (rotatable for bend/look-around), eyes, ears, nostrils, teeth, whiskers, a floor-tracking head contact shadow, and a legs group with procedurally built front/hind legs and feet using a walk cycle from `guineaPigWalk`.

Key construction steps: body geometry comes from `createBodyGeometry` (guineaPigBody.ts); vertex colors and a `furMask` attribute are computed per-vertex using `coatColorAt` and distance functions to carve bare-skin regions (nose pad, lip split, mouth, nostrils, eye clearance, ear clearance). A base skin material (darkened) plus an optional instanced shell-fur material (`createFurMaterial`) render the fur illusion via `shellCount` layers. Head-bend uniforms (`createHeadBendUniforms`) let shaders deform vertices/normals as the head rotates (`applyBodySkin`, `createHeadBendDepthMaterial`, `createFurVolumeNormalMaterial`). Eyes use custom almond-shaped dome/rim geometries with clearcoat material and catchlight. Ears/teeth/whiskers/nostrils are positioned via anchor rays onto the body surface (`rayToSurface`, `bodyNormal`) and local coordinate transforms relative to the head pivot (NECK_PIVOT). Legs/feet are built with helper functions `addLeg`, `addFoot`, `addAnkle` that generate tapered cylinder/capsule/sphere geometries with per-vertex color gradients fading from fur to skin color.

Animation state is held in a per-instance `IdleState` object (closure) driving breathing, blinking, nose wiggle, ear twitch, and head look-around/yaw-pitch targeting with exponential easing. The returned root's `userData.update(dt)` function is the single per-frame entry point: it updates breathing scale, calls `walk.update`, animates blink/nose/ear timers, computes head yaw/pitch (blended with walk phase for nodding), updates mouth-open shader uniform and teeth transform based on head pitch, and repositions the head contact shadow. `userData.walkSpeed`, `travelSpeed`, `holdPose`, `lookUp`, and `focusPoints` are the public runtime control surface consumed by the model viewer.

## Exports

- **GuineaPigV2Options** (type) — `interface GuineaPigV2Options { shellCount?: number }`: Options for model creation; shellCount controls number of instanced fur shell layers (0 disables fur).
- **createGuineaPigV2** (function) — `function createGuineaPigV2(coat: CoatSpec, options?: GuineaPigV2Options): THREE.Group`: Builds and returns the full guinea pig THREE.Group, including body, fur, face features, legs, walk cycle, and idle animation. The returned group exposes userData.update(dt: number), userData.walkSpeed, userData.travelSpeed, userData.holdPose, userData.lookUp, and userData.focusPoints for runtime control by the caller.

## Internal dependencies

- `./guineaPigBody`
- `./guineaPigCoats`
- `./guineaPigEar`
- `./guineaPigWalk`
- `../../3d/rendering/contactShadows`
- `./shellFur`
- `three`

## Notes

- Caller must invoke model.userData.update(deltaSeconds) every frame or the model will not animate (idle life, walk, head bend, shadow tracking all depend on this).
- Mouth lip-parting and teeth visibility are driven purely by head pitch (via LIPS_PART smoothstep), not by an explicit 'talking' state — look-up triggers mouth opening as a side effect.
- Vertex furMask/colors computation is tightly coupled to exact geometry producers (NOSE_SKIN, LIP_FLAPS, MOUTH_OPEN, muzzleDistances, nostrilPath) from guineaPigBody.ts; changing those anchors without updating mask thresholds here will misalign bare-skin regions.
- Ear positioning depends on precomputed EAR_DROOP constants and matrix inversion (toEar) used both for fur masking (earClearance) and ear mesh placement — these must stay in sync.
- headShadow.raycast is intentionally a no-op to avoid intercepting pointer events; removing this would change click/hover behavior in the viewer.
- Random per-instance idle timers (blink, nose, ear, look) mean two created instances will not animate in sync.
