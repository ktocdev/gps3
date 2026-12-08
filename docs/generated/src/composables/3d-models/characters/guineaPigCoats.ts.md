---
source: src/composables/3d-models/characters/guineaPigCoats.ts
source_hash: 54086e263ea91a471dd949b91b80884048ef25c2a1319e586f3a4828fbb30956
doc_class: generated-reference
generated_by: anthropic/claude-sonnet-5
---

# Guinea Pig Coat Definitions (v2)

`src/composables/3d-models/characters/guineaPigCoats.ts`

> Defines the color/pattern data model and procedural coloring logic used to render varied guinea pig fur coats, combining preset coat specifications with regional marking patterns and per-strand fur shader variation.

This module provides pure data and pure functions (no component state) consumed by the v2 guinea pig 3D model/fur shader system.

- `CoatSpec` describes a coat: pattern name, base/secondary/tertiary colors, ear/skin/eye colors, fur length/droop, and a seed for per-individual variation.
- `COAT_PRESETS` is a fixed dictionary of named coat specs (e.g. `self-cream`, `agouti-golden`, `dutch-chocolate`, `tricolor`, `himalayan`, `roan-gray`, `teddy-brindle`) with hardcoded hex colors and fur parameters, keyed by preset name (not necessarily matching `CoatPattern`).
- A small seeded value-noise implementation (`hash3`, `smooth`, `valueNoise`, `smoothstep`) generates deterministic patch shapes from 3D position and a seed, used only internally for patterning.
- `coatColorAt(coat, p, target)` computes the regional marking color at a given model-space point `p`, mutating and returning `target` (a `THREE.Color`, written in linear space). Behavior branches on `coat.pattern`:
  - `dutch`: colored rump/head/cheeks with a white saddle band and face blaze computed from smoothstep transitions on z/x/y.
  - `himalayan`: white body with darker point color on the nose (high z).
  - `tricolor`/`tortoiseshell`: blocky patches from two independent valueNoise fields; tricolor also blends a tertiary color.
  - `dalmatian`: fine noise-based speckling between base and secondary.
  - default (covers `self`, `agouti`, `brindle`, `roan`): flat base color (these patterns get variation via strand shading instead).
- `strandSettings(coat)` returns a `StrandSettings` object controlling per-strand fur shader behavior: a constant base `sheen` of 0.12, tip tinting toward `secondary` color with `tipStrength` 0.85 for `agouti` (ticking effect), and strand mixing with `mixColor = secondary` at `mixRatio` 0.4 for `roan` or 0.45 for `brindle`. Other patterns get no tip/mix variation (both 0).

The module has no side effects beyond color object mutation passed in by the caller; all randomness is deterministic via the seed parameter.

## Exports

- **CoatPattern** (type) — `type CoatPattern = 'self' | 'agouti' | 'dutch' | 'brindle' | 'roan' | 'himalayan' | 'tricolor' | 'tortoiseshell' | 'dalmatian'`: Union of supported coat pattern identifiers, intended to match furPattern values used by the pet store.
- **CoatSpec** (type) — `interface CoatSpec { pattern: CoatPattern; base: number; secondary: number; tertiary: number; ear: number; skin: number; eye: number; furLength: number; furDroop: number; seed: number }`: Full specification of a guinea pig coat: pattern type, three marking colors (hex numbers), ear/skin/eye colors, fur length/droop in world units, and a per-individual seed for patch variation.
- **StrandSettings** (type) — `interface StrandSettings { sheen: number; tipColor: THREE.Color; tipStrength: number; mixColor: THREE.Color; mixRatio: number }`: Per-strand fur shader parameters: tip sheen/lightening, tip tint color and strength (ticking), and mix color/ratio for strands drawn in a different color entirely (roan/brindle).
- **COAT_PRESETS** (constant) — `const COAT_PRESETS: Record<string, CoatSpec>`: Dictionary of named preset CoatSpec objects (self-cream, agouti-golden, dutch-chocolate, tricolor, himalayan, roan-gray, teddy-brindle) with fixed colors, fur length/droop, and seed values.
- **coatColorAt** (function) — `function coatColorAt(coat: CoatSpec, p: THREE.Vector3, target: THREE.Color): THREE.Color`: Computes the regional marking color at model-space point p for the given coat spec, writing the result into and returning `target`. Pattern-specific logic for dutch, himalayan, tricolor/tortoiseshell, dalmatian; falls back to flat base color for other patterns.
- **strandSettings** (function) — `function strandSettings(coat: CoatSpec): StrandSettings`: Returns per-strand fur shader variation settings derived from the coat pattern: tip ticking for agouti, color mixing for roan and brindle, flat/no variation otherwise.

## Internal dependencies

- `three`

## Notes

- coatColorAt mutates and returns the `target` THREE.Color passed in rather than allocating a new one — callers must supply a reusable Color instance for performance in per-vertex loops.
- COAT_PRESETS keys are descriptive preset names (e.g. 'self-cream', 'agouti-golden') distinct from the `CoatPattern` type values used in the `pattern` field; consumers must not conflate preset keys with pattern names.
- Patterns 'self', 'agouti', 'brindle', and 'roan' produce a flat base color from coatColorAt — their visual variation comes entirely from strandSettings (fur shader), not vertex coloring.
- Noise functions (hash3, valueNoise, smoothstep, smooth) are internal/unexported and deterministic given the same seed and position, used to keep patch shapes stable per individual.
