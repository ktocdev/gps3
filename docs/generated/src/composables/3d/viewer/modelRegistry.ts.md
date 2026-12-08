---
source: src/composables/3d/viewer/modelRegistry.ts
source_hash: 36aebfc4dbf9086e27eddb50c9824103fe98e3ec2be685704feafee8c617a3d0
doc_class: generated-reference
generated_by: anthropic/claude-sonnet-5
---

# 3D Model Viewer Registry

`src/composables/3d/viewer/modelRegistry.ts`

> Defines a static, categorized catalog of all 3D models (characters, food, containers, shelters, toys) that can be displayed in the debug/dev 3D model viewer, along with helper functions to look up a model definition by id.

Exports TypeScript interfaces `FocusPoint`, `ModelDefinition`, and `ModelCategory` describing the shape of registry entries. `ModelDefinition.factory` is a function returning a `THREE.Group`; entries may also specify `position`/`rotation` for viewer placement and an optional `animate(model, dt)` callback for per-frame animation (used when the model doesn't self-animate via `model.userData.update`).

The main export `MODEL_REGISTRY` is an array of `ModelCategory` objects, each with an id, label, icon, and list of models. Categories included: `guinea-pig-v2` (one model per coat preset in `COAT_PRESETS`, generated via `.map` over `GUINEA_PIG_V2_COATS`, plus a v1/v2 comparison and a no-fur low-tier variant), `characters` (v1 guinea pig with idle animation, open hand, gripping hand, hand holding food), `food` (carrot, cucumber, hay, pellets, lettuce), `containers` (bowl, water bottle, hay rack), `shelters` (igloo, tunnel), and `toys` (ball, stick).

Two local helper factories build composite groups: `createV1V2Comparison()` places a v1 guinea pig at x=-2.2 and a v2 guinea pig (self-cream coat) at x=2.2 side by side, wiring `group.userData.update(dt)` to drive both models' animations (propagating `group.userData.holdPose` into the v2 model and calling `updateGuineaPigAnimation` for v1). `createHandHoldingFood()` builds a gripping hand plus a positioned orange food ball.

`DEFAULT_MODEL_ID` is the string `'gp-v2-tricolor'`, used by the viewer as the initial selection. `findModel(id)` linearly scans all categories' models arrays and returns the matching `ModelDefinition` or `undefined`.

## Exports

- **FocusPoint** (type) — `interface FocusPoint { label: string; target: THREE.Vector3; radius: number }`: Describes a named close-up camera target (orbit point + fit radius) a model can expose via model.userData.focusPoints.
- **ModelDefinition** (type) — `interface ModelDefinition { id, name, description?, factory: () => THREE.Group, position?, rotation?, animate?: (model, dt) => void }`: Shape of a single registry entry: factory builds the THREE.Group, optional placement overrides, and optional per-frame animate callback.
- **ModelCategory** (type) — `interface ModelCategory { id, label, icon, models: ModelDefinition[] }`: Groups related ModelDefinitions under a labeled, iconified category for the viewer's UI.
- **MODEL_REGISTRY** (constant) — `const MODEL_REGISTRY: ModelCategory[]`: The full static catalog of model categories and their models shown in the 3D viewer.
- **DEFAULT_MODEL_ID** (constant) — `const DEFAULT_MODEL_ID: string`: Id of the model selected by default ('gp-v2-tricolor').
- **findModel** (function) — `function findModel(id: string): ModelDefinition | undefined`: Searches all categories in MODEL_REGISTRY for a model with the given id and returns it, or undefined if not found.

## Internal dependencies

- `../../use3DGuineaPig`
- `../../3d-models/characters/guineaPigV2`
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
- `three`

## Notes

- Non-null assertions (COAT_PRESETS[key]!) assume every key in GUINEA_PIG_V2_COATS exists in COAT_PRESETS; a mismatch would throw at runtime when building the model.
- createV1V2Comparison's animation wiring assumes v2's userData.update exists and is callable without guarding, and silently relies on group.userData.holdPose being set externally by the viewer.
- DEFAULT_MODEL_ID ('gp-v2-tricolor') must match an id actually generated in the guinea-pig-v2 category's coat map or findModel will return undefined for the default selection.
- findModel performs a linear O(n) scan across all categories/models on every call; fine for a small static registry but not optimized for large catalogs.
