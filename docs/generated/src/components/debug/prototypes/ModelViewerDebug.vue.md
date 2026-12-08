---
source: src/components/debug/prototypes/ModelViewerDebug.vue
source_hash: f3a1ad16b515aa282b266cab608362ccd8aa9544872b25edc84008f36b2cb011
doc_class: generated-reference
generated_by: anthropic/claude-sonnet-5
---

# ModelViewerDebug.vue

`src/components/debug/prototypes/ModelViewerDebug.vue`

> A debug/prototype panel that embeds the application's 3D model viewer component for inspection within the debug UI, while linking users to the standalone full-page viewer.

This is a simple wrapper component with no reactive state or logic. It renders a `DebugPanel` (title '🧊 3D Model Viewer', anchor 'prototypes/3d-models', pink accent) containing an intro paragraph with a `RouterLink` to the named route 'models', and embeds `ModelViewer` with `layout="embedded"`. All behavior and state belong to the child `ModelViewer` component; this file only provides debug chrome and layout context.

## Exports

- **default** (component) — `ModelViewerDebug (no props, no emits)`: Vue SFC that renders a DebugPanel wrapping an embedded ModelViewer instance and a link to the standalone models route. Takes no props and emits nothing.

## Internal dependencies

- `../ui/DebugPanel.vue`
- `../../model-viewer/ModelViewer.vue`
- `vue-router (RouterLink, named route 'models')`

## Notes

- Relies on a Vue Router route named 'models' existing elsewhere in the app for the RouterLink to resolve correctly.
