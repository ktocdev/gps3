import * as THREE from 'three'

/**
 * Coat definitions for the v2 guinea pig.
 *
 * A coat has two layers of variation:
 * - Regional markings (patches, blaze, points) painted into vertex colors
 *   from a pattern function over model-space position
 * - Per-strand variation in the fur shader (ticked tips for agouti, mixed
 *   white hairs for roan, mixed dark hairs for brindle)
 *
 * Pattern names match the furPattern values used by the pet store.
 */

export type CoatPattern =
  | 'self'
  | 'agouti'
  | 'dutch'
  | 'brindle'
  | 'roan'
  | 'himalayan'
  | 'tricolor'
  | 'tortoiseshell'
  | 'dalmatian'
  | 'collared'

export interface CoatSpec {
  pattern: CoatPattern
  /** Main fur color */
  base: number
  /** Second marking color (patches, points, mixed strands) */
  secondary: number
  /** Third color (tricolor patches) */
  tertiary: number
  ear: number
  skin: number
  /** Lip color, a pinker skin color if not set */
  lips?: number
  /** Color of the lower lip's left end, when it differs from the rest */
  lipPatch?: number
  eye: number
  /** Inner ear skin (default: mostly the skin color) */
  earInner?: number
  /** Fur color along the ear's lower edge */
  earFringe?: number
  /** Back feet, when they differ from the front */
  hindSkin?: number
  /** Whisker colors, left and right */
  whiskers?: [number, number]
  /** Fur length in world units */
  furLength: number
  /** How much strands droop/flow backward (0 = upright, plush) */
  furDroop: number
  /** Seed so patches differ between individuals */
  seed: number
}

export interface StrandSettings {
  /** Lighten strand tips toward white (soft sheen on any color) */
  sheen: number
  /** Tint strand tips toward tipColor (agouti ticking) */
  tipColor: THREE.Color
  tipStrength: number
  /** Fraction of strands drawn entirely in mixColor (roan, brindle) */
  mixColor: THREE.Color
  mixRatio: number
}

const WHITE = 0xfaf6ef

export const COAT_PRESETS: Record<string, CoatSpec> = {
  'self-cream': {
    pattern: 'self', base: 0xf1dcb8, secondary: WHITE, tertiary: WHITE,
    ear: 0xf2b9b0, skin: 0xf6c4bd, eye: 0x1a1210, furLength: 0.13, furDroop: 0.35, seed: 1,
  },
  'agouti-golden': {
    pattern: 'agouti', base: 0x8a5a32, secondary: 0xd9a55a, tertiary: WHITE,
    ear: 0x5a3a26, skin: 0x9a6b55, eye: 0x120c0a, furLength: 0.14, furDroop: 0.35, seed: 2,
  },
  'dutch-chocolate': {
    pattern: 'dutch', base: 0x5c3a22, secondary: WHITE, tertiary: WHITE,
    ear: 0x4a2e1c, skin: 0xf2c2b8, eye: 0x120c0a, furLength: 0.13, furDroop: 0.35, seed: 3,
  },
  'tricolor': {
    pattern: 'tricolor', base: 0xd98a3a, secondary: 0x2a211c, tertiary: WHITE,
    ear: 0x3b2918, skin: 0xf2c2b8, eye: 0x120c0a, furLength: 0.15, furDroop: 0.4, seed: 7,
  },
  // Modeled on a real guinea pig: black, with a white blaze and an orange collar
  'tricolor-black': {
    pattern: 'collared', base: 0x161211, secondary: 0xd07a30, tertiary: WHITE,
    ear: 0x4a332b, skin: 0x5e433b, eye: 0x0c0908, furLength: 0.115, furDroop: 0.55, seed: 7,
    earInner: 0xc08e80, earFringe: 0xcf9a62, hindSkin: 0xb0703c, lips: 0x1e1b1b, lipPatch: 0xb0807a, whiskers: [0xf4efe8, 0x3a3330],
  },
  'himalayan': {
    pattern: 'himalayan', base: WHITE, secondary: 0x3a2c26, tertiary: WHITE,
    ear: 0x3a2c26, skin: 0xe9b3ac, eye: 0x7a1010, furLength: 0.13, furDroop: 0.35, seed: 4,
  },
  'roan-gray': {
    pattern: 'roan', base: 0x5b5b60, secondary: WHITE, tertiary: WHITE,
    ear: 0x4a4a4e, skin: 0xb8a8a8, eye: 0x111111, furLength: 0.14, furDroop: 0.35, seed: 5,
  },
  'teddy-brindle': {
    pattern: 'brindle', base: 0xb5743a, secondary: 0x2a1d16, tertiary: WHITE,
    ear: 0x5d3a1a, skin: 0xd8a890, eye: 0x120c0a, furLength: 0.15, furDroop: 0.45, seed: 6,
  },
}

// ---------------------------------------------------------------------------
// Seeded 3D value noise (for patch shapes)

function hash3(x: number, y: number, z: number, seed: number): number {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(z | 0, 2147483647) ^ Math.imul(seed, 1274126177)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  h ^= h >>> 16
  return (h >>> 0) / 4294967295
}

function smooth(t: number): number {
  return t * t * (3 - 2 * t)
}

function valueNoise(x: number, y: number, z: number, seed: number): number {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z)
  const fx = smooth(x - ix), fy = smooth(y - iy), fz = smooth(z - iz)
  const lerp = (a: number, b: number, t: number) => a + (b - a) * t
  const c = (dx: number, dy: number, dz: number) => hash3(ix + dx, iy + dy, iz + dz, seed)
  return lerp(
    lerp(lerp(c(0, 0, 0), c(1, 0, 0), fx), lerp(c(0, 1, 0), c(1, 1, 0), fx), fy),
    lerp(lerp(c(0, 0, 1), c(1, 0, 1), fx), lerp(c(0, 1, 1), c(1, 1, 1), fx), fy),
    fz,
  )
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.min(Math.max((x - edge0) / (edge1 - edge0), 0), 1)
  return t * t * (3 - 2 * t)
}

// ---------------------------------------------------------------------------

/**
 * Regional marking color at a model-space surface point.
 * Writes into target (linear color space).
 */
export function coatColorAt(coat: CoatSpec, p: THREE.Vector3, target: THREE.Color): THREE.Color {
  const base = new THREE.Color(coat.base)
  const secondary = new THREE.Color(coat.secondary)
  const tertiary = new THREE.Color(coat.tertiary)

  switch (coat.pattern) {
    case 'collared':
      return collaredColorAt(coat, p, target)
    case 'dutch': {
      // Colored rump and cheeks/ears, white saddle band and face blaze
      const rump = smoothstep(-0.2, -0.45, p.z)
      const onHead = smoothstep(1.0, 1.15, p.z)
      const blazeWidth = 0.1 + Math.max(p.z - 1.2, 0) * 0.45
      const blaze = smoothstep(blazeWidth + 0.04, blazeWidth - 0.04, Math.abs(p.x)) * smoothstep(0.8, 1.0, p.y)
      const colored = Math.max(rump, onHead * (1 - blaze))
      return target.copy(secondary).lerp(base, colored)
    }
    case 'himalayan': {
      // White body with dark "points" on the nose
      const nose = smoothstep(1.62, 1.86, p.z)
      return target.copy(base).lerp(secondary, nose)
    }
    case 'tricolor':
    case 'tortoiseshell': {
      // Blocky patches, the classic guinea pig patchwork
      const z = Math.min(p.z, 2.08) // the lip flaps take the color of the face behind them
      const n = valueNoise(p.x * 1.4 + 3.1, p.y * 1.4, z * 1.1, coat.seed)
      const m = valueNoise(p.x * 1.1 - 7.3, p.y * 1.1, z * 0.9 + 2.0, coat.seed + 11)
      target.copy(base)
      if (n < 0.42) target.lerp(secondary, smoothstep(0.44, 0.38, n))
      if (coat.pattern === 'tricolor' && m > 0.58) target.lerp(tertiary, smoothstep(0.56, 0.62, m))
      return target
    }
    case 'dalmatian': {
      const n = valueNoise(p.x * 5, p.y * 5, p.z * 5, coat.seed)
      return target.copy(base).lerp(secondary, smoothstep(0.72, 0.78, n))
    }
    default:
      return target.copy(base)
  }
}

/** Share of white hairs near a marking's edge: solid inside, ending in a few stray hairs */
function strayEdge(outside: number): number {
  return Math.max(smoothstep(0.012, -0.012, outside), 0.12 * smoothstep(0.04, 0.015, outside))
}

/**
 * White markings on the front of the collared coat (face stripe, left lip and
 * chest): the share of hairs that are white (0 to 1) at a model-space point.
 * The fur shader picks them hair by hair.
 */
export function whiteHairsAt(coat: CoatSpec, p: THREE.Vector3): number {
  if (coat.pattern !== 'collared' || p.z < 0.7) return 0
  return Math.max(blazeAt(coat, p), lipAndChestAt(coat, p))
}

/**
 * Face stripe: full and soft-ended on the forehead, thin between the eyes, then
 * wider again down to the nose, wandering toward the left on its way up.
 */
function blazeAt(coat: CoatSpec, p: THREE.Vector3): number {
  if (p.z < 1 || p.y < 1.3) return 0
  const { lerp } = THREE.MathUtils
  const wobble = (scale: number, offset: number) => valueNoise(p.x * scale + offset, p.y * scale, p.z * scale, coat.seed) - 0.5
  const forehead = smoothstep(1.72, 1.4, p.z)
  const nose = smoothstep(1.78, 2.08, p.z)

  const center = 0.085 * smoothstep(2.1, 1.25, p.z) + 0.014 * Math.sin(p.z * 9) + 0.03 * wobble(7, 40)
  let halfWidth = 0.034 + 0.05 * forehead + 0.024 * nose + 0.024 * wobble(9, 60)
  // Rounds off at the top and between the nostrils
  halfWidth *= Math.sqrt(smoothstep(1.1, 1.3, p.z)) * lerp(1, 0.6, smoothstep(1.53, 1.45, p.y))
  return strayEdge(Math.abs(p.x - center) - halfWidth) * smoothstep(1.1, 1.2, p.z) * smoothstep(1.4, 1.47, p.y)
}

/** The left lip flap, and a strip from under the chin down the chest */
function lipAndChestAt(coat: CoatSpec, p: THREE.Vector3): number {
  const wobble = (offset: number) => 0.075 * (valueNoise(p.x * 5.3 + offset, p.y * 5.3, p.z * 5.3, coat.seed) - 0.5)
  const x = p.x + wobble(0)
  const y = p.y + wobble(11)
  const lip = Math.hypot((x - 0.165) / 0.15, (y - 1.19 + 0.4 * (x - 0.153)) / 0.155) - 1
  const chestWidth = 0.094 + 0.16 * Math.min(Math.max(y - 0.41, 0), 0.68)
  const chest = Math.hypot((x - 0.128 - 0.25 * (0.765 - y)) / chestWidth, (y - 0.715) / 0.36) - 1
  return Math.max(
    strayEdge(lip * 0.15) * smoothstep(1.68, 1.74, p.z),
    strayEdge(chest * chestWidth) * smoothstep(0.8, 0.86, p.z),
  )
}

/**
 * Black body with an orange collar behind the ears, a white nape patch, a
 * white blaze from forehead to nose, and white on the left lip and chest.
 */
function collaredColorAt(coat: CoatSpec, p: THREE.Vector3, target: THREE.Color): THREE.Color {
  const orange = new THREE.Color(coat.secondary)
  const white = new THREE.Color(coat.tertiary)
  // Wobble the lookup point so the marking edges look grown, not drawn
  const wobble = (offset: number) =>
    (valueNoise(p.x * 5.3 + offset, p.y * 5.3, p.z * 5.3, coat.seed) - 0.5) * 0.075
  const x = p.x + wobble(0)
  const y = p.y + wobble(11)
  const z = p.z + wobble(23)
  const inside = (distance: number, soft: number) => smoothstep(soft, -soft, distance)
  target.set(coat.base)

  // Collar: a slanted band over the shoulders, open at the chest
  const band = Math.abs(z + 0.2 * (y - 1.19) - 0.535) - (0.315 + 0.05 * Math.sin(y * 4.1))
  const legTop = 0.24 + 0.22 * smoothstep(0.5, 0.65, p.z) // front legs stay black
  const chestGap = Math.max(smoothstep(0.29, 0.42, Math.abs(x)), smoothstep(0.93, 1.1, y))
  target.lerp(orange, inside(band, 0.025) * smoothstep(legTop, legTop + 0.1, y) * chestGap)

  const nape = Math.hypot(x / 0.36, (z - 0.7) / 0.29) - 1
  target.lerp(white, inside(nape, 0.08) * smoothstep(1.44, 1.56, y))

  target.lerp(white, whiteHairsAt(coat, p))

  // A little orange low on the haunches
  return target.lerp(orange, smoothstep(0.38, 0.26, y) * smoothstep(0, -0.17, z) * smoothstep(0.4, 0.5, Math.abs(x)))
}

/** Per-strand variation for the fur shader */
export function strandSettings(coat: CoatSpec): StrandSettings {
  const settings: StrandSettings = {
    sheen: 0.12,
    tipColor: new THREE.Color(coat.secondary),
    tipStrength: 0,
    mixColor: new THREE.Color(coat.secondary),
    mixRatio: 0,
  }

  if (coat.pattern === 'agouti') {
    settings.tipStrength = 0.85
  } else if (coat.pattern === 'roan') {
    settings.mixRatio = 0.4
  } else if (coat.pattern === 'brindle') {
    settings.mixRatio = 0.45
  } else if (coat.pattern === 'collared') {
    settings.sheen = 0.05 // a white sheen would turn the black gray
    settings.mixColor.set(coat.base) // no stray orange strands in the black
  }
  return settings
}
