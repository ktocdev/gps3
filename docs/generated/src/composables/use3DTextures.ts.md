---
source: src/composables/use3DTextures.ts
source_hash: 90d3ce056db1f09fd790dec8aa2dea44e2585feb18caaabf6dcf449e7f7e90a2
doc_class: generated-reference
generated_by: anthropic/claude-sonnet-5
---

# use3DTextures

`src/composables/use3DTextures.ts`

> Provides procedural texture generation and geometry displacement utilities for creating natural/organic-looking 3D assets (e.g., wood surfaces) in a Three.js scene.

Exposes two standalone functions (not actual Vue composables despite the filename/folder convention) built directly on the `three` library.

`createWoodTexture()` creates an offscreen 512x512 canvas, fills it with a burlywood base color, draws 100 wavy vertical strokes with randomized x-position, thickness, and opacity to simulate wood grain (using a sine-based drift function per Y row), then overlays 5000 random single-pixel noise specks for texture variation. The canvas is wrapped in a `THREE.CanvasTexture`, configured with sRGB color space, repeat wrapping on both axes, and a repeat factor of (4,1) so the grain tiles horizontally more than vertically.

`displaceVertices(geometry, magnitude, twist)` mutates a `BufferGeometry`'s position attribute to add organic irregularity. It iterates every vertex, builds a string key from its rounded (4 decimal) x/y/z coordinates, and uses a `displacementMap` dictionary to ensure vertices sharing the same position (common at shared edges in a geometry) receive identical random displacement — preventing seams/cracks in meshes with duplicated vertices at seams. For new positions, it generates random dx/dz offsets scaled by `magnitude`, optionally adding a sinusoidal twist effect based on vertex.y when `twist` is nonzero. After displacing all vertices, it calls `geometry.computeVertexNormals()` to fix lighting.

## Exports

- **createWoodTexture** (function) — `createWoodTexture(): THREE.CanvasTexture`: Generates a procedural wood-grain CanvasTexture (512x512) with burlywood base, grain lines, and noise; configured with sRGB color space and (4,1) repeat wrapping.
- **displaceVertices** (function) — `displaceVertices(geometry: THREE.BufferGeometry, magnitude: number, twist?: number): void`: Mutates the geometry's vertex positions in place with random (optionally twisted) displacement, keeping shared vertices consistent via a position-keyed map, then recomputes normals.

## Internal dependencies

- `three`

## Notes

- Mutates the passed-in BufferGeometry directly rather than returning a new one.
- Vertex matching for shared-position displacement relies on exact string-key equality at 4 decimal places, so floating point drift could cause supposedly-shared vertices to be treated as distinct.
- Despite being in a 'composables' folder, these are plain utility functions with no reactive/Vue composable behavior.
