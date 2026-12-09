---
source: src/composables/3d/rendering/renderPipeline.ts
source_hash: e6b1a5f79c26b84b3667ed2c694fff902b5659430ddc473b8b5f24f8b2680ca3
doc_class: generated-reference
generated_by: anthropic/claude-sonnet-5
---

# renderPipeline.ts

`src/composables/3d/rendering/renderPipeline.ts`

> Encapsulates creation and lifecycle management of the shared Three.js WebGLRenderer and its quality-dependent post-processing chain (EffectComposer with GTAO ambient occlusion, tone mapping/output pass, and vignette), exposing a simple render/resize/quality API to the rest of the 3D scene code.

Exports a factory `createRenderPipeline(canvas, scene, camera, initialQuality)` that builds a `THREE.WebGLRenderer` configured for sRGB output, NeutralToneMapping, PCF soft shadows, and local clipping.

### Quality tiers
Quality presets come from `RENDER_QUALITY_PRESETS` (imported from `./renderQuality`). Low tier skips post-processing and renders directly via `renderer.render`. Medium/high tiers build an `EffectComposer` chain: `RenderPass` → `OpaqueGTAOPass` (high only, when `settings.ambientOcclusion`) → `OutputPass` → optional `ShaderPass(VignetteShader)` (when `settings.vignette`). Pixel ratio is capped per-preset via `maxPixelRatio`.

### OpaqueGTAOPass
A subclass of `GTAOPass` overriding two internals:
- `_overrideVisibility`: hides lines/points, transparent materials, and meshes flagged `userData.aoExclude` from the AO depth/normal pass so they don't smudge dark halos onto geometry behind them.
- `_renderOverride`: normally GTAOPass applies one global override material (plain normal material) to the whole scene; this override instead detects meshes flagged with `userData.aoMaterial` (used for vertex-shader-deformed meshes like the guinea pig's head/fur) and swaps materials mesh-by-mesh so each deformed mesh renders its own custom normal material instead of a stale undeformed shape. Falls back to the stock GTAOPass behavior when no custom AO materials are present.

### Pipeline object lifecycle
Internal state: `quality`, `width`/`height` (from canvas client size), `composer` (nullable), and `qualityListeners` array. `buildComposer()` disposes any prior composer/render targets/passes and rebuilds according to current quality settings. `applySize()` updates renderer pixel ratio/size, camera aspect/projection, and composer size. `setSize` updates stored dimensions and calls `applySize`. `setQuality` swaps tier, rebuilds composer, reapplies size, and notifies listeners (no-ops if quality unchanged and composer presence already matches). `render()` dispatches to composer or raw renderer. `dispose()` tears down composer resources, clears listeners, and disposes the renderer. Initial construction immediately sets pixel ratio, builds the composer, and applies size.

## Exports

- **RenderPipeline** (type) — `interface RenderPipeline { renderer: THREE.WebGLRenderer; render(): void; setSize(width: number, height: number): void; setQuality(quality: RenderQuality): void; getQuality(): RenderQuality; onQualityChange(callback: (quality: RenderQuality) => void): void; dispose(): void }`: Public shape returned by createRenderPipeline: exposes the underlying renderer plus render/resize/quality control and a quality-change subscription and disposal method.
- **createRenderPipeline** (function) — `function createRenderPipeline(canvas: HTMLCanvasElement, scene: THREE.Scene, camera: THREE.PerspectiveCamera, initialQuality: RenderQuality): RenderPipeline`: Factory that creates and configures a WebGLRenderer bound to the given canvas, builds an initial post-processing composer based on initialQuality, and returns a RenderPipeline object for rendering, resizing, changing quality, and disposal.

## Internal dependencies

- `three`
- `three/examples/jsm/postprocessing/EffectComposer.js`
- `three/examples/jsm/postprocessing/RenderPass.js`
- `three/examples/jsm/postprocessing/GTAOPass.js`
- `three/examples/jsm/postprocessing/OutputPass.js`
- `three/examples/jsm/postprocessing/ShaderPass.js`
- `three/examples/jsm/shaders/VignetteShader.js`
- `../../../constants/3d`
- `./renderQuality`

## Notes

- Meshes must opt out of AO via userData.aoExclude (transparent materials are auto-excluded) or they'll smudge AO halos onto geometry behind them; vertex-shader-deformed meshes must set userData.aoMaterial or their AO will be computed from the undeformed shape.
- OpaqueGTAOPass._renderOverride reaches into GTAOPass.prototype via an unsafe cast to call the base implementation when no custom aoMaterial meshes exist — tightly coupled to the internal (non-public) API shape of three.js's GTAOPass across versions.
- setQuality is a no-op if the new quality equals the current one AND composer presence already matches the target preset's postprocessing flag — relies on this exact boolean comparison to avoid unnecessary rebuilds.
- Composer render targets use HalfFloatType and per-preset MSAA sample counts; disposal must happen before rebuilding to avoid leaking GPU render targets.
- pixelRatio() is capped by RENDER_QUALITY_PRESETS[quality].maxPixelRatio in addition to devicePixelRatio.
