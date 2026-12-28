---
source: src/composables/3d-models/characters/guineaPigWalk.ts
source_hash: f6a55e5789cd85e0e14aadfda9b5975b516b6f6a65a601f9bf97eaaebd972870
doc_class: generated-reference
generated_by: anthropic/claude-sonnet-5
---

# guineaPigWalk.ts — procedural walk/run cycle for v2 guinea pig

`src/composables/3d-models/characters/guineaPigWalk.ts`

> Implements a speed-driven procedural leg and body animation system for the v2 guinea pig model, producing realistic walking and running gaits (including occasional hind-leg pushes and a blend into a trotting run) without relying on keyframe animation clips.

Exports `createWalkCycle(legs, body)` which captures rest pose data for each leg (foot position, ankle offset in foot-local space, hip-to-ankle length) and returns a `cycle` object with mutable `speed`, `amount`, `run`, `phase` fields and an `update(delta, targetSpeed)` method.

On each `update` call:
- `pace` eases toward `targetSpeed` using `ACCELERATION`; `cycle.amount` eases between 0 (standing) and 1 (moving); `cycle.run` blends via `smoothstep` over `RUN_BLEND` to decide walk vs run character.
- `updatePush` (closure state: `pushSide`, `pushPhase`, `pushTimer`, `previousPhase`) randomly triggers an occasional strong hind-leg 'push' burst (timed via `PUSH.every`), producing a push strength curve via `smoothstep` over `PUSH.build`/`PUSH.fade`, gated off during fast running.
- `glide` decays the push's speed boost (`PUSH.glide`, `PUSH.drag`) across subsequent strides.
- `cycle.speed` is computed from `pace`, a sinusoidal walking `surge`, and the push/glide speed contribution.
- Stride `reach` and `duty` (fraction of cycle a foot is down) interpolate between `WALK` constants and run values based on `trot` (smoothstep over pace vs `TROT_SPEED`).
- `cycle.phase` advances by `speed/reach*delta`, mod 1, driving a ground-speed-coupled animation clock (not time-based).
- Body position/rotation/scale (bob, sway, tilt, stretch) are set from `amount`, `run`, `push`, and `phase`-derived sinusoids, with `body.updateMatrix()` called to keep hip computations in sync.
- Per-leg: computes phase-lagged timing (`lag` differs for front/back and left/right sides), determines `down` state and position `step.z` by either placing, tracking ground movement while planted, or interpolating via smoothstep while swinging. Foot lift height and pitch (toe-peel angle) are computed, with extra lift compensation (`Math.sin(pitch) * leg.toeReach`) so rotated feet don't clip the floor. Finally leg mesh is re-oriented/stretched between hip (in body space via `body.matrix`) and ankle (via foot position/rotation), using quaternion alignment to the UP axis and uniform Y-scaling.

## Exports

- **WalkLeg** (type) — `interface WalkLeg { mesh: THREE.Object3D; foot: THREE.Object3D; hip: THREE.Vector3; ankle: THREE.Vector3; front: boolean; side: number; toeReach: number }`: Per-leg data needed to drive the walk cycle: the stretchable leg mesh, foot object, hip/ankle positions in body/foot space, whether it's a front leg, side sign (1=left,-1=right), and toe reach distance used for floor-contact correction.
- **WALK_SPEED** (constant) — `const WALK_SPEED = 0.8`: Suggested comfortable walking ground speed in model units/second, for callers to pass as targetSpeed.
- **RUN_SPEED** (constant) — `const RUN_SPEED = 2.4`: Suggested comfortable running ground speed in model units/second.
- **createWalkCycle** (function) — `function createWalkCycle(legs: WalkLeg[], body: THREE.Object3D): { speed: number; amount: number; run: number; phase: number; update(delta: number, targetSpeed: number): void }`: Factory that captures leg rest poses and returns a mutable cycle/state object with an update(delta, targetSpeed) method that advances the gait simulation each frame, mutating leg mesh transforms and the body object's position/rotation/scale in place.

## Internal dependencies

- `three`

## Notes

- update() has side effects: it directly mutates `body.position/rotation/scale` and calls `body.updateMatrix()`, and mutates each `leg.mesh`/`leg.foot` transforms — callers must not also animate these objects independently.
- Animation phase advances based on `cycle.speed / reach * delta`, not wall-clock time alone, so pausing movement (target speed 0) does not fully stop phase advance until `pace` decays to ~0.
- Internal step state (`steps` array, `rest` array, `pushSide/pushPhase/pushTimer/glide/previousPhase`) is captured in closure and only reset implicitly via `step.placed`/`amount===0` checks — calling `update` with discontinuous large delta or re-creating legs mid-animation could produce pops.
- `PUSH` behavior only triggers when `cycle.run < 0.5` (i.e., walking, not running), and is a per-closure random timer so each call to createWalkCycle gets independent push timing.
- toeReach correction assumes foot rotation is purely around X (pitch) when computing `Math.sin(pitch) * leg.toeReach` lift.
