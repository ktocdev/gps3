/**
 * Render quality tiers for the 3D scene.
 *
 * Each tier trades visual fidelity for frame rate. The tier is derived from
 * the game's performance mode and the device class, and can be changed at
 * runtime through the render pipeline's setQuality().
 */

export type RenderQuality = 'low' | 'medium' | 'high'

export interface RenderQualitySettings {
  /** Upper bound for renderer pixel ratio (devicePixelRatio is clamped to this) */
  maxPixelRatio: number
  /** Directional light shadow map resolution */
  shadowMapSize: number
  /** Use the EffectComposer post-processing chain at all */
  postprocessing: boolean
  /** MSAA samples on the composer's render target (post-processing path only) */
  msaaSamples: number
  /** Screen-space ambient occlusion (GTAO) */
  ambientOcclusion: boolean
  /** Soft screen-edge vignette */
  vignette: boolean
}

export const RENDER_QUALITY_PRESETS: Record<RenderQuality, RenderQualitySettings> = {
  low: {
    maxPixelRatio: 1,
    shadowMapSize: 1024,
    postprocessing: false,
    msaaSamples: 0,
    ambientOcclusion: false,
    vignette: false,
  },
  medium: {
    maxPixelRatio: 1.5,
    shadowMapSize: 2048,
    postprocessing: true,
    msaaSamples: 4,
    ambientOcclusion: false,
    vignette: true,
  },
  high: {
    maxPixelRatio: 2,
    shadowMapSize: 2048,
    postprocessing: true,
    msaaSamples: 4,
    ambientOcclusion: true,
    vignette: true,
  },
}

/**
 * Pick a default tier from the game's performance mode and the device.
 * Touch-first devices default to medium to protect battery and frame rate.
 */
export function resolveRenderQuality(performanceMode: 'standard' | 'reduced'): RenderQuality {
  if (performanceMode === 'reduced') return 'low'

  const isCoarsePointer = typeof window !== 'undefined'
    && window.matchMedia?.('(pointer: coarse)').matches
  return isCoarsePointer ? 'medium' : 'high'
}
