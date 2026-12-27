---
source: src/composables/3d-models/characters/guineaPigCoats.ts
source_hash: 3684537620624a19eb4e259c3e2d4b985fc24785a5717bc2dea2528c92d73ebe
doc_class: generated-reference
generated_by: anthropic/claude-sonnet-5
---

# guineaPigCoats.ts — coat pattern and fur variation definitions

`src/composables/3d-models/characters/guineaPigCoats.ts`

> Defines the data model and procedural generation logic for guinea pig fur coat appearances (colors, markings, and per-strand shader variation) used by the v2 guinea pig 3D model, including a set of named presets matching the pet store's furPattern values.

Exposes `CoatPattern` (union of supported pattern names) and `CoatSpec` (full color/geometry spec for a coat: base/secondary/tertiary colors, ear/skin/eye colors, optional overrides like lips/whiskers/hindSkin, fur length/droop, and a seed for per-individual patch variation). `COAT_PRESETS` is a record of hand-tuned named coats (e.g. 'self-cream', 'agouti-golden', 'tricolor-black') each referencing a CoatPattern and color set.

Internally implements a small seeded 3D value-noise generator (`hash3`, `smooth`, `valueNoise`) and a `smoothstep` helper used to build soft-edged procedural regions in model space.

`coatColorAt(coat, p, target)` computes the regional marking color at a given model-space position `p`, writing into the provided `target` THREE.Color (linear color space) and returning it. It switches on `coat.pattern`: 'collared' delegates to `collaredColorAt`; 'dutch' blends base/secondary based on rump/head/blaze regions; 'himalayan' blends in dark points near the nose; 'tricolor'/'tortoiseshell' use two independent noise fields to carve patches and optionally a third tertiary color; 'dalmatian' uses noise for sparse spots; default (self, agouti, roan, brindle) returns flat base color (their variation lives in strand settings instead).

`collaredColorAt` is a detailed hand-crafted procedural pattern producing a black body with an orange shoulder collar, white nape patch, blaze, lip patch, and chest patch, each computed via distance-field-like expressions on wobbled (noise-perturbed) coordinates for organic-looking edges.

`strandSettings(coat)` returns a `StrandSettings` object (sheen, tipColor/tipStrength for ticking, mixColor/mixRatio for mixed-color strands) consumed by the fur shader, with pattern-specific overrides for agouti (tipStrength), roan/brindle (mixRatio), and collared (reduced sheen, mixColor set to base to avoid stray orange strands).

## Exports

- **CoatPattern** (type) — `type CoatPattern = 'self'|'agouti'|'dutch'|'brindle'|'roan'|'himalayan'|'tricolor'|'tortoiseshell'|'dalmatian'|'collared'`: Union of supported coat pattern identifiers, matching furPattern values used elsewhere (pet store).
- **CoatSpec** (type) — `interface CoatSpec { pattern, base, secondary, tertiary, ear, skin, lips?, lipPatch?, eye, earInner?, earFringe?, hindSkin?, whiskers?, furLength, furDroop, seed }`: Full specification of a coat's colors (as numeric hex), fur length/droop, and seed for per-individual patch variation; several fields are optional overrides.
- **StrandSettings** (type) — `interface StrandSettings { sheen: number, tipColor: THREE.Color, tipStrength: number, mixColor: THREE.Color, mixRatio: number }`: Per-strand fur shader parameters controlling tip lightening/tinting and probability/color of entirely mixed-color strands.
- **COAT_PRESETS** (constant) — `const COAT_PRESETS: Record<string, CoatSpec>`: Named preset coat specs (e.g. 'self-cream', 'agouti-golden', 'dutch-chocolate', 'tricolor', 'tricolor-black', 'himalayan', 'roan-gray', 'teddy-brindle') with tuned colors and seeds.
- **coatColorAt** (function) — `function coatColorAt(coat: CoatSpec, p: THREE.Vector3, target: THREE.Color): THREE.Color`: Computes the regional marking color at model-space point p for the given coat, writing the result into target and returning it; behavior depends on coat.pattern.
- **strandSettings** (function) — `function strandSettings(coat: CoatSpec): StrandSettings`: Derives per-strand fur shader variation (sheen, tip ticking, mixed-strand ratio/color) from a coat spec's pattern.

## Internal dependencies

- `three`

## Notes

- coatColorAt mutates and returns the passed-in `target` THREE.Color rather than allocating a new one each call — callers must not assume purity/no side effects on target.
- Patterns 'self', 'agouti', 'roan', 'brindle' produce a flat base color from coatColorAt; their visual variation comes entirely from strandSettings, so the two functions must be used together to render these patterns correctly.
- collaredColorAt contains many magic-number geometric constants tuned to the specific guinea pig mesh's model space (p.x/p.y/p.z ranges) — changing the base mesh geometry would likely break these markings.
- valueNoise/hash3 use fixed large prime multipliers for a pseudo-random seeded 3D value noise; seed values from CoatSpec.seed drive patch variation and offsets (e.g. +11, +2.0) to decorrelate secondary noise fields within tricolor/tortoiseshell.
