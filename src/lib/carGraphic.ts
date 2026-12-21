import type { CarModel } from '../types/car'
import { assetUrl } from './assetUrl'

export type CarView = 'side' | 'front' | 'rear' | 'top'

/** Real-world bounding box in millimeters for the requested orthographic view. */
export function graphicSizeMm(
  car: CarModel,
  view: CarView,
): { widthMm: number; heightMm: number } {
  const { lengthMm, widthMm, widthWithMirrorsMm, heightMm } = car.dimensions
  if (view === 'side') {
    return { widthMm: lengthMm, heightMm }
  }
  if (view === 'top') {
    // Top-down footprint: length horizontal (nose at left, matching side),
    // full mirror span vertical.
    return {
      widthMm: lengthMm,
      heightMm: widthWithMirrorsMm ?? widthMm,
    }
  }
  return {
    widthMm: widthWithMirrorsMm ?? widthMm,
    heightMm,
  }
}

/** Pixel bounding box for a car graphic at the shared scale. */
export function getCarGraphicSizePx(
  car: CarModel,
  view: CarView,
  scale: number,
): { widthPx: number; heightPx: number } {
  const { widthMm, heightMm } = graphicSizeMm(car, view)
  return { widthPx: widthMm * scale, heightPx: heightMm * scale }
}

/** Raw catalog image path/URL for a view, if configured. */
export function rawImageUrlForView(
  car: CarModel,
  view: CarView,
): string | undefined {
  if (view === 'side') return car.visual.sideImageUrl
  if (view === 'front') return car.visual.frontImageUrl
  if (view === 'rear') return car.visual.rearImageUrl
  // Top-down has no cutout photos — always use the SVG silhouette.
  return undefined
}

/** Resolved asset URL for a view (BASE_URL-aware), or undefined. */
export function imageUrlForView(
  car: CarModel,
  view: CarView,
): string | undefined {
  const raw = rawImageUrlForView(car, view)
  return raw ? assetUrl(raw) : undefined
}

/** True when the catalog provides a cutout photo for this view. */
export function hasPhotoForView(car: CarModel, view: CarView): boolean {
  return Boolean(rawImageUrlForView(car, view))
}
