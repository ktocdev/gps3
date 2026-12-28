---
source: src/components/model-viewer/ModelViewer.vue
source_hash: f014250a7707e0f3be54f6009ad8cb5860a798c49c21a19bf6a0ab7ced75fc3a
doc_class: generated-reference
generated_by: anthropic/claude-sonnet-5
---

# ModelViewer.vue

`src/components/model-viewer/ModelViewer.vue`

> A full 3D model viewer component that renders a selectable, orbit-controllable 3D model with camera presets, display options, motion/animation controls, a reference-image overlay, and snapshot/link-sharing tools, used both as the /models page and embedded in panels.

The component wraps a `<canvas>` managed by the `useModelViewer` composable (bound via `canvasRef`), which owns the three.js scene, reactive `settings`, model loading, camera control, and snapshot/export. The template is split into a stage (canvas, reference-image overlay, HUD readout of azimuth/elevation/distance/fov, a collapsible `SidePanel3D` model list, and a view-preset toolbar) and a controls region (three columns: Camera, Display, Motion/Reference/Snapshot) built from shared basic form components (Select, SliderField, ToggleGroup, CheckboxField, Button).

Model list: `MODEL_REGISTRY` supplies categorized model definitions; `search` filters them via `filteredCategories`; clicking a model calls `viewer.loadModel(id, { keepView: true })`. Sidebar open/closed state (`listOpen`) persists to localStorage key `gps3:model-viewer:list-open`, defaulting to open when window width >= 1024.

Camera/views: `VIEW_PRESETS` drives both the on-screen view buttons and keyboard shortcuts (keys 1-8 etc., handled in `handleKey`, ignoring input/textarea/select/contenteditable targets and modified keys). `activePreset` computed matches current azimuth/elevation against presets within tolerance via `angleDiff`. `copyLink` serializes `viewer.getViewState()` into a URL query string via `viewStateToQuery` and writes to clipboard, with a 1.5s 'Copied!' flash.

Motion: `toggleGait('walk'|'run')` toggles `settings.gait` between 'stand' and the chosen gait, forcing `settings.animate = true` when moving; `toggleLookUp` similarly forces animation. `canWalk`/`canLookUp` (from composable) gate UI visibility per current model.

Reference image: local `reactive` object holds a blob URL (`URL.createObjectURL`), name, opacity, visibility, flip; `loadReference` replaces any previous reference (revoking old URL first via `clearReference`); cleanup also runs on unmount.

Lifecycle: `onMounted` calls `viewer.init(props.initialView)` and attaches a global keydown listener; `onUnmounted` removes the listener, clears the reference image, and calls `viewer.dispose()`. A watcher on key settings fields emits `view-change` with the current view state whenever camera/model/focus changes.

## Exports

- **ModelViewer** (component) — `defineProps<{ layout?: 'page'|'embedded'; initialView?: Partial<ViewState> }>(), defineEmits<{ (e:'view-change', state: ViewState): void }>()`: Default export (SFC). Props: `layout` ('page' fills window, 'embedded' sits in a panel; default 'embedded'), `initialView` (partial starting camera/model state, e.g. from URL query, default {}). Emits `view-change` with the full ViewState whenever model, focus, azimuth, elevation, distance, or fov change. Renders the model stage, HUD, model list sidebar, view toolbar, and three-column control panel (camera/display/motion+reference+snapshot).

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

- Global keydown listener on `window` is installed/removed per mount/unmount; it ignores events when ctrl/meta/alt is held or when focus is on an input/textarea/select/contenteditable element, so keyboard shortcuts (1-8,F,R,P,space,M,N,U,T,G,W,S) can silently no-op in forms.
- Reference image uses `URL.createObjectURL`; `clearReference` must be called before replacing or on unmount to avoid leaking object URLs (handled internally but relies on this discipline).
- Sidebar open state persists to localStorage under a fixed key shared across all usages of this component.
- `activePreset` match uses a hardcoded 0.5-degree tolerance via `angleDiff`, which assumes azimuth wraps at ±180.
- Copy-link URL construction hardcodes the path to `models` under `import.meta.env.BASE_URL`, coupling this component to a specific route.
