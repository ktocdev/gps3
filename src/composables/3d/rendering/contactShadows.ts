import * as THREE from 'three'

/**
 * Soft "blob" contact shadows under moving characters.
 *
 * Directional shadow maps give long cast shadows but leave a thin bright gap
 * where a body meets the ground. A soft dark ellipse right under the body
 * grounds it, and it still works on the low tier without ambient occlusion.
 *
 * Blobs are kept as siblings of the tracked models (not children) so they
 * stay on the floor while a model hops (popcorning lifts model.position.y);
 * they shrink and fade as the model rises.
 */

export interface ContactShadowOptions {
  /** Blob size across the body (x) */
  width: number
  /** Blob size along the body (z) */
  length: number
  /** Forward offset of the blob center along local +Z */
  forwardOffset: number
  /** Opacity when the model is on the ground */
  opacity: number
}

export interface ContactShadows {
  /** Create/update/remove blobs to match the given models */
  sync: (models: Map<string, THREE.Object3D>) => void
  dispose: () => void
}

const BLOB_Y = 0.02
const FADE_HEIGHT = 2.5

/** Soft radial falloff used for contact shadow blobs */
export function createBlobTexture(): THREE.CanvasTexture {
  const size = 128
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')!
  const half = size / 2
  const gradient = ctx.createRadialGradient(half, half, 0, half, half, half)
  gradient.addColorStop(0, 'rgba(0,0,0,1)')
  gradient.addColorStop(0.45, 'rgba(0,0,0,0.7)')
  gradient.addColorStop(0.75, 'rgba(0,0,0,0.25)')
  gradient.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, size, size)
  return new THREE.CanvasTexture(canvas)
}

export function createContactShadows(
  parent: THREE.Object3D,
  options: ContactShadowOptions,
): ContactShadows {
  const texture = createBlobTexture()
  const geometry = new THREE.PlaneGeometry(options.width, options.length)
  geometry.rotateX(-Math.PI / 2)
  geometry.translate(0, 0, options.forwardOffset)

  const material = new THREE.MeshBasicMaterial({
    map: texture,
    color: 0x2a1d10,
    transparent: true,
    opacity: options.opacity,
    depthWrite: false,
    toneMapped: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  })

  const blobs = new Map<string, THREE.Mesh>()

  function sync(models: Map<string, THREE.Object3D>) {
    for (const [id, blob] of blobs) {
      if (!models.has(id)) {
        parent.remove(blob)
        blobs.delete(id)
      }
    }

    for (const [id, model] of models) {
      let blob = blobs.get(id)
      if (!blob) {
        // Each blob gets its own material clone so opacity can vary per model
        blob = new THREE.Mesh(geometry, material.clone())
        blob.name = 'contact-shadow'
        blob.renderOrder = -1
        blob.raycast = () => {} // never intercept clicks
        parent.add(blob)
        blobs.set(id, blob)
      }

      const lift = Math.min(Math.max(model.position.y, 0) / FADE_HEIGHT, 1)
      blob.visible = model.visible
      blob.position.set(model.position.x, BLOB_Y, model.position.z)
      blob.rotation.y = model.rotation.y
      blob.scale.setScalar(1 - lift * 0.35)
      ;(blob.material as THREE.MeshBasicMaterial).opacity = options.opacity * (1 - lift * 0.7)
    }
  }

  function dispose() {
    for (const blob of blobs.values()) {
      parent.remove(blob)
      ;(blob.material as THREE.Material).dispose()
    }
    blobs.clear()
    geometry.dispose()
    material.dispose()
    texture.dispose()
  }

  return { sync, dispose }
}
