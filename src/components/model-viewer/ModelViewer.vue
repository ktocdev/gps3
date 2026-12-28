<template>
  <div :class="['model-viewer', `model-viewer--${layout}`]">
    <!-- Stage -->
    <div
      ref="stageRef"
      :class="['model-viewer__stage', { 'model-viewer__stage--list-open': listOpen }]"
    >
      <canvas ref="canvasRef" class="model-viewer__canvas"></canvas>

      <img
        v-if="reference.url && reference.visible"
        :src="reference.url"
        alt=""
        :class="['model-viewer__reference', { 'model-viewer__reference--flipped': reference.flip }]"
        :style="{ opacity: reference.opacity / 100 }"
      >

      <div class="model-viewer__hud">
        <div class="model-viewer__info">
          <div class="model-viewer__info-title">{{ currentModel?.name ?? 'No model' }}</div>
          <div v-if="currentModel?.description" class="model-viewer__info-text">{{ currentModel.description }}</div>
        </div>

        <div class="model-viewer__readout">
          az {{ settings.azimuth.toFixed(0) }}° · el {{ settings.elevation.toFixed(0) }}° ·
          dist {{ settings.distance.toFixed(2) }} · fov {{ settings.fov.toFixed(0) }}°
          <template v-if="activePreset"> · {{ activePreset.label }}</template>
        </div>
      </div>

      <!-- Model list: collapsible sidebar over the canvas -->
      <SidePanel3D
        :is-open="listOpen"
        side="left"
        color="violet"
        title="Models"
        icon="🎨"
        @toggle="listOpen = !listOpen"
      >
        <div class="model-viewer__models">
          <input
            v-model="search"
            class="model-viewer__search"
            type="search"
            placeholder="Search models…"
            aria-label="Search models"
          >
          <div class="model-viewer__model-groups">
            <div v-for="category in filteredCategories" :key="category.id" class="model-viewer__model-group">
              <div class="model-viewer__group-label">{{ category.icon }} {{ category.label }}</div>
              <button
                v-for="definition in category.models"
                :key="definition.id"
                type="button"
                :class="[
                  'model-viewer__model-item',
                  { 'model-viewer__model-item--selected': settings.model === definition.id }
                ]"
                @click="selectModel(definition.id)"
              >
                {{ definition.name }}
              </button>
            </div>
            <p v-if="filteredCategories.length === 0" class="model-viewer__empty">No models match</p>
          </div>
        </div>
      </SidePanel3D>

      <div class="model-viewer__view-bar" role="toolbar" aria-label="Camera views">
        <button
          v-for="preset in VIEW_PRESETS"
          :key="preset.id"
          type="button"
          :class="['model-viewer__view-button', { 'model-viewer__view-button--active': activePreset?.id === preset.id }]"
          :title="`${preset.label} (${preset.key})`"
          @click="viewer.setView(preset.id)"
        >
          {{ preset.label }}
        </button>
        <button type="button" class="model-viewer__view-button" title="Frame focus (F)" @click="viewer.frame()">
          Frame
        </button>
        <button
          v-if="canWalk"
          type="button"
          :class="['model-viewer__view-button', { 'model-viewer__view-button--active': settings.gait === 'walk' }]"
          :aria-pressed="settings.gait === 'walk'"
          title="Walk on/off (M)"
          @click="toggleGait('walk')"
        >
          Walk
        </button>
        <button
          v-if="canWalk"
          type="button"
          :class="['model-viewer__view-button', { 'model-viewer__view-button--active': settings.gait === 'run' }]"
          :aria-pressed="settings.gait === 'run'"
          title="Run on/off (N)"
          @click="toggleGait('run')"
        >
          Run
        </button>
        <button
          v-if="canLookUp"
          type="button"
          :class="['model-viewer__view-button', { 'model-viewer__view-button--active': settings.lookUp }]"
          :aria-pressed="settings.lookUp"
          title="Look up on/off (U)"
          @click="toggleLookUp"
        >
          Look up
        </button>
      </div>
    </div>

    <!-- Controls: grid of columns below the canvas (camera | display | motion, reference, snapshot) -->
    <div class="model-viewer__controls panel-row panel-row--grid-3">
      <div class="model-viewer__column">
        <section class="model-viewer__section">
          <h3 class="model-viewer__section-title">Camera</h3>
          <Select
            :model-value="settings.focus"
            :options="focusOptions"
            label="Focus"
            size="sm"
            @update:model-value="value => settings.focus = String(value)"
          />
          <SliderField
            v-model="settings.azimuth"
            label="Azimuth"
            :min="-180"
            :max="180"
            :step="1"
            suffix="°"
            size="sm"
          />
          <SliderField
            v-model="settings.elevation"
            label="Elevation"
            :min="-89"
            :max="89"
            :step="1"
            suffix="°"
            size="sm"
          />
          <SliderField
            v-model="settings.distance"
            label="Distance"
            :min="0.3"
            :max="30"
            :step="0.05"
            size="sm"
          />
          <SliderField
            :model-value="settings.fov"
            label="Lens (FOV)"
            :min="10"
            :max="75"
            :step="1"
            suffix="°"
            size="sm"
            @update:model-value="viewer.setFov"
          />
          <div class="model-viewer__row">
            <Button variant="secondary" size="sm" @click="viewer.resetView()">Reset view</Button>
            <Button variant="secondary" size="sm" @click="copyLink">{{ copied ? 'Copied!' : 'Copy link' }}</Button>
          </div>
        </section>
      </div>

      <div class="model-viewer__column">
        <section class="model-viewer__section">
          <h3 class="model-viewer__section-title">Display</h3>
          <ToggleGroup v-model="settings.background" :options="backgroundOptions" />
          <div class="model-viewer__checks">
            <CheckboxField v-model="settings.showGround" label="Ground" size="sm" />
            <CheckboxField v-model="settings.shadows" label="Shadows" size="sm" />
            <CheckboxField v-model="settings.showGrid" label="Grid (G)" size="sm" />
            <CheckboxField v-model="settings.showAxes" label="Axes" size="sm" />
            <CheckboxField v-model="settings.showBounds" label="Bounds" size="sm" />
            <CheckboxField v-model="settings.wireframe" label="Wireframe (W)" size="sm" />
            <CheckboxField v-model="settings.showFur" label="Fur" size="sm" />
          </div>
          <ToggleGroup v-model="settings.quality" :options="qualityOptions" />
        </section>
      </div>

      <div class="model-viewer__column">
        <section class="model-viewer__section">
          <h3 class="model-viewer__section-title">Motion</h3>
          <CheckboxField v-model="settings.animate" label="Animation (Space)" size="sm" />
          <CheckboxField v-model="settings.holdPose" label="Hold head forward (P)" size="sm" />
          <CheckboxField v-if="canLookUp" v-model="settings.lookUp" label="Look up (U)" size="sm" />
          <template v-if="canWalk">
            <CheckboxField :model-value="settings.gait === 'walk'" label="Walk (M)" size="sm" @update:model-value="toggleGait('walk')" />
            <SliderField
              v-if="settings.gait === 'walk'"
              v-model="settings.walkSpeed"
              label="Walking speed"
              :min="0.3"
              :max="1.2"
              :step="0.1"
              size="sm"
            />
            <CheckboxField :model-value="settings.gait === 'run'" label="Run (N)" size="sm" @update:model-value="toggleGait('run')" />
            <SliderField
              v-if="settings.gait === 'run'"
              v-model="settings.runSpeed"
              label="Running speed"
              :min="1.8"
              :max="5"
              :step="0.1"
              size="sm"
            />
          </template>
          <CheckboxField v-model="settings.turntable" label="Turntable (T)" size="sm" />
          <SliderField
            v-if="settings.turntable"
            v-model="settings.turntableSpeed"
            label="Turntable speed"
            :min="-10"
            :max="10"
            :step="0.5"
            size="sm"
          />
        </section>

        <section class="model-viewer__section">
          <h3 class="model-viewer__section-title">Reference image</h3>
          <label class="model-viewer__file">
            <input type="file" accept="image/*" class="model-viewer__file-input" @change="loadReference">
            <span class="model-viewer__file-label">{{ reference.name || 'Choose image…' }}</span>
          </label>
          <template v-if="reference.url">
            <SliderField v-model="reference.opacity" label="Opacity" :min="5" :max="100" :step="5" suffix="%" size="sm" />
            <div class="model-viewer__checks">
              <CheckboxField v-model="reference.visible" label="Show" size="sm" />
              <CheckboxField v-model="reference.flip" label="Flip" size="sm" />
            </div>
            <Button variant="tertiary" size="sm" @click="clearReference">Remove</Button>
          </template>
        </section>

        <section class="model-viewer__section">
          <Button variant="primary" size="sm" full-width @click="viewer.saveSnapshot()">Save snapshot (S)</Button>
          <p class="model-viewer__keys">
            Keys: 1–8 views · F frame · R reset · drag to orbit · right-drag to pan · scroll to zoom
          </p>
        </section>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, reactive, ref, watch } from 'vue'
import Button from '../basic/Button.vue'
import CheckboxField from '../basic/CheckboxField.vue'
import Select from '../basic/Select.vue'
import SliderField from '../basic/SliderField.vue'
import ToggleGroup from '../basic/ToggleGroup.vue'
import SidePanel3D from '../game/SidePanel3D.vue'
import { MODEL_REGISTRY } from '../../composables/3d/viewer/modelRegistry'
import {
  VIEW_PRESETS,
  useModelViewer,
  viewStateToQuery,
  type ViewState,
} from '../../composables/3d/viewer/useModelViewer'

interface Props {
  /** 'page' fills the window (the /models route); 'embedded' sits inside a panel */
  layout?: 'page' | 'embedded'
  /** Starting model and camera, e.g. restored from the URL */
  initialView?: Partial<ViewState>
}

const props = withDefaults(defineProps<Props>(), {
  layout: 'embedded',
  initialView: () => ({}),
})

const emit = defineEmits<{
  (e: 'view-change', state: ViewState): void
}>()

const canvasRef = ref<HTMLCanvasElement | null>(null)
const stageRef = ref<HTMLElement | null>(null)
const viewer = useModelViewer(canvasRef)
const { settings, focusOptions, currentModel, canWalk, canLookUp } = viewer

const backgroundOptions = [
  { value: 'sky', label: 'Sky' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
]
const qualityOptions = [
  { value: 'low', label: 'Low' },
  { value: 'medium', label: 'Medium' },
  { value: 'high', label: 'High' },
]

// ---------- Models ----------

// Sidebar starts open where there's room beside the model, and remembers the choice
const LIST_OPEN_KEY = 'gps3:model-viewer:list-open'
const storedListOpen = localStorage.getItem(LIST_OPEN_KEY)
const listOpen = ref(storedListOpen !== null ? storedListOpen === 'true' : window.innerWidth >= 1024)
watch(listOpen, open => localStorage.setItem(LIST_OPEN_KEY, String(open)))

const search = ref('')
const filteredCategories = computed(() => {
  const term = search.value.trim().toLowerCase()
  if (!term) return MODEL_REGISTRY
  return MODEL_REGISTRY
    .map(category => ({
      ...category,
      models: category.models.filter(m => `${m.name} ${m.id} ${m.description ?? ''}`.toLowerCase().includes(term)),
    }))
    .filter(category => category.models.length > 0)
})

function selectModel(id: string) {
  viewer.loadModel(id, { keepView: true })
}

// ---------- Motion ----------

/** Start walking or running, or stand still again */
function toggleGait(gait: 'walk' | 'run') {
  settings.gait = settings.gait === gait ? 'stand' : gait
  if (settings.gait !== 'stand') settings.animate = true // moving needs the animation running
}

function toggleLookUp() {
  settings.lookUp = !settings.lookUp
  if (settings.lookUp) settings.animate = true
}

// ---------- Views ----------

/** The preset the camera currently sits on, if any */
const activePreset = computed(() => VIEW_PRESETS.find(p =>
  Math.abs(angleDiff(p.azimuth, settings.azimuth)) < 0.5 && Math.abs(p.elevation - settings.elevation) < 0.5,
))

function angleDiff(a: number, b: number): number {
  return ((a - b + 540) % 360) - 180
}

const copied = ref(false)
async function copyLink() {
  const query = new URLSearchParams(viewStateToQuery(viewer.getViewState()))
  const url = `${window.location.origin}${import.meta.env.BASE_URL}models?${query}`
  try {
    await navigator.clipboard.writeText(url)
    copied.value = true
    setTimeout(() => { copied.value = false }, 1500)
  } catch (error) {
    console.warn('Could not copy link:', error)
  }
}

watch(
  () => [settings.model, settings.focus, settings.azimuth, settings.elevation, settings.distance, settings.fov],
  () => emit('view-change', viewer.getViewState()),
)

// ---------- Reference image ----------

const reference = reactive({ url: '', name: '', opacity: 50, visible: true, flip: false })

function loadReference(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  clearReference()
  reference.url = URL.createObjectURL(file)
  reference.name = file.name
  reference.visible = true
  input.value = ''
}

function clearReference() {
  if (reference.url) URL.revokeObjectURL(reference.url)
  reference.url = ''
  reference.name = ''
}

// ---------- Keyboard ----------

function handleKey(event: KeyboardEvent) {
  if (event.ctrlKey || event.metaKey || event.altKey) return
  const target = event.target
  if (target instanceof Element && target.closest('input, textarea, select, [contenteditable="true"]')) return

  const preset = VIEW_PRESETS.find(p => p.key === event.key)
  if (preset) {
    viewer.setView(preset.id)
    event.preventDefault()
    return
  }

  switch (event.key.toLowerCase()) {
    case 'f': viewer.frame(); break
    case 'r': viewer.resetView(); break
    case 'p': settings.holdPose = !settings.holdPose; break
    case ' ': settings.animate = !settings.animate; break
    case 'm': if (canWalk.value) toggleGait('walk'); break
    case 'n': if (canWalk.value) toggleGait('run'); break
    case 'u': if (canLookUp.value) toggleLookUp(); break
    case 't': settings.turntable = !settings.turntable; break
    case 'g': settings.showGrid = !settings.showGrid; break
    case 'w': settings.wireframe = !settings.wireframe; break
    case 's': viewer.saveSnapshot(); break
    default: return
  }
  event.preventDefault()
}

onMounted(() => {
  viewer.init(props.initialView)
  window.addEventListener('keydown', handleKey)
})

onUnmounted(() => {
  window.removeEventListener('keydown', handleKey)
  clearReference()
  viewer.dispose()
})
</script>

<style>
/* ---------- Layout ----------
 * Stage on top with the model list as a collapsible sidebar over it;
 * the control columns below come from the panel-row--grid-3 framework (panel.css).
 */
.model-viewer {
  --model-viewer-stage-size: 60vh;
  display: grid;
  grid-template-areas:
    'stage'
    'controls';
  gap: var(--space-3);
  container-type: inline-size;
  container-name: model-viewer;
}

.model-viewer__stage { grid-area: stage; }
.model-viewer__controls { grid-area: controls; }

.model-viewer__stage {
  position: relative;
  block-size: var(--model-viewer-stage-size);
  min-block-size: 360px;
  overflow: hidden;
  border-radius: var(--radius-md);
  background: var(--color-bg-canvas);
  container-type: inline-size;
  container-name: model-stage;
}

@media (min-width: 1024px) {
  .model-viewer--embedded {
    --model-viewer-stage-size: 600px;
  }

  .model-viewer--page {
    --model-viewer-stage-size: 72vh;
  }
}

/* With room to spare, keep the view buttons clear of the open sidebar */
@container model-stage (min-width: 720px) {
  .model-viewer__stage--list-open .model-viewer__view-bar {
    inset-inline-start: calc(320px + var(--space-2));
  }
}

.model-viewer__column {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
  min-inline-size: 0;
}

/* The framework's row gap is roomy; tighten it for dense controls */
.model-viewer__controls.panel-row {
  gap: var(--space-3);
}

/* ---------- Model list ---------- */
.model-viewer__search {
  inline-size: 100%;
  padding: var(--space-2) var(--space-3);
  border: 1px solid var(--color-border-medium);
  border-radius: var(--radius-sm);
  background: var(--color-bg-primary);
  color: var(--color-text-primary);
  font-size: var(--font-size-sm);
}

.model-viewer__models {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

.model-viewer__model-groups {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

.model-viewer__model-group {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
}

.model-viewer__group-label {
  font-size: var(--font-size-xs);
  font-weight: var(--font-weight-semibold);
  color: var(--color-text-secondary);
  text-transform: uppercase;
  letter-spacing: 0.04em;
  padding-block-end: var(--space-1);
}

.model-viewer__model-item {
  display: block;
  inline-size: 100%;
  padding: var(--space-1) var(--space-2);
  text-align: start;
  background: var(--color-bg-primary);
  border: 1px solid var(--color-border-light);
  border-radius: var(--radius-sm);
  cursor: pointer;
  font-size: var(--font-size-sm);
  color: var(--color-text-primary);
  transition: background-color var(--transition-fast), border-color var(--transition-fast);
}

.model-viewer__model-item:hover {
  background: var(--color-bg-tertiary);
  border-color: var(--color-border-medium);
}

.model-viewer__model-item--selected,
.model-viewer__model-item--selected:hover {
  background: var(--color-primary-bg);
  border-color: var(--color-primary);
  color: var(--color-primary);
  font-weight: var(--font-weight-semibold);
}

.model-viewer__empty {
  margin: 0;
  font-size: var(--font-size-sm);
  color: var(--color-text-muted);
}

/* ---------- Stage ---------- */
.model-viewer__canvas {
  display: block;
  inline-size: 100%;
  block-size: 100%;
  touch-action: none;
  user-select: none;
  -webkit-tap-highlight-color: transparent;
}

.model-viewer__reference {
  position: absolute;
  inset: 0;
  inline-size: 100%;
  block-size: 100%;
  object-fit: contain;
  pointer-events: none;
}

.model-viewer__reference--flipped {
  transform: scaleX(-1);
}

.model-viewer__hud {
  position: absolute;
  inset-block-start: var(--space-2);
  inset-inline-end: var(--space-2);
  max-inline-size: calc(100% - 64px);
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: var(--space-1);
  pointer-events: none;
}

.model-viewer__info,
.model-viewer__readout {
  padding: var(--space-1) var(--space-2);
  background: rgba(0, 0, 0, 0.55);
  border-radius: var(--radius-sm);
  color: #fff;
  font-size: var(--font-size-xs);
  pointer-events: none;
}

.model-viewer__info {
  text-align: end;
}

.model-viewer__info-title {
  font-size: var(--font-size-sm);
  font-weight: var(--font-weight-semibold);
}

.model-viewer__info-text {
  opacity: 0.8;
}

.model-viewer__readout {
  font-variant-numeric: tabular-nums;
}

.model-viewer__view-bar {
  position: absolute;
  inset-block-end: var(--space-2);
  inset-inline: var(--space-2);
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: var(--space-1);
}

.model-viewer__view-button {
  padding: var(--space-1) var(--space-2);
  background: rgba(0, 0, 0, 0.55);
  border: 1px solid rgba(255, 255, 255, 0.2);
  border-radius: var(--radius-sm);
  color: #fff;
  font-size: var(--font-size-xs);
  cursor: pointer;
}

.model-viewer__view-button:hover {
  background: rgba(0, 0, 0, 0.75);
}

.model-viewer__view-button--active {
  background: var(--color-primary);
  border-color: var(--color-primary);
}

.model-viewer__view-button--active:hover {
  background: var(--color-primary-hover);
}

/* ---------- Controls ---------- */
.model-viewer__section {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  padding: var(--space-3);
  background: var(--color-bg-secondary);
  border: 1px solid var(--color-border-light);
  border-radius: var(--radius-md);
}

.model-viewer__section-title {
  margin: 0;
  font-size: var(--font-size-sm);
  font-weight: var(--font-weight-semibold);
  color: var(--color-text-primary);
}

.model-viewer__row {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2);
}

.model-viewer__checks {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--space-1) var(--space-2);
}

.model-viewer__file {
  display: block;
  cursor: pointer;
}

.model-viewer__file-input {
  position: absolute;
  inline-size: 1px;
  block-size: 1px;
  opacity: 0;
}

.model-viewer__file-label {
  display: block;
  padding: var(--space-2) var(--space-3);
  border: 1px dashed var(--color-border-dark);
  border-radius: var(--radius-sm);
  font-size: var(--font-size-sm);
  color: var(--color-text-secondary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.model-viewer__file:focus-within .model-viewer__file-label {
  outline: 2px solid var(--color-primary);
  outline-offset: 2px;
}

.model-viewer__keys {
  margin: 0;
  font-size: var(--font-size-xs);
  color: var(--color-text-tertiary);
}
</style>
