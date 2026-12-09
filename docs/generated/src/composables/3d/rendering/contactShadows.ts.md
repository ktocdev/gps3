---
source: src/composables/3d/rendering/contactShadows.ts
source_hash: 8434862b1cf8c45694b1930782253860e53366bb2ad73750771e2365865fd6a9
doc_class: generated-reference
generated_by: anthropic/claude-sonnet-5
---

# contactShadows.ts

`src/composables/3d/rendering/contactShadows.ts`

> Provides soft blob-style contact shadows rendered under moving character models in the 3D scene, used to visually ground characters without relying on full ambient occlusion or directional shadow maps, so even low-tier rendering quality looks grounded.

Exports a factory `createContactShadows(parent, options)` that manages a pool of blob meshes, one per tracked model, kept as siblings (not children) of the tracked models so they stay flush on the floor while the model's own position.y changes (e.g. hop/popcorn animations).

### Texture
`createBlobTexture()` draws a 128x128 canvas radial gradient (black center fading to transparent edges) and returns it as a `THREE.CanvasTexture`, used as the blob's alpha/soft-edge map.

### Shared geometry/material
A single `PlaneGeometry` is built from `options.width`/`options.length`, rotated flat (-90° X) and translated forward by `options.forwardOffset`. A shared `MeshBasicMaterial` (transparent, dark brown color 0x2a1d10, no depth write, polygon offset to avoid z-fighting with the ground) is created as a template; each blob mesh gets its own **cloned** material instance so opacity can vary independently per model.

### sync(models)
Called per frame/update with a `Map<id, THREE.Object3D>` of tracked models. It:
- Removes and disposes blobs whose model id no longer exists in the map.
- Creates a new blob mesh (shared geometry, cloned material) for any new model id, adding it to `parent`, naming it `'contact-shadow'`, setting `renderOrder = -1`, and disabling raycasting (`raycast = () => {}`) so blobs never intercept clicks.
- For each existing/new blob: computes a `lift` value (0–1) based on model.position.y relative to `FADE_HEIGHT` (2.5), positions the blob at the model's x/z at fixed height `BLOB_Y` (0.02), matches the model's y-rotation, shrinks scale by up to 35% and fades opacity by up to 70% as lift increases (simulating the shadow shrinking/fading as the character rises off the ground). Visibility mirrors the model's visibility.

### dispose()
Removes all blobs from parent, disposes their cloned materials, clears the map, and disposes the shared geometry, template material, and texture.

## Exports

- **ContactShadowOptions** (type) — `interface ContactShadowOptions { width: number; length: number; forwardOffset: number; opacity: number }`: Configuration for blob shadow geometry/appearance: width (x), length (z), forwardOffset (local +Z center offset), and base opacity when grounded.
- **ContactShadows** (type) — `interface ContactShadows { sync: (models: Map<string, THREE.Object3D>) => void; dispose: () => void }`: Public interface returned by createContactShadows for updating and tearing down blob shadows.
- **createBlobTexture** (function) — `createBlobTexture(): THREE.CanvasTexture`: Generates a 128x128 canvas radial-gradient texture used as the soft falloff alpha map for shadow blobs.
- **createContactShadows** (function) — `createContactShadows(parent: THREE.Object3D, options: ContactShadowOptions): ContactShadows`: Factory that creates a manager for per-model contact shadow blob meshes, added as siblings under `parent`. Returns `sync` (reconciles blob meshes to match a models map, updating position/rotation/scale/opacity based on model height) and `dispose` (cleans up all meshes, materials, geometry, and texture).

## Internal dependencies

- `three`

## Notes

- Blobs must be added as siblings of tracked models (not children), otherwise vertical position offsets (hopping) would also move/scale the shadow incorrectly relative to the ground.
- Each blob clones the shared material so per-model opacity fading works independently; the template material itself is also disposed on cleanup.
- raycast is overridden to a no-op on each blob mesh so shadows never block pointer interaction/picking.
- sync() must be called with the full current models map each time; any id missing from the map causes its blob to be removed and disposed immediately.
