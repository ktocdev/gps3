---
source: src/composables/3d/viewer/modelRegistry.ts
source_hash: 05ba3910011a38d0de684166751e5da5fc0ae2b40b7dfa6a545cc2015b94a931
doc_class: generated-reference
generated_by: anthropic/claude-sonnet-5
---

# 3D Model Viewer Registry

`src/composables/3d/viewer/modelRegistry.ts`

> Defines the catalog of 3D models (guinea pigs, hands, food, containers, shelters, toys) available in the debug/dev 3D model viewer, grouped into categories with factories and placement/animation metadata.

Exports typed interfaces (`FocusPoint`, `ModelDefinition`, `ModelCategory`) describing how the viewer should instantiate, place, and animate each model. `ModelDefinition.factory` returns a `THREE.Group`; models may self-animate via `model.userData.update(dt)`, expose `focusPoints` for camera targets, signal async readiness via `model.userData.ready` (a Promise), or expose `walkSpeed`/`travelSpeed` for walking models.

The file builds several composite factories:
- `createV1V2Comparison`: places the legacy `createGuineaPigModel` (v1) and `createGuineaPigV2` side by side, syncing walk/hold-pose state between them each frame via `updateComparedV2`.
- `createSculptV2Comparison`: places the imported sculpt model next to a v2 model, forwarding the sculpt's `userData.ready` promise to the group and updating both per frame.
- `createHandHoldingFood`: composes a gripping hand model with a held food ball positioned for that hand's rotation.

`GUINEA_PIG_V2_COATS` is a static list mapping coat preset keys (from `COAT_PRESETS`) to display names, used to generate one registry entry per coat plus a no-fur low-tier variant.

`MODEL_REGISTRY` is the main exported array of `ModelCategory` objects (guinea-pig-sculpt, guinea-pig-v2, characters, food, containers, shelters, toys), each containing an ordered list of `ModelDefinition`s with id, name, description, factory, and optional position/rotation/animate overrides.

`DEFAULT_MODEL_ID` ('gp-v2-tricolor-black') is the viewer's initial selection.

`findModel(id)` performs a linear search across all categories' models and returns the matching `ModelDefinition` or `undefined`.

## Exports

- **FocusPoint** (type) — `interface FocusPoint { label: string; target: THREE.Vector3; radius: number }`: Describes a named close-up camera target within a model's local space.
- **ModelDefinition** (type) — `interface ModelDefinition { id, name, description?, factory, position?, rotation?, animate? }`: Metadata and factory for a single viewer-selectable model, including optional viewer-driven placement and per-frame animation callback.
- **ModelCategory** (type) — `interface ModelCategory { id: string; label: string; icon: string; models: ModelDefinition[] }`: A labeled, icon-tagged group of ModelDefinitions shown together in the viewer's category list.
- **MODEL_REGISTRY** (constant) — `const MODEL_REGISTRY: ModelCategory[]`: The full catalog of categories and models available to the 3D viewer, covering guinea pig sculpt/v2 variants, characters, food, containers, shelters, and toys.
- **DEFAULT_MODEL_ID** (constant) — `const DEFAULT_MODEL_ID: string = 'gp-v2-tricolor-black'`: The model id the viewer selects by default on load.
- **findModel** (function) — `function findModel(id: string): ModelDefinition | undefined`: Searches all categories in MODEL_REGISTRY for a model with the given id and returns it, or undefined if not found.

## Internal dependencies

- `../../use3DGuineaPig`
- `../../3d-models/characters/guineaPigV2`
- `../../3d-models/characters/guineaPigSculpt`
- `../../3d-models/characters/guineaPigCoats`
- `../../3d-models/use3DHand`
- `../../3d-models/food/vegetables`
- `../../3d-models/food/pellets`
- `../../3d-models/food/greens`
- `../../3d-models/food/held-food`
- `../../3d-models/food/hay`
- `../../3d-models/containers/bowls`
- `../../3d-models/containers/water-bottles`
- `../../3d-models/containers/hay-racks`
- `../../3d-models/shelters/igloos`
- `../../3d-models/shelters/tunnels`
- `../../3d-models/toys/chew-toys`

## Notes

- DEFAULT_MODEL_ID ('gp-v2-tricolor-black') must match an id generated from GUINEA_PIG_V2_COATS ('tricolor-black' key); renaming/removing that coat key silently breaks the default selection since findModel would return undefined.
- Comparison factories (createV1V2Comparison, createSculptV2Comparison) rely on the consuming viewer writing group.userData.holdPose/walkSpeed and reading group.userData.travelSpeed each frame; the per-model `update` closures mutate shared userData across the two sub-models.
- createSculptV2Comparison forwards only the sculpt's userData.ready to the group, so the viewer must wait on that promise even though the v2 half is synchronously ready.
- findModel does a linear scan over all categories/models on every call — fine for a small static registry but not optimized for frequent lookups.
