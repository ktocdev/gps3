---
source: src/composables/use3DScene.ts
source_hash: 8ceec193b88ba960d3ea1c29f4f6403723dbd97a621c1d8ef2c09c6e46002712
doc_class: generated-reference
generated_by: anthropic/claude-sonnet-5
---

# use3DScene composable

`src/composables/use3DScene.ts`

> Encapsulates the core Three.js scene setup for the application: scene graph, camera, render pipeline, and lighting rig, exposing a minimal imperative API for initialization, resizing, rendering, quality switching, and cleanup.

Creates a `THREE.Scene`, a `PerspectiveCamera` configured from `CAMERA_CONFIG`, and a `worldGroup` added to the scene (used elsewhere for rotating the whole world). The renderer, post-processing pipeline, and lighting rig are NOT created at construction time — they require `initRenderer()` to be called once `canvasRef.value` is available, since `createRenderPipeline` needs the actual canvas element.

`initRenderer()` builds a `RenderPipeline` via `createRenderPipeline(canvas, scene, camera, initialQuality)` and a `LightingRig` via `createLightingRig(scene, renderer, { shadowMapSize, fog })`, using shadow map size from `RENDER_QUALITY_PRESETS[initialQuality]` and fog distances from `LIGHTING_CONFIG`. It wires `pipeline.onQualityChange` so that when render quality changes, the lighting rig's shadow map size is updated to match the new quality preset. Returns the renderer instance (or null if canvas not ready).

`handleResize()` delegates to `pipeline.setSize` using the canvas's clientWidth/clientHeight, no-op if pipeline or canvas missing.

`render()` calls `pipeline.render()` if pipeline exists.

`setQuality(quality)` forwards to `pipeline.setQuality`.

`cleanup()` disposes lighting, then scene resources via `disposeScene(scene)` utility, then disposes the pipeline, nulling both references to prevent further use.

State is held via closures (`pipeline`, `lighting` mutable let bindings), not reactive refs — this composable manages imperative Three.js objects rather than reactive UI state.

## Exports

- **use3DScene** (composable) — `function use3DScene(canvasRef: Ref<HTMLCanvasElement | null>, initialQuality?: RenderQuality): { scene, camera, worldGroup, initRenderer, handleResize, render, setQuality, cleanup, getRenderer }`: Sets up a Three.js scene, camera, and world group; provides functions to initialize the renderer/lighting against a canvas, handle resize, render a frame, change render quality, clean up resources, and retrieve the current renderer instance.

## Internal dependencies

- `../constants/3d`
- `../utils/three-cleanup`
- `./3d/rendering/renderPipeline`
- `./3d/rendering/lightingRig`
- `./3d/rendering/renderQuality`

## Notes

- initRenderer() must be called after the canvas ref is populated (e.g., on mount); calling render-related functions before initRenderer silently no-ops since pipeline/lighting are null.
- cleanup() must be called to avoid leaking Three.js GPU resources (geometries, materials, renderer context); relies on disposeScene for scene-owned objects separate from pipeline/lighting disposal.
- worldGroup is created and added to the scene but not otherwise used within this file — intended for external consumers to add rotating content to.
