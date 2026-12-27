---
source: src/composables/3d-models/characters/guineaPigSculpt.ts
source_hash: fa9e30b31ef3298b4dbee345e34b1f241477c9a85005b59e36e2fe709cc44da3
doc_class: generated-reference
generated_by: anthropic/claude-sonnet-5
---

# Guinea Pig Sculpt (GLB model)

`src/composables/3d-models/characters/guineaPigSculpt.ts`

> Loads and configures a static, GLB-based sculpted guinea pig model used as a prototype in the 3D model viewer, contrasting with a procedurally generated shell-fur version.

Exports a single factory function `createGuineaPigSculpt()` that builds an empty `THREE.Group` named 'guinea-pig-sculpt' and asynchronously populates it once the GLB file (`guinea-pig-sculpt.glb`) loads via `GLTFLoader`.

- `root.userData.ready` is a promise that resolves after the GLTF scene is traversed and added to `root`.
- During traversal, each `THREE.Mesh` child is processed: only the mesh named `'Body'` gets `castShadow`/`receiveShadow` enabled; all other meshes (fur strands) are flagged `userData.aoExclude = true` since fine strands produce speckling artifacts in shadow maps and AO.
- A mesh named `'Fur'` is renamed to lowercase `'fur'` so the model viewer's fur-visibility toggle can find it by name.
- A mesh named `'Eyes'` triggers `addCatchlights`, which adds two small white sphere meshes (highlights) positioned using hardcoded `EYE` coordinates (set by the script that generated the GLB), one on each side, offset along a normalized direction vector and excluded from AO.
- `root.userData.update(dt)` implements a simple breathing animation: advances a phase accumulator (clamped dt to 0.1s, speed `BREATH_SPEED = 2.4`), and scales the root group's X and Y non-uniformly with a sine wave (no Z scaling) to simulate breathing.
- `root.userData.focusPoints` provides two named camera-focus targets ('Face' and 'Front feet') with positions and radii in model space, intended for a model viewer's close-up/zoom feature.

The model has no skeletal rig; all motion is limited to overall scale pulsing.

## Exports

- **createGuineaPigSculpt** (function) — `function createGuineaPigSculpt(): THREE.Group`: Factory that returns a THREE.Group representing the guinea pig sculpt. The group starts empty and is populated asynchronously once the GLB loads (tracked via `userData.ready` promise). Sets `userData.update(dt)` for breathing animation and `userData.focusPoints` for viewer camera targets.

## Internal dependencies

- `three`
- `three/examples/jsm/loaders/GLTFLoader.js`
- `../../../assets/models/guinea-pig-sculpt.glb`

## Notes

- Relies on specific mesh names from the GLB file ('Body', 'Fur', 'Eyes') to apply shadow/AO settings, rename for the fur toggle, and add catchlights; renaming the GLB's node names would silently break these behaviors.
- EYE constant coordinates are hardcoded and tied to the specific geometry baked into the GLB file by an external build script — not derived at runtime.
- `userData.ready`, `userData.update`, and `userData.focusPoints` are informal conventions (not typed interfaces) consumed by external viewer code; consumers must check for `ready` before assuming the model is populated.
