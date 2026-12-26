import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import modelUrl from '../../../assets/models/guinea-pig-sculpt.glb?url'

/**
 * Sculpted tricolor guinea pig (prototype, model viewer only)
 *
 * Loaded from a GLB with vertex colors and real fur strands, unlike v2 which
 * is generated in code with shell fur. It is a static sculpt with no rig:
 * the only idle motion is breathing.
 *
 * The group is returned empty and filled once the file has loaded;
 * userData.ready resolves at that point.
 */

const BREATH_SPEED = 2.4
/** Eye placement in the file, set by the script that builds it */
const EYE = { x: 0.434, y: 1.566, z: 1.625, radius: 0.090 }

/** Small highlights that keep the dark eyes readable in any light */
function addCatchlights(eyes: THREE.Mesh) {
  const material = new THREE.MeshBasicMaterial({ color: 0xffffff })
  const geometry = new THREE.SphereGeometry(EYE.radius * 0.17, 12, 8)
  for (const side of [1, -1]) {
    const light = new THREE.Mesh(geometry, material)
    light.userData.aoExclude = true
    const direction = new THREE.Vector3(side * 0.8, 0.45, 0.45).normalize()
    light.position.set(side * EYE.x, EYE.y, EYE.z).addScaledVector(direction, EYE.radius * 0.93)
    eyes.add(light)
  }
}

export function createGuineaPigSculpt(): THREE.Group {
  const root = new THREE.Group()
  root.name = 'guinea-pig-sculpt'
  let breathPhase = 0

  root.userData.ready = new GLTFLoader().loadAsync(modelUrl).then(gltf => {
    gltf.scene.traverse(child => {
      if (!(child instanceof THREE.Mesh)) return
      const isBody = child.name === 'Body'
      // Strands are too fine for the shadow map and for ambient occlusion
      // (both turn them into dark speckle), so the body stands in for them
      child.castShadow = isBody
      child.receiveShadow = isBody
      child.userData.aoExclude = !isBody
      // The viewer's fur toggle looks for this name
      if (child.name === 'Fur') child.name = 'fur'
      if (child.name === 'Eyes') addCatchlights(child)
    })
    root.add(gltf.scene)
  })

  root.userData.update = (dt: number) => {
    breathPhase += Math.min(dt, 0.1) * BREATH_SPEED
    const breath = Math.sin(breathPhase)
    root.scale.set(1 + breath * 0.008, 1 + breath * 0.012, 1)
  }

  /** Close-up targets for the model viewer (model space) */
  root.userData.focusPoints = [
    { label: 'Face', target: new THREE.Vector3(0, 1.5, 1.65), radius: 1.0 },
    { label: 'Front feet', target: new THREE.Vector3(0, 0.25, 0.95), radius: 0.85 },
  ]

  return root
}
