import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { reactive, ref, shallowRef, watch, type Ref } from 'vue'
import { createRenderPipeline, type RenderPipeline } from '../rendering/renderPipeline'
import { createLightingRig, type LightingRig } from '../rendering/lightingRig'
import { createContactShadows, type ContactShadows } from '../rendering/contactShadows'
import { RENDER_QUALITY_PRESETS, type RenderQuality } from '../rendering/renderQuality'
import { DEFAULT_MODEL_ID, findModel, type FocusPoint, type ModelDefinition } from './modelRegistry'
import { RUN_SPEED, WALK_SPEED } from '../../3d-models/characters/guineaPigWalk'

/**
 * Engine behind the 3D model viewer: scene, orbit camera, view presets,
 * display toggles and snapshots. UI-agnostic; the component binds to the
 * reactive settings and calls the actions.
 *
 * Camera angles are in degrees around the focus target, relative to the
 * model's front (+Z): azimuth 0 looks at the front, 90 at the model's left
 * side, elevation 90 looks straight down.
 */

export type ViewPresetId =
  | 'front'
  | 'three-quarter'
  | 'left'
  | 'right'
  | 'back'
  | 'three-quarter-back'
  | 'top'
  | 'under'

export interface ViewPreset {
  id: ViewPresetId
  label: string
  azimuth: number
  elevation: number
  /** Keyboard shortcut */
  key: string
}

export const VIEW_PRESETS: ViewPreset[] = [
  { id: 'front', label: 'Front', azimuth: 0, elevation: 0, key: '1' },
  { id: 'three-quarter', label: '¾ front', azimuth: 35, elevation: 15, key: '2' },
  { id: 'left', label: 'Left side', azimuth: 90, elevation: 0, key: '3' },
  { id: 'right', label: 'Right side', azimuth: -90, elevation: 0, key: '4' },
  { id: 'back', label: 'Back', azimuth: 180, elevation: 0, key: '5' },
  { id: 'three-quarter-back', label: '¾ back', azimuth: 145, elevation: 20, key: '6' },
  { id: 'top', label: 'Top', azimuth: 0, elevation: 89, key: '7' },
  { id: 'under', label: 'Underside', azimuth: 0, elevation: -60, key: '8' },
]

export type ViewerBackground = 'sky' | 'light' | 'dark'

/** The serializable part of the view (shareable in the URL) */
export interface ViewState {
  model: string
  focus: string
  azimuth: number
  elevation: number
  distance: number
  fov: number
}

export type ViewerGait = 'stand' | 'walk' | 'run'

export interface ViewerSettings extends ViewState {
  quality: RenderQuality
  background: ViewerBackground
  showGround: boolean
  showGrid: boolean
  showAxes: boolean
  showBounds: boolean
  wireframe: boolean
  showFur: boolean
  shadows: boolean
  animate: boolean
  holdPose: boolean
  /** Chin in the air; takes over from holdPose */
  lookUp: boolean
  /** Models that can walk: standing, walking or running on the spot */
  gait: ViewerGait
  /** Model units per second */
  walkSpeed: number
  runSpeed: number
  turntable: boolean
  turntableSpeed: number
}

export const WHOLE_MODEL_FOCUS = 'model'

const BACKGROUND_COLORS: Record<Exclude<ViewerBackground, 'sky'>, number> = {
  light: 0xdfe2e7,
  dark: 0x1d2025,
}

const GROUND_RADIUS = 8
/** Pebbles on the floor, scrolled past while a model walks */
const PEBBLE_COUNT = 140
const FRAME_MARGIN = 1.15
/** Box fits are exact at the corners, which rounded models never fill */
const BOX_FRAME_MARGIN = 1.0
const DEG = Math.PI / 180

export function useModelViewer(canvasRef: Ref<HTMLCanvasElement | null>) {
  const settings = reactive<ViewerSettings>({
    model: DEFAULT_MODEL_ID,
    focus: WHOLE_MODEL_FOCUS,
    azimuth: VIEW_PRESETS[1]!.azimuth,
    elevation: VIEW_PRESETS[1]!.elevation,
    distance: 6,
    fov: 40,
    quality: 'high',
    background: 'sky',
    showGround: true,
    showGrid: false,
    showAxes: false,
    showBounds: false,
    wireframe: false,
    showFur: true,
    shadows: true,
    animate: true,
    holdPose: false,
    lookUp: false,
    gait: 'stand',
    walkSpeed: WALK_SPEED,
    runSpeed: RUN_SPEED,
    turntable: false,
    turntableSpeed: 2,
  })

  /** Focus targets offered for the current model ("Whole model" plus its own) */
  const focusOptions = ref<Array<{ value: string; label: string }>>([])
  const currentModel = shallowRef<ModelDefinition | undefined>(undefined)
  /** Whether the current model has a walk cycle */
  const canWalk = ref(false)
  const canLookUp = ref(false)

  let scene: THREE.Scene | null = null
  let camera: THREE.PerspectiveCamera | null = null
  let controls: OrbitControls | null = null
  let pipeline: RenderPipeline | null = null
  let lighting: LightingRig | null = null
  let model: THREE.Group | null = null
  let ground: THREE.Mesh | null = null
  let grid: THREE.GridHelper | null = null
  let pebbles: THREE.InstancedMesh | null = null
  /** Distance walked so far; the floor scrolls back by this much */
  let walked = 0
  let axes: THREE.AxesHelper | null = null
  let bounds: THREE.Box3Helper | null = null
  let contactLayer: THREE.Group | null = null
  let contactShadow: ContactShadows | null = null
  let skyBackground: THREE.Scene['background'] = null
  let frameId: number | null = null
  let lastTime = 0
  let resizeObserver: ResizeObserver | null = null
  // Set while the viewer itself writes camera values, so the settings
  // watchers don't feed them straight back into the camera
  let syncingFromCamera = false
  // Focus target the camera was last framed on, so a focus change that
  // already went through frame() (model load, URL restore) isn't re-framed
  let framedFocus: string | null = null
  // The URL gave a camera distance: don't re-fit when the first model's file arrives
  let keepInitialView = false

  // ---------- Camera ----------

  function focusPoints(): FocusPoint[] {
    return (model?.userData.focusPoints as FocusPoint[] | undefined) ?? []
  }

  /** Focus target in world space plus the radius to fit (box: fit the model's bounds instead) */
  function resolveFocus(): { target: THREE.Vector3; radius: number; box?: THREE.Box3 } {
    if (model && settings.focus !== WHOLE_MODEL_FOCUS) {
      const point = focusPoints().find(p => p.label === settings.focus)
      if (point) {
        model.updateMatrixWorld(true)
        return { target: model.localToWorld(point.target.clone()), radius: point.radius }
      }
    }
    const box = modelBox()
    // Empty while a model file is still loading
    if (!box.isEmpty()) {
      const sphere = box.getBoundingSphere(new THREE.Sphere())
      return { target: sphere.center, radius: Math.max(sphere.radius, 0.2), box }
    }
    return { target: new THREE.Vector3(0, 1, 0), radius: 2 }
  }

  function modelBox(): THREE.Box3 {
    const box = new THREE.Box3()
    if (model) box.setFromObject(model)
    return box
  }

  function fitDistance(radius: number): number {
    return (radius * FRAME_MARGIN) / Math.sin((settings.fov * DEG) / 2)
  }

  /**
   * Distance at which every corner of the box fits in the frame, looking
   * from the current angle at target. Much tighter than a bounding sphere
   * for long shapes like a guinea pig seen from the front.
   */
  function fitBoxDistance(box: THREE.Box3, target: THREE.Vector3): number {
    const az = settings.azimuth * DEG
    const el = THREE.MathUtils.clamp(settings.elevation, -89.9, 89.9) * DEG
    // Unit vector from target toward the camera, and the camera's screen axes
    const back = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el))
    const right = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), back).normalize()
    const up = new THREE.Vector3().crossVectors(back, right)
    const tanV = Math.tan((settings.fov * DEG) / 2)
    const tanH = tanV * (camera?.aspect ?? 1)
    let distance = 0
    const corner = new THREE.Vector3()
    for (let i = 0; i < 8; i++) {
      corner.set(
        i & 1 ? box.max.x : box.min.x,
        i & 2 ? box.max.y : box.min.y,
        i & 4 ? box.max.z : box.min.z,
      ).sub(target)
      // Corners nearer the camera (positive along back) need more room
      const toward = corner.dot(back)
      distance = Math.max(
        distance,
        Math.abs(corner.dot(up)) / tanV + toward,
        Math.abs(corner.dot(right)) / tanH + toward,
      )
    }
    return distance * BOX_FRAME_MARGIN
  }

  /** Place the camera from the current angle/distance settings */
  function applyOrbit() {
    if (!camera || !controls) return
    const az = settings.azimuth * DEG
    const el = THREE.MathUtils.clamp(settings.elevation, -89.9, 89.9) * DEG
    const offset = new THREE.Vector3(
      Math.sin(az) * Math.cos(el),
      Math.sin(el),
      Math.cos(az) * Math.cos(el),
    ).multiplyScalar(settings.distance)
    camera.position.copy(controls.target).add(offset)
    camera.lookAt(controls.target)
    controls.update()
  }

  /** Read angles and distance back from the camera after mouse orbiting */
  function syncFromCamera() {
    if (!camera || !controls) return
    const offset = camera.position.clone().sub(controls.target)
    const distance = offset.length()
    if (distance < 1e-6) return
    syncingFromCamera = true
    settings.distance = round(distance, 2)
    settings.elevation = round(Math.asin(THREE.MathUtils.clamp(offset.y / distance, -1, 1)) / DEG, 1)
    settings.azimuth = round(Math.atan2(offset.x, offset.z) / DEG, 1)
    syncingFromCamera = false
  }

  /** Aim at the focus target and fit it in view, keeping the current angle */
  function frame() {
    if (!controls) return
    const { target, radius, box } = resolveFocus()
    framedFocus = settings.focus
    controls.target.copy(target)
    settings.distance = round(box ? fitBoxDistance(box, target) : fitDistance(radius), 2)
    applyOrbit()
  }

  function setView(id: ViewPresetId) {
    const preset = VIEW_PRESETS.find(p => p.id === id)
    if (!preset) return
    settings.turntable = false
    settings.azimuth = preset.azimuth
    settings.elevation = preset.elevation
    applyOrbit()
  }

  /** Change the lens while keeping the subject the same size on screen */
  function setFov(fov: number) {
    if (!camera) return
    const before = Math.tan((settings.fov * DEG) / 2)
    const after = Math.tan((fov * DEG) / 2)
    settings.distance = round(settings.distance * (before / after), 2)
    settings.fov = fov
  }

  function resetView() {
    settings.focus = WHOLE_MODEL_FOCUS
    settings.fov = 40
    settings.turntable = false
    setView('three-quarter')
    frame()
  }

  // ---------- Model ----------

  function disposeObject(object: THREE.Object3D) {
    object.traverse(child => {
      if (child instanceof THREE.Mesh) {
        child.geometry.dispose()
        const materials = Array.isArray(child.material) ? child.material : [child.material]
        materials.forEach(material => {
          ;(material as THREE.MeshBasicMaterial).map?.dispose()
          material.dispose()
        })
        child.customDepthMaterial?.dispose()
        ;(child.userData.aoMaterial as THREE.Material | undefined)?.dispose()
      }
    })
  }

  function loadModel(id: string, { keepView = false } = {}) {
    if (!scene) return
    keepInitialView = false
    const definition = findModel(id) ?? findModel(DEFAULT_MODEL_ID)!
    if (model) {
      disposeObject(model)
      scene.remove(model)
      model = null
    }
    try {
      model = definition.factory()
    } catch (error) {
      console.error(`Error loading model ${definition.id}:`, error)
      return
    }
    model.position.set(...(definition.position ?? [0, 0, 0]))
    model.rotation.set(...(definition.rotation ?? [0, 0, 0]))
    scene.add(model)
    currentModel.value = definition
    settings.model = definition.id
    canWalk.value = model.userData.walkSpeed !== undefined
    canLookUp.value = model.userData.lookUp !== undefined

    focusOptions.value = [
      { value: WHOLE_MODEL_FOCUS, label: 'Whole model' },
      ...focusPoints().map(p => ({ value: p.label, label: p.label })),
    ]
    if (!focusOptions.value.some(o => o.value === settings.focus)) settings.focus = WHOLE_MODEL_FOCUS

    presentModel(keepView)
    // Models loaded from a file fill in later: present them again once ready
    const loading = model
    const ready = loading.userData.ready as Promise<void> | undefined
    ready?.then(() => {
      if (model === loading) presentModel(keepView || keepInitialView)
      else disposeObject(loading)
    }).catch(error => console.error(`Error loading model ${definition.id}:`, error))
  }

  /** Apply display settings to the current model and aim the camera at it */
  function presentModel(keepView: boolean) {
    applyModelDisplay()
    applyHelpers()
    updateBounds()
    updateContactShadow()
    if (keepView && controls) {
      framedFocus = settings.focus
      controls.target.copy(resolveFocus().target)
      applyOrbit()
    } else {
      frame()
    }
  }

  // ---------- Display ----------

  function applyModelDisplay() {
    model?.traverse(child => {
      if (child.name === 'fur') child.visible = settings.showFur
      if (child instanceof THREE.Mesh) {
        const materials = Array.isArray(child.material) ? child.material : [child.material]
        for (const material of materials) {
          if ('wireframe' in material) (material as THREE.MeshStandardMaterial).wireframe = settings.wireframe
        }
      }
    })
  }

  function updateBounds() {
    if (!scene) return
    if (bounds) {
      scene.remove(bounds)
      bounds.dispose()
      bounds = null
    }
    if (settings.showBounds && model) {
      bounds = new THREE.Box3Helper(modelBox(), 0xff3d7f)
      scene.add(bounds)
    }
  }

  /**
   * Soft blob under grounded models, as in the game. The sun's shadow map
   * alone leaves a lit gap where a body sits just above the floor.
   */
  function updateContactShadow() {
    contactShadow?.dispose()
    contactShadow = null
    if (!contactLayer || !model) return
    // Size it from the solid parts (shadow casters), not whiskers or fur tips
    const box = new THREE.Box3()
    model.updateMatrixWorld(true)
    model.traverse(child => {
      if (child instanceof THREE.Mesh && child.castShadow && child.visible) box.expandByObject(child)
    })
    if (box.isEmpty() || box.min.y > 0.35) return
    const size = box.getSize(new THREE.Vector3())
    const center = box.getCenter(new THREE.Vector3())
    contactShadow = createContactShadows(contactLayer, {
      width: size.x * 1.15,
      length: size.z * 1.05,
      forwardOffset: center.z - model.position.z,
      opacity: 0.5,
    })
    contactShadow.sync(new Map([['model', model]]))
  }

  function applyBackground() {
    if (!scene) return
    scene.background = settings.background === 'sky'
      ? skyBackground
      : new THREE.Color(BACKGROUND_COLORS[settings.background])
  }

  function applyHelpers() {
    if (ground) ground.visible = settings.showGround
    if (grid) grid.visible = settings.showGrid
    if (axes) axes.visible = settings.showAxes
    if (lighting) lighting.sun.castShadow = settings.shadows
    if (contactLayer) contactLayer.visible = settings.shadows && settings.showGround
    // Models may carry their own contact blobs (e.g. the guinea pig's head)
    model?.traverse(child => {
      if (child.name.endsWith('contact-shadow')) child.visible = settings.shadows && settings.showGround
    })
  }

  // ---------- Walking floor ----------

  /** Small stones to judge foot planting against, shown while walking */
  function createPebbles(): THREE.InstancedMesh {
    const mesh = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.035, 8, 5).scale(1, 0.35, 1),
      new THREE.MeshStandardMaterial({ color: 0x6f8f66, roughness: 0.95 }),
      PEBBLE_COUNT,
    )
    mesh.frustumCulled = false
    mesh.receiveShadow = true
    mesh.userData.aoExclude = true
    mesh.userData.spots = Array.from({ length: PEBBLE_COUNT }, () => ({
      x: (Math.random() * 2 - 1) * GROUND_RADIUS * 0.7,
      z: Math.random(),
      size: 0.6 + Math.random() * 0.9,
    }))
    return mesh
  }

  /** Move the floor back under the walking model */
  function scrollFloor(distance: number) {
    walked += distance
    // Grid lines are one unit apart, so wrapping by a unit is invisible
    if (grid) grid.position.z = -(walked % 1)
    if (!pebbles) return
    pebbles.visible = settings.showGround && canWalk.value && settings.gait !== 'stand'
    if (!pebbles.visible) return
    const matrix = new THREE.Matrix4()
    const spots = pebbles.userData.spots as Array<{ x: number; z: number; size: number }>
    spots.forEach((spot, index) => {
      // Each stone loops along its own chord of the round floor
      const half = Math.sqrt(GROUND_RADIUS ** 2 - spot.x ** 2) - 0.1
      const z = half - ((walked + spot.z * half * 2) % (half * 2))
      matrix.makeScale(spot.size, spot.size, spot.size).setPosition(spot.x, 0.005, z)
      pebbles!.setMatrixAt(index, matrix)
    })
    pebbles.instanceMatrix.needsUpdate = true
  }

  // ---------- Snapshot ----------

  /** Render the current frame and download it as a PNG */
  function saveSnapshot() {
    const canvas = canvasRef.value
    if (!canvas || !pipeline) return
    pipeline.render() // capture in the same task, before the buffer clears
    const url = canvas.toDataURL('image/png')
    const link = document.createElement('a')
    const view = `az${Math.round(settings.azimuth)}-el${Math.round(settings.elevation)}`
    link.download = `${settings.model}-${settings.focus === WHOLE_MODEL_FOCUS ? 'model' : settings.focus.toLowerCase().replace(/\s+/g, '-')}-${view}.png`
    link.href = url
    link.click()
  }

  // ---------- View state (URL) ----------

  function getViewState(): ViewState {
    return {
      model: settings.model,
      focus: settings.focus,
      azimuth: settings.azimuth,
      elevation: settings.elevation,
      distance: settings.distance,
      fov: settings.fov,
    }
  }

  // ---------- Lifecycle ----------

  function init(initial: Partial<ViewState> = {}) {
    const canvas = canvasRef.value
    if (!canvas) return

    scene = new THREE.Scene()
    camera = new THREE.PerspectiveCamera(settings.fov, 1, 0.05, 200)
    pipeline = createRenderPipeline(canvas, scene, camera, settings.quality)
    lighting = createLightingRig(scene, pipeline.renderer, {
      shadowBounds: 12,
      shadowMapSize: RENDER_QUALITY_PRESETS[settings.quality].shadowMapSize,
    })
    skyBackground = scene.background

    ground = new THREE.Mesh(
      new THREE.CircleGeometry(GROUND_RADIUS, 64),
      new THREE.MeshStandardMaterial({ color: 0x8fbc8f, roughness: 0.85 }),
    )
    ground.rotation.x = -Math.PI / 2
    ground.receiveShadow = true
    scene.add(ground)

    grid = new THREE.GridHelper(GROUND_RADIUS * 2, GROUND_RADIUS * 2, 0x666666, 0x444444)
    grid.position.y = 0.005
    scene.add(grid)

    pebbles = createPebbles()
    scene.add(pebbles)

    contactLayer = new THREE.Group()
    scene.add(contactLayer)

    axes = new THREE.AxesHelper(2.5)
    axes.position.y = 0.01
    scene.add(axes)

    controls = new OrbitControls(camera, canvas)
    controls.enableDamping = true
    controls.dampingFactor = 0.12
    controls.minDistance = 0.3
    controls.maxDistance = 60
    controls.zoomToCursor = true
    controls.addEventListener('change', syncFromCamera)
    // Mouse/touch orbiting takes over from the turntable
    controls.addEventListener('start', () => { settings.turntable = false })

    applyHelpers()
    applyBackground()

    const parent = canvas.parentElement ?? canvas
    resizeObserver = new ResizeObserver(() => {
      pipeline?.setSize(canvas.clientWidth, canvas.clientHeight)
    })
    resizeObserver.observe(parent)
    pipeline.setSize(canvas.clientWidth, canvas.clientHeight)

    // Initial model and view (from the URL when given)
    syncingFromCamera = true
    if (initial.fov) settings.fov = initial.fov
    if (initial.focus) settings.focus = initial.focus
    camera.fov = settings.fov
    camera.updateProjectionMatrix()
    syncingFromCamera = false
    loadModel(initial.model ?? settings.model)
    if (initial.azimuth !== undefined || initial.elevation !== undefined || initial.distance !== undefined) {
      if (initial.azimuth !== undefined) settings.azimuth = initial.azimuth
      if (initial.elevation !== undefined) settings.elevation = initial.elevation
      if (initial.distance !== undefined) {
        settings.distance = initial.distance
        keepInitialView = true
      }
      applyOrbit()
    }

    // Dev-only handle for poking at the scene from the console
    if (import.meta.env.DEV) {
      ;(window as unknown as Record<string, unknown>).__modelViewer = {
        get scene() { return scene },
        get camera() { return camera },
        get controls() { return controls },
        get model() { return model },
        get renderer() { return pipeline?.renderer },
        settings,
      }
    }

    animate(0)
  }

  function animate(time: number) {
    if (!pipeline || !scene || !camera || !controls) return
    frameId = requestAnimationFrame(animate)
    const delta = lastTime ? Math.min((time - lastTime) / 1000, 0.1) : 0
    lastTime = time

    if (model && settings.animate) {
      model.userData.holdPose = settings.holdPose
      if (canLookUp.value) model.userData.lookUp = settings.lookUp
      if (canWalk.value) model.userData.walkSpeed = { stand: 0, walk: settings.walkSpeed, run: settings.runSpeed }[settings.gait]
      const update = model.userData.update as ((dt: number) => void) | undefined
      if (update) update(delta)
      else currentModel.value?.animate?.(model, delta)
      scrollFloor(((model.userData.travelSpeed as number | undefined) ?? 0) * delta)
    }

    controls.autoRotate = settings.turntable
    controls.autoRotateSpeed = settings.turntableSpeed
    controls.update(delta)
    pipeline.render()
  }

  function dispose() {
    if (frameId !== null) cancelAnimationFrame(frameId)
    frameId = null
    resizeObserver?.disconnect()
    controls?.dispose()
    if (model) disposeObject(model)
    contactShadow?.dispose()
    bounds?.dispose()
    grid?.dispose()
    axes?.dispose()
    pebbles?.geometry.dispose()
    ;(pebbles?.material as THREE.Material | undefined)?.dispose()
    pebbles?.dispose()
    ground?.geometry.dispose()
    ;(ground?.material as THREE.Material | undefined)?.dispose()
    lighting?.dispose()
    pipeline?.dispose()
    scene = camera = controls = pipeline = lighting = model = contactLayer = null
    contactShadow = null
    pebbles = null
  }

  // ---------- Settings → scene ----------

  // Camera watchers run synchronously so the syncingFromCamera guard holds:
  // values read back from mouse orbiting must not be pushed into the camera
  watch(() => [settings.azimuth, settings.elevation, settings.distance], () => {
    if (!syncingFromCamera) applyOrbit()
  }, { flush: 'sync' })
  watch(() => settings.fov, fov => {
    if (!camera) return
    camera.fov = fov
    camera.updateProjectionMatrix()
    if (!syncingFromCamera) applyOrbit()
  }, { flush: 'sync' })
  watch(() => settings.focus, focus => {
    if (focus !== framedFocus) frame()
  })
  watch(() => settings.quality, quality => {
    pipeline?.setQuality(quality)
    lighting?.setShadowMapSize(RENDER_QUALITY_PRESETS[quality].shadowMapSize)
  })
  watch(() => settings.background, applyBackground)
  watch(() => [settings.showGround, settings.showGrid, settings.showAxes, settings.shadows], applyHelpers)
  watch(() => [settings.showFur, settings.wireframe], applyModelDisplay)
  watch(() => settings.showBounds, updateBounds)

  return {
    settings,
    focusOptions,
    currentModel,
    canWalk,
    canLookUp,
    init,
    dispose,
    loadModel,
    setView,
    setFov,
    frame,
    resetView,
    saveSnapshot,
    getViewState,
  }
}

function round(value: number, digits: number): number {
  const scale = 10 ** digits
  return Math.round(value * scale) / scale
}

// ---------- URL query <-> view state ----------

/** Short query keys keep shared links readable */
const QUERY_KEYS: Record<keyof ViewState, string> = {
  model: 'model',
  focus: 'focus',
  azimuth: 'az',
  elevation: 'el',
  distance: 'dist',
  fov: 'fov',
}

export function viewStateToQuery(state: ViewState): Record<string, string> {
  return {
    [QUERY_KEYS.model]: state.model,
    ...(state.focus !== WHOLE_MODEL_FOCUS ? { [QUERY_KEYS.focus]: state.focus } : {}),
    [QUERY_KEYS.azimuth]: String(round(state.azimuth, 1)),
    [QUERY_KEYS.elevation]: String(round(state.elevation, 1)),
    [QUERY_KEYS.distance]: String(round(state.distance, 2)),
    [QUERY_KEYS.fov]: String(round(state.fov, 0)),
  }
}

export function queryToViewState(query: Record<string, unknown>): Partial<ViewState> {
  const text = (key: keyof ViewState) => {
    const value = query[QUERY_KEYS[key]]
    return typeof value === 'string' && value !== '' ? value : undefined
  }
  const number = (key: keyof ViewState) => {
    const value = Number(text(key))
    return Number.isFinite(value) && text(key) !== undefined ? value : undefined
  }
  const state: Partial<ViewState> = {}
  const model = text('model')
  const focus = text('focus')
  const azimuth = number('azimuth')
  const elevation = number('elevation')
  const distance = number('distance')
  const fov = number('fov')
  if (model) state.model = model
  if (focus) state.focus = focus
  if (azimuth !== undefined) state.azimuth = azimuth
  if (elevation !== undefined) state.elevation = THREE.MathUtils.clamp(elevation, -89, 89)
  if (distance !== undefined && distance > 0) state.distance = distance
  if (fov !== undefined) state.fov = THREE.MathUtils.clamp(fov, 10, 75)
  return state
}
