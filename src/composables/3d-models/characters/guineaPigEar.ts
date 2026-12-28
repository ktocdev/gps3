import * as THREE from 'three'
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { strandSettings, type CoatSpec } from './guineaPigCoats'
import { createFurMaterial, createHeadBendUniforms } from './shellFur'

/**
 * Ear for the v2 guinea pig: a soft triangle hanging off the head.
 *
 * Think of a circle whose upper sides fold in to a soft point. The point sits
 * inside the head, under fur of the head's own color and length, so there is no
 * visible join. Further down that fur thins out to fine short hairs over
 * brownish-pink skin, and the lower edge is bare.
 *
 * The flap folds in along a soft crease running down from the point, cupping
 * its face like a shallow scoop. The front corner is round and curls in the
 * most; the back corner is more pointed.
 *
 * Local space: origin at the point, +X toward the front corner, +Y toward the
 * hanging edge, +Z the face turned away from the head.
 */

const HALF_WIDTH = 0.33
const LENGTH = 0.52
const THICKNESS = 0.022
/** Where along the ear (0 = point, 1 = lower edge) it is widest */
const WIDEST = 0.7
/** Exponent of the lower edge's curve toward each corner: 0.5 is an ellipse, higher is more pointed */
const LOWER_ROUNDNESS = { front: 0.5, back: 0.72 }
/** How steeply each side folds in from the crease (radians), and how soft the crease is */
const FOLD = { front: 0.62, back: 0.3, softness: 0.12 }
const FUR_SHELLS = 22

const { smoothstep, lerp } = THREE.MathUtils

/** 0 to 1, close to straight sides but easing into the corner */
function smoothTriangle(t: number): number {
  return 0.75 * t ** 0.9 + 0.25 * Math.sin(t * Math.PI / 2)
}

function roundness(x: number): number {
  return lerp(LOWER_ROUNDNESS.back, LOWER_ROUNDNESS.front, smoothstep(x, -0.3, 0.3))
}

/** Half width of the outline along the ear, on the side of u (-1 back to 1 front) */
function outline(v: number, u: number): number {
  if (v < WIDEST) return HALF_WIDTH * smoothTriangle(v / WIDEST)
  return HALF_WIDTH * Math.max(0, 1 - ((v - WIDEST) / (1 - WIDEST)) ** 2) ** roundness(u)
}

/** Where the lower edge lies at a given distance across (-1 to 1): outline() solved for v */
function lowerEdge(across: number): number {
  return WIDEST + (1 - WIDEST) * Math.sqrt(Math.max(0, 1 - Math.abs(across) ** (1 / roundness(across))))
}

/**
 * How far a point (in ear space) is from lying beneath the bare part of the
 * flap: 0 right under it, 1 clear of it. Used to trim the body's fur there.
 */
export function earClearance(p: THREE.Vector3): number {
  const across = p.x / (HALF_WIDTH * 1.1)
  const along = (p.y - LENGTH * 0.82) / (LENGTH * 0.5)
  return smoothstep(Math.hypot(across, along, p.z / 0.5), 0.85, 1.2)
}

export interface EarParts {
  geometry: THREE.BufferGeometry
  skin: THREE.Material
  fur: THREE.Material | null
  furGeometry: THREE.BufferGeometry | null
  furShells: number
}

/** Shared parts for both ears. rootColor is the head's fur color at the join. */
export function createEarParts(coat: CoatSpec, rootColor: THREE.Color, withFur: boolean): EarParts {
  const sphere = new THREE.SphereGeometry(1, 48, 32)
  sphere.rotateX(Math.PI / 2) // poles in the middle of the two faces, not on the rim
  sphere.deleteAttribute('uv')
  sphere.deleteAttribute('normal')
  const geometry = mergeVertices(sphere, 1e-4)
  sphere.dispose()

  const outer = new THREE.Color(coat.ear)
  const pink = coat.earInner !== undefined
    ? new THREE.Color(coat.earInner)
    : outer.clone().lerp(new THREE.Color(coat.skin), 0.8)
  const fineHair = pink.clone().lerp(outer, 0.3)
  const fringe = coat.earFringe !== undefined ? new THREE.Color(coat.earFringe) : fineHair

  const position = geometry.attributes.position as THREE.BufferAttribute
  const skinColors = new Float32Array(position.count * 3)
  const furColors = new Float32Array(position.count * 3)
  const furMask = new Float32Array(position.count)
  const color = new THREE.Color()

  for (let i = 0; i < position.count; i++) {
    const y = position.getY(i)
    const v = (y + 1) / 2
    const u = THREE.MathUtils.clamp(position.getX(i) / Math.sqrt(Math.max(1e-6, 1 - y * y)), -1, 1)
    const face = position.getZ(i)
    const x = u * outline(v, u)
    const across = x / HALF_WIDTH // unlike u, this runs smoothly through the tips
    // Drapes over: bowed outward down its length, the sides folded in around
    // the crease. The fold fades in from the point, where the ear joins the head
    const fold = lerp(FOLD.back, FOLD.front, smoothstep(across, -0.4, 0.4)) * smoothstep(v, 0, 0.45)
    const fromCrease = Math.hypot(x, FOLD.softness) - FOLD.softness
    position.setXYZ(
      i,
      x * lerp(1, Math.cos(fold), Math.min(1, Math.abs(across) * 1.5)),
      v * LENGTH,
      0.04 * Math.sin(v * Math.PI) + fromCrease * Math.tan(fold) + face * THICKNESS,
    )

    // Fur is measured up from the lower edge, so it follows the edge's curve
    const aboveEdge = lowerEdge(across) - v
    const rooted = smoothstep(aboveEdge + 0.012 * Math.sin(across * 9), 0.07, 0.34)
    const corner = smoothstep(Math.abs(across), 0.5, 0.95) * smoothstep(v, 0.45, 0.62)
    const under = smoothstep(-face, 0, 0.5) // side facing the head is darker

    color.copy(pink).lerp(outer, under * 0.7).lerp(fringe, corner * 0.35).lerp(rootColor, rooted)
    color.toArray(skinColors, i * 3)
    color.copy(fineHair).lerp(fringe, corner).lerp(outer, under * 0.7).lerp(rootColor, rooted)
    color.toArray(furColors, i * 3)
    // Tapers to the finest hairs, leaving only a sliver along the edge bare
    furMask[i] = lerp(0.24 * smoothstep(aboveEdge, 0.02, 0.13), 1, rooted)
  }
  geometry.computeVertexNormals()

  let fur: THREE.Material | null = null
  let furGeometry: THREE.BufferGeometry | null = null
  if (withFur) {
    furGeometry = geometry.clone()
    furGeometry.setAttribute('color', new THREE.BufferAttribute(furColors, 3))
    furGeometry.setAttribute('furMask', new THREE.BufferAttribute(furMask, 1))
    fur = createFurMaterial(createHeadBendUniforms({ x: 0, y: 0, z: 0 }), {
      shellCount: FUR_SHELLS,
      furLength: coat.furLength,
      droop: 1.5,
      flow: { x: 0, y: 1, z: 0 }, // hairs lie toward the hanging edge
      density: 150,
      thinning: 0.55,
      strands: strandSettings(coat),
    })
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(skinColors, 3))
  const skin = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 })
  return { geometry, skin, fur, furGeometry, furShells: FUR_SHELLS }
}

/** Meshes for one ear, to be placed by the caller. Mirrored puts the front corner on -X, for the right ear */
export function createEar(parts: EarParts, mirrored: boolean): THREE.Group {
  const ear = new THREE.Group()
  const mesh = new THREE.Mesh(parts.geometry, parts.skin)
  mesh.castShadow = true
  mesh.receiveShadow = true
  ear.add(mesh)
  if (parts.fur && parts.furGeometry) {
    const fur = new THREE.InstancedMesh(parts.furGeometry, parts.fur, parts.furShells)
    fur.name = 'fur'
    fur.frustumCulled = false
    fur.receiveShadow = true
    fur.userData.aoExclude = true
    ear.add(fur)
  }
  if (mirrored) for (const part of ear.children) part.scale.x = -1
  return ear
}
