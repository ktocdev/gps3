---
source: src/composables/3d/viewer/useModelViewer.ts
source_hash: dda6d47d0109c0718d0976782707173686b8c0efe6a876d7bc63bf77348fd254
doc_class: generated-reference
generated_by: anthropic/claude-sonnet-5
---

# useModelViewer composable

`src/composables/3d/viewer/useModelViewer.ts`

> Encapsulates the entire Three.js scene/camera/controls lifecycle and reactive settings behind the 3D model viewer, exposing a UI-agnostic engine (orbit camera, view presets, display toggles, snapshot export, and URL-shareable view state) that the Vue viewer component binds to.

`useModelViewer(canvasRef)` builds a `reactive` `ViewerSettings` object (model id, focus target, camera azimuth/elevation/distance/fov, quality preset, background, visibility toggles, animation/turntable flags) plus `focusOptions` and `currentModel` refs. Internally it holds non-reactive module-scope-like closures over THREE objects (scene, camera, OrbitControls, RenderPipeline, LightingRig, model group, ground/grid/axes/bounds helpers) created in `init()`.

Camera math: `resolveFocus()` picks either a named focus point on the model or the whole model's bounding sphere/box; `fitDistance`/`fitBoxDistance` compute distance to frame that target given FOV, with box fitting being tighter (checks all 8 corners against camera-space axes). `applyOrbit()` converts azimuth/elevation/distance settings into camera position via spherical offset from `controls.target`; `syncFromCamera()` does the inverse when the user mouse-orbits (guarded by `syncingFromCamera` flag to avoid feedback loops with watchers). `frame()` re-targets and re-fits distance for the current focus; `framedFocus` tracks the last focused target to avoid redundant re-framing.

`loadModel(id, {keepView})` disposes the previous model's geometries/materials, instantiates the new one via its registry `factory()`, repositions it, rebuilds `focusOptions`, applies display toggles, updates bounds helper, and either keeps the current camera target or calls `frame()`. `setView(id)` applies a named `ViewPreset` angle; `setFov()` rescales distance to preserve apparent size; `resetView()` resets focus/fov/view. Display helpers (`applyModelDisplay`, `updateBounds`, `applyBackground`, `applyHelpers`) react to toggle changes via `watch()` calls at the bottom (some `flush: 'sync'` to cooperate with the camera-sync guard). `saveSnapshot()` renders once and triggers a PNG download named from model/focus/angle. `init()` builds the scene, ground/grid/axes, OrbitControls (with damping, zoomToCursor, turntable-cancel-on-drag), ResizeObserver, applies initial view state (possibly from URL), starts `animate()` loop (drives model animation callbacks, turntable auto-rotate, controls damping, pipeline render), and exposes a dev-only `window.__modelViewer` debug handle. `dispose()` tears everything down. Module also exports `viewStateToQuery`/`queryToViewState` to serialize/deserialize `ViewState` to/from short URL query keys for shareable links.

## Exports

- **useModelViewer** (composable) — `function useModelViewer(canvasRef: Ref<HTMLCanvasElement | null>): { settings, focusOptions, currentModel, init, dispose, loadModel, setView, setFov, frame, resetView, saveSnapshot, getViewState }`: Main composable managing the Three.js scene lifecycle, reactive viewer settings, camera orbiting/framing, model loading/disposal, display toggles, snapshot export, and view-state retrieval.
- **VIEW_PRESETS** (constant) — `ViewPreset[]`: List of named camera angle presets (front, ¾ front, left, right, back, ¾ back, top, under) each with azimuth/elevation and a keyboard shortcut key.
- **ViewPresetId** (type) — `'front'|'three-quarter'|'left'|'right'|'back'|'three-quarter-back'|'top'|'under'`: Union of valid view preset identifiers.
- **ViewPreset** (type) — `interface { id, label, azimuth, elevation, key }`: Shape of a camera view preset entry.
- **ViewerBackground** (type) — `'sky' | 'light' | 'dark'`: Allowed background modes for the scene.
- **ViewState** (type) — `interface { model, focus, azimuth, elevation, distance, fov }`: Serializable subset of viewer settings that can be shared/restored via URL.
- **ViewerSettings** (type) — `interface extends ViewState { quality, background, showGround, showGrid, showAxes, showBounds, wireframe, showFur, shadows, animate, holdPose, turntable, turntableSpeed }`: Full reactive settings object used by the composable, superset of ViewState with display/quality/animation toggles.
- **WHOLE_MODEL_FOCUS** (constant) — `string = 'model'`: Sentinel focus value meaning 'frame the whole model' rather than a named focus point.
- **viewStateToQuery** (function) — `function viewStateToQuery(state: ViewState): Record<string, string>`: Converts a ViewState into short URL query-string key/value pairs (omitting focus when it equals WHOLE_MODEL_FOCUS).
- **queryToViewState** (function) — `function queryToViewState(query: Record<string, unknown>): Partial<ViewState>`: Parses URL query parameters back into a partial ViewState, clamping elevation/fov and validating numeric fields.

## Internal dependencies

- `three`
- `three/examples/jsm/controls/OrbitControls.js`
- `vue`
- `../rendering/renderPipeline`
- `../rendering/lightingRig`
- `../rendering/renderQuality`
- `./modelRegistry`

## Notes

- syncingFromCamera flag must be respected: camera-driven settings updates (from OrbitControls 'change') are read via syncFromCamera, and the azimuth/elevation/distance/fov watchers (flush:'sync') must not re-apply those values back to the camera or an infinite feedback loop/jitter would occur.
- framedFocus tracks the last focus actually framed; the settings.focus watcher only calls frame() when focus changed since the last frame, so code paths that set settings.focus without updating framedFocus (if any were added) would cause unwanted re-framing or missed re-framing.
- loadModel disposes the previous model's geometries and materials directly (not reactive-safe); calling it concurrently with unmounted canvas/scene is guarded only by `if (!scene) return`.
- init() must be called after canvasRef is populated (checks canvas truthiness and silently returns otherwise) and dispose() must be called to avoid leaking the ResizeObserver/animation frame/GPU resources.
- Dev-only `window.__modelViewer` global is attached in DEV builds for debugging and is not cleaned up in dispose().
