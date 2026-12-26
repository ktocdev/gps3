import * as THREE from 'three'

/**
 * Guinea pig body as one continuous mesh.
 *
 * The shape is a signed distance field (SDF): a smooth blend of ellipsoids
 * (torso, head, then upper limbs) with a flat face slant and belly. A dense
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

// Body and head volumes, traced from the reference sculpt (guineaPigSculpt.ts).
// They are written in the sculpt's own units and scaled up as a whole.
// Only the left side (+X) is listed: the shape is mirrored.
const SCULPT_SCALE = 1.7

interface SculptPart extends Ellipsoid {
  /** How softly the part melts into the ones before it */
  blend: number
  /** Rotation about X in radians, nose down */
  pitch?: number
}

const TORSO_PARTS: SculptPart[] = [
  { c: { x: 0, y: 0.63, z: -0.48 }, r: { x: 0.52, y: 0.5, z: 0.62 }, blend: 0 }, // rump
  { c: { x: 0, y: 0.6, z: 0.08 }, r: { x: 0.47, y: 0.47, z: 0.62 }, blend: 0.25 }, // barrel
  { c: { x: 0, y: 0.7, z: 0.42 }, r: { x: 0.4, y: 0.43, z: 0.4 }, blend: 0.22 }, // shoulders
]

const HEAD_PARTS: SculptPart[] = [
  { c: { x: 0, y: 0.88, z: 0.72 }, r: { x: 0.325, y: 0.325, z: 0.41 }, blend: 0.16, pitch: 0.22 }, // skull
  { c: { x: 0.15, y: 0.73, z: 0.8 }, r: { x: 0.21, y: 0.23, z: 0.28 }, blend: 0.12 }, // cheeks
  { c: { x: 0, y: 0.88, z: 0.98 }, r: { x: 0.17, y: 0.19, z: 0.27 }, blend: 0.14, pitch: 0.45 }, // nose bridge
  { c: { x: 0.055, y: 0.745, z: 1.09 }, r: { x: 0.135, y: 0.13, z: 0.15 }, blend: 0.09 }, // upper lips
  { c: { x: 0, y: 0.655, z: 0.98 }, r: { x: 0.12, y: 0.08, z: 0.14 }, blend: 0.07 }, // chin, tucked up
]

/** Tapered snout ending in the nose */
const SNOUT = {
  a: { x: 0, y: 0.9, z: 0.96 },
  b: { x: 0, y: 0.862, z: 1.206 },
  ra: 0.17,
  rb: 0.09,
  blend: 0.06,
}

/**
 * Straight slant from forehead to nose: everything above this plane is
 * sliced off. The curve keeps the bridge rounded from side to side.
 */
const FACE_SLANT = { y: 1.19, z: 0.94, ny: 0.765, nz: 0.643, curve: 0.9, blend: 0.035 }

const LIMB_PARTS: SculptPart[] = [
  { c: { x: 0.33, y: 0.4, z: -0.5 }, r: { x: 0.2, y: 0.31, z: 0.36 }, blend: 0.14 }, // haunches
  { c: { x: 0.24, y: 0.42, z: 0.42 }, r: { x: 0.16, y: 0.26, z: 0.2 }, blend: 0.12 }, // upper arms
]

// Fine features at the snout tip, blended tightly so they stay crisp
/** Rounded nose pad at the very tip */
export const NOSE_PAD: Ellipsoid = { c: { x: 0, y: 1.46, z: 2.12 }, r: { x: 0.115, y: 0.085, z: 0.085 } }
/** Two puffy upper-lip flaps under the nose that part at the center */
export const LIP_FLAPS: Ellipsoid[] = [
  { c: { x: 0.075, y: 1.275, z: 2.04 }, r: { x: 0.105, y: 0.1, z: 0.085 } },
  { c: { x: -0.075, y: 1.275, z: 2.04 }, r: { x: 0.105, y: 0.1, z: 0.085 } },
]
/** Small lower lip tucked under the flaps */
export const LOWER_LIP: Ellipsoid = { c: { x: 0, y: 1.125, z: 1.95 }, r: { x: 0.085, y: 0.05, z: 0.08 } }
/** Mouth opening between the flaps and the lower lip */
export const MOUTH: Ellipsoid = { c: { x: 0, y: 1.17, z: 2.03 }, r: { x: 0.05, y: 0.016, z: 0.05 } }

// Split from under the nose pad down between the lip flaps
export const PHILTRUM = {
  a: { x: 0, y: 1.4, z: 2.17 },
  b: { x: 0, y: 1.19, z: 2.1 },
  r: 0.016,
}

const LIP_BLEND = 0.05
const BELLY_HEIGHT = 0.13

/** Interior point all surface rays start from (body must be star-shaped around it) */
export const BODY_CENTER: Vec3 = { x: 0, y: 0.95, z: 0.25 }
/** Head center (used to place eyes, ears and nose on the surface) */
export const HEAD_CENTER: Vec3 = { x: 0, y: 1.53, z: 1.41 }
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

function sdCapsule(px: number, py: number, pz: number, a: Vec3, b: Vec3, ra: number, rb = ra): number {
  const pax = px - a.x, pay = py - a.y, paz = pz - a.z
  const bax = b.x - a.x, bay = b.y - a.y, baz = b.z - a.z
  const h = Math.min(Math.max((pax * bax + pay * bay + paz * baz) / (bax * bax + bay * bay + baz * baz), 0), 1)
  return Math.hypot(pax - bax * h, pay - bay * h, paz - baz * h) - (ra + (rb - ra) * h)
}

/** Ellipsoid of the sculpt, tipped nose-down by its pitch */
function sdPart(x: number, y: number, z: number, part: SculptPart): number {
  if (!part.pitch) return sdEllipsoid(x, y, z, part)
  const cos = Math.cos(part.pitch)
  const sin = Math.sin(part.pitch)
  const dy = y - part.c.y
  const dz = z - part.c.z
  return sdEllipsoid(x, part.c.y + dy * cos - dz * sin, part.c.z + dy * sin + dz * cos, part)
}

function smin(a: number, b: number, k: number): number {
  const h = Math.max(k - Math.abs(a - b), 0) / k
  return Math.min(a, b) - h * h * k * 0.25
}

function smax(a: number, b: number, k: number): number {
  return -smin(-a, -b, k)
}

/** Torso, head and upper limbs in sculpt units (x >= 0) */
function sculptSdf(x: number, y: number, z: number): number {
  let d = sdPart(x, y, z, TORSO_PARTS[0]!)
  for (let i = 1; i < TORSO_PARTS.length; i++) {
    d = smin(d, sdPart(x, y, z, TORSO_PARTS[i]!), TORSO_PARTS[i]!.blend)
  }
  for (const part of HEAD_PARTS) d = smin(d, sdPart(x, y, z, part), part.blend)
  d = smin(d, sdCapsule(x, y, z, SNOUT.a, SNOUT.b, SNOUT.ra, SNOUT.rb), SNOUT.blend)
  const slant = (y - FACE_SLANT.y) * FACE_SLANT.ny + (z - FACE_SLANT.z) * FACE_SLANT.nz + FACE_SLANT.curve * x * x
  d = smax(d, slant, FACE_SLANT.blend)
  for (const part of LIMB_PARTS) d = smin(d, sdPart(x, y, z, part), part.blend)
  return d
}

/** Signed distance from a point to the guinea pig body surface */
export function bodySdf(x: number, y: number, z: number): number {
  let d = sculptSdf(Math.abs(x) / SCULPT_SCALE, y / SCULPT_SCALE, z / SCULPT_SCALE) * SCULPT_SCALE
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
