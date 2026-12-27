import * as THREE from 'three'

/**
 * Walk cycle for the v2 guinea pig.
 *
 * Driven by ground speed, not by time: a foot on the floor slides back under
 * the body exactly as fast as the body moves forward, so feet stay planted.
 * Slow walks place one foot after another (hind, front on the same side,
 * other hind, other front); faster speeds blend into a trot, where diagonal
 * feet land together.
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

/** Ground speed (model units per second) at which the gait is a full trot */
const TROT_SPEED = 4
const ACCELERATION = 8
const UP = new THREE.Vector3(0, 1, 0)
const { lerp, clamp, smoothstep } = THREE.MathUtils

export function createWalkCycle(legs: WalkLeg[], body: THREE.Object3D) {
  const rest = legs.map(leg => ({
    foot: leg.foot.position.clone(),
    // In the foot's own frame, so it tips and splays with the foot
    ankleOffset: leg.ankle.clone().sub(leg.foot.position).applyAxisAngle(UP, -leg.foot.rotation.y),
    length: leg.hip.distanceTo(leg.ankle),
  }))
  const hip = new THREE.Vector3()
  const ankle = new THREE.Vector3()
  const cycle = {
    /** Current ground speed, eased toward the requested one */
    speed: 0,
    /** 0 standing, 1 walking */
    amount: 0,
    phase: 0,
    update,
  }

  function update(delta: number, targetSpeed: number) {
    const target = Math.max(0, targetSpeed)
    cycle.speed += clamp(target - cycle.speed, -ACCELERATION * delta, ACCELERATION * delta)
    cycle.amount += ((target > 0 ? 1 : 0) - cycle.amount) * (1 - Math.exp(-delta * 10))
    if (target === 0 && cycle.amount < 0.001) cycle.amount = 0

    const trot = smoothstep(cycle.speed, 0.8, TROT_SPEED)
    /** Ground covered by the body while one foot is down */
    const stride = lerp(0.28, 0.46, trot)
    /** Share of the cycle each foot spends on the floor */
    const duty = lerp(0.64, 0.5, trot)
    cycle.phase = (cycle.phase + (cycle.speed * duty / stride) * delta) % 1

    // Body: a small bounce per diagonal step, a waddle side to side per cycle
    const angle = cycle.phase * Math.PI * 2
    body.position.y = cycle.amount * lerp(0.01, 0.03, trot) * Math.sin(angle * 2)
    body.rotation.z = cycle.amount * lerp(0.022, 0.012, trot) * Math.sin(angle)
    body.rotation.y = cycle.amount * 0.025 * Math.cos(angle)
    body.updateMatrix()

    legs.forEach((leg, index) => {
      const pose = rest[index]!
      const lag = (leg.front ? lerp(0.25, 0.5, trot) : 0) + (leg.side > 0 ? 0 : 0.5)
      const t = (cycle.phase - lag + 2) % 1
      let z: number
      let lift = 0
      let pitch: number // positive = heel up, toes down
      if (t < duty) {
        const s = t / duty
        z = stride * (0.5 - s)
        pitch = 0.45 * smoothstep(s, 0.7, 1) // heel peels off last
      } else {
        const s = (t - duty) / (1 - duty)
        z = stride * (smoothstep(s, 0, 1) - 0.5)
        lift = lerp(0.07, 0.11, trot) * Math.sin(Math.PI * s)
        pitch = 0.45 * (1 - smoothstep(s, 0.1, 0.7))
      }
      pitch *= cycle.amount
      // Raise the foot as it tips so the toes rest on the floor, not in it
      lift = lift * cycle.amount + Math.sin(pitch) * leg.toeReach
      leg.foot.position.set(pose.foot.x, pose.foot.y + lift, pose.foot.z + z * cycle.amount)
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
