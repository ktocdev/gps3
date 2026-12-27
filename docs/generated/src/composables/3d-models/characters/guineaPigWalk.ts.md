---
source: src/composables/3d-models/characters/guineaPigWalk.ts
source_hash: 644dad8256fd22aae0a0438b138cba77d504ac3c794705bf697acf0bdf5ba638
doc_class: generated-reference
generated_by: anthropic/claude-sonnet-5
---

# Guinea Pig Walk Cycle

`src/composables/3d-models/characters/guineaPigWalk.ts`

> Implements a speed-driven procedural walk/trot animation for the v2 guinea pig 3D model, moving feet, legs, and body to simulate locomotion without relying on pre-baked animation clips.

Exposes `createWalkCycle(legs, body)` which captures each leg's rest pose (foot position, ankle offset in foot-local space, and hip-to-ankle length) and returns a `cycle` object with mutable `speed`, `amount`, `phase` state and an `update(delta, targetSpeed)` method.

`update` eases `cycle.speed` toward `targetSpeed` using a capped acceleration (`ACCELERATION`), and eases `cycle.amount` (0=standing,1=walking) with an exponential smoothing factor, snapping to 0 when stopped. It computes a `trot` blend factor via `smoothstep` between 0.8 and `TROT_SPEED` (4 units/s), then derives `stride` length and `duty` cycle (fraction of cycle a foot is grounded) by lerping between walk and trot values. `cycle.phase` advances based on speed, duty, and stride so a foot's time-on-ground corresponds to actual ground distance covered (foot doesn't slide).

Body motion: a small vertical bounce (2x per phase cycle) and side-to-side roll/yaw (`rotation.z`/`rotation.y`) scaled by `cycle.amount` and `trot`, simulating a waddle, applied via `body.position.y`/`rotation` then `body.updateMatrix()`.

Per-leg: each leg has a phase offset (`lag`) based on whether it's a front leg and which side it's on, producing the hind-then-front-same-side gait at low speed that blends toward diagonal-pairs trot at higher speed. Within the grounded phase, the foot slides backward (`z`) and the heel pitches up near liftoff; within the swing phase, the foot arcs forward with a sine-based `lift` and pitches down then levels before touchdown. Foot lift also accounts for toe pitch (`toeReach`) so the toe tip touches the ground rather than the foot's own origin. Finally, the leg mesh is repositioned/rescaled/rotated so it spans from the animated hip (transformed by body matrix) to the computed ankle position, keeping the leg segment visually connecting hip to ankle regardless of stretch.

## Exports

- **WalkLeg** (type) — `interface WalkLeg { mesh: THREE.Object3D; foot: THREE.Object3D; hip: THREE.Vector3; ankle: THREE.Vector3; front: boolean; side: number; toeReach: number }`: Describes one leg's rig references and geometry needed to drive the walk cycle: the stretchable leg mesh, the foot object, hip position in body space, rest ankle position, whether it's a front leg, side sign (1=left,-1=right), and toe reach distance used for ground contact correction.
- **createWalkCycle** (function) — `function createWalkCycle(legs: WalkLeg[], body: THREE.Object3D): { speed: number; amount: number; phase: number; update(delta: number, targetSpeed: number): void }`: Factory that captures each leg's rest pose relative to body/foot space and returns a mutable cycle object exposing current speed, walk amount, phase, and an update function to advance the animation given a frame delta and desired ground speed.

## Internal dependencies

- `three`

## Notes

- Relies on mutation: `update` directly mutates `leg.foot.position/rotation`, `leg.mesh.position/scale/quaternion`, and `body.position/rotation`, and calls `body.updateMatrix()` — callers must not overwrite these afterward and must call update every frame before rendering.
- Assumes `body.matrix` reflects the latest transform at the time `update` computes `hip` (relies on `body.updateMatrix()` called earlier in the same function, before per-leg loop).
- Leg scaling (`leg.mesh.scale.y`) assumes the mesh's local Y originally spans the rest hip-to-ankle `length`; distorted meshes not authored this way would scale incorrectly.
- Gait timing (lag offsets, duty cycle, stride) encodes specific animal gait logic (lateral sequence walk to diagonal trot) tuned via magic constants; changing TROT_SPEED or the lerp ranges will alter gait character significantly.
