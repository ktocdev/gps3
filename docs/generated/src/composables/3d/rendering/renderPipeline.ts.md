---
source: src/composables/3d/rendering/renderPipeline.ts
source_hash: 4511b459a54b764624e3a30c97926d190207205bde48a2ecc65d89d96be74722
doc_class: generated-reference
generated_by: anthropic/claude-sonnet-5
---

# renderPipeline.ts — WebGL renderer & post-processing pipeline

`src/composables/3d/rendering/renderPipeline.ts`

> Creates and manages a shared THREE.WebGLRenderer plus an optional EffectComposer post-processing chain (ambient occlusion, tone mapping/output, vignette) whose composition varies by render quality tier, exposing a simple API for rendering, resizing, and quality switching used by the 3D scene.

Defines `createRenderPipeline(canvas, scene, camera, initialQuality)` which sets up a WebGLRenderer configured with sRGB output, NeutralToneMapping, PCF soft shadows, and local clipping. Depending on the quality preset (`RENDER_QUALITY_PRESETS[quality]`), it optionally builds an `EffectComposer` chain: RenderPass → (OpaqueGTAOPass if `ambientOcclusion`) → OutputPass → (ShaderPass/VignetteShader if `vignette`). If `postprocessing` is false for the tier, rendering falls back to `renderer.render(scene, camera)` directly (low tier).

A custom `OpaqueGTAOPass` subclass overrides `_overrideVisibility()` to hide transparent, line, and point objects during the AO pass so they don't pollute the depth/normal buffer used for ambient occlusion, restoring visibility via the pass's internal `_visibilityCache`.

Internal mutable state (`quality`, `width`, `height`, `composer`, `qualityListeners`) is closed over by the returned functions. `pixelRatio()` clamps `devicePixelRatio` to the quality preset's `maxPixelRatio`. `buildComposer()` disposes any existing composer/targets and rebuilds a new `WebGLRenderTarget` (HalfFloat, MSAA samples per preset) and pass chain based on current quality settings, reading AO/vignette parameters from `POSTPROCESSING_CONFIG`. `applySize()` applies pixel ratio/size to renderer, camera aspect, and composer. `setSize()` updates width/height then calls `applySize()`. `setQuality()` short-circuits if quality and postprocessing state are unchanged, otherwise rebuilds the composer, reapplies size, and notifies listeners registered via `onQualityChange`. `render()` dispatches to composer or renderer. `dispose()` tears down render targets, passes, listeners, and the renderer itself. On creation, pixel ratio, composer, and size are initialized before returning the pipeline object.

## Exports

- **RenderPipeline** (type) — `interface RenderPipeline { renderer: THREE.WebGLRenderer; render(): void; setSize(width:number,height:number):void; setQuality(quality:RenderQuality):void; getQuality():RenderQuality; onQualityChange(cb:(quality:RenderQuality)=>void):void; dispose():void }`: Public shape of the render pipeline returned by createRenderPipeline, exposing the raw renderer plus lifecycle/control methods.
- **createRenderPipeline** (function) — `function createRenderPipeline(canvas: HTMLCanvasElement, scene: THREE.Scene, camera: THREE.PerspectiveCamera, initialQuality: RenderQuality): RenderPipeline`: Factory that builds the WebGLRenderer and conditional EffectComposer post-processing chain, returning an object to render, resize, change quality, listen for quality changes, and dispose resources.

## Internal dependencies

- `three`
- `three/examples/jsm/postprocessing/EffectComposer.js`
- `three/examples/jsm/postprocessing/RenderPass.js`
- `three/examples/jsm/postprocessing/GTAOPass.js`
- `three/examples/jsm/postprocessing/OutputPass.js`
- `three/examples/jsm/postprocessing/ShaderPass.js`
- `three/examples/jsm/shaders/VignetteShader.js`
- `../../../constants/3d (LIGHTING_CONFIG, POSTPROCESSING_CONFIG)`
- `./renderQuality (RENDER_QUALITY_PRESETS, RenderQuality)`

## Notes

- OpaqueGTAOPass reaches into GTAOPass's private `_visibilityCache` via an unsafe type cast; relies on internal three.js implementation details that could break on library upgrades.
- setQuality's no-op check compares both quality equality and whether composer existence matches the new preset's postprocessing flag, so it won't always short-circuit purely on quality equality.
- buildComposer always disposes and recreates render targets/passes rather than mutating in place, which is relatively expensive if called frequently.
- Low quality tier bypasses the composer entirely and renders directly, meaning tone mapping/vignette/AO effects only apply at medium/high tiers.
- dispose() does not reset `quality` or clear renderer state beyond disposing it; pipeline object becomes unusable after dispose.
