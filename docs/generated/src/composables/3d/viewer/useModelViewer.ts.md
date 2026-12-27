---
source: src/composables/3d/viewer/useModelViewer.ts
source_hash: 6a5b7c116795e92254f15f7a06b10c34257c2190565c35d4e4c57d58e0910e94
doc_class: generated-reference
generated_by: anthropic/claude-sonnet-5
---

# useModelViewer composable

`src/composables/3d/viewer/useModelViewer.ts`

> Encapsulates the entire Three.js scene engine behind the 3D model viewer page — scene/camera setup, orbit controls, view presets, model loading/display toggles, a scrolling walking floor, contact shadows, snapshot export, and URL-shareable view state — kept UI-agnostic so a Vue component can bind to its reactive settings and call its actions.

`useModelViewer(canvasRef)` returns a reactive `settings` object (camera angles, distance, fov, model id, focus target, quality, background, display toggles, animation/walk/turntable flags) plus refs (`focusOptions`, `currentModel`, `canWalk`, `canLookUp`) and action functions (`init`, `dispose`, `loadModel`, `setView`, `setFov`, `frame`, `resetView`, `saveSnapshot`, `getViewState`).

`init(initial)` builds the THREE.Scene, PerspectiveCamera, a RenderPipeline (via `createRenderPipeline`), a LightingRig, ground/grid/pebbles/axes helpers, OrbitControls, a ResizeObserver, loads the initial model, applies any initial `ViewState` from the URL, exposes a dev-only `window.__modelViewer` handle, and starts the `animate` RAF loop. `dispose()` tears everything down and disposes GPU resources.

Camera math: angles are degrees around a focus target relative to model's +Z front; `applyOrbit` converts azimuth/elevation/distance into camera position; `syncFromCamera` reads mouse-orbited camera state back into settings (guarded by `syncingFromCamera` to avoid feedback loops, since camera-related watchers use `flush: 'sync'`). `frame()`/`resolveFocus()` compute a target+radius (or bounding box) from named focus points on the model or its whole bounding box, fitting distance via `fitDistance` (sphere) or the tighter `fitBoxDistance` (box corners vs. camera's screen axes) — box fit used when no named focus point.

Model loading: `loadModel(id, {keepView})` finds the model via `findModel`, disposes the prior model's geometries/materials, instantiates the new one, derives `focusOptions`/`canWalk`/`canLookUp` from its `userData`, then calls `presentModel` immediately and again once `userData.ready` resolves (for async-loading models), guarding against stale swaps via identity check.

Display/helpers: `applyModelDisplay` toggles fur visibility and wireframe; `applyHelpers` toggles ground/grid/axes/shadows visibility including model-embedded contact-shadow meshes; `updateBounds` adds/removes a Box3Helper; `updateContactShadow` builds a soft blob shadow sized from shadow-casting meshes via `createContactShadows`; `applyBackground` swaps scene.background between sky/solid colors.

Walking floor: `createPebbles` builds an InstancedMesh of pebbles with randomized per-instance scroll data; `scrollFloor(distance)` accumulates `walked` and repositions grid/pebbles to simulate forward motion.

`animate(time)` drives per-frame model animation (`userData.update` or `currentModel.animate`), walk/turntable/holdPose/lookUp flags, scrolls the floor, updates OrbitControls, and renders via the pipeline.

Watchers wire settings changes back into the scene (camera sync-flush watchers, focus-change re-framing guarded by `framedFocus`, quality/background/helpers/display/bounds watchers).

URL state: `getViewState`, `viewStateToQuery`, `queryToViewState` convert the shareable subset of settings (`ViewState`) to/from short query-string keys, with clamping/validation on parse.

## Exports

- **useModelViewer** (function) — `useModelViewer(canvasRef: Ref<HTMLCanvasElement | null>): { settings, focusOptions, currentModel, canWalk, canLookUp, init, dispose, loadModel, setView, setFov, frame, resetView, saveSnapshot, getViewState }`: Main composable factory creating the viewer engine instance bound to a canvas ref.
- **ViewPresetId** (type) — `'front'|'three-quarter'|'left'|'right'|'back'|'three-quarter-back'|'top'|'under'`: Identifiers for the fixed camera view presets.
- **ViewPreset** (type) — `interface { id, label, azimuth, elevation, key }`: Describes a selectable camera preset with keyboard shortcut.
- **VIEW_PRESETS** (constant) — `ViewPreset[]`: The 8 built-in camera angle presets (front, ¾ front, left, right, back, ¾ back, top, under).
- **ViewerBackground** (type) — `'sky' | 'light' | 'dark'`: Background mode options for the scene.
- **ViewState** (type) — `interface { model, focus, azimuth, elevation, distance, fov }`: Serializable subset of viewer settings shareable via URL.
- **ViewerSettings** (type) — `interface extends ViewState { quality, background, showGround, showGrid, showAxes, showBounds, wireframe, showFur, shadows, animate, holdPose, lookUp, walking, walkSpeed, turntable, turntableSpeed }`: Full reactive settings shape driving the viewer, superset of ViewState.
- **WHOLE_MODEL_FOCUS** (constant) — `string = 'model'`: Sentinel focus value meaning 'frame the whole model' rather than a named focus point.
- **viewStateToQuery** (function) — `viewStateToQuery(state: ViewState): Record<string, string>`: Serializes a ViewState into short URL query-string key/value pairs (omits focus when default).
- **queryToViewState** (function) — `queryToViewState(query: Record<string, unknown>): Partial<ViewState>`: Parses URL query params back into a partial ViewState, clamping elevation/fov and validating numbers.

## Internal dependencies

- `../rendering/renderPipeline`
- `../rendering/lightingRig`
- `../rendering/contactShadows`
- `../rendering/renderQuality`
- `./modelRegistry`
- `three`
- `three/examples/jsm/controls/OrbitControls.js`
- `vue`

## Notes

- Camera-related watchers (`azimuth/elevation/distance`, `fov`) use `flush: 'sync'` and are gated by the `syncingFromCamera` flag to prevent feedback loops with `syncFromCamera`; breaking this pairing causes camera jitter.
- `framedFocus` tracks the last focus actually framed so that focus changes already handled during model load/URL restore aren't redundantly re-framed by the `settings.focus` watcher.
- `keepInitialView` is a one-shot flag set when the URL supplies an explicit distance, so the async-loaded model's 'ready' presentation doesn't override the user-specified camera framing.
- Model disposal (`disposeObject`) must run before replacing `model` to avoid leaking GPU geometries/materials/textures; it also disposes `customDepthMaterial` and a model-specific `userData.aoMaterial`.
- Contact shadow sizing in `updateContactShadow` only considers shadow-casting, visible meshes and bails out if the model's lowest point is above y=0.35, assuming it isn't grounded.
- Dev-only `window.__modelViewer` debug handle is only installed when `import.meta.env.DEV` is true.
- `animate` reads optional per-model `userData.update`, `userData.holdPose`, `userData.lookUp`, `userData.walkSpeed`, and `userData.travelSpeed` conventions that model factories must implement to support walking/animation/lookUp features.
