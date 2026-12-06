import * as THREE from 'three'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js'
import { VignetteShader } from 'three/examples/jsm/shaders/VignetteShader.js'
import { LIGHTING_CONFIG, POSTPROCESSING_CONFIG } from '../../../constants/3d'
import { RENDER_QUALITY_PRESETS, type RenderQuality } from './renderQuality'

/**
 * Shared WebGL renderer + post-processing chain.
 *
 * Low tier renders straight to the canvas (tone mapping applied by the
 * renderer). Medium/high render through an EffectComposer:
 *   RenderPass (HDR, MSAA) → GTAO (high only) → OutputPass (tone map + sRGB) → Vignette
 */

/**
 * GTAO that ignores transparent meshes (clouds, glass, water, selection rings,
 * contact-shadow decals). Otherwise they write into the AO depth/normal buffer
 * and smudge dark halos onto whatever is behind them.
 */
class OpaqueGTAOPass extends GTAOPass {
  _overrideVisibility(): void {
    const cache = (this as unknown as { _visibilityCache: THREE.Object3D[] })._visibilityCache
    this.scene.traverse((object) => {
      if (!object.visible) return
      const isLineOrPoints = (object as THREE.Points).isPoints || (object as THREE.Line).isLine
      const material = (object as THREE.Mesh).material
      const isTransparent = Array.isArray(material)
        ? material.some(m => m.transparent)
        : !!material?.transparent
      if (isLineOrPoints || isTransparent) {
        object.visible = false
        cache.push(object)
      }
    })
  }
}

export interface RenderPipeline {
  renderer: THREE.WebGLRenderer
  render: () => void
  setSize: (width: number, height: number) => void
  setQuality: (quality: RenderQuality) => void
  getQuality: () => RenderQuality
  /** Called whenever the quality tier changes (e.g. to resize shadow maps) */
  onQualityChange: (callback: (quality: RenderQuality) => void) => void
  dispose: () => void
}

export function createRenderPipeline(
  canvas: HTMLCanvasElement,
  scene: THREE.Scene,
  camera: THREE.PerspectiveCamera,
  initialQuality: RenderQuality,
): RenderPipeline {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance',
  })
  renderer.outputColorSpace = THREE.SRGBColorSpace
  // Neutral keeps saturated cartoon colors close to their authored hue,
  // while still rolling off bright highlights gracefully.
  renderer.toneMapping = THREE.NeutralToneMapping
  renderer.toneMappingExposure = LIGHTING_CONFIG.TONE_MAPPING_EXPOSURE
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap
  renderer.localClippingEnabled = true

  let quality = initialQuality
  let width = Math.max(1, canvas.clientWidth)
  let height = Math.max(1, canvas.clientHeight)
  let composer: EffectComposer | null = null
  const qualityListeners: Array<(quality: RenderQuality) => void> = []

  function pixelRatio(): number {
    return Math.min(window.devicePixelRatio || 1, RENDER_QUALITY_PRESETS[quality].maxPixelRatio)
  }

  function buildComposer() {
    composer?.renderTarget1.dispose()
    composer?.renderTarget2.dispose()
    composer?.passes.forEach(pass => pass.dispose())
    composer = null

    const settings = RENDER_QUALITY_PRESETS[quality]
    if (!settings.postprocessing) return

    const pr = pixelRatio()
    const target = new THREE.WebGLRenderTarget(width * pr, height * pr, {
      type: THREE.HalfFloatType,
      samples: settings.msaaSamples,
    })
    composer = new EffectComposer(renderer, target)
    composer.setPixelRatio(pr)
    composer.setSize(width, height)

    composer.addPass(new RenderPass(scene, camera))

    if (settings.ambientOcclusion) {
      const ao = POSTPROCESSING_CONFIG.AO
      const gtao = new OpaqueGTAOPass(scene, camera, width * pr, height * pr)
      gtao.updateGtaoMaterial({
        radius: ao.RADIUS,
        distanceExponent: ao.DISTANCE_EXPONENT,
        thickness: ao.THICKNESS,
        scale: ao.SCALE,
        samples: ao.SAMPLES,
      })
      gtao.blendIntensity = ao.BLEND_INTENSITY
      composer.addPass(gtao)
    }

    composer.addPass(new OutputPass())

    if (settings.vignette) {
      const vignette = new ShaderPass(VignetteShader)
      vignette.uniforms.offset!.value = POSTPROCESSING_CONFIG.VIGNETTE.OFFSET
      vignette.uniforms.darkness!.value = POSTPROCESSING_CONFIG.VIGNETTE.DARKNESS
      composer.addPass(vignette)
    }
  }

  function applySize() {
    renderer.setPixelRatio(pixelRatio())
    renderer.setSize(width, height, false)
    camera.aspect = width / height
    camera.updateProjectionMatrix()
    if (composer) {
      composer.setPixelRatio(pixelRatio())
      composer.setSize(width, height)
    }
  }

  function setSize(newWidth: number, newHeight: number) {
    width = Math.max(1, newWidth)
    height = Math.max(1, newHeight)
    applySize()
  }

  function setQuality(newQuality: RenderQuality) {
    if (newQuality === quality && (composer !== null) === RENDER_QUALITY_PRESETS[quality].postprocessing) return
    quality = newQuality
    renderer.setPixelRatio(pixelRatio())
    buildComposer()
    applySize()
    qualityListeners.forEach(listener => listener(quality))
  }

  function render() {
    if (composer) {
      composer.render()
    } else {
      renderer.render(scene, camera)
    }
  }

  function dispose() {
    composer?.renderTarget1.dispose()
    composer?.renderTarget2.dispose()
    composer?.passes.forEach(pass => pass.dispose())
    composer = null
    qualityListeners.length = 0
    renderer.dispose()
  }

  renderer.setPixelRatio(pixelRatio())
  buildComposer()
  applySize()

  return {
    renderer,
    render,
    setSize,
    setQuality,
    getQuality: () => quality,
    onQualityChange: (callback) => { qualityListeners.push(callback) },
    dispose,
  }
}
