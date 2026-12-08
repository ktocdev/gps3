<template>
  <div class="model-viewer-view">
    <header class="model-viewer-view__header">
      <h1 class="model-viewer-view__title">🧊 3D Model Viewer</h1>
      <nav class="model-viewer-view__nav" aria-label="Leave viewer">
        <RouterLink class="model-viewer-view__link" :to="{ name: 'play' }">Game</RouterLink>
        <RouterLink class="model-viewer-view__link" :to="{ name: 'debug' }">Debug</RouterLink>
        <button type="button" class="model-viewer-view__link" @click="themeStore.toggleDebugTheme()">
          {{ themeStore.debugTheme === 'dark' ? '☀️ Light' : '🌙 Dark' }}
        </button>
      </nav>
    </header>

    <main class="model-viewer-view__main">
      <ModelViewer layout="page" :initial-view="initialView" @view-change="syncUrl" />
    </main>
  </div>
</template>

<script setup lang="ts">
import { onUnmounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import ModelViewer from '../components/model-viewer/ModelViewer.vue'
import { useDebugTheme } from '../composables/useDebugTheme'
import {
  queryToViewState,
  viewStateToQuery,
  type ViewState,
} from '../composables/3d/viewer/useModelViewer'

const { themeStore } = useDebugTheme()
const route = useRoute()
const router = useRouter()

// Restore model + camera from the URL, so reloads and shared links keep the view
const initialView = queryToViewState(route.query)

// Mirror the view into the URL (debounced: orbiting changes it every frame)
let urlTimer: ReturnType<typeof setTimeout> | null = null
function syncUrl(state: ViewState) {
  if (urlTimer) clearTimeout(urlTimer)
  urlTimer = setTimeout(() => {
    router.replace({ query: viewStateToQuery(state) })
  }, 300)
}

onUnmounted(() => {
  if (urlTimer) clearTimeout(urlTimer)
})
</script>

<style>
.model-viewer-view {
  display: flex;
  flex-direction: column;
  min-block-size: 100vh;
  background: var(--color-bg-primary);
  color: var(--color-text-primary);
}

.model-viewer-view__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
  padding: var(--space-2) var(--space-4);
  border-block-end: 1px solid var(--color-border-light);
}

.model-viewer-view__title {
  margin: 0;
  font-size: var(--font-size-lg);
}

.model-viewer-view__nav {
  display: flex;
  gap: var(--space-2);
}

.model-viewer-view__link {
  padding: var(--space-1) var(--space-3);
  background: none;
  border: 1px solid var(--color-border-medium);
  border-radius: var(--radius-sm);
  color: var(--color-text-primary);
  font: inherit;
  font-size: var(--font-size-sm);
  text-decoration: none;
  cursor: pointer;
}

.model-viewer-view__link:hover {
  background: var(--color-bg-tertiary);
}

.model-viewer-view__main {
  flex: 1;
  min-block-size: 0;
  padding: var(--space-3);
}
</style>
