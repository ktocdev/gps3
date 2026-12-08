---
source: src/views/ModelViewerView.vue
source_hash: db321099230df927970c49ed10b7ccacad51ceb8a4f9f00b1f5b61cad8b75cd0
doc_class: generated-reference
generated_by: anthropic/claude-sonnet-5
---

# ModelViewerView

`src/views/ModelViewerView.vue`

> A standalone page route that hosts the full-page 3D model viewer, providing navigation back to the game/debug views, theme toggling, and URL-based persistence of the viewer's camera/model state so reloads and shared links restore the same view.

Renders a header with title, nav links to 'play' and 'debug' routes, and a debug-theme toggle button, followed by a main area containing the ModelViewer component in 'page' layout.

On setup, reads the current route's query params via `queryToViewState` to compute `initialView`, which is passed to ModelViewer as `initial-view` so the viewer restores a previously shared/bookmarked state.

Listens for the ModelViewer's `view-change` event (`syncUrl`), which debounces updates (300ms timer, cleared/reset on each call) before calling `router.replace` with `viewStateToQuery(state)` to update the URL query without pushing a new history entry. This debouncing avoids excessive history/query churn since orbiting the camera fires updates every frame.

On unmount, clears any pending debounce timer to avoid stale navigation after the component is destroyed.

Uses `useDebugTheme` composable to access `themeStore` for reading current theme (`themeStore.debugTheme`) and toggling it (`themeStore.toggleDebugTheme()`), displayed as a sun/moon emoji label.

## Exports

- **default** (component) — `ModelViewerView (SFC, no props, no emits)`: Page-level view component rendering the 3D model viewer with header navigation and URL state synchronization. No props or emits; relies on vue-router route/router instances internally.

## Internal dependencies

- `../components/model-viewer/ModelViewer.vue`
- `../composables/useDebugTheme`
- `../composables/3d/viewer/useModelViewer`
- `vue-router`

## Notes

- URL query sync is debounced at 300ms; rapid orbit/zoom interactions will not reflect in the URL until the user pauses.
- Relies on named routes 'play' and 'debug' existing in the router configuration.
- initialView is computed once at setup time from the route query and not reactively updated if the route changes externally after mount.
