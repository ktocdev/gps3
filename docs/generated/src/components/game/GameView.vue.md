---
source: src/components/game/GameView.vue
source_hash: aee3f089e20f341222092e5bd59b50fdeabde43293f8fc39427555598f70e42d
doc_class: generated-reference
generated_by: anthropic/claude-sonnet-5
---

# GameView.vue — Main 3D Habitat Scene Component

`src/components/game/GameView.vue`

> GameView is the central gameplay screen that renders the 3D guinea pig habitat (Three.js scene), hosts all interaction UI overlays (menus, dialogs, FAB cluster), and orchestrates the many composables that drive guinea pig behavior, movement, items, physics, and player interactions.

## Structure
A canvas-based Three.js scene is initialized via `use3DScene`, `use3DCamera`, `use3DSync`, `use3DItems`, `use3DPoop`, with an internal `animate()` requestAnimationFrame loop updating camera, animations, physics, clouds, water bottles, selection/hover rings, chat bubbles, and contact shadows each frame.

## Guinea pig lifecycle
`initializeGuineaPigBehaviors()` watches `guineaPigStore.activeGuineaPigs`, initializing movement state and a `use3DBehavior` instance per guinea pig (stored in `behaviors` Map), wiring callbacks for drinking/sheltering/sleeping/grooming/playing/chewing/popcorn events that coordinate physics locking and 3D model pinning (toys to nose, chews to mouth). Removed guinea pigs are cleaned up from stores and maps.

## Interaction modes
Several mutually-aware modes are tracked via refs: `pendingInteraction` (player→GP targeting like pet/hand-feed/show-toy), `pendingSocialAction` (GP→GP via `useSocialBehaviors`/`use3DSocialActions`), `placement` (item placement via `use3DPlacement`), and `containerFillMode` (drag food/hay into bowl/rack by click). `interactionInstruction` computed drives the `ParchmentBanner` and `cancelInteraction()` resets all modes.

## Canvas click routing
`handleCanvasClick` raycasts into `worldGroup` and resolves click targets in priority order: placement → poop → container (bowl/hay rack) → water bottle → chew item → removable item (popover) → physics item → guinea pig (selection, targeting, or social action) → floor (control-mode movement) → deselect.

## FAB cluster & control mode
`fabConfigs` computed builds 5 themed plaques (food, play, care, socialize, encourage) dispatched via `handleFabAction`. `handleTakeControl`/`releaseControl` implement a 30s auto-release WASD/arrow-key control mode using `use3DMovement`, pausing the GP's autonomous behavior and recoloring the selection ring.

## Player interaction effects
`applyPlayerInteraction` rolls wellness-gated success via `attemptInteraction`, dispatches a `show-chat-bubble` custom event, applies positive need impacts and friendship gain via `guineaPigStore`, and logs via `loggingStore`.

Many sub-menus/dialogs (container, inventory, chew/item popovers, water bottle, clean cage, hay management, action result, food selection) are driven entirely by dedicated composables (`use3DContainerMenu`, `use3DChewPopover`, `use3DItemPopover`, `use3DWaterBottle`, `use3DHabitatCare`) whose reactive state/handlers are bound directly in the template.

## Exports

- **default (GameView)** (component) — `defineProps<{ isFullscreen: boolean; chrome?: boolean }>(), defineEmits<{ 'toggle-fullscreen': []; 'toggle-pause': [silent?: boolean] }>()`: Props: `isFullscreen` (controls fullscreen CSS class and Escape-key exit behavior), `chrome` (default true, toggles SimTopBar rendering). Emits: `toggle-fullscreen` (Escape key while fullscreen) and `toggle-pause` (Space key, passes shiftKey as silent flag). Renders the full 3D habitat canvas plus all overlay menus/dialogs/FAB cluster.

## Internal dependencies

- `../../composables/use3DScene`
- `../../composables/3d/rendering/renderQuality`
- `../../composables/3d/rendering/contactShadows`
- `../../composables/use3DCamera`
- `../../composables/use3DSync`
- `../../composables/use3DGuineaPig`
- `../../composables/use3DItems`
- `../../composables/use3DPoop`
- `../../composables/3d/use3DBehavior`
- `../../composables/3d/use3DMovement`
- `../../composables/3d-models/containers/water-bottles`
- `./GuineaPigInfoMenu.vue`
- `./WaterBottleMenu.vue`
- `../basic/InventoryItemMenu.vue`
- `../basic/ContainerContentsMenu.vue`
- `./dialogs/CleanCageDialog.vue`
- `./dialogs/HayManagementDialog.vue`
- `./dialogs/ActionResultDialog.vue`
- `./dialogs/FoodSelectionDialog.vue`
- `../chrome/SimTopBar.vue`
- `../chrome/FabCluster.vue`
- `../chrome/ParchmentBanner.vue`
- `../chrome/fabThemes`
- `../../stores/guineaPigStore`
- `../../stores/habitatConditions`
- `../../stores/movement3DStore`
- `../../stores/inventoryStore`
- `../../stores/suppliesStore`
- `../../stores/gameController`
- `../../stores/loggingStore`
- `../../stores/needsController`
- `../../stores/behaviorStateStore`
- `../../constants/3d`
- `../../utils/three-cleanup`
- `../../utils/placementId`
- `../../utils/interactionEffects`
- `../../utils/interactionValidation`
- `../../composables/3d/use3DInteractions`
- `../../composables/3d/use3DContainerMenu`
- `../../composables/3d/use3DPlacement`
- `../../composables/3d/use3DHabitatCare`
- `../../composables/3d/use3DWaterBottle`
- `../../composables/3d/use3DChatBubbles`
- `../../composables/3d/use3DChewPopover`
- `../../composables/3d/use3DItemPopover`
- `../../composables/useHabitatContainers`
- `../../composables/game/useSocialBehaviors`
- `../../composables/3d/use3DSocialActions`
- `./ChatBubble3D.vue`
- `./ChewPopover3D.vue`
- `./ItemPopover3D.vue`
- `three`

## Notes

- The `data-tutorial="cage"` attribute is deliberately placed on the canvas element, not the wrapper, because the wrapper also contains FabCluster/dialogs which would falsely satisfy the tutorial's click-to-advance check.
- `chrome` prop requires an explicit default of `true` because Vue casts absent Boolean props to `false`, which would otherwise hide the SimTopBar by default.
- Many module-level mutable `let` variables (guineaPigModels, itemModels, physics3D, cleanup functions, controlMovement, resizeObserver, etc.) are only assigned inside `onMounted` and torn down in `onUnmounted`; the component is not safe to partially mount/unmount or use outside a single lifecycle.
- A ResizeObserver is used in addition to window resize listener specifically because layout-driven canvas size changes (e.g. top bar mounting) are missed by window resize alone, which would leave the renderer and raycast picking stale.
- Click handling in `handleCanvasClick` has strict priority ordering (placement > poop > container > water bottle > chew > removable item > physics > guinea pig > floor); reordering these checks changes interaction behavior.
- Social actions assume exactly two guinea pigs exist (partner = 'the other GP'); will silently fail/log a warning if there isn't exactly one companion.
- Negative need impacts from `applyPlayerInteraction`'s effect data are intentionally skipped (treated as cosmetic-only), only positive impacts are applied — mirrors gps2 behavior by design, not an oversight.
- Control mode's arrow-key movement and camera key handling are mutually exclusive via `disableArrowKeys: () => !!controlledGuineaPigId.value` passed to `use3DCamera`.
- The animation loop computes `deltaTime` from `requestAnimationFrame` timestamps with a 0.016 fallback on the first frame; `gameController.isPaused` gates physics, cloud drift, and water bubble updates but not camera/ring/chat-bubble updates.
