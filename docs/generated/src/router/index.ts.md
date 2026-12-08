---
source: src/router/index.ts
source_hash: 7da3530e6cb0bb2c834fd575395bf21c977279207bbf5fcf7a353abb203eec0e
doc_class: generated-reference
generated_by: anthropic/claude-sonnet-5
---

# Vue Router configuration

`src/router/index.ts`

> Defines the application's client-side routing table, mapping URL paths to top-level views and nesting the main game screens under a shared shell layout.

Creates a single Vue Router instance using HTML5 history mode (`createWebHistory`) scoped to `import.meta.env.BASE_URL`. The route tree has a root path `/` rendering `GameShellView` as a layout shell, with two nested child routes: an empty path (`name: 'play'`) rendering `PlayView`, and `store` (`name: 'store'`) rendering `StoreView`. Two additional top-level routes exist outside the shell: `/debug` (`name: 'debug'`) rendering `DebugView`, and `/models` (`name: 'models'`) which lazy-loads `ModelViewerView.vue` via dynamic import to keep three.js debug tooling out of the main bundle. A legacy `/home` path redirects to `/`. The default export is the configured router instance, intended to be installed on the Vue app elsewhere (e.g. main.ts). A comment clarifies that play/pause simulation state is independent of routing and persists across navigation between Live Mode, Store, and Debug views.

## Exports

- **default** (config) — `Router`: The configured Vue Router instance exported as default, containing all app routes and history mode settings.

## Internal dependencies

- `../views/GameShellView.vue`
- `../views/PlayView.vue`
- `../views/StoreView.vue`
- `../views/DebugView.vue`
- `../views/ModelViewerView.vue`
- `vue-router`

## Notes

- ModelViewerView is lazy-loaded via dynamic import specifically to avoid bundling three.js debug tooling with the main app.
- Play/pause and other simulation state are intentionally not route-driven; navigating between views does not affect simulation playback state.
