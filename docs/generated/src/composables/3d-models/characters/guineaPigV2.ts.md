---
source: src/composables/3d-models/characters/guineaPigV2.ts
source_hash: 1dfaa327eb3cc293297160f6403a1a7cd11bf89445d28b84c8ca2d3117dcf845
doc_class: generated-reference
generated_by: anthropic/claude-sonnet-5
---

# Guinea Pig V2 Procedural Character Model

`src/composables/3d-models/characters/guineaPigV2.ts`

> Builds a complete, animated 3D guinea pig character mesh (prototype, model-viewer only) using Three.js procedural geometry, shell fur, and coat coloring, for use as a standalone model with an idle animation loop driven by a per-frame update function.

The file exports `createGuineaPigV2(coat, options)` which constructs a `THREE.Group` containing a single continuous plush body mesh plus layered shell fur, glossy almond eyes, petal ears, nostrils, whiskers, legs and feet.

### Construction flow
1. Computes feature anchor points (eyes, ears, nostrils, whiskers) on the body surface via `rayToSurface` from `guineaPigBody`.
2. Builds body geometry (`createBodyGeometry`), then per-vertex computes coat color (`coatColorAt`) and a `furMask` attribute that trims fur around eyes, muzzle, lips, nose pad, mouth and belly using signed-distance/ratio helpers (`sdEllipsoid`, `ellipsoidRatio`, `faceOnRatio`). Bare-skin regions are repainted with skin color, compensating for base-layer darkening.
3. Creates a `MeshStandardMaterial` body mesh (vertex colors) and, if `shellCount > 0`, an `InstancedMesh` fur shell using `createFurMaterial`/`applyHeadBend`/`createHeadBendUniforms` from `./shellFur`.
4. Builds a `head` group pivoting at `NECK_PIVOT`, rotation order `YXZ`, to which eyes, ears, nostrils and whiskers attach via a `surfaceGroup` helper that orients to the local surface normal (`bodyNormal`).
5. Procedurally generates custom geometries: almond eye domes/rims (`createAlmondEyeGeometry`/`createAlmondRimGeometry`), petal ear shape (`createEarGeometry`), and places whiskers/legs/feet using `placeAlong`.
6. Adds four tapered legs and feet with toes/claws (helper functions `addLeg`, `addFoot`), colored fur-to-skin gradient along each leg.

### Idle animation
An internal `IdleState` object tracks timers for breathing (scale pulsing), blinking (eye scale), nose wiggle (nostril scale), ear twitch (rotation), and random look-around (head yaw/pitch, smoothed). `root.userData.update(dt)` advances this state each frame and writes head rotation into `bend.uHeadRot` for fur shader head-bend compensation. `root.userData.holdPose` (settable, default false) forces the head to face forward when true. `root.userData.focusPoints` provides named camera-framing targets ('Face', 'Front feet') for a model viewer.

## Exports

- **GuineaPigV2Options** (type) — `interface GuineaPigV2Options { shellCount?: number }`: Options for model creation; shellCount controls number of fur shell layers (0 disables fur).
- **createGuineaPigV2** (function) — `function createGuineaPigV2(coat: CoatSpec, options?: GuineaPigV2Options): THREE.Group`: Builds and returns the full guinea pig THREE.Group model with body, fur, face features, legs/feet, and an attached idle update loop. Sets root.userData.update(deltaSeconds), root.userData.holdPose (boolean), and root.userData.focusPoints (array of {label, target, radius}) for external consumers like a model viewer.

## Internal dependencies

- `./guineaPigBody`
- `./guineaPigCoats`
- `./shellFur`
- `three`

## Notes

- Caller must invoke model.userData.update(deltaSeconds) every frame or the idle animation (breathing, blinking, nose/ear twitch, look-around, head-bend fur uniform) will not run.
- root.userData.holdPose can be toggled externally to force the head to face forward (used for close-up inspection in a model viewer); it is read each update() call.
- Fur mask/coloring math is tightly coupled to constants and helpers imported from guineaPigBody (HEAD_CENTER, NECK_PIVOT, NOSE_PAD, LIP_FLAPS, LOWER_LIP, MOUTH, PHILTRUM) — geometry and anchor placement assume this specific body shape.
- When shellCount is 0, no InstancedMesh fur is created and base body color shading/lift logic differs (no darkening division/lift applied) to keep bare body colors true.
- This is explicitly documented as a prototype intended for model-viewer use only, not necessarily production-ready for in-game use.
