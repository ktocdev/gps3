import * as THREE from 'three'
import {
  createBodyGeometry,
  rayToSurface,
  bodyNormal,
  sdEllipsoid,
  HEAD_CENTER,
  NECK_PIVOT,
  NOSE_PAD,
  LIP_FLAPS,
  LOWER_LIP,
  MOUTH,
  PHILTRUM,
  type Ellipsoid,
} from './guineaPigBody'
import { coatColorAt, strandSettings, type CoatSpec } from './guineaPigCoats'
import { createWalkCycle, type WalkLeg } from './guineaPigWalk'
import { createBlobTexture } from '../../3d/rendering/contactShadows'
import {
  applyHeadBend,
  createFurMaterial,
  createFurVolumeNormalMaterial,
  createHeadBendDepthMaterial,
  createHeadBendUniforms,
} from './shellFur'

/**
 * Guinea pig v2 (prototype, model viewer only)
 *
 * One continuous plush body with shell fur and coat markings. The face has
 * glossy almond eyes, a tapered snout with a nose pad and slit nostrils,
 * puffy upper-lip flaps parting over a small mouth and lower lip, folded
 * petal ears and whiskers. Slim front legs and flat back feet have toes and
 * claws. A small idle "life" loop handles breathing,
 * blinking, nose wiggles, ear twitches and head look-arounds.
 *
 * Call model.userData.update(deltaSeconds) every frame. Set
 * model.userData.walkSpeed (model units per second) to make it walk on the
 * spot; whoever moves the model reads the eased speed from travelSpeed.
 */

export interface GuineaPigV2Options {
  /** Fur shell layers (0 disables fur) */
  shellCount?: number
}

interface IdleState {
  time: number
  breathPhase: number
  blinkTimer: number
  blinkRemaining: number
  noseTimer: number
  noseRemaining: number
  earTimer: number
  earRemaining: number
  earSide: number
  lookTimer: number
  yaw: number
  pitch: number
  targetYaw: number
  targetPitch: number
}

const EYE_RADIUS = 0.092
/** Left ear pose (the right mirrors it): petal tip and inner-face directions */
const EAR_DROOP = {
  tip: { x: 0.8, y: -0.58, z: -0.16 },
  opening: { x: 0.62, y: 0.75, z: 0.25 },
}
/** Head contact shadow: distance in front of the neck pivot, and strength */
const HEAD_SHADOW_REACH = 0.95
const HEAD_SHADOW_OPACITY = 0.4
const UP = new THREE.Vector3(0, 1, 0)

function randomRange(min: number, max: number): number {
  return min + Math.random() * (max - min)
}

function darken(hex: number, amount: number): THREE.Color {
  return new THREE.Color(hex).multiplyScalar(amount)
}

/**
 * Petal ear: a thin rounded disc, cupped across its width, narrower at the
 * base, with the top rim folding back over itself.
 */
function createEarGeometry(width: number, height: number): THREE.BufferGeometry {
  const geometry = new THREE.SphereGeometry(1, 36, 28)
  const pos = geometry.attributes.position as THREE.BufferAttribute
  for (let i = 0; i < pos.count; i++) {
    const u = pos.getX(i) // -1..1 across
    const v = pos.getY(i) // -1..1 base to tip
    let z = pos.getZ(i) * 0.09
    const taper = 0.7 + 0.3 * (v + 1) * 0.5 // narrower at the base
    z -= 0.22 * u * u // cup
    if (v > 0.25) z -= 0.9 * (v - 0.25) ** 2 // rim folds back
    pos.setXYZ(i, u * width * taper, (v + 1) * 0.5 * height, z * width)
  }
  geometry.computeVertexNormals()
  return geometry
}

/** Mesh oriented so its local +Y runs from a to b */
function placeAlong(mesh: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3) {
  const dir = b.clone().sub(a)
  mesh.position.copy(a).add(b).multiplyScalar(0.5)
  mesh.quaternion.setFromUnitVectors(UP, dir.normalize())
}

/** Normalized ellipsoid distance: 1 on the ellipsoid's surface */
function ellipsoidRatio(p: THREE.Vector3, e: Ellipsoid): number {
  return Math.hypot((p.x - e.c.x) / e.r.x, (p.y - e.c.y) / e.r.y, (p.z - e.c.z) / e.r.z)
}

/**
 * Face-on footprint of an ellipsoid: 1 at its outline seen from the front,
 * infinite behind its center. widenTop > 0 makes the footprint wider above
 * center (a rounded triangle, like a nose pad).
 */
function faceOnRatio(p: THREE.Vector3, e: Ellipsoid, widenTop: number): number {
  if (p.z < e.c.z - 0.01) return Infinity
  const dy = (p.y - e.c.y) / e.r.y
  const width = e.r.x * (1 + widenTop * THREE.MathUtils.clamp(dy, -1, 1))
  return Math.hypot((p.x - e.c.x) / width, dy)
}

/** Almond eye outline: pointed corners, fuller above than below */
interface AlmondShape {
  halfWidth: number
  top: number
  bottom: number
}

function almondHeight(shape: AlmondShape, u: number, upper: boolean): number {
  return (upper ? shape.top : shape.bottom) * Math.pow(Math.max(0, 1 - u * u), 0.85)
}

/** Glossy almond-shaped dome (local +Z out of the head) */
function createAlmondEyeGeometry(shape: AlmondShape, depth: number): THREE.BufferGeometry {
  const geometry = new THREE.RingGeometry(0, 1, 48, 12)
  const pos = geometry.attributes.position as THREE.BufferAttribute
  for (let i = 0; i < pos.count; i++) {
    const u = pos.getX(i)
    const v = pos.getY(i)
    const rim = Math.sqrt(Math.max(1e-6, 1 - u * u))
    const vn = THREE.MathUtils.clamp(v / rim, -1, 1)
    const y = vn * almondHeight(shape, u, v >= 0)
    const z = depth * Math.sqrt(Math.max(0, 1 - u * u - v * v))
    pos.setXYZ(i, u * shape.halfWidth, y, z)
  }
  geometry.computeVertexNormals()
  return geometry
}

/** Closed outline of the almond, used for the eyelid rim */
function createAlmondRimGeometry(shape: AlmondShape, tube: number): THREE.BufferGeometry {
  const points: THREE.Vector3[] = []
  for (let i = 0; i < 64; i++) {
    const t = (i / 64) * Math.PI * 2
    const u = Math.cos(t)
    const upper = Math.sin(t) >= 0
    points.push(new THREE.Vector3(u * shape.halfWidth, (upper ? 1 : -1) * almondHeight(shape, u, upper), 0))
  }
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points, true), 96, tube, 6, true)
}

export function createGuineaPigV2(coat: CoatSpec, options: GuineaPigV2Options = {}): THREE.Group {
  const shellCount = options.shellCount ?? 20
  const root = new THREE.Group()
  root.name = 'guinea-pig-v2'

  // Breathing scales this group from the floor up
  const bodyGroup = new THREE.Group()
  root.add(bodyGroup)

  const bend = createHeadBendUniforms(NECK_PIVOT)
  const skinColor = new THREE.Color(coat.skin)

  // ---- Feature anchors (computed first, fur is trimmed around them) ----
  // Eyes sit low on the sides of the head, below the face slant, for a wide
  // prey-animal field of view
  const eyeAnchors = [1, -1].map(side => rayToSurface(HEAD_CENTER, { x: side, y: 0.08, z: 0.5 }))
  const earAnchors = [1, -1].map(side => rayToSurface(HEAD_CENTER, { x: side * 0.72, y: 0.6, z: -0.5 }))
  const nostrilAnchors = [1, -1].map(side => rayToSurface(NOSE_PAD.c, { x: side * 0.9, y: 0.35, z: 1 }))
  const whiskerAnchors = [1, -1].map(side => rayToSurface({ x: 0, y: 1.32, z: 1.8 }, { x: side, y: 0, z: 0.55 }))

  // ---- Body geometry with coat colors and fur mask ----
  const geometry = createBodyGeometry()
  const position = geometry.attributes.position as THREE.BufferAttribute
  const colors = new Float32Array(position.count * 3)
  const furMask = new Float32Array(position.count)
  const philtrum = new THREE.Line3(
    new THREE.Vector3(PHILTRUM.a.x, PHILTRUM.a.y, PHILTRUM.a.z),
    new THREE.Vector3(PHILTRUM.b.x, PHILTRUM.b.y, PHILTRUM.b.z),
  )
  const closest = new THREE.Vector3()
  // Bare skin is painted straight onto the body; divide out the base layer's
  // darkening so it shows true
  const baseShade = shellCount > 0 ? 0.62 : 1
  const noseSkin = new THREE.Color(coat.skin).multiplyScalar(1 / baseShade)
  const mouthSkin = new THREE.Color(coat.skin).multiplyScalar(0.45 / baseShade)
  const p = new THREE.Vector3()
  const color = new THREE.Color()
  const { smoothstep, lerp } = THREE.MathUtils

  for (let i = 0; i < position.count; i++) {
    p.fromBufferAttribute(position, i)
    coatColorAt(coat, p, color)
    colors[i * 3] = color.r
    colors[i * 3 + 1] = color.g
    colors[i * 3 + 2] = color.b

    // Short fur on the face, very short on the muzzle, bare at the lips and
    // nose, trimmed around the eyes, shorter on the belly
    let mask = 1
    mask *= lerp(1, 0.55, smoothstep(p.z, 1.0, 1.5))
    mask *= lerp(1, 0.4, smoothstep(p.z, 1.8, 2.2))
    mask *= lerp(0.5, 1, smoothstep(p.y, 0.28, 0.55))
    // The eyes must stand proud of the fur: if they sit in a well of
    // full-length fur, grazing views show them through the gaps between strands
    for (const eye of eyeAnchors) {
      mask *= lerp(0.15, 1, smoothstep(p.distanceTo(eye), EYE_RADIUS * 1.35, EYE_RADIUS * 2.8))
    }

    // Snout tip: pink nose pad, a pink split down between the furry lip
    // flaps, then the mouth opening and lower lip
    // Painted regions are measured face-on (x/y only, front side) since the
    // surface itself sits right on these volumes
    const pad = 1 - smoothstep(faceOnRatio(p, NOSE_PAD, 0.35), 0.85, 1.05)
    const split = 1 - smoothstep(philtrum.closestPointToPoint(p, true, closest).distanceTo(p), PHILTRUM.r - 0.004, PHILTRUM.r + 0.01)
    // ...but only where the lip itself sticks out, not the chin around it
    const lowerLip = (1 - smoothstep(faceOnRatio(p, LOWER_LIP, 0), 0.8, 1.0)) *
      (1 - smoothstep(ellipsoidRatio(p, LOWER_LIP), 1.1, 1.3))
    const mouth = 1 - smoothstep(sdEllipsoid(p.x, p.y, p.z, MOUTH), 0.0, 0.025)
    const flaps = Math.max(...LIP_FLAPS.map(flap => 1 - smoothstep(ellipsoidRatio(p, flap), 1.0, 1.4)))
    const skin = Math.max(pad, split, lowerLip)
    mask *= lerp(1, 0.3, flaps) // short velvety fur on the lip flaps
    mask *= 1 - Math.max(skin, mouth)

    furMask[i] = mask
    // The base layer is darkened to read as depth under fur; where the fur is
    // trimmed away, lift it back so bare skin keeps the coat color
    const lift = lerp(1.3, 1, smoothstep(mask, 0.1, 0.6))
    color.setRGB(colors[i * 3]! * (shellCount > 0 ? lift : 1), colors[i * 3 + 1]! * (shellCount > 0 ? lift : 1), colors[i * 3 + 2]! * (shellCount > 0 ? lift : 1))
    color.lerp(noseSkin, skin)
    color.lerp(mouthSkin, mouth)
    colors[i * 3] = color.r
    colors[i * 3 + 1] = color.g
    colors[i * 3 + 2] = color.b
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  geometry.setAttribute('furMask', new THREE.BufferAttribute(furMask, 1))

  // Base skin layer: darker than the fur tips so gaps between strands read as depth
  const bodyMaterial = new THREE.MeshStandardMaterial({
    vertexColors: true,
    color: new THREE.Color().setScalar(shellCount > 0 ? 0.62 : 1),
    roughness: 0.9,
  })
  applyHeadBend(bodyMaterial, bend)
  const body = new THREE.Mesh(geometry, bodyMaterial)
  body.name = 'body'
  body.castShadow = true
  body.receiveShadow = true
  body.customDepthMaterial = createHeadBendDepthMaterial(bend)
  // Ambient occlusion sees the head turn and the fur's outer surface
  body.userData.aoMaterial = createFurVolumeNormalMaterial(bend, shellCount > 0 ? coat.furLength * 0.8 : 0)
  bodyGroup.add(body)

  if (shellCount > 0) {
    const furMaterial = createFurMaterial(bend, {
      shellCount,
      furLength: coat.furLength,
      droop: coat.furDroop,
      density: 50,
      strands: strandSettings(coat),
    })
    const fur = new THREE.InstancedMesh(geometry, furMaterial, shellCount)
    fur.name = 'fur'
    fur.frustumCulled = false
    fur.receiveShadow = true
    fur.castShadow = false
    fur.userData.aoExclude = true // the body's AO material stands in for the shells
    bodyGroup.add(fur)
  }

  // ---- Head features (rotate with the head bend) ----
  const head = new THREE.Group()
  head.name = 'head'
  head.position.set(NECK_PIVOT.x, NECK_PIVOT.y, NECK_PIVOT.z)
  head.rotation.order = 'YXZ'
  bodyGroup.add(head)
  const toHead = (v: THREE.Vector3) => v.clone().sub(head.position)

  // ---- Head contact shadow ----
  // Scene contact shadows are a fixed blob under the body; when the head
  // turns, the chin swings past its edge and leaves lit floor under the
  // cheek. This blob tracks the head so the face always sits on shadow.
  const headShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.5, 1.4).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({
      map: createBlobTexture(),
      color: 0x2a1d10,
      transparent: true,
      opacity: HEAD_SHADOW_OPACITY,
      depthWrite: false,
      toneMapped: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
  )
  headShadow.name = 'head-contact-shadow'
  headShadow.renderOrder = -1
  headShadow.raycast = () => {} // never intercept clicks
  root.add(headShadow)
  const headShadowOffset = new THREE.Vector3()
  const normal = new THREE.Vector3()

  /** Group sitting on the surface at anchor, local +Z along the surface normal */
  function surfaceGroup(anchor: THREE.Vector3, inset = 0): THREE.Group {
    bodyNormal(anchor.x, anchor.y, anchor.z, normal)
    const group = new THREE.Group()
    group.position.copy(toHead(anchor.clone().addScaledVector(normal, -inset)))
    group.lookAt(group.position.clone().add(normal))
    head.add(group)
    return group
  }

  // Eyes: small glossy domes, slightly tapered at both corners, with a fur-colored
  // lid rim and a cartoon catchlight
  const eyeMaterial = new THREE.MeshPhysicalMaterial({
    color: coat.eye,
    roughness: 0.1,
    clearcoat: 1,
    clearcoatRoughness: 0.03,
  })
  const catchlightMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false })
  const almond: AlmondShape = { halfWidth: EYE_RADIUS * 1.06, top: EYE_RADIUS * 0.94, bottom: EYE_RADIUS * 0.86 }
  const eyeDepth = EYE_RADIUS * 0.55
  const eyeGeometry = createAlmondEyeGeometry(almond, eyeDepth)
  const lidGeometry = createAlmondRimGeometry(almond, 0.013)
  const catchlightGeometry = new THREE.SphereGeometry(0.017, 10, 8)
  const eyes: THREE.Object3D[] = []

  eyeAnchors.forEach((anchor, index) => {
    const side = index === 0 ? 1 : -1
    const socket = surfaceGroup(anchor, 0.012)
    socket.name = index === 0 ? 'leftEye' : 'rightEye'
    // Inner (nose-side) corner sits a little lower than the outer corner.
    // Local +X points backward on the left eye and forward on the right.
    const eye = new THREE.Group()
    eye.rotation.z = side * 0.14
    socket.add(eye)

    eye.add(new THREE.Mesh(eyeGeometry, eyeMaterial))

    // Lid rim in the surrounding fur color, a touch darker
    const lidColor = coatColorAt(coat, anchor, new THREE.Color()).multiplyScalar(0.7)
    const lid = new THREE.Mesh(lidGeometry, new THREE.MeshStandardMaterial({ color: lidColor, roughness: 0.6 }))
    lid.position.z = 0.006
    eye.add(lid)

    const catchlight = new THREE.Mesh(catchlightGeometry, catchlightMaterial)
    catchlight.position.set(side * 0.02, 0.03, eyeDepth * 0.8)
    catchlight.scale.z = 0.4
    eye.add(catchlight)

    eyes.push(socket)
  })

  // Ears: droopy petals behind the eyes. The outer face takes the ear color
  // of the coat; the thin inner face (local +Z) shows pink skin.
  const earMaterial = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.65,
    side: THREE.DoubleSide,
  })
  const earGeometry = createEarGeometry(0.36, 0.6)
  {
    const earOuter = new THREE.Color(coat.ear).lerp(skinColor, 0.3)
    const earInner = coat.earInner !== undefined
      ? new THREE.Color(coat.earInner)
      : new THREE.Color(coat.ear).lerp(skinColor, 0.8)
    const earFringe = coat.earFringe !== undefined ? new THREE.Color(coat.earFringe) : null
    const earPositions = earGeometry.attributes.position as THREE.BufferAttribute
    const earNormals = earGeometry.attributes.normal as THREE.BufferAttribute
    const earColors = new Float32Array(earNormals.count * 3)
    const earColor = new THREE.Color()
    for (let i = 0; i < earNormals.count; i++) {
      earColor.lerpColors(earOuter, earInner, THREE.MathUtils.smoothstep(earNormals.getZ(i), -0.2, 0.3))
      if (earFringe) earColor.lerp(earFringe, THREE.MathUtils.smoothstep(earPositions.getY(i), 0.46, 0.58))
      earColor.toArray(earColors, i * 3)
    }
    earGeometry.setAttribute('color', new THREE.BufferAttribute(earColors, 3))
  }
  const ears: THREE.Object3D[] = []

  earAnchors.forEach((anchor, index) => {
    const side = index === 0 ? 1 : -1
    const ear = new THREE.Group()
    ear.name = index === 0 ? 'leftEar' : 'rightEar'
    ear.position.copy(toHead(anchor)).add(new THREE.Vector3(side * 0.03, 0.05, 0.04))
    // Droopy petals hanging off the upper sides of the head: the tip falls
    // out, down and back, and the pink inside opens forward-outward
    const tip = new THREE.Vector3(side * EAR_DROOP.tip.x, EAR_DROOP.tip.y, EAR_DROOP.tip.z).normalize()
    const opening = new THREE.Vector3(side * EAR_DROOP.opening.x, EAR_DROOP.opening.y, EAR_DROOP.opening.z)
    opening.addScaledVector(tip, -opening.dot(tip)).normalize()
    const across = new THREE.Vector3().crossVectors(tip, opening)
    ear.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(across, tip, opening))
    ear.rotation.reorder('YXZ')

    const mesh = new THREE.Mesh(earGeometry, earMaterial)
    mesh.castShadow = true
    ear.add(mesh)

    ear.userData.baseRotation = ear.rotation.clone()
    head.add(ear)
    ears.push(ear)
  })

  // Nostrils: dark comma slits on the upper outer corners of the nose pad,
  // slanting down toward the split. The pad, lips and mouth are sculpted into
  // the body and painted, so only the slits are separate.
  const skinMaterial = new THREE.MeshStandardMaterial({ color: coat.skin, roughness: 0.45 })
  const nostrilMaterial = new THREE.MeshStandardMaterial({ color: darken(coat.skin, 0.3), roughness: 0.6 })
  const nostrilGeometry = new THREE.CapsuleGeometry(0.011, 0.05, 4, 8)
  const nostrils = nostrilAnchors.map((anchor, index) => {
    const side = index === 0 ? 1 : -1
    const group = surfaceGroup(anchor, 0.004)
    group.name = index === 0 ? 'leftNostril' : 'rightNostril'
    const slit = new THREE.Mesh(nostrilGeometry, nostrilMaterial)
    slit.rotation.z = side * -1.0
    slit.scale.z = 0.5
    group.add(slit)
    return group
  })

  // Whiskers fanning out and back from the muzzle
  const whiskerMaterials = (coat.whiskers ?? [0xf4efe8, 0xf4efe8]).map(
    whiskerColor => new THREE.MeshBasicMaterial({ color: whiskerColor, transparent: true, opacity: 0.7 }),
  )
  const whiskerGeometry = new THREE.CylinderGeometry(0.0015, 0.0035, 1, 4)
  whiskerAnchors.forEach((anchor, index) => {
    const side = index === 0 ? 1 : -1
    const base = toHead(anchor)
    for (let i = 0; i < 4; i++) {
      const length = 0.65 + (i % 2) * 0.2
      // Fan out sideways, just forward enough to clear the round cheeks
      const dir = new THREE.Vector3(side, (i - 1.7) * 0.16, 0.3).normalize()
      const whisker = new THREE.Mesh(whiskerGeometry, whiskerMaterials[index])
      whisker.scale.y = length
      placeAlong(whisker, base, base.clone().addScaledVector(dir, length))
      head.add(whisker)
    }
  })

  // ---- Legs and feet ----
  // Kept out of the body group so planted feet don't bob and sway with it
  const legsGroup = new THREE.Group()
  legsGroup.name = 'legs'
  root.add(legsGroup)
  const walkLegs: WalkLeg[] = []
  const hindSkinColor = new THREE.Color(coat.hindSkin ?? coat.skin)
  const hindSkinMaterial = new THREE.MeshStandardMaterial({ color: hindSkinColor, roughness: 0.45 })
  const legMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 })
  const clawMaterial = new THREE.MeshStandardMaterial({ color: 0x9a857a, roughness: 0.4 })
  const clawGeometry = new THREE.ConeGeometry(0.013, 0.04, 6)

  /** Tapered leg, fur-colored at the top fading to skin at the ankle */
  function addLeg(top: THREE.Vector3, bottom: THREE.Vector3, rTop: number, rBottom: number, skin: THREE.Color): THREE.Mesh {
    const length = top.distanceTo(bottom)
    const legGeometry = new THREE.CylinderGeometry(rTop, rBottom, length, 12, 4)
    const topColor = coatColorAt(coat, top, new THREE.Color())
    const legPos = legGeometry.attributes.position as THREE.BufferAttribute
    const legColors = new Float32Array(legPos.count * 3)
    const c = new THREE.Color()
    for (let i = 0; i < legPos.count; i++) {
      const t = legPos.getY(i) / length + 0.5 // 0 bottom, 1 top
      c.copy(skin).lerp(topColor, smoothstep(t, 0.1, 0.35)) // furred down to the wrist
      legColors.set([c.r, c.g, c.b], i * 3)
    }
    legGeometry.setAttribute('color', new THREE.BufferAttribute(legColors, 3))
    const leg = new THREE.Mesh(legGeometry, legMaterial)
    placeAlong(leg, bottom, top)
    leg.castShadow = true
    legsGroup.add(leg)
    return leg
  }

  /** Foot with a palm and splayed toes ending in small claws */
  function addFoot(at: THREE.Vector3, yaw: number, toeAngles: number[], toeLength: number, palmLength: number, material: THREE.Material): THREE.Group {
    const foot = new THREE.Group()
    foot.position.copy(at)
    foot.rotation.order = 'YXZ' // pitch about the foot's own ankle, then splay
    foot.rotation.y = yaw
    legsGroup.add(foot)

    const palm = new THREE.Mesh(new THREE.SphereGeometry(0.085, 14, 10), material)
    palm.scale.set(1, 0.42, palmLength)
    palm.castShadow = true
    foot.add(palm)

    const toeGeometry = new THREE.CapsuleGeometry(0.03, toeLength, 4, 8)
    for (const angle of toeAngles) {
      const toe = new THREE.Group()
      toe.position.set(Math.sin(angle) * 0.04, -0.005, 0.06 * palmLength)
      toe.rotation.y = angle
      foot.add(toe)

      const segment = new THREE.Mesh(toeGeometry, material)
      segment.rotation.x = Math.PI / 2 - 0.12 // lie forward, tips toward the floor
      segment.position.z = toeLength / 2
      toe.add(segment)

      const claw = new THREE.Mesh(clawGeometry, clawMaterial)
      claw.rotation.x = Math.PI / 2 + 0.3
      claw.position.set(0, -0.02, toeLength + 0.045)
      toe.add(claw)
    }
    return foot
  }

  /** Rounded joint that hides the leg's cut end as it swings over the foot */
  function addAnkle(foot: THREE.Group, at: THREE.Vector3, radius: number, material: THREE.Material) {
    const ankle = new THREE.Mesh(new THREE.SphereGeometry(radius, 14, 10), material)
    ankle.position.copy(at).sub(foot.position).applyAxisAngle(UP, -foot.rotation.y)
    ankle.castShadow = true
    foot.add(ankle)
  }

  for (const side of [1, -1]) {
    // Front: slim legs under the chest, four splayed toes
    const shoulder = new THREE.Vector3(side * 0.42, 0.45, 0.78)
    const wrist = new THREE.Vector3(side * 0.44, 0.07, 0.86)
    const frontLeg = addLeg(shoulder, wrist, 0.15, 0.085, skinColor)
    const frontFoot = addFoot(new THREE.Vector3(side * 0.45, 0.035, 0.9), side * 0.15, [-0.5, -0.17, 0.17, 0.5], 0.1, 1, skinMaterial)
    // Back: short hocks hidden under the rump, long flat feet with three toes
    const hip = new THREE.Vector3(side * 0.6, 0.4, -0.82)
    const heel = new THREE.Vector3(side * 0.63, 0.08, -0.72)
    const hindLeg = addLeg(hip, heel, 0.15, 0.08, hindSkinColor)
    const hindFoot = addFoot(new THREE.Vector3(side * 0.64, 0.035, -0.67), side * 0.25, [-0.3, 0, 0.3], 0.11, 1.9, hindSkinMaterial)
    addAnkle(frontFoot, wrist, 0.084, skinMaterial)
    addAnkle(hindFoot, heel, 0.079, hindSkinMaterial)
    walkLegs.push(
      { mesh: frontLeg, foot: frontFoot, hip: shoulder, ankle: wrist, front: true, side, toeReach: 0.18 },
      { mesh: hindLeg, foot: hindFoot, hip, ankle: heel, front: false, side, toeReach: 0.24 },
    )
  }
  const walk = createWalkCycle(walkLegs, bodyGroup)

  // ---- Idle life ----
  const state: IdleState = {
    time: Math.random() * 10,
    breathPhase: Math.random() * Math.PI * 2,
    blinkTimer: randomRange(1.5, 4),
    blinkRemaining: 0,
    noseTimer: randomRange(0.5, 2),
    noseRemaining: 0,
    earTimer: randomRange(2, 5),
    earRemaining: 0,
    earSide: 0,
    lookTimer: randomRange(1, 3),
    yaw: 0,
    pitch: 0,
    targetYaw: 0,
    targetPitch: 0,
  }
  const headEuler = new THREE.Euler(0, 0, 0, 'YXZ')
  const headMatrix = new THREE.Matrix4()

  function update(dt: number) {
    const delta = Math.min(dt, 0.1)
    state.time += delta

    // Breathing
    state.breathPhase += delta * 2.4
    const breath = Math.sin(state.breathPhase)
    bodyGroup.scale.set(1 + breath * 0.008, 1 + breath * 0.018, 1)

    // Walk (the legs follow the body, so this comes after breathing)
    walk.update(delta, (root.userData.walkSpeed as number | undefined) ?? 0)
    root.userData.travelSpeed = walk.speed
    const stepAngle = walk.phase * Math.PI * 2

    // Blink
    state.blinkTimer -= delta
    if (state.blinkTimer <= 0) {
      state.blinkRemaining = 0.14
      state.blinkTimer = randomRange(2, 5.5)
    }
    state.blinkRemaining = Math.max(0, state.blinkRemaining - delta)
    const eyeOpen = state.blinkRemaining > 0 ? 0.12 : 1
    for (const eye of eyes) eye.scale.y += (eyeOpen - eye.scale.y) * Math.min(1, delta * 30)

    // Nose wiggle bursts
    state.noseTimer -= delta
    if (state.noseTimer <= 0) {
      state.noseRemaining = randomRange(0.6, 1.4)
      state.noseTimer = randomRange(1.5, 4)
    }
    state.noseRemaining = Math.max(0, state.noseRemaining - delta)
    const wiggle = state.noseRemaining > 0 ? Math.sin(state.time * 38) * 0.08 : 0
    // Nostrils flare and pinch while sniffing
    for (const nostril of nostrils) nostril.scale.set(1 + wiggle * 1.5, 1 + wiggle, 1)

    // Ear twitch
    state.earTimer -= delta
    if (state.earTimer <= 0) {
      state.earRemaining = 0.25
      state.earSide = Math.random() < 0.5 ? 0 : 1
      state.earTimer = randomRange(2.5, 7)
    }
    state.earRemaining = Math.max(0, state.earRemaining - delta)
    ears.forEach((ear, index) => {
      const base = ear.userData.baseRotation as THREE.Euler
      const twitch = index === state.earSide && state.earRemaining > 0
        ? Math.sin((0.25 - state.earRemaining) / 0.25 * Math.PI) * 0.35
        : 0
      const flap = Math.sin(stepAngle * 2 - 0.9) * 0.07 * walk.amount // ears bounce with each step
      ear.rotation.x = base.x - twitch - flap
    })

    // Look around
    state.lookTimer -= delta
    if (root.userData.holdPose) {
      // Inspection mode: face straight ahead
      state.targetYaw = 0
      state.targetPitch = 0
    } else if (state.lookTimer <= 0) {
      const center = Math.random() < 0.35
      state.targetYaw = center ? 0 : randomRange(-0.4, 0.4)
      state.targetPitch = center ? 0 : randomRange(-0.15, 0.1)
      state.lookTimer = randomRange(1.2, 3.5)
    }
    const follow = 1 - Math.exp(-delta * 4)
    state.yaw += (state.targetYaw - state.yaw) * follow
    state.pitch += (state.targetPitch - state.pitch) * follow

    // While walking, look mostly where it's going and nod gently with the steps
    const yaw = state.yaw * (1 - 0.6 * walk.amount)
    const pitch = state.pitch * (1 - 0.6 * walk.amount) + Math.sin(stepAngle * 2 + 0.6) * 0.02 * walk.amount
    head.rotation.set(pitch, yaw, 0, 'YXZ')
    headEuler.set(pitch, yaw, 0, 'YXZ')
    headMatrix.makeRotationFromEuler(headEuler)
    bend.uHeadRot.value.setFromMatrix4(headMatrix)

    // Keep the head's blob under the face, on the floor even while hopping
    headShadowOffset.set(0, 0, HEAD_SHADOW_REACH).applyMatrix4(headMatrix)
    headShadow.position.set(
      NECK_PIVOT.x + headShadowOffset.x,
      0.021 - root.position.y,
      NECK_PIVOT.z + headShadowOffset.z,
    )
    headShadow.rotation.y = yaw
    const lift = THREE.MathUtils.clamp(root.position.y / 1.5, 0, 1)
    ;(headShadow.material as THREE.MeshBasicMaterial).opacity = HEAD_SHADOW_OPACITY * (1 - lift)
  }

  root.userData.update = update
  /** Requested walking speed in model units per second (0 = stand) */
  root.userData.walkSpeed = 0
  /** Actual eased speed: move the model (or the floor) by this much */
  root.userData.travelSpeed = 0
  /** Set true to keep the head facing forward (model viewer close-ups) */
  root.userData.holdPose = false
  /** Close-up targets for the model viewer (model space) */
  root.userData.focusPoints = [
    { label: 'Face', target: new THREE.Vector3(0, 1.45, 1.6), radius: 0.95 },
    { label: 'Front feet', target: new THREE.Vector3(0, 0.25, 0.85), radius: 0.85 },
  ]

  return root
}
