---
source: src/composables/3d-models/characters/guineaPigCoats.ts
source_hash: 10d03ceca85ac083a4ce62e35bb9638956fe6d5a866a1cf2b109db325e6f017b
doc_class: generated-reference
generated_by: anthropic/claude-sonnet-5
---

# guineaPigCoats.ts — procedural coat pattern definitions

`src/composables/3d-models/characters/guineaPigCoats.ts`

> Defines the data-driven coat specifications and procedural color/pattern functions used to render varied guinea pig fur appearances (regional markings and per-strand fur variation) for the v2 guinea pig 3D model.

This module exports types (`CoatPattern`, `CoatSpec`, `StrandSettings`), a preset table `COAT_PRESETS` of named coat configurations, and functions that compute colors/markings at arbitrary model-space points.

### Noise utilities
`hash3`, `smooth`, `valueNoise`, and `smoothstep` implement a seeded 3D value-noise function used to generate organic-looking patch boundaries and edge wobble, seeded per-individual via `CoatSpec.seed`.

### Color computation
`coatColorAt(coat, p, target)` is the main entry point: given a `CoatSpec` and a model-space position `p`, it writes the regional marking color into `target` (a `THREE.Color`, mutated in place and returned) based on `coat.pattern` (dutch, himalayan, tricolor/tortoiseshell, dalmatian, collared, or default/self/agouti/brindle/roan which just return base color).

Several private helper functions support specific patterns:
- `collaredColorAt` computes the black/orange/white 'collared' pattern (collar band, nape patch, blaze, lip/chest markings, haunch orange) by combining several noise-wobbled geometric distance fields.
- `blazeAt` and `lipAndChestAt` compute white-hair fractions for the collared pattern's face stripe and chest/lip markings respectively, exposed collectively via `whiteHairsAt`.
- `strayEdge` produces a soft edge-to-stray-hair falloff used by blaze/lip/chest markings.

### Strand-level variation
`strandSettings(coat)` returns a `StrandSettings` object (sheen, tip color/strength, mix color/ratio) consumed by the fur shader for per-strand effects like ticking (agouti), mixed white hairs (roan), mixed dark hairs (brindle), and disables sheen/orange-mixing for the collared black coat.

All color math operates in linear color space using `THREE.Color`/`THREE.Vector3`/`THREE.MathUtils`.

## Exports

- **CoatPattern** (type) — `type CoatPattern = 'self'|'agouti'|'dutch'|'brindle'|'roan'|'himalayan'|'tricolor'|'tortoiseshell'|'dalmatian'|'collared'`: Union of supported coat pattern identifiers, matching furPattern values used by the pet store.
- **CoatSpec** (type) — `interface CoatSpec { pattern, base, secondary, tertiary, ear, skin, lips?, lipPatch?, eye, earInner?, earFringe?, hindSkin?, whiskers?, furLength, furDroop, seed }`: Full description of a coat: pattern type, color numbers (hex) for body/markings/features, fur length/droop, and a seed for per-individual variation.
- **StrandSettings** (type) — `interface StrandSettings { sheen, tipColor: THREE.Color, tipStrength, mixColor: THREE.Color, mixRatio }`: Per-strand fur shader parameters: tip lightening/tinting and fraction/color of strands mixed in wholesale.
- **COAT_PRESETS** (constant) — `Record<string, CoatSpec>`: Named preset coats (self-cream, agouti-golden, dutch-chocolate, tricolor, tricolor-black, himalayan, roan-gray, teddy-brindle) with concrete color/seed values used by the game.
- **coatColorAt** (function) — `function coatColorAt(coat: CoatSpec, p: THREE.Vector3, target: THREE.Color): THREE.Color`: Computes the regional marking color at model-space point p for the given coat, writing into and returning target; dispatches per pattern type.
- **whiteHairsAt** (function) — `function whiteHairsAt(coat: CoatSpec, p: THREE.Vector3): number`: Returns the fraction (0-1) of white hairs at point p for the 'collared' pattern's face blaze/lip/chest markings; 0 for other patterns or points behind z=0.7.
- **strandSettings** (function) — `function strandSettings(coat: CoatSpec): StrandSettings`: Derives per-strand fur shader settings (sheen, tip tint/strength, mix color/ratio) from a coat's pattern, used for ticking/roan/brindle/collared effects.

## Internal dependencies

- `three`

## Notes

- coatColorAt mutates and returns the passed-in `target` THREE.Color rather than allocating a new one; callers must treat it as an out-parameter.
- Pattern functions rely on specific model-space coordinate conventions (e.g. p.z ranges for nose/forehead/rump, p.y for face height) that are tightly coupled to the specific guinea pig mesh geometry and will break if the model's proportions change.
- valueNoise/hash3 use seeded integer hashing so coat.seed must be stable per individual to keep patch patterns consistent across frames/renders.
- collaredColorAt and blazeAt/lipAndChestAt encode many magic-number geometric thresholds tuned by eye for the collared coat; not derived from any parametrized spec fields beyond base/secondary/tertiary/seed.
