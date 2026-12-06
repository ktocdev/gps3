---
source: src/components/debug/prototypes/ModelViewerDebug.vue
source_hash: d5907e76823d48485779b446a5287d71ed3f4db0c6f26341066f01f8ab81d50b
doc_class: generated-reference
generated_by: anthropic/claude-sonnet-5
---

# ModelViewerDebug.vue — 3D Model Prototype Viewer

`src/components/debug/prototypes/ModelViewerDebug.vue`

> A debug/prototype page component that renders an interactive THREE.js scene allowing developers to browse and preview all registered 3D models (characters, food, containers, shelters, toys) used in the game, with camera controls and render quality switching.

Renders a `DebugPanel` containing a canvas and a `SidePanel3D` model browser organized by category (via `Details` accordions) plus a render-quality selector (low/medium/high). On mount, `initScene()` builds a THREE.Scene, PerspectiveCamera, a shared `RenderPipeline` and `LightingRig` (same as main game), a circular ground platform with grid helper, and custom mouse/touch camera controls (drag to rotate world, shift+drag to pan, wheel/pinch to zoom height-clamped between HEIGHT_MIN/MAX, 'R' key resets camera). A static `modelRegistry` array defines categories and models, each with an id, name, description, and a `factory()` that calls various `create*Model` functions imported from composables (guinea pig, hand, food items, containers, shelters, toys). `loadModel(modelId)` disposes the previous model's geometries/materials (`disposeObject3D`), finds the model definition, calls its factory, applies per-model Y-position/rotation adjustments (hardcoded special cases for hands, ball, stick, cucumber, carrot, pellets, lettuce), adds it to `worldGroup`, and updates `selectedModelId`. `selectModel()` (UI handler) and `selectRenderQuality()` (updates pipeline quality + lighting shadow map size) are the two user-triggered actions. `animate()` runs a requestAnimationFrame loop that updates guinea pig idle animation (`updateGuineaPigAnimation`) when selected, keeps camera looking at (0,2,0), and calls `pipeline.render()`. `onUnmounted` cancels the animation frame, cleans up control event listeners, disposes the current model, lighting rig, and render pipeline, and removes the resize listener. `currentModelInfo` is a computed that looks up the currently selected model's metadata across categories for the info overlay.

## Exports

- **default (ModelViewerDebug)** (component) — `<script setup> SFC, no props/emits`: Self-contained debug page component with no external props or emits; all state (selected model, panel visibility, render quality) is internal via refs.

## Internal dependencies

- `../../basic/Details.vue`
- `../ui/DebugPanel.vue`
- `../../game/SidePanel3D.vue`
- `../../../composables/3d/rendering/renderPipeline`
- `../../../composables/3d/rendering/lightingRig`
- `../../../composables/3d/rendering/renderQuality`
- `../../../composables/use3DGuineaPig`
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

- THREE.js state (scene, camera, pipeline, lighting, worldGroup, currentModel, animationFrameId, cleanupControls) is held in module-scope `let` variables outside Vue reactivity, not refs — mutated directly by lifecycle functions.
- Per-model Y-position offsets in loadModel() are hardcoded magic numbers tied to each model's own geometry origin; adding new models likely requires adding another special case or they'll default to (0,0,0) possibly clipping into the floor.
- Manual disposal (disposeObject3D) is required before replacing/unmounting models and the renderer/lighting rig, or GPU memory will leak.
- Touch and mouse listeners are attached directly to canvas/document in setupCameraControls and must be cleaned up via the returned cleanup function (invoked in onUnmounted) to avoid leaks.
- Animation loop silently no-ops if pipeline/scene/camera are null (e.g., before mount completes), but once started it reschedules itself via requestAnimationFrame indefinitely until explicitly cancelled.
- renderQuality changes call pipeline.setQuality and lighting.setShadowMapSize using RENDER_QUALITY_PRESETS, coupling this component to specific preset keys/shape.
