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
  eye: number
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
      const nose = smoothstep(1.78, 2.0, p.z)
      return target.copy(base).lerp(secondary, nose)
    }
    case 'tricolor':
    case 'tortoiseshell': {
      // Blocky patches, the classic guinea pig patchwork
      const n = valueNoise(p.x * 1.4 + 3.1, p.y * 1.4, p.z * 1.1, coat.seed)
      const m = valueNoise(p.x * 1.1 - 7.3, p.y * 1.1, p.z * 0.9 + 2.0, coat.seed + 11)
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
  }
  return settings
}
