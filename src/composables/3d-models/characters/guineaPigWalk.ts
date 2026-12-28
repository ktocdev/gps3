import * as THREE from 'three'

/**
 * Walk and run cycles for the v2 guinea pig.
 *
 * Driven by ground speed, not by time: a foot on the floor slides back under
 * the body exactly as fast as the body moves forward, so feet stay planted.
 *
 * Walk: the unhurried way to explore. The belly rests on the floor and the
 * body waddles along, dragged by short front steps and shoved by long pushes
 * of the hind feet, which trail out behind the rump. Now and then one hind leg
 * gives a big shove, stretching out long behind, for a little burst of speed.
 *
 * Run: the body is carried clear of the floor. Feet land one after another at
 * first, then blend into a trot, where diagonal feet land together.
 */

export interface WalkLeg {
  /** Leg mesh whose local Y spans hip to ankle */
  mesh: THREE.Object3D
  foot: THREE.Object3D
  /** Hip in body space, so it follows the body's bob and sway */
  hip: THREE.Vector3
  ankle: THREE.Vector3
  front: boolean
  /** 1 = the animal's left, -1 = right */
  side: number
  /** Distance from the foot's origin to its toe tips */
  toeReach: number
}

/** Comfortable speeds, in model units per second */
export const WALK_SPEED = 0.8
export const RUN_SPEED = 2.4
/** Asking for a speed in this range blends from the walk to the run */
const RUN_BLEND = [1.2, 1.8] as const
/** Ground speed at which the run is a full trot */
const TROT_SPEED = 4
const ACCELERATION = 8

const WALK = {
  /** Ground covered per cycle of all four feet */
  reach: 0.8,
  /** Share of the cycle each foot spends on the floor */
  frontDuty: 0.6,
  hindDuty: 0.74,
  /** Where the steps are centered, relative to the standing foot */
  frontCenter: 0.04,
  hindCenter: -0.36,
  /** How far the body sinks, until the belly fur brushes the floor */
  sink: 0.17,
  /** Chest lower than the rump */
  tilt: 0.045,
  /** Speed gained and lost with each hind push */
  surge: 0.4,
  /** Paws turn out to the sides of the lowered chest */
  spread: 0.04,
}
/** A big shove from one hind leg now and then while walking; effects are at full strength */
const PUSH = {
  /** Seconds between shoves */
  every: [2.5, 6],
  /** Share of a cycle after that foot lands when the shove builds up, and when it fades: just after its toes leave the floor */
  build: [0.1, 0.4],
  fade: [0.7, 0.86],
  speed: 1.7,
  /** Extra ground covered with the foot still down, which stretches the leg out behind */
  reach: 1.05,
  /** Heel-up angle as the foot rolls off its toes */
  peel: 0.95,
  rise: 0.045,
  stretch: 0.04,
  /** The pushing side lifts and swings the nose toward the other side */
  lean: 0.035,
  /** Speed carried into the next steps, and how fast it's lost (per second) */
  glide: 0.6,
  drag: 2.2,
} as const
const UP = new THREE.Vector3(0, 1, 0)
const { lerp, clamp, smoothstep, randFloat } = THREE.MathUtils

export function createWalkCycle(legs: WalkLeg[], body: THREE.Object3D) {
  const rest = legs.map(leg => ({
    foot: leg.foot.position.clone(),
    // In the foot's own frame, so it tips and splays with the foot
    ankleOffset: leg.ankle.clone().sub(leg.foot.position).applyAxisAngle(UP, -leg.foot.rotation.y),
    length: leg.hip.distanceTo(leg.ankle),
  }))
  /** Where each foot is along its step, relative to standing */
  const steps = legs.map(() => ({ z: 0, liftedFrom: 0, down: false, placed: false, shoved: false }))
  const hip = new THREE.Vector3()
  const ankle = new THREE.Vector3()
  let pace = 0
  let pushTimer = randFloat(PUSH.every[0], PUSH.every[1])
  /** Hind leg giving the current shove (1 left, -1 right, 0 none), and how far the cycle has moved on since its foot landed */
  let pushSide = 0
  let pushPhase = 0
  let glide = 0
  const cycle = {
    /** Current ground speed, eased toward the requested one and surging with the pushes */
    speed: 0,
    /** 0 standing, 1 moving */
    amount: 0,
    /** 0 walking low, 1 running */
    run: 0,
    phase: 0,
    update,
  }

  /** Strength of the current shove, 0 to 1 */
  function updatePush(delta: number, target: number): number {
    const moved = (cycle.phase - previousPhase + 1) % 1
    if (pushSide !== 0) {
      pushPhase += moved
      if (pushPhase >= PUSH.fade[1]) pushSide = 0
    } else if (target > 0 && cycle.run < 0.5) {
      pushTimer -= delta
      // Starts as a hind foot lands: the left one at phase 0, the right one at 0.5
      const half = Math.floor(cycle.phase * 2)
      if (pushTimer <= 0 && half !== Math.floor(previousPhase * 2)) {
        pushSide = half === 0 ? 1 : -1
        pushPhase = 0
        pushTimer = randFloat(PUSH.every[0], PUSH.every[1])
      }
    }
    previousPhase = cycle.phase
    if (pushSide === 0) return 0
    return smoothstep(pushPhase, ...PUSH.build) * (1 - smoothstep(pushPhase, ...PUSH.fade)) * (1 - cycle.run)
  }

  let previousPhase = 0

  function update(delta: number, targetSpeed: number) {
    const target = Math.max(0, targetSpeed)
    if (target > 0) {
      const run = smoothstep(target, ...RUN_BLEND)
      cycle.run = cycle.amount === 0 ? run : cycle.run + (run - cycle.run) * (1 - Math.exp(-delta * 7))
    }
    pace += clamp(target - pace, -ACCELERATION * delta, ACCELERATION * delta)
    cycle.amount += ((target > 0 ? 1 : 0) - cycle.amount) * (1 - Math.exp(-delta * 10))
    if (target === 0 && cycle.amount < 0.001) cycle.amount = 0

    const { run, amount } = cycle
    const push = updatePush(delta, target)
    glide = Math.max(push, glide * Math.exp(-PUSH.drag * delta)) * (1 - run)

    // Hind feet land at phases 0 and 0.5 and shove hardest soon after
    const surge = WALK.surge * (1 - run) * Math.sin(cycle.phase * Math.PI * 4)
    cycle.speed = pace * (1 + surge * (1 - push) + lerp(PUSH.glide * glide, PUSH.speed, push))

    const trot = smoothstep(pace, 0.8, TROT_SPEED)
    const runDuty = lerp(0.64, 0.5, trot)
    /** Ground covered per cycle; a foot covers its duty's share of it while down */
    const runReach = lerp(0.28, 0.46, trot) / runDuty
    const steadyReach = lerp(WALK.reach, runReach, run)
    const reach = steadyReach * (1 + PUSH.reach * push)
    cycle.phase = (cycle.phase + cycle.speed / reach * delta) % 1

    // Run: a small bounce per diagonal step. Walk: down on the belly, heaving
    // a little with each push, with a wide waddle side to side per cycle
    const angle = cycle.phase * Math.PI * 2
    const heave = Math.sin(angle * 2)
    body.position.x = amount * (1 - run) * 0.035 * Math.sin(angle)
    body.position.y = amount * lerp(
      -WALK.sink + 0.008 * heave + PUSH.rise * push,
      lerp(0.01, 0.03, trot) * heave,
      run,
    )
    body.rotation.x = amount * (1 - run) * (WALK.tilt - 0.05 * push)
    body.rotation.y = amount * (lerp(0.055, 0.025, run) * Math.cos(angle) - PUSH.lean * pushSide * push)
    body.rotation.z = amount * (lerp(-0.05, lerp(0.022, 0.012, trot), run) * Math.sin(angle) + PUSH.lean * pushSide * push)
    // Reaches out long with each push, then gathers itself again
    body.scale.z = 1 + amount * (1 - run) * (0.012 * heave + PUSH.stretch * push)
    body.updateMatrix()

    legs.forEach((leg, index) => {
      const pose = rest[index]!
      const step = steps[index]!
      const duty = lerp(leg.front ? WALK.frontDuty : WALK.hindDuty, runDuty, run)
      const stride = steadyReach * duty
      const center = (1 - run) * (leg.front ? WALK.frontCenter : WALK.hindCenter)
      const lag = (leg.front ? lerp(0.25, 0.5, trot * run) : 0) + (leg.side > 0 ? 0 : 0.5)
      const t = (cycle.phase - lag + 2) % 1
      const down = t < duty
      const s = down ? t / duty : (t - duty) / (1 - duty)
      const landing = center + stride / 2
      if (!step.placed || amount === 0) {
        // Starting off: find the foot's place in its step
        step.z = down ? landing - stride * s : lerp(center - stride / 2, landing, smoothstep(s, 0, 1))
        step.liftedFrom = center - stride / 2
        step.placed = true
      } else if (down) {
        // Planted: carried back by the ground, however the speed changes
        step.z = step.down ? step.z - cycle.speed * delta : landing - stride * s
      } else {
        if (step.down) step.liftedFrom = step.z
        step.z = lerp(step.liftedFrom, landing, smoothstep(s, 0, 1))
      }
      step.down = down
      if (down) step.shoved = !leg.front && leg.side === pushSide // keeps its roll through the swing after

      let lift = 0
      /** Positive = heel up, toes down; the walk's trailing hind feet roll far onto their toes */
      const peel = leg.front ? lerp(0.35, 0.45, run) : lerp(step.shoved ? PUSH.peel : 0.85, 0.45, run)
      let pitch: number
      if (down) {
        pitch = peel * smoothstep(s, lerp(leg.front ? 0.7 : 0.5, 0.7, run), 1) // heel peels off last
      } else {
        lift = lerp(leg.front ? 0.05 : 0.03, lerp(0.07, 0.11, trot), run) * Math.sin(Math.PI * s)
        pitch = peel * (1 - smoothstep(s, 0.1, 0.7))
      }
      pitch *= amount
      // Raise the foot as it tips so the toes rest on the floor, not in it
      lift = lift * amount + Math.sin(pitch) * leg.toeReach
      leg.foot.position.set(
        pose.foot.x + leg.side * WALK.spread * (1 - run) * amount,
        pose.foot.y + lift,
        pose.foot.z + step.z * amount,
      )
      leg.foot.rotation.x = pitch

      hip.copy(leg.hip).applyMatrix4(body.matrix)
      ankle.copy(pose.ankleOffset).applyEuler(leg.foot.rotation).add(leg.foot.position)
      leg.mesh.position.copy(hip).add(ankle).multiplyScalar(0.5)
      hip.sub(ankle)
      leg.mesh.scale.y = hip.length() / pose.length
      leg.mesh.quaternion.setFromUnitVectors(UP, hip.normalize())
    })
  }

  return cycle
}
