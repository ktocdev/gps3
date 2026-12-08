---
source: src/components/debug/prototypes/ModelViewerDebug.vue
source_hash: 0ea666213945e14eee5ce0869f18ce51869ea3bb9f74d6b7ae38cabf219cfb32
doc_class: generated-reference
generated_by: anthropic/claude-sonnet-5
---

# ModelViewerDebug.vue

`src/components/debug/prototypes/ModelViewerDebug.vue`

> A debug/prototyping tool that renders an interactive THREE.js scene for browsing and inspecting all registered 3D models used in the game (characters, food, containers, shelters, toys) with camera controls, render quality switching, and special guinea pig v2 coat/camera-framing prototyping.

Mounts a raw canvas and builds a standalone THREE.js scene via `createRenderPipeline` and `createLightingRig` (shared with the main game renderer). A static `modelRegistry` array organizes model factories into categories (guinea-pig-v2 prototypes with coat presets, characters, food, containers, shelters, toys); each entry has an `id`, `name`, optional `description`, and a `factory()` returning a `THREE.Group`.

UI consists of a `DebugPanel` wrapper, a `SidePanel3D` listing categories (via `Details` disclosure widgets) and render-quality tiers, an info overlay showing the selected model's name/description, and a controls-help bar.

State: `selectedModelId`, `showModelPanel`, `renderQuality` (ref, drives pipeline/lighting quality), plus non-reactive THREE objects (`scene`, `camera`, `pipeline`, `lighting`, `worldGroup`, `currentModel`, `animationFrameId`, `cleanupControls`) held as module-level `let` variables (not refs) since THREE objects don't need reactivity.

`initScene()` sets up camera, render pipeline, world group, lighting, ground platform (circle + grid helper), camera controls, loads the default model, and starts `animate()` (requestAnimationFrame loop calling `updateGuineaPigAnimation` for legacy guinea pig model or a model's own `userData.update(dt)` for self-animating models like v2 prototypes).

`loadModel(modelId)` disposes the previous model's geometries/materials (`disposeObject3D`), looks up the factory in `modelRegistry`, instantiates it, applies per-model Y-position/rotation offsets (hardcoded by id), and adds it to `worldGroup`.

`setupCameraControls()` wires mouse (drag-rotate, shift-drag-pan, wheel-zoom), keyboard (R reset, P toggle `holdPose` for v2 guinea pig head-hold, C cycle through `CAMERA_FRAMINGS` array of preset camera positions/targets/turns), and touch (single-finger rotate, two-finger pinch-zoom+pan) listeners, returning a cleanup function. `onUnmounted` cancels the animation frame, removes listeners, disposes the current model/lighting/pipeline.

## Exports

- **default (ModelViewerDebug)** (component) — `no props, no emits`: Vue SFC debug page component; self-contained, no props/emits. Internally manages its own THREE.js scene lifecycle tied to canvas ref and onMounted/onUnmounted hooks.

## Internal dependencies

- `../../basic/Details.vue`
- `../ui/DebugPanel.vue`
- `../../game/SidePanel3D.vue`
- `../../../composables/3d/rendering/renderPipeline`
- `../../../composables/3d/rendering/lightingRig`
- `../../../composables/3d/rendering/renderQuality`
- `../../../composables/use3DGuineaPig`
- `../../../composables/3d-models/characters/guineaPigV2`
- `../../../composables/3d-models/characters/guineaPigCoats`
- `../../../composables/3d-models/use3DHand`
- `../../../composables/3d-models/food/vegetables`
- `../../../composables/3d-models/food/pellets`
- `../../../composables/3d-models/food/greens`
- `../../../composables/3d-models/food/held-food`
- `../../../composables/3d-models/food/hay`
- `../../../composables/3d-models/containers/bowls`
- `../../../composables/3d-models/containers/water-bottles`
- `../../../composables/3d-models/containers/hay-racks`
- `../../../composables/3d-models/shelters/igloos`
- `../../../composables/3d-models/shelters/tunnels`
- `../../../composables/3d-models/toys/chew-toys`
- `three`

## Notes

- THREE.js state (scene, camera, pipeline, lighting, worldGroup, currentModel) is stored in plain module-scoped `let` variables rather than refs/reactive state — intentional to avoid Vue reactivity overhead on THREE objects, but means these are not reactive and can't be watched.
- Per-model position/rotation offsets in `loadModel` are hardcoded by string id match (e.g. 'hand-gripping', 'ball', 'cucumber') — adding new models with floor-alignment needs may require updating this if/else chain manually.
- `disposeObject3D` only disposes Mesh geometry/material; does not dispose textures explicitly, which could leak GPU memory if models use many unique textures.
- Camera framings (`CAMERA_FRAMINGS`) and `holdPose`/`userData.update`/`userData.holdPose` mechanism are coupled to the guinea pig v2 prototype's expected `userData` contract — other models' factories must not define `userData.update` unless they support this interface.
- Keyboard listeners (`keydown` for R/P/C) are attached to `document`, so they fire globally while this debug component is mounted, potentially conflicting with other keyboard handling on the page.
- `selectModel`/`loadModel` catches factory errors and logs them but leaves `currentModel` null and doesn't reset `selectedModelId`, so UI selection state can become inconsistent with the actually rendered model on factory failure.
