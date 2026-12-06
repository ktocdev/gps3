---
source: src/composables/3d/rendering/renderQuality.ts
source_hash: ca5d0531d4fb77717d4bdc693d9f9e68e2fe1da7596b12f87b8e421d1c2594c2
doc_class: generated-reference
generated_by: anthropic/claude-sonnet-5
---

# Render Quality Tiers

`src/composables/3d/rendering/renderQuality.ts`

> Defines the three-tier render quality system (low/medium/high) used by the 3D rendering pipeline to balance visual fidelity against performance, including the preset settings for each tier and logic to pick a sensible default based on performance mode and device input type.

Exposes a `RenderQuality` union type and a `RenderQualitySettings` interface describing tunable rendering parameters: max pixel ratio, shadow map size, whether post-processing is enabled, MSAA sample count, ambient occlusion, and vignette.

`RENDER_QUALITY_PRESETS` is a static record mapping each `RenderQuality` tier to a concrete `RenderQualitySettings` object:
- `low`: pixel ratio 1, 1024px shadows, no post-processing, no AO/vignette — cheapest tier.
- `medium`: pixel ratio 1.5, 2048px shadows, post-processing on with 4x MSAA, vignette on, no AO.
- `high`: pixel ratio 2, 2048px shadows, post-processing with 4x MSAA, AO and vignette both on.

`resolveRenderQuality(performanceMode)` computes a default tier: if the game's performance mode is `'reduced'`, it always returns `'low'`. Otherwise it checks `window.matchMedia('(pointer: coarse)')` to detect touch-first devices (guarded for SSR/non-browser environments via `typeof window !== 'undefined'`), returning `'medium'` for coarse-pointer devices and `'high'` otherwise.

This module is pure data/logic with no side effects beyond the media query read; the actual application of quality settings happens elsewhere (render pipeline's `setQuality()`, mentioned in the file comment but not implemented here).

## Exports

- **RenderQuality** (type) — `type RenderQuality = 'low' | 'medium' | 'high'`: Union type representing the three available render quality tiers.
- **RenderQualitySettings** (type) — `interface RenderQualitySettings { maxPixelRatio: number; shadowMapSize: number; postprocessing: boolean; msaaSamples: number; ambientOcclusion: boolean; vignette: boolean }`: Shape of the tunable rendering parameters associated with a quality tier.
- **RENDER_QUALITY_PRESETS** (constant) — `Record<RenderQuality, RenderQualitySettings>`: Static lookup table of concrete settings for each of the low/medium/high quality tiers.
- **resolveRenderQuality** (function) — `function resolveRenderQuality(performanceMode: 'standard' | 'reduced'): RenderQuality`: Determines a default RenderQuality tier: returns 'low' if performanceMode is 'reduced'; otherwise returns 'medium' for coarse-pointer (touch) devices and 'high' for fine-pointer devices, based on a matchMedia check.

## Notes

- resolveRenderQuality reads window.matchMedia at call time, not reactively; callers must re-invoke it if device/input characteristics could change or if they need reactivity.
- Browser API access is guarded for SSR (typeof window !== 'undefined'), but matchMedia itself is also optionally chained in case it's unsupported.
- The file's top comment references a render pipeline's setQuality() method that is not defined in this file — actual application of these presets happens elsewhere.
