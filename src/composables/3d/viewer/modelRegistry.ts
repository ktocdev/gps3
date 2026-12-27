import * as THREE from 'three'
import { createGuineaPigModel, updateGuineaPigAnimation } from '../../use3DGuineaPig'
import { createGuineaPigV2 } from '../../3d-models/characters/guineaPigV2'
import { createGuineaPigSculpt } from '../../3d-models/characters/guineaPigSculpt'
import { COAT_PRESETS } from '../../3d-models/characters/guineaPigCoats'
import { createHandModel, setHandPose } from '../../3d-models/use3DHand'
import { createCucumberSlice, createCarrotStick } from '../../3d-models/food/vegetables'
import { createPelletPile } from '../../3d-models/food/pellets'
import { createLettucePile } from '../../3d-models/food/greens'
import { createHeldFoodBall } from '../../3d-models/food/held-food'
import { createHayPile } from '../../3d-models/food/hay'
import { createBowlModel } from '../../3d-models/containers/bowls'
import { createWaterBottleModel } from '../../3d-models/containers/water-bottles'
import { createHayRackModel } from '../../3d-models/containers/hay-racks'
import { createShelterModel } from '../../3d-models/shelters/igloos'
import { createWoodenTunnelModel } from '../../3d-models/shelters/tunnels'
import { createToyModel } from '../../3d-models/toys/chew-toys'

/**
 * Every model the 3D model viewer can show, grouped by category.
 *
 * Models that animate themselves set model.userData.update(dt). Models can
 * also publish named close-up targets in model.userData.focusPoints, which
 * the viewer offers next to "Whole model". Models loaded from a file return
 * an empty group and set model.userData.ready, a promise the viewer waits for
 * before framing them. Models that can walk set model.userData.walkSpeed; the
 * viewer writes the wanted speed there and scrolls the floor by travelSpeed.
 */

export interface FocusPoint {
  label: string
  /** Point to orbit around, in model space */
  target: THREE.Vector3
  /** Radius of the region to fit in view */
  radius: number
}

export interface ModelDefinition {
  id: string
  name: string
  description?: string
  factory: () => THREE.Group
  /** Placement on the viewer floor (some models have off-center origins) */
  position?: [number, number, number]
  rotation?: [number, number, number]
  /** Per-frame animation for models that don't animate themselves */
  animate?: (model: THREE.Group, deltaSeconds: number) => void
}

export interface ModelCategory {
  id: string
  label: string
  icon: string
  models: ModelDefinition[]
}

// Guinea pig v2: one entry per coat preset, plus a v1/v2 comparison
const GUINEA_PIG_V2_COATS: Array<{ key: string; name: string }> = [
  { key: 'tricolor-black', name: 'Black Tricolor (from the sculpt)' },
  { key: 'tricolor', name: 'Tricolor (American)' },
  { key: 'self-cream', name: 'Self Cream' },
  { key: 'agouti-golden', name: 'Golden Agouti' },
  { key: 'dutch-chocolate', name: 'Chocolate Dutch' },
  { key: 'himalayan', name: 'Himalayan' },
  { key: 'roan-gray', name: 'Gray Roan' },
  { key: 'teddy-brindle', name: 'Teddy Brindle' },
]

/** Pass the viewer's motion settings on to the v2 model inside a comparison */
function updateComparedV2(group: THREE.Group, v2: THREE.Group, dt: number) {
  v2.userData.holdPose = group.userData.holdPose
  v2.userData.walkSpeed = group.userData.walkSpeed
  ;(v2.userData.update as (dt: number) => void)(dt)
  group.userData.travelSpeed = v2.userData.travelSpeed
}

function createV1V2Comparison(): THREE.Group {
  const group = new THREE.Group()
  const v1 = createGuineaPigModel()
  v1.position.x = -2.2
  const v2 = createGuineaPigV2(COAT_PRESETS['self-cream']!)
  v2.position.x = 2.2
  group.add(v1, v2)
  group.userData.walkSpeed = 0
  group.userData.update = (dt: number) => {
    updateComparedV2(group, v2, dt)
    updateGuineaPigAnimation(v1, group.userData.walkSpeed > 0, dt, false)
  }
  return group
}

function createSculptV2Comparison(): THREE.Group {
  const group = new THREE.Group()
  const sculpt = createGuineaPigSculpt()
  sculpt.position.x = -1.6
  const v2 = createGuineaPigV2(COAT_PRESETS['tricolor-black']!)
  v2.position.x = 1.6
  group.add(sculpt, v2)
  group.userData.walkSpeed = 0
  group.userData.ready = sculpt.userData.ready
  group.userData.update = (dt: number) => {
    updateComparedV2(group, v2, dt)
    ;(sculpt.userData.update as (dt: number) => void)(dt)
  }
  return group
}

function createHandHoldingFood(): THREE.Group {
  const group = new THREE.Group()
  const hand = createHandModel()
  setHandPose(hand, 'gripping')
  group.add(hand)
  // Food ball placed for this hand orientation (rotation.z = PI)
  const foodBall = createHeldFoodBall('#FF6B00') // Carrot orange
  foodBall.position.set(1.4, 1, 0.3)
  group.add(foodBall)
  return group
}

export const MODEL_REGISTRY: ModelCategory[] = [
  {
    id: 'guinea-pig-sculpt',
    label: 'Guinea Pig Sculpt',
    icon: '🎨',
    models: [
      {
        id: 'gp-sculpt',
        name: 'Sculpt (black tricolor)',
        description: 'Imported model with fur strands, breathing only',
        factory: createGuineaPigSculpt,
      },
      {
        id: 'gp-sculpt-compare',
        name: 'Compare sculpt / v2',
        description: 'Imported sculpt (left) next to the v2 prototype (right)',
        factory: createSculptV2Comparison,
      },
    ],
  },
  {
    id: 'guinea-pig-v2',
    label: 'Guinea Pig v2',
    icon: '🧪',
    models: [
      {
        id: 'gp-v2-compare',
        name: 'Compare v1 / v2',
        description: 'Current model (left) next to the v2 prototype (right)',
        factory: createV1V2Comparison,
      },
      ...GUINEA_PIG_V2_COATS.map(({ key, name }) => ({
        id: `gp-v2-${key}`,
        name,
        description: 'Single-mesh body, shell fur, idle life, walks',
        factory: () => createGuineaPigV2(COAT_PRESETS[key]!),
      })),
      {
        id: 'gp-v2-no-fur',
        name: 'Tricolor (no fur, low tier)',
        description: 'Same body without fur shells, for low quality / mobile',
        factory: () => createGuineaPigV2(COAT_PRESETS['tricolor']!, { shellCount: 0 }),
      },
    ],
  },
  {
    id: 'characters',
    label: 'Characters',
    icon: '🐹',
    models: [
      {
        id: 'guinea-pig',
        name: 'Guinea Pig (v1)',
        description: 'Animated guinea pig with idle animation',
        factory: () => createGuineaPigModel(),
        animate: (model, dt) => updateGuineaPigAnimation(model, false, dt, false),
      },
      {
        id: 'hand',
        name: 'Hand (Open)',
        description: 'Simpsons-style yellow interaction hand',
        factory: () => createHandModel(),
        position: [0, 2, 0],
      },
      {
        id: 'hand-gripping',
        name: 'Hand (Gripping)',
        description: 'Hand in gripping pose for holding food',
        factory: () => {
          const hand = createHandModel()
          setHandPose(hand, 'gripping')
          return hand
        },
        // Rotated so the finger curves point toward the floor
        position: [0, 3, 0],
        rotation: [0, 0, Math.PI],
      },
      {
        id: 'hand-holding-food',
        name: 'Hand Holding Food',
        description: 'Gripping hand with food ball (carrot color)',
        factory: createHandHoldingFood,
        position: [0, 3, 0],
        rotation: [0, 0, Math.PI],
      },
    ],
  },
  {
    id: 'food',
    label: 'Food',
    icon: '🥬',
    models: [
      {
        id: 'carrot',
        name: 'Carrot Stick',
        description: 'Thick julienne orange carrot',
        factory: () => createCarrotStick(),
        position: [0, 0.8, 0],
      },
      {
        id: 'cucumber',
        name: 'Cucumber Slice',
        description: 'Half-circle vegetable slice',
        factory: () => createCucumberSlice(),
        position: [0, 0.5, 0],
      },
      {
        id: 'hay',
        name: 'Hay Pile',
        description: 'Procedurally generated hay strands',
        factory: () => createHayPile(2, 12345),
      },
      {
        id: 'pellets',
        name: 'Pellet Pile',
        description: 'Golden beige food pellets (15 count)',
        factory: () => createPelletPile(15, 54321),
        position: [0, 0.8, 0],
      },
      {
        id: 'lettuce',
        name: 'Lettuce Pile',
        description: 'Green leaf lettuce pieces (12 count)',
        factory: () => createLettucePile(12, 98765),
        position: [0, 0.7, 0],
      },
    ],
  },
  {
    id: 'containers',
    label: 'Containers',
    icon: '🥣',
    models: [
      {
        id: 'bowl',
        name: 'Food Bowl',
        description: 'Blue ceramic feeding bowl',
        factory: () => createBowlModel('debug-bowl'),
      },
      {
        id: 'water-bottle',
        name: 'Water Bottle',
        description: 'Wall-mounted water bottle with bubbles',
        factory: () => createWaterBottleModel(),
      },
      {
        id: 'hay-rack',
        name: 'Hay Rack',
        description: 'Cylindrical wooden hay rack',
        factory: () => createHayRackModel('debug-rack'),
      },
    ],
  },
  {
    id: 'shelters',
    label: 'Shelters',
    icon: '🏠',
    models: [
      {
        id: 'igloo',
        name: 'Igloo Shelter',
        description: 'Pink transparent dome hideout',
        factory: () => createShelterModel(),
      },
      {
        id: 'tunnel',
        name: 'Wooden Tunnel',
        description: 'Archway tunnel passage',
        factory: () => createWoodenTunnelModel(),
      },
    ],
  },
  {
    id: 'toys',
    label: 'Toys',
    icon: '⚾',
    models: [
      {
        id: 'ball',
        name: 'Twig Ball',
        description: 'Woven twig ball toy',
        factory: () => createToyModel('ball', 'debug-ball'),
        position: [0, 2, 0],
      },
      {
        id: 'stick',
        name: 'Chew Stick',
        description: 'Wooden chew stick',
        factory: () => createToyModel('stick', 'debug-stick'),
        position: [0, 1, 0],
      },
    ],
  },
]

export const DEFAULT_MODEL_ID = 'gp-v2-tricolor-black'

export function findModel(id: string): ModelDefinition | undefined {
  for (const category of MODEL_REGISTRY) {
    const model = category.models.find(m => m.id === id)
    if (model) return model
  }
  return undefined
}
