---
source: src/composables/3d-models/characters/guineaPigV2.ts
source_hash: 02e507b2ac06cb95c7aed65eff91bf1e53d10eb13d017c3f3bb7ca5f6714dfeb
doc_class: generated-reference
generated_by: anthropic/claude-sonnet-5
---

# Guinea Pig V2 Character Model

`src/composables/3d-models/characters/guineaPigV2.ts`

> Builds a prototype THREE.js guinea pig character mesh with a continuous plush body, shell fur, coat markings, facial features (eyes, nose, mouth, ears, whiskers), legs/feet, and a self-contained idle animation loop, intended for use in a model viewer.

The main entry point `createGuineaPigV2(coat, options)` assembles a THREE.Group hierarchy:

- **Body**: generated via `createBodyGeometry()` from `guineaPigBody`, with per-vertex coloring from `coatColorAt` and a procedurally computed `furMask` attribute that shortens/removes fur near eyes, muzzle, lips, nose pad, mouth and belly using SDF-like helper functions (`ellipsoidRatio`, `faceOnRatio`, distance to `PHILTRUM` line segment, `sdEllipsoid`). Bare-skin regions are painted directly with skin-tint colors, compensating for the base shell darkening (`baseShade`).
- **Fur**: if `shellCount > 0`, an `InstancedMesh` shell-fur layer is created via `createFurMaterial`/`applyHeadBend` from `shellFur`, using coat-derived `strandSettings`.
- **Head group**: pivoted at `NECK_PIVOT`, parents eyes, ears, nostrils, whiskers so they rotate with head bend (via `createHeadBendUniforms`/`applyHeadBend`). Anchors for these features are computed by raycasting onto the body surface (`rayToSurface`) from `HEAD_CENTER`/`NOSE_PAD`/fixed points.
- **Eyes**: custom almond-shaped geometry (`createAlmondEyeGeometry`) plus a rim/eyelid tube (`createAlmondRimGeometry`) and a catchlight sphere, mounted via `surfaceGroup` helper that orients a group along the local surface normal (`bodyNormal`).
- **Ears**: custom cupped petal geometry (`createEarGeometry`) oriented with fixed rotation per side.
- **Nostrils**: small capsule 'slit' meshes positioned via `surfaceGroup`.
- **Whiskers**: cylinders fanned out from muzzle anchors using `placeAlong` to orient between two points.
- **Legs/feet**: `addLeg` builds tapered, vertex-colored cylinders fading from skin to coat color; `addFoot` builds a palm sphere plus toe groups with claw cones, called per side/front/back with hardcoded position/angle constants.

The returned group exposes `root.userData.update(dt)` which drives an idle animation state machine (`IdleState`): breathing scale oscillation, randomized blink timing, nose-wiggle bursts affecting nostril scale, randomized ear twitch rotation, and randomized head look-around (yaw/pitch) that feeds into `bend.uHeadRot` for shader-based head bending. `root.userData.holdPose` flag (default false) forces the head to face forward when true, for close-up inspection.

## Exports

- **GuineaPigV2Options** (type) — `interface GuineaPigV2Options { shellCount?: number }`: Options for model creation; shellCount controls number of fur shell layers (0 disables fur).
- **createGuineaPigV2** (function) — `function createGuineaPigV2(coat: CoatSpec, options?: GuineaPigV2Options): THREE.Group`: Builds and returns the full guinea pig THREE.Group, including body, fur, face features, legs/feet, and attaches userData.update(dt) and userData.holdPose for animation control.

## Internal dependencies

- `./guineaPigBody`
- `./guineaPigCoats`
- `./shellFur`
- `three`

## Notes

- Must call `model.userData.update(deltaSeconds)` every frame for idle animation (breathing, blink, nose wiggle, ear twitch, head look-around) to run; otherwise the model is static.
- `root.userData.holdPose = true` overrides look-around targeting to force the head straight ahead (used for close-up/inspection views).
- Fur mask and bare-skin painting logic depends on exact geometric constants imported from guineaPigBody (HEAD_CENTER, NOSE_PAD, LIP_FLAPS, LOWER_LIP, MOUTH, PHILTRUM, NECK_PIVOT); changes there will silently affect facial feature placement and masking.
- Base body color is intentionally darkened (baseShade 0.62) when shellCount>0 to simulate depth under fur strands; bare-skin regions compensate by dividing out this darkening — logic breaks if baseShade constant changes without updating noseSkin/mouthSkin calculations.
- Leg/foot placement uses hardcoded magic-number positions (e.g. 0.42, 0.78, -0.82) tuned specifically to this body geometry; not parameterized.
