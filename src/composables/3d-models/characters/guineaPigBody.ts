import * as THREE from 'three'

/**
 * Guinea pig body as one continuous mesh.
 *
 * The shape is a signed distance field (SDF): a smooth blend of ellipsoids
 * (torso, rump, shoulders; then head, cheeks, chin and snout) with a flattened belly. A dense
 * sphere is "shrink-wrapped" onto that field by casting a ray from an interior
 * point through every vertex, which keeps clean sphere topology (good for
 * shell fur) and gives seamless normals straight from the SDF gradient.
 *
 * Model space: +Z is forward (nose), +Y up, feet rest on y = 0.
 */

type Vec3 = { x: number; y: number; z: number }

export interface Ellipsoid {
  c: Vec3
  r: Vec3
}

// Large body volumes, blended with a wide radius for a soft, plush loaf.
// Proportions follow the reference sculpts: long body, round rump, back line
// rising toward a big head with almost no visible neck, belly just above
// short legs.
const BODY_PARTS: Ellipsoid[] = [
  { c: { x: 0, y: 0.88, z: -0.1 }, r: { x: 0.96, y: 0.82, z: 1.3 } }, // torso
  { c: { x: 0, y: 0.78, z: -0.85 }, r: { x: 1.06, y: 0.76, z: 0.86 } }, // heavy, low rump (back line slopes down to it)
  { c: { x: 0, y: 1.12, z: 0.45 }, r: { x: 0.88, y: 0.9, z: 0.95 } }, // shoulders rising toward the head
]

// Head volumes. Following the statue reference, the face is one big round
// disc: full, low cheeks sweep forward from under the eyes and end in the
// upper-lip flaps, a round chin sits under the mouth, and the bottom of the
// jaw rests on the chest with a soft crease.
const HEAD_PARTS: Ellipsoid[] = [
  { c: { x: 0, y: 1.38, z: 1.08 }, r: { x: 0.8, y: 0.72, z: 0.72 } }, // head dome (crown)
  { c: { x: 0.42, y: 1.0, z: 1.35 }, r: { x: 0.46, y: 0.48, z: 0.55 } }, // cheek L
  { c: { x: -0.42, y: 1.0, z: 1.35 }, r: { x: 0.46, y: 0.48, z: 0.55 } }, // cheek R
  { c: { x: 0.22, y: 0.96, z: 1.8 }, r: { x: 0.28, y: 0.3, z: 0.38 } }, // front cheek L, runs into the lip flap
  { c: { x: -0.22, y: 0.96, z: 1.8 }, r: { x: 0.28, y: 0.3, z: 0.38 } }, // front cheek R
  { c: { x: 0, y: 0.84, z: 1.82 }, r: { x: 0.3, y: 0.22, z: 0.3 } }, // round chin under the mouth
]

/**
 * The face block: a long rounded box, tipped nose-down. Its flat sides carry
 * the eyes (set wide for an all-round prey view), its broad top is the nose
 * bridge sloping gently down from the crown, the nose sits on its rounded
 * front-top edge, and its front face slants back to the mouth and chin.
 */
const FACE_BOX = {
  c: { x: 0, y: 1.3, z: 1.55 },
  halfSize: { x: 0.32, y: 0.22, z: 0.5 },
  radius: 0.22,
  pitch: 0.42, // radians, nose down
}

// Fine features at the snout tip, blended tightly so they stay crisp
/** Rounded nose pad at the very tip */
export const NOSE_PAD: Ellipsoid = { c: { x: 0, y: 1.3, z: 2.3 }, r: { x: 0.11, y: 0.08, z: 0.08 } }
/** Two puffy upper-lip flaps under the nose that part at the center */
export const LIP_FLAPS: Ellipsoid[] = [
  { c: { x: 0.075, y: 1.13, z: 2.23 }, r: { x: 0.105, y: 0.095, z: 0.1 } },
  { c: { x: -0.075, y: 1.13, z: 2.23 }, r: { x: 0.105, y: 0.095, z: 0.1 } },
]
/** Small lower lip tucked under the flaps */
export const LOWER_LIP: Ellipsoid = { c: { x: 0, y: 1.0, z: 2.1 }, r: { x: 0.085, y: 0.05, z: 0.08 } }
/** Mouth opening between the flaps and the lower lip */
export const MOUTH: Ellipsoid = { c: { x: 0, y: 1.04, z: 2.19 }, r: { x: 0.05, y: 0.016, z: 0.05 } }

// Split from under the nose pad down between the lip flaps
export const PHILTRUM = {
  a: { x: 0, y: 1.25, z: 2.33 },
  b: { x: 0, y: 1.05, z: 2.25 },
  r: 0.016,
}

const BODY_BLEND = 0.45
const HEAD_BLEND = 0.24
/** Head onto body: tighter than the body blend so a crease forms under the jaw */
const NECK_BLEND = 0.2
const LIP_BLEND = 0.05
const BELLY_HEIGHT = 0.13

/** Interior point all surface rays start from (body must be star-shaped around it) */
export const BODY_CENTER: Vec3 = { x: 0, y: 0.95, z: 0.25 }
/** Head center (used to place eyes, ears and nose on the surface) */
export const HEAD_CENTER: Vec3 = { x: 0, y: 1.36, z: 1.3 }
/** Neck pivot the head turns around */
export const NECK_PIVOT: Vec3 = { x: 0, y: 1.1, z: 0.7 }

export function sdEllipsoid(px: number, py: number, pz: number, e: Ellipsoid): number {
  const qx = (px - e.c.x) / e.r.x
  const qy = (py - e.c.y) / e.r.y
  const qz = (pz - e.c.z) / e.r.z
  const k0 = Math.sqrt(qx * qx + qy * qy + qz * qz)
  const k1 = Math.sqrt(
    (qx / e.r.x) ** 2 + (qy / e.r.y) ** 2 + (qz / e.r.z) ** 2
  )
  return k1 === 0 ? -Math.min(e.r.x, e.r.y, e.r.z) : (k0 * (k0 - 1)) / k1
}

function sdCapsule(px: number, py: number, pz: number, a: Vec3, b: Vec3, r: number): number {
  const pax = px - a.x, pay = py - a.y, paz = pz - a.z
  const bax = b.x - a.x, bay = b.y - a.y, baz = b.z - a.z
  const h = Math.min(Math.max((pax * bax + pay * bay + paz * baz) / (bax * bax + bay * bay + baz * baz), 0), 1)
  return Math.hypot(pax - bax * h, pay - bay * h, paz - baz * h) - r
}

/** Rounded box, rotated about X by pitch (positive tips +Z downward) */
function sdPitchedRoundBox(px: number, py: number, pz: number, box: typeof FACE_BOX): number {
  const dx = px - box.c.x
  const dy = py - box.c.y
  const dz = pz - box.c.z
  const cos = Math.cos(box.pitch)
  const sin = Math.sin(box.pitch)
  // Inverse rotation into the box frame
  const ly = dy * cos + dz * sin
  const lz = -dy * sin + dz * cos
  const qx = Math.abs(dx) - box.halfSize.x
  const qy = Math.abs(ly) - box.halfSize.y
  const qz = Math.abs(lz) - box.halfSize.z
  const outside = Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0))
  return outside + Math.min(Math.max(qx, qy, qz), 0) - box.radius
}

function smin(a: number, b: number, k: number): number {
  const h = Math.max(k - Math.abs(a - b), 0) / k
  return Math.min(a, b) - h * h * k * 0.25
}

function smax(a: number, b: number, k: number): number {
  return -smin(-a, -b, k)
}

/** Signed distance from a point to the guinea pig body surface */
export function bodySdf(x: number, y: number, z: number): number {
  let d = sdEllipsoid(x, y, z, BODY_PARTS[0]!)
  for (let i = 1; i < BODY_PARTS.length; i++) {
    d = smin(d, sdEllipsoid(x, y, z, BODY_PARTS[i]!), BODY_BLEND)
  }
  let head = sdEllipsoid(x, y, z, HEAD_PARTS[0]!)
  for (let i = 1; i < HEAD_PARTS.length; i++) {
    head = smin(head, sdEllipsoid(x, y, z, HEAD_PARTS[i]!), HEAD_BLEND)
  }
  head = smin(head, sdPitchedRoundBox(x, y, z, FACE_BOX), HEAD_BLEND)
  d = smin(d, head, NECK_BLEND)
  d = smin(d, sdEllipsoid(x, y, z, NOSE_PAD), LIP_BLEND)
  for (const part of LIP_FLAPS) {
    d = smin(d, sdEllipsoid(x, y, z, part), LIP_BLEND)
  }
  d = smin(d, sdEllipsoid(x, y, z, LOWER_LIP), LIP_BLEND)
  // Carve the split between the flaps and the little mouth opening
  d = smax(d, -sdCapsule(x, y, z, PHILTRUM.a, PHILTRUM.b, PHILTRUM.r), 0.025)
  d = smax(d, -sdEllipsoid(x, y, z, MOUTH), 0.02)
  // Flat, slightly rounded belly resting just above the legs
  return smax(d, BELLY_HEIGHT - y, 0.2)
}

/** Outward surface normal from the SDF gradient */
export function bodyNormal(x: number, y: number, z: number, target = new THREE.Vector3()): THREE.Vector3 {
  const e = 0.002
  return target.set(
    bodySdf(x + e, y, z) - bodySdf(x - e, y, z),
    bodySdf(x, y + e, z) - bodySdf(x, y - e, z),
    bodySdf(x, y, z + e) - bodySdf(x, y, z - e),
  ).normalize()
}

/**
 * Walk from an interior origin along dir and return the first surface hit.
 */
export function rayToSurface(origin: Vec3, dir: Vec3, target = new THREE.Vector3()): THREE.Vector3 {
  const len = Math.hypot(dir.x, dir.y, dir.z)
  const dx = dir.x / len
  const dy = dir.y / len
  const dz = dir.z / len
  const step = 0.02
  let inside = 0
  let outside = step
  while (outside < 4 && bodySdf(origin.x + dx * outside, origin.y + dy * outside, origin.z + dz * outside) < 0) {
    inside = outside
    outside += step
  }
  for (let i = 0; i < 12; i++) {
    const mid = (inside + outside) * 0.5
    if (bodySdf(origin.x + dx * mid, origin.y + dy * mid, origin.z + dz * mid) < 0) inside = mid
    else outside = mid
  }
  const t = (inside + outside) * 0.5
  return target.set(origin.x + dx * t, origin.y + dy * t, origin.z + dz * t)
}

let cachedGeometry: THREE.BufferGeometry | null = null

/**
 * Build (once) the shrink-wrapped body geometry. Callers get a clone so they
 * can add their own per-coat vertex colors.
 */
export function createBodyGeometry(): THREE.BufferGeometry {
  if (!cachedGeometry) {
    // Poles along Z (nose/tail) so no pinching on the back or belly
    const geometry = new THREE.SphereGeometry(1, 160, 128)
    geometry.rotateX(Math.PI / 2)

    const pos = geometry.attributes.position as THREE.BufferAttribute
    const normals = geometry.attributes.normal as THREE.BufferAttribute
    const point = new THREE.Vector3()
    const normal = new THREE.Vector3()

    const dir = new THREE.Vector3()
    for (let i = 0; i < pos.count; i++) {
      // Pack rings toward the nose pole (about 2x density) where the face
      // details live, loosening them toward the tail
      dir.fromBufferAttribute(pos, i)
      const theta = Math.acos(THREE.MathUtils.clamp(dir.z, -1, 1))
      const warped = theta * (0.5 + 0.5 * theta / Math.PI)
      const ring = Math.hypot(dir.x, dir.y)
      const scale = ring > 1e-6 ? Math.sin(warped) / ring : 0
      dir.set(dir.x * scale, dir.y * scale, Math.cos(warped))
      rayToSurface(BODY_CENTER, dir, point)
      bodyNormal(point.x, point.y, point.z, normal)
      pos.setXYZ(i, point.x, point.y, point.z)
      normals.setXYZ(i, normal.x, normal.y, normal.z)
    }

    geometry.computeBoundingBox()
    geometry.computeBoundingSphere()
    cachedGeometry = geometry
  }
  return cachedGeometry.clone()
}
