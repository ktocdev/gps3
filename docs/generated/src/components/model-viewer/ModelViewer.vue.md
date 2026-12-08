---
source: src/components/model-viewer/ModelViewer.vue
source_hash: cc4f4e27fcfc4589803f45d8e396cbcc083f1da2bfc0a3ec44c3398f53a22ded
doc_class: generated-reference
generated_by: anthropic/claude-sonnet-5
---

# ModelViewer.vue

`src/components/model-viewer/ModelViewer.vue`

> Top-level Vue component providing a full 3D model viewer UI, combining a Three.js canvas stage (driven by the useModelViewer composable) with a collapsible model-selection sidebar, camera view presets, display/motion controls, reference-image overlay, keyboard shortcuts, and shareable view-state links.

## Structure
- **Stage**: a `<canvas>` bound to `useModelViewer`, an optional reference image overlay, a HUD showing model name/description and camera readout (azimuth/elevation/distance/fov/preset), a `SidePanel3D` sidebar listing models grouped by category (searchable, filterable via `filteredCategories`), and a view-preset button bar (`VIEW_PRESETS`) plus a 'Frame' button.
- **Controls**: a 3-column grid below the stage for Camera (focus select, azimuth/elevation/distance/fov sliders, reset/copy-link buttons), Display (background toggle, checkboxes for ground/shadows/grid/axes/bounds/wireframe/fur, quality toggle), and Motion/Reference/Snapshot (animate/hold-pose/turntable toggles + speed slider, file input for reference image with opacity/visibility/flip controls, and a snapshot save button).

## State & logic
- `viewer = useModelViewer(canvasRef)` supplies `settings` (reactive camera/display/model config), `focusOptions`, `currentModel`, and methods (`loadModel`, `setView`, `frame`, `resetView`, `setFov`, `saveSnapshot`, `getViewState`, `init`, `dispose`).
- `listOpen` persists to `localStorage` (`gps3:model-viewer:list-open`), defaulting to open when window width ≥1024px.
- `filteredCategories` filters `MODEL_REGISTRY` by search term against name/id/description.
- `activePreset` computed matches current azimuth/elevation (within 0.5°) against `VIEW_PRESETS` using `angleDiff` for wraparound-safe comparison.
- `copyLink` builds a shareable URL from `viewStateToQuery(viewer.getViewState())` and copies to clipboard, showing 'Copied!' for 1.5s.
- A watcher on model/focus/azimuth/elevation/distance/fov emits `view-change` with the current view state.
- Reference image: reactive `reference` object manages a user-uploaded image (object URL, opacity, visible, flip); `loadReference`/`clearReference` manage object URL lifecycle.
- Keyboard shortcuts (`handleKey`, ignored when typing in form fields or modifier keys held): number/letter keys per `VIEW_PRESETS`, F=frame, R=reset, P=hold pose, Space=animate, T=turntable, G=grid, W=wireframe, S=snapshot.
- Lifecycle: `onMounted` calls `viewer.init(props.initialView)` and registers keydown listener; `onUnmounted` removes listener, revokes reference object URL, and calls `viewer.dispose()`.

## Exports

- **default (ModelViewer)** (component) — `defineProps<{ layout?: 'page'|'embedded'; initialView?: Partial<ViewState> }>(), defineEmits<{ (e:'view-change', state: ViewState): void }>()`: Props: `layout` ('page' fills window, 'embedded' sits in a panel, default 'embedded'); `initialView` partial ViewState to restore camera/model on mount (default {}). Emits `view-change` with the full current ViewState whenever model/focus/azimuth/elevation/distance/fov change.

## Internal dependencies

- `../basic/Button.vue`
- `../basic/CheckboxField.vue`
- `../basic/Select.vue`
- `../basic/SliderField.vue`
- `../basic/ToggleGroup.vue`
- `../game/SidePanel3D.vue`
- `../../composables/3d/viewer/modelRegistry`
- `../../composables/3d/viewer/useModelViewer`

## Notes

- Relies on `useModelViewer` for nearly all 3D/view-state logic; this component is largely a UI shell and keybinding layer over that composable.
- Reference image object URLs must be revoked via `clearReference`; failing to call it (e.g. if logic changes) would leak blob URLs.
- `copyLink` silently warns on clipboard failure rather than surfacing an error to the user.
- Keyboard handler is attached globally on `window` and ignores events when focus is inside input/textarea/select/contenteditable, so shortcuts can conflict with other global listeners if added elsewhere.
- Sidebar open/closed state persists across sessions via localStorage key `gps3:model-viewer:list-open`.
