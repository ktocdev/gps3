import type { Ref } from 'vue'
import * as THREE from 'three'
import { CAMERA_CONFIG, LIGHTING_CONFIG } from '../constants/3d'
import { disposeScene } from '../utils/three-cleanup'
import { createRenderPipeline, type RenderPipeline } from './3d/rendering/renderPipeline'
import { createLightingRig, type LightingRig } from './3d/rendering/lightingRig'
import { RENDER_QUALITY_PRESETS, type RenderQuality } from './3d/rendering/renderQuality'

export function use3DScene(canvasRef: Ref<HTMLCanvasElement | null>, initialQuality: RenderQuality = 'high') {
  // Scene
  const scene = new THREE.Scene()

  // Camera
  const camera = new THREE.PerspectiveCamera(
    CAMERA_CONFIG.FOV,
    1, // Aspect - set by the render pipeline
    CAMERA_CONFIG.NEAR,
    CAMERA_CONFIG.FAR,
  )
  camera.position.set(
    CAMERA_CONFIG.INITIAL_POSITION.x,
    CAMERA_CONFIG.INITIAL_POSITION.y,
    CAMERA_CONFIG.INITIAL_POSITION.z
  )
  camera.lookAt(0, 0, 0)

  // World Group (for rotation)
  const worldGroup = new THREE.Group()
  scene.add(worldGroup)

  let pipeline: RenderPipeline | null = null
  let lighting: LightingRig | null = null

  // Initialize renderer, post-processing and lighting (needs the canvas)
  function initRenderer() {
    if (!canvasRef.value) return null

    pipeline = createRenderPipeline(canvasRef.value, scene, camera, initialQuality)
    lighting = createLightingRig(scene, pipeline.renderer, {
      shadowMapSize: RENDER_QUALITY_PRESETS[initialQuality].shadowMapSize,
      fog: { near: LIGHTING_CONFIG.FOG_NEAR, far: LIGHTING_CONFIG.FOG_FAR },
    })
    pipeline.onQualityChange((quality) => {
      lighting?.setShadowMapSize(RENDER_QUALITY_PRESETS[quality].shadowMapSize)
    })

    return pipeline.renderer
  }

  // Handle canvas resize
  function handleResize() {
    if (!pipeline || !canvasRef.value) return
    pipeline.setSize(canvasRef.value.clientWidth, canvasRef.value.clientHeight)
  }

  function render() {
    pipeline?.render()
  }

  function setQuality(quality: RenderQuality) {
    pipeline?.setQuality(quality)
  }

  // Cleanup - dispose all Three.js resources
  function cleanup() {
    lighting?.dispose()
    lighting = null
    disposeScene(scene)
    pipeline?.dispose()
    pipeline = null
  }

  return {
    scene,
    camera,
    worldGroup,
    initRenderer,
    handleResize,
    render,
    setQuality,
    cleanup,
    getRenderer: () => pipeline?.renderer ?? null,
  }
}
