# 3D Visual Polish Plan

**Goal:** Keep the playful, cartoonish look but give the 3D habitat more life, warmth and believability. Aim for "stylized realism": rounded, soft shapes and saturated colors, lit and shaded like real materials (fur, fleece, wood, glazed ceramic, clear plastic).

**Status:** Draft, December 2026

---

## Where things stand (audit)

| Area | Current state | Main gap |
|---|---|---|
| Renderer | `use3DScene.ts`: antialias and PCF soft shadows. No `setPixelRatio`, no tone mapping, no environment map | Blurry on HiDPI and phone screens. Flat, "un-lit" look |
| Lighting | Ambient light plus one key light and one back light, flat sky-blue background, linear fog | No bounce or sky light, no reflections, no contact shadows |
| Habitat | Floor plane and four box walls all share the **bedding** canvas texture (`GameView.vue` ~L1693) | Walls read as carpet. The cage floats in a blue void with no room around it |
| Guinea pig | `use3DGuineaPig.ts`: about 10 sphere/capsule primitives with one flat `MeshStandardMaterial` | Seams where the primitives meet, no fur, no markings (todo: "match the SVG colors and spots") |
| Peruvian (WIP, uncommitted) | Lathe skirt plus instanced ribbon strands built on the base model | Good direction. Could become the start of a fur system |
| Props | Mostly procedural `MeshStandardMaterial` with canvas textures (`Math.random`, not seeded) | No normal or roughness maps. Materials vary in quality |
| Post-processing | None | No AO, so objects don't sit on the ground. No color grading |

The quickest win is the **renderer and lighting setup**. No model changes are needed, and every existing mesh will look better right away.

---

## Phase 0: Look-dev harness (about 1 session)

Build a place to judge changes before touching the game.

- Upgrade `ModelViewerDebug.vue` to use the **same** render pipeline as the game. Move renderer creation into one shared `createGameRenderer()` that both use.
- Add a turntable, lighting presets (morning / noon / evening / night), and a toggle for each post effect.
- Add a "screenshot grid" button that renders every model from the same angle. That gives before/after comparisons for each phase.

## Phase 1: Renderer and lighting foundations (1–2 sessions, biggest payoff)

> **Status (Dec 2026): first pass done.** Code is in `src/composables/3d/rendering/`: `renderPipeline.ts`, `lightingRig.ts`, `contactShadows.ts`, `renderQuality.ts`. Both GameView and the model viewer use it. Done: pixel ratio, Neutral tone mapping, RoomEnvironment lighting, hemisphere light, a fitted sun shadow, gradient sky, blob contact shadows, MSAA, GTAO (transparent objects excluded), vignette, and low/medium/high tiers driven by the performance mode (viewer has a toggle). **Deferred:** time-of-day lighting (the game has no clock yet), a color-grade LUT, bloom (nothing emissive to bloom yet).

- `renderer.setPixelRatio(Math.min(devicePixelRatio, 2))`, set by quality tier.
- Tone mapping: `AgXToneMapping` or `ACESFilmicToneMapping`, plus an exposure control. Check `outputColorSpace = SRGBColorSpace` and that color textures are tagged `SRGBColorSpace`.
- **Environment lighting:** `PMREMGenerator` with `RoomEnvironment` now, a small CC0 HDRI (Poly Haven, 1k) later. This adds soft reflections to plastic, ceramic, water and eyes.
- Replace the ambient light with a `HemisphereLight`: warm floor bounce and cool sky.
- Key light: tighten the shadow frustum to the habitat, tune `shadow.bias` / `normalBias`, and consider `VSMShadowMap` for softer edges.
- **Contact shadows:** blob or baked shadow decals under guinea pigs and props. They're cheap and do most of the work of "grounding" objects.
- **Post-processing** (`EffectComposer`): GTAO/SAO (ambient occlusion), SMAA, a light bloom for highlights, a vignette, and a gentle color-grade LUT for the warm, cozy feel. Every effect can be switched off per quality tier.
- Time of day: drive light color, direction and intensity from the game clock (morning sun through a window, warm lamp light at night).

## Phase 2: Habitat and room context (2–3 sessions)

- **Give the cage a room.** Put it on a low table or floor in a simple stylized room: a back wall with a window (light shafts), a rug and a plant or two, kept soft and slightly out of focus. This removes the blue void and sets the mood.
- **Cage build:** a real C&C cage, with a coroplast base tub (colored plastic with clearcoat) and a wire grid (instanced thin cylinders, or alpha-tested grid panels), so walls no longer use the bedding texture.
- **Bedding:** a fleece or paper-bedding material with normal and roughness maps. Add instanced loose paper and hay bits near the edges and around feeders. Use KTX2/Basis textures to keep downloads small.
- **Texture source decision:** CC0 PBR sets (ambientCG / Poly Haven) for wood, fleece and paper, versus improved procedural canvas textures. Recommendation: CC0 textures for large surfaces (floor, wood, room), procedural for small variable items.
- Make all procedural generation **seeded** so the scene looks the same on every load.

## Phase 3: Hero guinea pig rebuild (3–5 sessions, highest creative risk)

The guinea pig is what players look at most, so it deserves the most effort.

> **Status (Dec 2026): prototype built, model viewer only.** Code is in `src/composables/3d-models/characters/`: `guineaPigBody.ts`, `shellFur.ts`, `guineaPigCoats.ts`, `guineaPigV2.ts`. The body is one blended-ellipsoid mesh, and the head turns in the shader (the neck bends smoothly). Shell fur is a single instanced draw call. Coat patterns: self, agouti, dutch, tricolor, tortoiseshell, himalayan, roan, brindle, dalmatian. Idle life: breathing, blinking, nose wiggles, ear twitches, looking around. **Not done yet:** game integration, walk cycle and action animations, a fur shell count per quality tier, frame-rate measurement, Abyssinian rosettes, long-haired breeds.

**Body:** replace the separate spheres with **one continuous mesh**:
- Option A (recommended): a procedural body built from an SDF/metaball blend (body, head, haunches, cheeks), meshed once with marching cubes, smoothed, then skinned to a small bone rig (spine, head, 4 feet, ears). It stays procedural, so breeds become parameter sets.
- Option B: authored glTF made in Blender (by you, commissioned, or scripted with Blender Python) and loaded with `GLTFLoader`. Best possible quality, but each breed costs more.

**Fur:** **shell texturing** (8–16 instanced shell layers with a noise alpha and wind/gravity offset) for short-haired breeds. That is the standard "stylized fur" technique and looks great in a cartoon style. The Peruvian's strand approach extends this for long-haired breeds (Peruvian, Silkie, Abyssinian rosettes).

**Coat markings:** generate a coat-pattern texture from the same data the SVG portraits use (colors, patches, spots). That fixes the "match the SVG" todo and keeps the 2D and 3D versions consistent.

**Eyes:** glossy dark eyes with a sharp specular catchlight, the single biggest "alive" cue. Add an eyelid blink using the existing timer.

**Life layer (procedural animation):**
- Head look-at: toward the camera, the hand, food, or another guinea pig
- Nose wiggle, ear twitches, whisker sway
- Breathing with squash and stretch
- Weight shift when idle
- Procedural walk cycle with foot planting and a waddle
- Popcorning with anticipation and squash on landing
- Eating: head dips and chewing, with crumbs from Phase 5

These hook into `use3DBehavior.ts` states and the existing `updateGuineaPigAnimation`.

## Phase 4: Props pass (2–3 sessions)

Ordered by screen time:
1. Water bottle: `transmission` plastic, refractive water, droplet at the nozzle
2. Hay rack and loose hay: instanced strands, varied tint
3. Igloo and shelters: translucent tinted plastic with soft light passing through
4. Bowls: glazed ceramic with clearcoat
5. Food (veggies, greens, pellets): wrap lighting or a faked subsurface look, cut-surface detail
6. Chew toys and tunnels: wood textures with normal maps
7. Poop (yes): matte, slightly glossy when fresh

Covers the todo "unique 3D models for all items" by giving each item its own model. Before modelling, set a style guide: bevel radius, saturation range, roughness ranges, line/scale rules.

## Phase 5: Ambience and juice (1–2 sessions)

- Particles: hay bits while eating, water drips, dust motes in window light, little hearts or sparkles for happiness and bonding
- Close-up camera mode with mild depth of field when following a guinea pig
- Gentle camera easing and framing when a guinea pig is selected
- Ambient sound cues tied to visuals (see `system-27-sound-system.md`)

## Phase 6: Performance and quality tiers (ongoing)

- Low / Medium / High presets in Settings (system 28): pixel ratio, shadow map size, AO on/off, fur shell count, particle density
- Instancing everywhere (bedding, hay, grid wire), merge static geometry, KTX2 textures
- Budget: 60 fps on a mid-range laptop at High, 30+ fps on phones at Low. Track with `renderer.info` in the debug panel

---

## Decisions needed

1. **Guinea pig approach:** procedural SDF plus shell fur (A), or authored glTF (B)?
2. **Room context:** a stylized room around the cage, or keep a neutral backdrop?
3. **External assets:** OK to bring in CC0 textures and HDRIs (adds roughly 2–8 MB, compressed)?
4. **Target devices:** how much should phones and tablets drive the quality budget?

## Suggested order

Phase 0 → Phase 1 (instant visible upgrade) → Phase 3 spike (prototype fur and the single body mesh in the model viewer) → Phase 2 → Phase 4 → Phase 5, with Phase 6 throughout.
