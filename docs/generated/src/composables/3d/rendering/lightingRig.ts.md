---
source: src/composables/3d/rendering/lightingRig.ts
source_hash: 129369babe01a8da6b05e99c40f4256fa1bd1f71679e946ad66046463195600b
doc_class: generated-reference
generated_by: anthropic/claude-sonnet-5
---

# Lighting Rig (Three.js)

`src/composables/3d/rendering/lightingRig.ts`

> Provides a reusable, shared lighting setup (sky background, image-based lighting, hemisphere fill, key sun light, rim light) for the 3D habitat scene, used by both the main game view and the standalone model viewer.

Exposes a factory function `createLightingRig(scene, renderer, options)` that builds and attaches a consistent lighting/environment setup to a given THREE.Scene.

- **Sky**: `createSkyGradientTexture()` draws a 4x512 canvas with a vertical gradient (zenith → mid → horizon → ground horizon → nadir) using colors from `SCENE_COLORS`, wraps it in a `THREE.CanvasTexture` with `EquirectangularReflectionMapping` and sRGB color space, and assigns it to `scene.background`.
- **Fog**: if `options.fog` is provided, sets `scene.fog` to a `THREE.Fog` colored at `SCENE_COLORS.SKY_HORIZON`; otherwise clears fog.
- **IBL**: uses `THREE.PMREMGenerator` on a `RoomEnvironment` (from three/examples) to prefilter an environment map, assigned to `scene.environment`, with intensity from `LIGHTING_CONFIG.ENVIRONMENT_INTENSITY`. Source scene and generator are disposed immediately after use.
- **Hemisphere light**: sky/ground colors and intensity from constants, added to scene.
- **Sun (key light)**: a `THREE.DirectionalLight` with shadow casting enabled; shadow camera frustum sized by `shadowBounds` (default from `LIGHTING_CONFIG.SHADOW_CAMERA_BOUNDS`), near/far fixed at 1/120, map size configurable, bias/normalBias from constants, positioned via `sunPosition` option (default `{x:24,y:26,z:14}`).
- **Rim light**: a second directional light positioned behind/above the scene for silhouette separation, fixed position `(-16,14,-20)`.

Returns a `LightingRig` object exposing the `sun`, `hemisphere`, `rim` light objects plus `setShadowMapSize(size)` (reallocates the shadow map if size changes, by disposing and nulling the map so Three.js regenerates it) and `dispose()` (removes/disposes all lights, textures, and env map, and clears `scene.background`/`scene.environment` only if they still reference this rig's resources).

## Exports

- **LightingRigOptions** (type) — `interface LightingRigOptions { shadowBounds?: number; shadowMapSize?: number; sunPosition?: THREE.Vector3Like; fog?: { near: number; far: number } }`: Configuration options for creating a lighting rig: shadow frustum half-extent, shadow map resolution, sun light position, and optional fog near/far distances.
- **LightingRig** (type) — `interface LightingRig { sun: THREE.DirectionalLight; hemisphere: THREE.HemisphereLight; rim: THREE.DirectionalLight; setShadowMapSize: (size: number) => void; dispose: () => void }`: Handle returned by createLightingRig exposing the light objects and lifecycle methods.
- **createLightingRig** (function) — `function createLightingRig(scene: THREE.Scene, renderer: THREE.WebGLRenderer, options?: LightingRigOptions): LightingRig`: Builds and attaches sky background, fog, IBL environment map, hemisphere light, sun (shadow-casting directional light), and rim light to the given scene, returning a handle for adjusting shadow quality and disposing resources.

## Internal dependencies

- `three`
- `three/examples/jsm/environments/RoomEnvironment.js`
- `../../../constants/3d`

## Notes

- dispose() only clears scene.background/scene.environment if they still equal this rig's own texture/env map reference, avoiding clobbering a later-assigned background.
- setShadowMapSize disposes the existing shadow map and sets it to null to force Three.js to reallocate it at the new resolution on next render; it is a no-op if the size is unchanged.
- Caller is responsible for calling dispose() to avoid leaking the sky texture, PMREM-generated environment render target, and lights.
