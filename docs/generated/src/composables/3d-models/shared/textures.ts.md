---
source: src/composables/3d-models/shared/textures.ts
source_hash: e62fefb4055371c2b52b270af6e2d2156660384f890fd11e5d70a7a379f36a73
doc_class: generated-reference
generated_by: anthropic/claude-sonnet-5
---

# Procedural Wood Texture Generator

`src/composables/3d-models/shared/textures.ts`

> Provides a utility to procedurally generate a wood-grain canvas texture for use as a Three.js material map, avoiding the need for external image assets in 3D models.

Exports a single function `createWoodTexture()` that synthesizes a 512x512 wood-grain texture using the HTML5 Canvas API:

- Creates an off-screen `<canvas>` element (not attached to DOM) sized 512x512.
- Fills background with a burlywood base color (`#DEB887`).
- Draws 100 wavy vertical grain lines with randomized x-position, line thickness (1-4px), and opacity (0.1-0.3), using a sine-wave horizontal drift to simulate natural grain variation.
- Adds 5000 random single-pixel noise dots (black or white, low opacity) for subtle surface texture variation.
- Wraps the canvas in a `THREE.CanvasTexture`, sets `colorSpace` to `SRGBColorSpace`, enables repeat wrapping on both axes, and sets repeat to (4, 1) so the texture tiles 4 times horizontally.
- Returns the configured `THREE.CanvasTexture` ready to be assigned to a material's map property.

The function is purely synchronous and has no external state; each call generates a new randomized texture (results vary between calls due to `Math.random()` usage).

## Exports

- **createWoodTexture** (function) — `function createWoodTexture(): THREE.CanvasTexture`: Generates a new procedural wood-grain texture via canvas drawing and returns it wrapped as a THREE.CanvasTexture with sRGB color space and horizontal repeat (4,1).

## Internal dependencies

- `three`

## Notes

- Relies on `document.createElement('canvas')`, so this function only works in a browser/DOM environment (not SSR-safe without guards).
- Uses non-null assertion (`!`) on `canvas.getContext('2d')`, which will throw at runtime if the context is unavailable.
- Output is non-deterministic (randomized grain and noise) — calling it multiple times produces visually different textures.
