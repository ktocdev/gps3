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
  { c: { x: 0.165, y: 0.71, z: 0.82 }, r: { x: 0.225, y: 0.215, z: 0.28 }, blend: 0.1 }, // cheeks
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

/**
 * Pinch from the mouth and nose up to the forehead: the face narrows above the
 * round cheeks and in front of the ears, which also brings the eyes closer
 * together. It only squeezes sideways, so the side profile is unaffected.
 * Ranges are where the pinch fades in (sculpt units).
 */
const FACE_PINCH = { amount: 0.27, y: [0.72, 0.9], z: [0.5, 0.84] } as const

const LIMB_PARTS: SculptPart[] = [
  { c: { x: 0.33, y: 0.4, z: -0.5 }, r: { x: 0.2, y: 0.31, z: 0.36 }, blend: 0.14 }, // haunches
  { c: { x: 0.24, y: 0.42, z: 0.42 }, r: { x: 0.16, y: 0.26, z: 0.2 }, blend: 0.12 }, // upper arms
]

// Fine features at the snout tip, blended tightly so they stay crisp
/** Bare skin around the nostrils, as seen from the front. Fur grows right down to it */
export const NOSE_SKIN: Ellipsoid = { c: { x: 0, y: 1.408, z: 2.05 }, r: { x: 0.098, y: 0.044, z: 0.08 } }
/** Rounded nose tip */
const NOSE_PAD: Ellipsoid = { c: { x: 0, y: 1.43, z: 2.12 }, r: { x: 0.12, y: 0.07, z: 0.08 } }
/**
 * Two round, furry upper-lip flaps that meet at the split and run up into the
 * nose: an upside-down heart whose lobes cover the corners of the lower lip
 */
export const LIP_FLAPS: Ellipsoid[] = [
  { c: { x: 0.071, y: 1.262, z: 2.058 }, r: { x: 0.1, y: 0.13, z: 0.115 } },
  { c: { x: -0.071, y: 1.262, z: 2.058 }, r: { x: 0.1, y: 0.13, z: 0.115 } },
]

/** One point of a fine feature laid on the face (x >= 0, mirrored) */
interface Bead {
  x: number
  y: number
  r: number
}
/**
 * Lower lip: the bottom half of a donut. Its bottom is the fullest part and
 * pushes furthest forward (front is how far); the ends tuck in behind the flaps
 */
const LOWER_LIP = { y: 1.162, radiusX: 0.066, radiusY: 0.055, middle: 0.033, ends: 0.018, front: 2.092, tuck: 0.02 }
/**
 * Join the lower lip to the throat: the lip again, further and further back.
 * It barely gets lower, so the lip hangs like a hinge with no chin under it
 */
const LIP_ROOTS = [
  { back: 0.03, down: 0.014, grow: -0.002 },
  { back: 0.065, down: 0.03, grow: -0.004 },
  { back: 0.105, down: 0.046, grow: -0.006 },
]
/** Closed mouth: a thin line between the flaps and the lower lip, with a cavity folded shut behind it */
const MOUTH_LINE = { halfWidth: 0.044, gap: 0.006, depth: 0.17 }
/** The mouth's walls run along rays from the body center (or the mesh couldn't line them), measured at this depth */
const MOUTH_FACE_Z = 2.075
/** Open mouth: how far the lower lip drops, how wide the drop reaches, and how far down the chin it fades out. The cavity narrows like a funnel, by taper per unit of depth */
export const MOUTH_OPEN = { drop: 0.054, reach: [0.045, 0.12], chin: 0.2, taper: 0.32 } as const
/** Split from the nostrils' lower ends down to the mouth, never above them */
const SPLIT: Bead[] = [
  { x: 0, y: 1.378, r: 0.005 },
  { x: 0, y: 1.34, r: 0.008 },
  { x: 0, y: 1.26, r: 0.009 },
  { x: 0, y: 1.175, r: 0.011 },
]
/** Nostril slits, rising outward from just above the split's top */
const NOSTRIL: Bead[] = [
  { x: 0.032, y: 1.396, r: 0.008 },
  { x: 0.06, y: 1.407, r: 0.014 },
  { x: 0.09, y: 1.436, r: 0.008 },
]
const NOSTRIL_DEPTH = 0.03

const LIP_BLEND = 0.05
const BELLY_HEIGHT = 0.13

/** Where light fades out inside the mouth: the cavity's outline at MOUTH_FACE_Z, and the depths the shadow starts and is complete */
export const MOUTH_SHADOW = { faceZ: MOUTH_FACE_Z, halfWidth: 0.05, bottom: 1.122, top: 1.18, from: 2.06, to: 2.01 }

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

/** Width of the face at a height and depth, 1 = not pinched */
function faceWidth(y: number, z: number): number {
  const { smoothstep } = THREE.MathUtils
  return 1 - FACE_PINCH.amount *
    smoothstep(y, FACE_PINCH.y[0], FACE_PINCH.y[1]) *
    smoothstep(z, FACE_PINCH.z[0], FACE_PINCH.z[1])
}

/** Torso, head and upper limbs in sculpt units (sculptX >= 0) */
function sculptSdf(sculptX: number, y: number, z: number): number {
  const x = sculptX / faceWidth(y, z)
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

/** The body before the lips, split and nostrils are added */
function muzzleSdf(x: number, y: number, z: number): number {
  let d = sculptSdf(Math.abs(x) / SCULPT_SCALE, y / SCULPT_SCALE, z / SCULPT_SCALE) * SCULPT_SCALE
  d = smin(d, sdEllipsoid(x, y, z, NOSE_PAD), LIP_BLEND)
  // Blended tightly to each other so both flaps stay round
  const flaps = smin(sdEllipsoid(x, y, z, LIP_FLAPS[0]!), sdEllipsoid(x, y, z, LIP_FLAPS[1]!), 0.012)
  return smin(d, flaps, 0.035)
}

/** Depth of the face's surface at a point seen from the front */
function faceDepth(x: number, y: number): number {
  let inside = 1.6
  let outside = 2.4
  for (let i = 0; i < 20; i++) {
    const mid = (inside + outside) * 0.5
    if (muzzleSdf(x, y, mid) < 0) inside = mid
    else outside = mid
  }
  return inside
}

type BeadPath = { p: Vec3, r: number }[]
/** Beads placed on the face */
function layOnFace(beads: Bead[]): BeadPath {
  return beads.map(({ x, y, r }) => ({ p: { x, y, z: faceDepth(x, y) }, r }))
}

function lowerLipPath(): BeadPath {
  return [0, 1, 2, 3, 4, 5, 6].map(i => {
    const angle = (i / 6) * Math.PI / 2
    const r = THREE.MathUtils.lerp(LOWER_LIP.middle, LOWER_LIP.ends, (i / 6) ** 2)
    return {
      p: {
        x: LOWER_LIP.radiusX * Math.sin(angle),
        y: LOWER_LIP.y - LOWER_LIP.radiusY * Math.cos(angle),
        z: LOWER_LIP.front - r - LOWER_LIP.tuck * (i / 6) ** 2,
      },
      r,
    }
  })
}

function lipRootPaths(lip: BeadPath): BeadPath[] {
  return LIP_ROOTS.map(({ back, down, grow }) => lip.map(({ p, r }) => ({
    p: { x: p.x, y: p.y - down, z: p.z - back },
    r: r + grow,
  })))
}

interface MuzzleParts {
  lowerLip: BeadPath
  lipRoots: BeadPath[]
  split: BeadPath
  nostril: BeadPath
  mouthBack: number
}
let cachedParts: MuzzleParts | null = null
/** Lips, split and nostrils laid onto the face, worked out once */
function muzzleParts(): MuzzleParts {
  cachedParts ??= {
    lowerLip: lowerLipPath(),
    lipRoots: lipRootPaths(lowerLipPath()),
    split: layOnFace(SPLIT),
    nostril: layOnFace(NOSTRIL),
    mouthBack: faceDepth(MOUTH_LINE.halfWidth, LOWER_LIP.y) - MOUTH_LINE.depth,
  }
  return cachedParts
}

/** Tips of the lower front teeth: rooted right behind the lower lip and leaning out over it, nearly filling the open mouth */
export function lowerTeethTip(): Vec3 {
  const { lower } = mouthEdges(0)
  return { x: 0, y: lower + 0.052, z: MOUTH_FACE_Z + 0.013 }
}

/** Points along the left nostril slit, level with the face's surface */
export function nostrilPath(): Vec3[] {
  return muzzleParts().nostril.map(bead => bead.p)
}

function sdPath(x: number, y: number, z: number, path: BeadPath): number {
  let d = Infinity
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1]!
    const b = path[i]!
    d = Math.min(d, sdCapsule(Math.abs(x), y, z, a.p, b.p, a.r, b.r))
  }
  return d
}

/** Lower edge of the flaps, seen from the front */
function flapEdge(x: number): number {
  const { c, r } = LIP_FLAPS[0]!
  return c.y - r.y * Math.sqrt(Math.max(0, 1 - ((Math.abs(x) - c.x) / r.x) ** 2))
}

/** Top and bottom of the closed mouth line */
function mouthEdges(x: number): { upper: number, lower: number } {
  const across = Math.min(Math.abs(x) / LOWER_LIP.radiusX, 1)
  const lipTop = LOWER_LIP.y - LOWER_LIP.radiusY * Math.sqrt(1 - across * across) + LOWER_LIP.middle
  const upper = flapEdge(x) + 0.003
  return { upper, lower: Math.min(lipTop, upper - MOUTH_LINE.gap) }
}

/** Scale that slides a point along its ray from the body center to the mouth's face */
function toMouthFace(z: number): number {
  return (MOUTH_FACE_Z - BODY_CENTER.z) / (z - BODY_CENTER.z)
}

function sdMouthLine(x: number, y: number, z: number): number {
  const scale = toMouthFace(z)
  const across = x * scale
  const up = BODY_CENTER.y + (y - BODY_CENTER.y) * scale
  const { upper, lower } = mouthEdges(across)
  return Math.max(up - upper, lower - up, Math.abs(across) - MOUTH_LINE.halfWidth, muzzleParts().mouthBack - z) * 0.8
}

/**
 * Height a point of the open-mouthed body returns to when the mouth closes:
 * the lower lip and chin rise, and the open cavity folds into the mouth line.
 */
function closedHeight(x: number, y: number, z: number): number {
  if (z < 1.5 || y < 0.7 || y > 1.3) return y
  const { smoothstep } = THREE.MathUtils
  const scale = toMouthFace(z)
  const across = Math.abs(x * scale)
  const drop = MOUTH_OPEN.drop * (1 - smoothstep(across, ...MOUTH_OPEN.reach)) * smoothstep(z, 1.5, 1.85)
  if (drop <= 0) return y
  const up = BODY_CENTER.y + (y - BODY_CENTER.y) * scale
  const { upper, lower } = mouthEdges(across)
  if (up >= upper) return y
  const lipTop = lower - drop
  const closed = up > lipTop
    ? lower + (up - lipTop) * (upper - lower) / (upper - lipTop)
    : up + drop * (1 - smoothstep(lipTop - up, 0, MOUTH_OPEN.chin))
  return BODY_CENTER.y + (closed - BODY_CENTER.y) / scale
}

/** The body with its mouth open */
function openBodySdf(x: number, y: number, z: number): number {
  const d = bodySdf(x, closedHeight(x, y, z), z)
  if (d < 0 || z < 1.7 || z > MOUTH_FACE_Z) return d
  // Outside the skin behind the lips means inside the cavity: fill in its walls
  const scale = toMouthFace(z)
  const across = Math.abs(x * scale)
  const up = BODY_CENTER.y + (y - BODY_CENTER.y) * scale
  const { upper, lower } = mouthEdges(across)
  const toWall = Math.min(upper - up, up - (lower - MOUTH_OPEN.drop), MOUTH_LINE.halfWidth - across)
  return toWall > 0 ? Math.min(d, toWall - MOUTH_OPEN.taper * (MOUTH_FACE_Z - z)) : d
}

export interface MuzzleDistances {
  lowerLip: number
  mouth: number
  split: number
  nostril: number
}

/** Distances to the fine parts of the muzzle, for carving and painting them */
export function muzzleDistances(x: number, y: number, z: number): MuzzleDistances {
  const { lowerLip, split, nostril } = muzzleParts()
  return {
    lowerLip: sdPath(x, y, z, lowerLip),
    mouth: sdMouthLine(x, y, z),
    split: sdPath(x, y, z, split),
    // Repeated inward, so the slits are deeper than they are wide
    nostril: Math.min(
      sdPath(x, y, z, nostril),
      sdPath(x, y, z + NOSTRIL_DEPTH * 0.33, nostril),
      sdPath(x, y, z + NOSTRIL_DEPTH * 0.67, nostril),
      sdPath(x, y, z + NOSTRIL_DEPTH, nostril),
    ),
  }
}

/** Signed distance from a point to the guinea pig body surface (mouth closed) */
export function bodySdf(x: number, y: number, z: number): number {
  let d = muzzleSdf(x, y, z)
  if (z > 1.7 && y > 0.9 && y < 1.6 && Math.abs(x) < 0.3) {
    const part = muzzleDistances(x, y, z)
    for (const root of muzzleParts().lipRoots) d = smin(d, sdPath(x, y, z, root), 0.012)
    d = smin(d, part.lowerLip, 0.016)
    d = smax(d, -part.split, 0.012)
    d = smax(d, -part.mouth, 0.006)
    d = smax(d, -part.nostril, 0.01)
  }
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
export function rayToSurface(origin: Vec3, dir: Vec3, target = new THREE.Vector3(), sdf = bodySdf): THREE.Vector3 {
  const len = Math.hypot(dir.x, dir.y, dir.z)
  const dx = dir.x / len
  const dy = dir.y / len
  const dz = dir.z / len
  const step = 0.02
  let inside = 0
  let outside = step
  while (outside < 4 && sdf(origin.x + dx * outside, origin.y + dy * outside, origin.z + dz * outside) < 0) {
    inside = outside
    outside += step
  }
  for (let i = 0; i < 12; i++) {
    const mid = (inside + outside) * 0.5
    if (sdf(origin.x + dx * mid, origin.y + dy * mid, origin.z + dz * mid) < 0) inside = mid
    else outside = mid
  }
  const t = (inside + outside) * 0.5
  return target.set(origin.x + dx * t, origin.y + dy * t, origin.z + dz * t)
}

const X_AXIS = new THREE.Vector3(1, 0, 0)
/** Upward angle from the body center to the middle of the muzzle */
const MUZZLE_TILT = Math.atan2(1.28 - BODY_CENTER.y, 2.13 - BODY_CENTER.z)

let cachedGeometry: THREE.BufferGeometry | null = null

/**
 * Build (once) the shrink-wrapped body geometry. Callers get a clone so they
 * can add their own per-coat vertex colors.
 *
 * It is wrapped around the open-mouthed body, so the mouth cavity gets its own
 * vertices, then stored with the mouth closed. The "mouthDrop" attribute is how
 * far each vertex moves down again as the mouth opens.
 */
export function createBodyGeometry(): THREE.BufferGeometry {
  if (!cachedGeometry) {
    // Poles at the nose and tail so no pinching on the back or belly
    const geometry = new THREE.SphereGeometry(1, 160, 176)
    geometry.rotateX(Math.PI / 2)

    const pos = geometry.attributes.position as THREE.BufferAttribute
    const normals = geometry.attributes.normal as THREE.BufferAttribute
    const point = new THREE.Vector3()
    const normal = new THREE.Vector3()

    const dir = new THREE.Vector3()
    const mouthDrop = new Float32Array(pos.count)
    for (let i = 0; i < pos.count; i++) {
      // Pack rings (5x density) around a pole aimed at the split, between the
      // lips and the nostrils, loosening them toward the tail
      dir.fromBufferAttribute(pos, i)
      const theta = Math.acos(THREE.MathUtils.clamp(dir.z, -1, 1))
      const warped = theta * (0.2 + 0.8 * (theta / Math.PI) ** 2)
      const ring = Math.hypot(dir.x, dir.y)
      const scale = ring > 1e-6 ? Math.sin(warped) / ring : 0
      dir.set(dir.x * scale, dir.y * scale, Math.cos(warped)).applyAxisAngle(X_AXIS, -MUZZLE_TILT)
      rayToSurface(BODY_CENTER, dir, point, openBodySdf)
      const closed = closedHeight(point.x, point.y, point.z)
      mouthDrop[i] = point.y - closed
      point.y = closed
      bodyNormal(point.x, point.y, point.z, normal)
      pos.setXYZ(i, point.x, point.y, point.z)
      normals.setXYZ(i, normal.x, normal.y, normal.z)
    }

    geometry.setAttribute('mouthDrop', new THREE.BufferAttribute(mouthDrop, 1))
    geometry.computeBoundingBox()
    geometry.computeBoundingSphere()
    cachedGeometry = geometry
  }
  return cachedGeometry.clone()
}
