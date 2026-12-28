---
source: src/composables/3d/viewer/useModelViewer.ts
source_hash: 46980d2b49b044e132826af147f5d87ddf9c9373f79d3ce6f084fc4a70f14239
doc_class: generated-reference
generated_by: anthropic/claude-sonnet-5
---

# useModelViewer composable

`src/composables/3d/viewer/useModelViewer.ts`

> Provides the UI-agnostic engine for the 3D model viewer: builds and manages the Three.js scene, orbit camera, view presets, display toggles, walking floor animation, and snapshot export, exposing a reactive settings object and action functions for a Vue component to bind to.

The composable `useModelViewer(canvasRef)` owns all mutable Three.js state (scene, camera, controls, pipeline, lighting, model, ground, grid, pebbles, axes, bounds, contact shadow) as module-scoped closures, and exposes a `reactive` `ViewerSettings` object (camera angles/distance/fov, quality, background, display toggles, animation/gait/turntable settings) plus refs for `focusOptions`, `currentModel`, `canWalk`, `canLookUp`.

Camera math: `resolveFocus()` picks either a named focus point on the model or its bounding box/sphere; `fitDistance`/`fitBoxDistance` compute camera distance to frame the target (box-fit is tighter, accounting for azimuth/elevation/fov/aspect); `applyOrbit()` positions the camera from azimuth/elevation/distance settings; `syncFromCamera()` reads mouse-orbited camera position back into settings, guarded by `syncingFromCamera` to avoid feedback loops with the sync `watch`ers. `frame()` re-aims and fits on focus/model change, tracked via `framedFocus` to avoid redundant refits.

`loadModel(id, opts)` disposes the old model, instantiates the new one via its `ModelDefinition.factory()`, sets focus options, and calls `presentModel()`; models with async-loaded geometry resolve a `userData.ready` promise and re-present once loaded. `presentModel()` applies display settings (fur/wireframe visibility), helpers (ground/grid/axes/shadows), bounds box, contact shadow, and either keeps or refits the view.

Walking floor: `scrollFloor(distance)` accumulates `walked` and repositions the grid and an `InstancedMesh` of pebbles to simulate the ground scrolling under a walking/running model, driven each frame by `model.userData.travelSpeed`.

`init(initial)` builds the scene (ground, grid, pebbles, contact layer, axes, OrbitControls), sets up a `ResizeObserver`, applies an initial view from URL-restored `ViewState`, exposes a dev-only `window.__modelViewer` debug handle, and starts `animate()` (rAF loop driving model update/animate callbacks, floor scrolling, turntable auto-rotate, and rendering). `dispose()` tears everything down (cancels rAF, disconnects observer, disposes geometries/materials/controls/pipeline/lighting).

A set of `watch`ers (some `flush: 'sync'`) push settings changes into the scene: camera angle/distance/fov, focus, quality, background, display helpers, bounds. `viewStateToQuery`/`queryToViewState` convert the shareable `ViewState` subset to/from short URL query params.

## Exports

- **useModelViewer** (function) — `useModelViewer(canvasRef: Ref<HTMLCanvasElement | null>): { settings, focusOptions, currentModel, canWalk, canLookUp, init, dispose, loadModel, setView, setFov, frame, resetView, saveSnapshot, getViewState }`: Main composable factory; creates and manages the full 3D viewer engine and returns reactive state plus action/lifecycle functions.
- **VIEW_PRESETS** (constant) — `ViewPreset[]`: Fixed list of named camera angle presets (front, three-quarter, left, right, back, three-quarter-back, top, under) each with azimuth, elevation and a keyboard shortcut key.
- **WHOLE_MODEL_FOCUS** (constant) — `'model'`: Sentinel focus value meaning 'frame the whole model' rather than a named focus point.
- **ViewPresetId** (type) — `'front' | 'three-quarter' | 'left' | 'right' | 'back' | 'three-quarter-back' | 'top' | 'under'`: Identifier union for the view presets.
- **ViewPreset** (type) — `interface { id, label, azimuth, elevation, key }`: Shape of a camera view preset entry.
- **ViewerBackground** (type) — `'sky' | 'light' | 'dark'`: Background mode options for the scene.
- **ViewState** (type) — `interface { model, focus, azimuth, elevation, distance, fov }`: Serializable subset of the viewer settings suitable for URL sharing.
- **ViewerGait** (type) — `'stand' | 'walk' | 'run'`: Gait options for models that support walking animation.
- **ViewerSettings** (type) — `interface extends ViewState { quality, background, showGround, showGrid, showAxes, showBounds, wireframe, showFur, shadows, animate, holdPose, lookUp, gait, walkSpeed, runSpeed, turntable, turntableSpeed }`: Full reactive settings object shape driving the viewer, including display toggles and animation parameters.
- **viewStateToQuery** (function) — `viewStateToQuery(state: ViewState): Record<string, string>`: Converts a ViewState into short URL query-string key/value pairs (omits focus when it equals WHOLE_MODEL_FOCUS).
- **queryToViewState** (function) — `queryToViewState(query: Record<string, unknown>): Partial<ViewState>`: Parses URL query params back into a partial ViewState, clamping elevation/fov and validating numeric/string fields.

## Internal dependencies

- `../rendering/renderPipeline`
- `../rendering/lightingRig`
- `../rendering/contactShadows`
- `../rendering/renderQuality`
- `./modelRegistry`
- `../../3d-models/characters/guineaPigWalk`
- `three`
- `three/examples/jsm/controls/OrbitControls.js`
- `vue`

## Notes

- Relies on module-level (closure) mutable Three.js objects rather than refs, so only one viewer instance per call makes sense; `dispose()` must be called to avoid leaking renderer/geometry resources.
- `syncingFromCamera` flag guards against feedback loops between camera-orbit mouse input and the settings watchers; camera-related watchers use `flush: 'sync'` deliberately and must stay synchronous for this guard to work.
- `framedFocus` and `keepInitialView` track whether a focus change already went through `frame()` so URL-restored views and model loads aren't re-framed unexpectedly.
- Model definitions can load asynchronously via `userData.ready`; if the model is swapped again before that resolves, the stale loading model is disposed instead of presented.
- Box-based camera fitting (`fitBoxDistance`) depends on current azimuth/elevation/fov/aspect at call time, so it must be recomputed whenever those change, not cached.
- `saveSnapshot` calls `pipeline.render()` synchronously right before reading the canvas to ensure the framebuffer isn't cleared first.
- Dev-only `window.__modelViewer` debug handle is attached only when `import.meta.env.DEV` is true.
