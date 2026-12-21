import type { CarModel } from '../types/car'

export type CarView = 'side' | 'front' | 'rear'

/** Real-world bounding box in millimeters for the requested orthographic view. */
export function graphicSizeMm(
  car: CarModel,
  view: CarView,
): { widthMm: number; heightMm: number } {
  const { lengthMm, widthMm, widthWithMirrorsMm, heightMm } = car.dimensions
  if (view === 'side') {
    return { widthMm: lengthMm, heightMm }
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
