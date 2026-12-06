import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { LIGHTING_CONFIG, SCENE_COLORS } from '../../../constants/3d'

/**
 * Lighting rig shared by the game view and the model viewer.
 *
 * - Gradient sky background (zenith → horizon → ground) instead of a flat color
 * - Image-based lighting from a prefiltered RoomEnvironment, so glossy
 *   materials (plastic, ceramic, water, eyes) get soft reflections
 * - Hemisphere light for warm floor bounce / cool sky fill
 * - Warm key "sun" with a shadow frustum fitted to the habitat
 * - Cool rim light from behind to separate silhouettes from the bedding
 */

export interface LightingRigOptions {
  /** Half-extent of the shadow camera frustum (world units) */
  shadowBounds?: number
  /** Shadow map resolution */
  shadowMapSize?: number
  /** Key light position */
  sunPosition?: THREE.Vector3Like
  /** Fog start/end distances; omit to disable fog */
  fog?: { near: number; far: number }
}

export interface LightingRig {
  sun: THREE.DirectionalLight
  hemisphere: THREE.HemisphereLight
  rim: THREE.DirectionalLight
  setShadowMapSize: (size: number) => void
  dispose: () => void
}

function createSkyGradientTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 4
  canvas.height = 512
  const ctx = canvas.getContext('2d')!

  // Equirectangular: top row = zenith, middle = horizon, bottom = nadir
  const gradient = ctx.createLinearGradient(0, 0, 0, canvas.height)
  gradient.addColorStop(0.0, SCENE_COLORS.SKY_ZENITH)
  gradient.addColorStop(0.36, SCENE_COLORS.SKY_MID)
  gradient.addColorStop(0.5, SCENE_COLORS.SKY_HORIZON)
  gradient.addColorStop(0.56, SCENE_COLORS.GROUND_HORIZON)
  gradient.addColorStop(1.0, SCENE_COLORS.GROUND_NADIR)
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, canvas.width, canvas.height)

  const texture = new THREE.CanvasTexture(canvas)
  texture.mapping = THREE.EquirectangularReflectionMapping
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

export function createLightingRig(
  scene: THREE.Scene,
  renderer: THREE.WebGLRenderer,
  options: LightingRigOptions = {},
): LightingRig {
  const {
    shadowBounds = LIGHTING_CONFIG.SHADOW_CAMERA_BOUNDS,
    shadowMapSize = LIGHTING_CONFIG.SHADOW_MAP_SIZE,
    sunPosition = { x: 24, y: 26, z: 14 },
    fog,
  } = options

  // Sky
  const skyTexture = createSkyGradientTexture()
  scene.background = skyTexture
  scene.fog = fog
    ? new THREE.Fog(new THREE.Color(SCENE_COLORS.SKY_HORIZON), fog.near, fog.far)
    : null

  // Image-based lighting
  const pmrem = new THREE.PMREMGenerator(renderer)
  const roomEnvironment = new RoomEnvironment()
  const envTarget = pmrem.fromScene(roomEnvironment, 0.04)
  roomEnvironment.dispose()
  pmrem.dispose()
  scene.environment = envTarget.texture
  scene.environmentIntensity = LIGHTING_CONFIG.ENVIRONMENT_INTENSITY

  // Hemisphere fill (sky above, warm bedding bounce below)
  const hemisphere = new THREE.HemisphereLight(
    SCENE_COLORS.HEMI_SKY,
    SCENE_COLORS.HEMI_GROUND,
    LIGHTING_CONFIG.HEMISPHERE_INTENSITY,
  )
  scene.add(hemisphere)

  // Key light
  const sun = new THREE.DirectionalLight(SCENE_COLORS.SUN, LIGHTING_CONFIG.SUN_INTENSITY)
  sun.position.set(sunPosition.x, sunPosition.y, sunPosition.z)
  sun.castShadow = true
  sun.shadow.mapSize.set(shadowMapSize, shadowMapSize)
  const shadowCam = sun.shadow.camera
  shadowCam.left = -shadowBounds
  shadowCam.right = shadowBounds
  shadowCam.top = shadowBounds
  shadowCam.bottom = -shadowBounds
  shadowCam.near = 1
  shadowCam.far = 120
  shadowCam.updateProjectionMatrix()
  sun.shadow.bias = LIGHTING_CONFIG.SHADOW_BIAS
  sun.shadow.normalBias = LIGHTING_CONFIG.SHADOW_NORMAL_BIAS
  scene.add(sun)

  // Rim light from behind
  const rim = new THREE.DirectionalLight(SCENE_COLORS.RIM, LIGHTING_CONFIG.RIM_INTENSITY)
  rim.position.set(-16, 14, -20)
  scene.add(rim)

  function setShadowMapSize(size: number) {
    if (sun.shadow.mapSize.x === size) return
    sun.shadow.mapSize.set(size, size)
    // Force the shadow map to be reallocated at the new size
    sun.shadow.map?.dispose()
    sun.shadow.map = null
  }

  function dispose() {
    scene.remove(hemisphere, sun, rim)
    sun.dispose()
    rim.dispose()
    hemisphere.dispose()
    skyTexture.dispose()
    envTarget.dispose()
    if (scene.background === skyTexture) scene.background = null
    if (scene.environment === envTarget.texture) scene.environment = null
  }

  return { sun, hemisphere, rim, setShadowMapSize, dispose }
}
