---
source: src/components/model-viewer/ModelViewer.vue
source_hash: c369b33be0efa02d30029385bafd40a11dd4f21695459269a45494fd74255be5
doc_class: generated-reference
generated_by: anthropic/claude-sonnet-5
---

# ModelViewer.vue

`src/components/model-viewer/ModelViewer.vue`

> Top-level component providing an interactive 3D model viewer with a Three.js canvas, model selection sidebar, camera/view controls, display and motion settings, reference-image overlay, and keyboard shortcuts, used both as an embedded panel and as a standalone /models page.

Renders a canvas bound to `useModelViewer(canvasRef)`, which owns the Three.js scene, render loop, reactive `settings` (model, focus, azimuth/elevation/distance/fov, background, quality, animation/walk/turntable toggles, etc.), and imperative actions (`setView`, `frame`, `resetView`, `setFov`, `loadModel`, `saveSnapshot`, `getViewState`, `init`, `dispose`). A collapsible `SidePanel3D` sidebar lists models from `MODEL_REGISTRY`, filterable via a search box; selecting a model calls `viewer.loadModel(id, { keepView: true })`. Sidebar open/closed state persists to localStorage (`gps3:model-viewer:list-open`) and defaults based on viewport width. A view bar renders buttons for each `VIEW_PRESETS` entry plus Frame/Walk/Look-up toggles, with `activePreset` computed by comparing current azimuth/elevation to presets within tolerance (using `angleDiff` for wraparound). Below the stage, a 3-column control grid exposes Camera (focus select, azimuth/elevation/distance/fov sliders, reset view, copy-link button using `viewStateToQuery`), Display (background/quality toggle groups, ground/shadows/grid/axes/bounds/wireframe/fur checkboxes), and Motion/Reference/Snapshot (animation, hold-pose, walk/turntable with speed sliders, file input loading a reference image as an object URL overlay with opacity/flip/visible controls, and a snapshot save button). Global keydown handler (ignored while typing in inputs or with modifier keys) maps number/letter keys to view presets and actions (f=frame, r=reset, p=hold pose, space=animate, m=walk, u=look up, t=turntable, g=grid, w=wireframe, s=snapshot). On mount, `viewer.init(props.initialView)` is called and a keydown listener attached; on unmount the listener is removed, the reference image URL revoked, and `viewer.dispose()` called. A watcher on model/focus/azimuth/elevation/distance/fov emits `view-change` with `viewer.getViewState()`.

## Exports

- **default (ModelViewer component)** (component) — `props: { layout?: 'page'|'embedded', initialView?: Partial<ViewState> }; emits: (e:'view-change', state: ViewState)`: 3D model viewer SFC. `layout` controls CSS sizing (page fills window, embedded sits in a panel). `initialView` seeds starting model/camera (e.g., restored from URL query). Emits `view-change` whenever camera/model settings change, carrying the full ViewState for URL syncing.

## Internal dependencies

- `../basic/Button.vue`
- `../basic/CheckboxField.vue`
- `../basic/Select.vue`
- `../basic/SliderField.vue`
- `../basic/ToggleGroup.vue`
- `../game/SidePanel3D.vue`
- `../../composables/3d/viewer/modelRegistry (MODEL_REGISTRY)`
- `../../composables/3d/viewer/useModelViewer (VIEW_PRESETS, useModelViewer, viewStateToQuery, ViewState)`

## Notes

- Reference image URL is created via URL.createObjectURL and must be revoked; clearReference() handles this but relies on being called both when replacing and on unmount — forgetting to call it elsewhere would leak object URLs.
- Sidebar open state is read synchronously from localStorage at module/setup eval time (not reactive to other tabs) and keyed by a fixed localStorage key shared across all instances.
- Keyboard shortcuts are global (window-level) and only suppressed when focus is inside form elements or contenteditable; multiple ModelViewer instances mounted simultaneously would double-handle keydowns.
- `activePreset` matching uses a 0.5° tolerance and angleDiff for azimuth wraparound; precise but any settings mutation that leaves azimuth/elevation close-but-not-exact to a preset will silently show/hide the active state.
- Walking/look-up toggles force `settings.animate = true` as a side effect, coupling animation state to these specific motion modes.
- Copy-link uses `import.meta.env.BASE_URL` and `window.location.origin` to build an absolute URL assuming the app is served under a known base path and /models route.
