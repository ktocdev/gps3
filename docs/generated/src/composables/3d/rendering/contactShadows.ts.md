---
source: src/composables/3d/rendering/contactShadows.ts
source_hash: 51e5b4e1a0e4cc4293a4d26fd6b8e5d82446a9e9cc63e4fef0b01eb13d34d232
doc_class: generated-reference
generated_by: anthropic/claude-sonnet-5
---

# contactShadows.ts — soft blob contact shadows

`src/composables/3d/rendering/contactShadows.ts`

> Provides a lightweight visual grounding cue for moving character models by rendering soft dark elliptical blobs beneath them, compensating for the thin bright gap left by directional shadow maps and working even on rendering tiers without ambient occlusion.

Exposes `createContactShadows(parent, options)` which builds a shared blob texture (radial gradient canvas), a shared plane geometry (rotated flat, translated forward by `forwardOffset`), and a shared base `MeshBasicMaterial` (transparent, no depth write, polygon-offset to avoid z-fighting with the floor).

It returns a `ContactShadows` object with `sync` and `dispose`.

- `sync(models: Map<string, THREE.Object3D>)`: reconciles an internal `blobs` Map keyed by model id against the given `models` map. Removes blobs whose model id is no longer present (removes mesh from `parent`, deletes from map). For each current model, lazily creates a blob mesh (sharing geometry, but cloning the material per-model so opacity can vary independently) if none exists yet; sets `blob.raycast = () => {}` so it never intercepts pointer events, and `renderOrder = -1`. On every sync call it updates each blob's position (x/z from model, fixed y = `BLOB_Y` = 0.02), rotation.y to match the model, visibility to match `model.visible`, and computes a `lift` factor from `model.position.y` normalized against `FADE_HEIGHT` (2.5), clamped to [0,1]. Lift shrinks blob scale (down to 65% at max lift) and fades per-blob opacity (down to 30% of base opacity at max lift) — this is how a jumping/popcorning model's shadow shrinks and fades as it rises.
- `dispose()`: removes all blobs from parent, disposes each blob's cloned material, then disposes the shared geometry, base material, and texture.

Blobs are added as children of the `parent` object passed in (siblings of tracked models, not children of them), so their position must be explicitly synced each frame rather than inheriting transforms.

## Exports

- **ContactShadowOptions** (type) — `interface ContactShadowOptions { width: number; length: number; forwardOffset: number; opacity: number }`: Configuration for blob size (width/length), forward offset along local +Z, and ground-level opacity.
- **ContactShadows** (type) — `interface ContactShadows { sync: (models: Map<string, THREE.Object3D>) => void; dispose: () => void }`: Handle returned by createContactShadows exposing per-frame sync and cleanup.
- **createContactShadows** (function) — `function createContactShadows(parent: THREE.Object3D, options: ContactShadowOptions): ContactShadows`: Factory that builds shared texture/geometry/material resources and returns a ContactShadows controller that manages one blob mesh per tracked model under `parent`.

## Internal dependencies

- `three`

## Notes

- Blob meshes must be added to a `parent` object that is a sibling container of the tracked models, not a child of them, otherwise position syncing logic (which copies world-relative local position directly) would double-apply transforms.
- `sync` must be called every frame (or on each relevant update) to keep blob position/scale/opacity current since blobs are not parented to their models.
- Each blob clones the base material (not the geometry) so opacity can differ per model; `dispose` must be called to avoid leaking cloned materials, shared geometry/material, and the canvas texture.
- blob.raycast is overridden to a no-op specifically to prevent shadows from blocking pointer/click interactions with the scene.
