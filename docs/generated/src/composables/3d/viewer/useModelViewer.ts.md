---
source: src/composables/3d/viewer/useModelViewer.ts
source_hash: 655bc23034e0142aa5ee1733b49de8e5a4b0a5a6f87c6810aeb82f75c9a2b194
doc_class: generated-reference
generated_by: anthropic/claude-sonnet-5
---

# useModelViewer composable

`src/composables/3d/viewer/useModelViewer.ts`

> Provides the UI-agnostic engine driving the 3D model viewer page: owns the Three.js scene, camera/orbit controls, model loading/switching, display toggles, view presets, snapshot export, and URL-shareable view state, exposing a reactive settings object and imperative actions for a Vue component to bind to.

## State
`useModelViewer(canvasRef)` creates a `reactive` `ViewerSettings` object (model id, focus target, azimuth/elevation/distance/fov, quality, background, and various display toggles like showGround/showGrid/showAxes/showBounds/wireframe/showFur/shadows/animate/holdPose/turntable). It also exposes `focusOptions` (ref of selectable focus targets for the current model) and `currentModel` (shallowRef of the loaded `ModelDefinition`).

Internally it holds module-closure (not reactive) references to the THREE.Scene, PerspectiveCamera, OrbitControls, RenderPipeline, LightingRig, loaded model Group, ground/grid/axes/bounds helpers, contact-shadow layer, ResizeObserver and animation frame id.

## Camera math
`resolveFocus()` picks either a named focus point on the model or the whole model's bounding sphere/box. `fitDistance`/`fitBoxDistance` compute camera distance to frame a sphere or a box tightly from the current azimuth/elevation/fov. `applyOrbit()` positions the camera from settings; `syncFromCamera()` reverse-computes azimuth/elevation/distance from camera position after manual orbiting (guarded by `syncingFromCamera` flag to avoid feedback loops). `frame()` re-targets and fits the current focus; `framedFocus` tracks the last-framed focus so focus-change watchers don't double-frame.

## Model lifecycle
`loadModel(id, {keepView})` disposes the old model, instantiates the new one via its `ModelDefinition.factory()`, positions/rotates it, rebuilds `focusOptions`, reapplies display/helpers/bounds/contact-shadow, then either keeps the current view or calls `frame()`. `disposeObject` deep-disposes geometries/materials.

## Display & helpers
`applyModelDisplay` toggles fur visibility and wireframe; `updateBounds` manages a `Box3Helper`; `updateContactShadow` builds a soft shadow blob sized from shadow-casting meshes; `applyBackground` swaps sky vs solid color; `applyHelpers` syncs ground/grid/axes/shadow visibility.

## Lifecycle & watchers
`init(initial)` builds the scene (ground, grid, axes, contact layer, OrbitControls, resize observer), applies initial URL-provided view state, loads the initial model, starts `animate()` (drives model animation callbacks, turntable auto-rotate, and render). `dispose()` tears everything down. Several `watch`ers (some `flush: 'sync'`) push settings changes (orbit, fov, focus, quality, background, helpers, display, bounds) into the scene.

## URL state
`getViewState()`, `viewStateToQuery()` and `queryToViewState()` convert the shareable subset of settings to/from short query-string keys (model, focus, az, el, dist, fov), with clamping/validation on parse.

## Exports

- **useModelViewer** (composable) — `function useModelViewer(canvasRef: Ref<HTMLCanvasElement | null>): { settings, focusOptions, currentModel, init, dispose, loadModel, setView, setFov, frame, resetView, saveSnapshot, getViewState }`: Main composable. settings is a reactive ViewerSettings; init(initial?: Partial<ViewState>) builds the Three.js scene and starts rendering; dispose() tears it down; loadModel(id, {keepView?}) swaps the active model; setView(id: ViewPresetId) jumps to a preset angle; setFov(fov) changes lens while preserving apparent size; frame() re-fits the camera on current focus; resetView() restores default view; saveSnapshot() downloads a PNG of the current frame; getViewState() returns the shareable ViewState subset.
- **ViewPresetId** (type) — `type ViewPresetId = 'front'|'three-quarter'|'left'|'right'|'back'|'three-quarter-back'|'top'|'under'`: Identifiers for the fixed camera view presets.
- **ViewPreset** (type) — `interface ViewPreset { id, label, azimuth, elevation, key }`: Shape of a camera preset entry including keyboard shortcut key.
- **VIEW_PRESETS** (constant) — `const VIEW_PRESETS: ViewPreset[]`: Array of 8 built-in camera view presets (front, three-quarter, left, right, back, three-quarter-back, top, under) with azimuth/elevation and keyboard shortcuts.
- **ViewerBackground** (type) — `type ViewerBackground = 'sky' | 'light' | 'dark'`: Allowed background modes for the scene.
- **ViewState** (type) — `interface ViewState { model, focus, azimuth, elevation, distance, fov }`: Serializable subset of viewer settings suitable for URL sharing.
- **ViewerSettings** (type) — `interface ViewerSettings extends ViewState { quality, background, showGround, showGrid, showAxes, showBounds, wireframe, showFur, shadows, animate, holdPose, turntable, turntableSpeed }`: Full reactive settings shape driving the viewer, superset of ViewState with display/quality toggles.
- **WHOLE_MODEL_FOCUS** (constant) — `const WHOLE_MODEL_FOCUS = 'model'`: Sentinel focus value meaning 'frame the whole model' rather than a named focus point.
- **viewStateToQuery** (function) — `function viewStateToQuery(state: ViewState): Record<string, string>`: Converts a ViewState into short URL query-string key/value pairs (model, focus, az, el, dist, fov), omitting focus when it equals WHOLE_MODEL_FOCUS.
- **queryToViewState** (function) — `function queryToViewState(query: Record<string, unknown>): Partial<ViewState>`: Parses short query-string keys back into a Partial<ViewState>, clamping elevation to [-89,89] and fov to [10,75], ignoring invalid/missing values.

## Internal dependencies

- `three`
- `three/examples/jsm/controls/OrbitControls.js`
- `../rendering/renderPipeline`
- `../rendering/lightingRig`
- `../rendering/contactShadows`
- `../rendering/renderQuality`
- `./modelRegistry`

## Notes

- Not a Pinia/Vue store; it's a factory function returning a bag of reactive state + methods, intended to be instantiated once per viewer component instance and manually disposed via dispose().
- Relies on closures over non-reactive module-local THREE.js objects (scene, camera, controls, etc.); these are null until init() runs, and most functions no-op if called before init or after dispose.
- syncingFromCamera flag is essential to prevent an infinite feedback loop between OrbitControls 'change' events (syncFromCamera) and the azimuth/elevation/distance watchers (applyOrbit); watchers use flush: 'sync' specifically to keep this guard valid.
- framedFocus tracks the last focus the camera was explicitly framed on so that programmatic focus restores (URL load, loadModel with keepView) don't trigger a redundant frame() via the settings.focus watcher.
- Dev-only side effect: attaches a window.__modelViewer debug handle when import.meta.env.DEV is true.
- saveSnapshot() calls pipeline.render() synchronously before toDataURL to avoid capturing a cleared buffer — ordering matters.
- Contact shadow sizing skips models whose solid (shadow-casting) bounding box bottom sits above y=0.35, assuming such models aren't 'grounded'.
