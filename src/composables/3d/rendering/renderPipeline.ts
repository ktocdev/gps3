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
 * GTAO with two extensions to how meshes enter its depth/normal buffer:
 *
 * - Transparent meshes (clouds, glass, water, selection rings, contact-shadow
 *   decals) are left out, as are meshes with `userData.aoExclude`. Otherwise
 *   they smudge dark halos onto whatever is behind them.
 * - A mesh can set `userData.aoMaterial` to draw itself with its own normal
 *   material. Meshes deformed in a vertex shader (the guinea pig's head turn,
 *   its shell fur) need this: the stock pass draws everything with one plain
 *   MeshNormalMaterial, so the AO would come from the undeformed shape and
 *   stay put while the visible model moves.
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
      if (isLineOrPoints || isTransparent || object.userData.aoExclude) {
        object.visible = false
        cache.push(object)
      }
    })
  }

  _renderOverride(
    renderer: THREE.WebGLRenderer,
    overrideMaterial: THREE.Material & { clearColor?: number; clearAlpha?: number },
    renderTarget: THREE.WebGLRenderTarget,
    clearColor?: number,
    clearAlpha?: number,
  ): void {
    let hasCustom = false
    if (overrideMaterial === this.normalMaterial) {
      this.scene.traverse((object) => {
        if (object.visible && object.userData.aoMaterial) hasCustom = true
      })
    }
    if (!hasCustom) {
      const base = GTAOPass.prototype as unknown as { _renderOverride: OpaqueGTAOPass['_renderOverride'] }
      base._renderOverride.call(this, renderer, overrideMaterial, renderTarget, clearColor, clearAlpha)
      return
    }

    // A scene.overrideMaterial would replace every mesh's material, so swap
    // them one by one instead: the mesh's own AO material, or the stock one
    const swaps: Array<[THREE.Mesh, THREE.Mesh['material']]> = []
    this.scene.traverse((object) => {
      const mesh = object as THREE.Mesh
      if (!mesh.isMesh) return
      swaps.push([mesh, mesh.material])
      mesh.material = (mesh.userData.aoMaterial as THREE.Material | undefined) ?? overrideMaterial
    })

    const originalClearColor = renderer.getClearColor(new THREE.Color())
    const originalClearAlpha = renderer.getClearAlpha()
    const originalAutoClear = renderer.autoClear
    renderer.setRenderTarget(renderTarget)
    renderer.autoClear = false
    const color = overrideMaterial.clearColor ?? clearColor
    if (color !== undefined && color !== null) {
      renderer.setClearColor(color)
      renderer.setClearAlpha(overrideMaterial.clearAlpha ?? clearAlpha ?? 0)
      renderer.clear()
    }
    renderer.render(this.scene, this.camera)

    for (const [mesh, material] of swaps) mesh.material = material
    renderer.autoClear = originalAutoClear
    renderer.setClearColor(originalClearColor)
    renderer.setClearAlpha(originalClearAlpha)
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
