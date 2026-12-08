<template>
  <div class="model-viewer-debug">
    <DebugPanel
      title="🧊 3D Model Viewer"
      anchor="prototypes/3d-models"
      accent="var(--color-pink-500)"
    >
      <p class="model-viewer-debug__intro">
        The viewer also runs on its own page, with the view kept in the URL:
        <RouterLink class="model-viewer-debug__link" :to="{ name: 'models' }">open the full viewer</RouterLink>
      </p>
      <ModelViewer layout="embedded" />
    </DebugPanel>
  </div>
</template>

<script setup lang="ts">
import DebugPanel from '../ui/DebugPanel.vue'
import ModelViewer from '../../model-viewer/ModelViewer.vue'
</script>

<style>
.model-viewer-debug__intro {
  margin: 0 0 var(--space-3);
  font-size: var(--font-size-sm);
  color: var(--color-text-secondary);
}

.model-viewer-debug__link {
  color: var(--color-primary);
}
</style>
