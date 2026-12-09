---
source: src/composables/3d-models/characters/guineaPigV2.ts
source_hash: 1e6525c54b15e357501823ba2346b0f066e237ee7bc0cb9ac1c57fb117bb5a53
doc_class: generated-reference
generated_by: anthropic/claude-sonnet-5
---

# Guinea Pig V2 Prototype Model

`src/composables/3d-models/characters/guineaPigV2.ts`

> Builds a detailed procedural guinea pig 3D model (prototype, model-viewer only) with a continuous plush body, shell fur, coat markings, facial features (eyes, nose, mouth, ears, whiskers), legs/feet, and an idle animation loop driven by a per-frame update function.

Exports `createGuineaPigV2(coat, options)` which returns a THREE.Group with the full model plus `userData.update(dt)` for driving idle animation each frame.

### Construction flow
1. Computes feature anchor points (eyes, ears, nostrils, whiskers) on the body surface via `rayToSurface` from `guineaPigBody`.
2. Builds body geometry (`createBodyGeometry`) and per-vertex colors via `coatColorAt`, plus a `furMask` attribute that shortens/removes fur around eyes, muzzle, nose pad, lips, mouth, and belly using signed-distance/ratio helper functions (`ellipsoidRatio`, `faceOnRatio`, `sdEllipsoid`, philtrum line distance).
3. Creates base body mesh (`MeshStandardMaterial`, vertex colors, head-bend shader hookup via `applyHeadBend`/`createHeadBendDepthMaterial`) and optionally an `InstancedMesh` shell-fur layer (`createFurMaterial`) when `shellCount > 0`.
4. Builds a `head` group pivoting at `NECK_PIVOT`, parenting eyes (almond-shaped custom geometries with lid rim + catchlight), ears (custom petal geometry), nostril slits, and whiskers (fanned cylinders).
5. Adds a head-tracking contact-shadow plane (blob texture) that follows head yaw/position so the face shadow doesn't detach during head turns.
6. Builds front/back legs (tapered cylinders with color gradient from skin to fur) and feet (palm + splayed toe/claw groups) via `addLeg`/`addFoot` helpers.
7. Sets up idle-animation `state` (breathing, blinking, nose wiggle, ear twitch, look-around) and the `update(dt)` closure that mutates scales/rotations each frame and updates head-bend shader uniforms and the shadow position/opacity.

`root.userData` exposes `update`, `holdPose` (boolean to force forward gaze), and `focusPoints` (camera targets for a model viewer).

## Exports

- **GuineaPigV2Options** (type) — `interface GuineaPigV2Options { shellCount?: number }`: Options for model creation; shellCount controls number of fur shell layers (0 disables fur).
- **createGuineaPigV2** (function) — `function createGuineaPigV2(coat: CoatSpec, options?: GuineaPigV2Options): THREE.Group`: Builds and returns the full guinea pig model group. The returned group has userData.update(dt: number) for idle animation, userData.holdPose (boolean) to force forward head gaze, and userData.focusPoints (array of {label, target, radius}) for camera framing.

## Internal dependencies

- `./guineaPigBody`
- `./guineaPigCoats`
- `../../3d/rendering/contactShadows`
- `./shellFur`

## Notes

- Must call `model.userData.update(deltaSeconds)` every frame or the model will not breathe/blink/look around and the head-bend shader uniforms won't update.
- Fur mask and skin-color painting logic is tightly coupled to exact anchor geometry constants (HEAD_CENTER, NOSE_PAD, LIP_FLAPS, LOWER_LIP, MOUTH, PHILTRUM) imported from guineaPigBody; changing those shapes requires re-tuning the mask thresholds here.
- Base body layer color is intentionally darkened (baseShade 0.62) to simulate depth under fur shells; bare-skin regions divide this back out (noseSkin/mouthSkin) — if shellCount is 0, lift/baseShade logic changes to avoid double-darkening.
- headShadow.raycast is overridden to a no-op so it never intercepts pointer/click events.
- Idle look-around target resets to 0,0 when root.userData.holdPose is true, overriding random look state.
