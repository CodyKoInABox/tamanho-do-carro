/**
 * Interactive scale ruler / caliper math for ComparisonCanvas.
 *
 * The canvas `scale` is pixels-per-millimeter. SVG silhouette viewBoxes are
 * authored in millimeters (`viewBox="0 0 lengthMm heightMm"`), so converting
 * canvas CSS-pixel deltas through `pxPerCm = scale * 10` yields real-world cm.
 */

/** Point in canvas CSS pixels (origin at the top-left of the measure surface). */
export type ScaleRulerPoint = {
  x: number
  y: number
}

export type ScaleRulerAxis = 'free' | 'horizontal' | 'vertical'

/** Orthographic views that support free-scale measuring. */
export type ScaleRulerView = 'side' | 'front' | 'top'

export interface ScaleRulerMeasurement {
  start: ScaleRulerPoint
  end: ScaleRulerPoint
  /** Signed horizontal delta in centimeters (screen X → real X). */
  dxCm: number
  /** Signed vertical delta in centimeters (screen Y down → real Y). */
  dyCm: number
  /** Straight-line distance in centimeters. */
  distanceCm: number
  midpoint: ScaleRulerPoint
  /** Primary distance label, e.g. `42 cm` or `1,35 m`. */
  label: string
  /** Optional `ΔX` / `ΔY` breakdown when the segment is diagonal. */
  deltaLabel: string | null
  axis: ScaleRulerAxis
}

export interface ScaleRulerSnapOptions {
  /** When true, force snap to the dominant axis (Shift held). */
  shiftKey?: boolean
  /**
   * Near-axis snap threshold in degrees (default 8°).
   * Angles within this of horizontal/vertical snap even without Shift.
   */
  snapThresholdDeg?: number
}

/** Default near-axis snap cone (±deg from horizontal / vertical). */
export const DEFAULT_AXIS_SNAP_DEG = 8

/** Convert ComparisonCanvas `scale` (px per mm) into pixels per centimeter. */
export function pxPerCmFromScale(scalePxPerMm: number): number {
  if (!Number.isFinite(scalePxPerMm) || scalePxPerMm <= 0) return 0
  return scalePxPerMm * 10
}

/** True for Side / Front / Top — Rear has no free-scale caliper. */
export function isScaleRulerView(view: string): view is ScaleRulerView {
  return view === 'side' || view === 'front' || view === 'top'
}

/**
 * Format a real-world length in centimeters as pt-BR.
 * Values under 100 cm stay in cm (`42 cm`); otherwise meters (`1,35 m`).
 */
export function formatScaleLengthCm(cm: number): string {
  if (!Number.isFinite(cm)) return '0 cm'

  const abs = Math.abs(cm)
  if (abs >= 100) {
    const meters = abs / 100
    return `${meters.toLocaleString('pt-BR', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })} m`
  }

  const rounded = Math.round(abs * 10) / 10
  if (Number.isInteger(rounded)) {
    return `${rounded.toLocaleString('pt-BR')} cm`
  }
  return `${rounded.toLocaleString('pt-BR', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })} cm`
}

/**
 * Decide whether a drag should lock to horizontal, vertical, or stay free.
 * Shift always snaps to the dominant axis; otherwise near-axis angles snap.
 */
export function resolveSnapAxis(
  start: ScaleRulerPoint,
  end: ScaleRulerPoint,
  options: ScaleRulerSnapOptions = {},
): ScaleRulerAxis {
  const dx = end.x - start.x
  const dy = end.y - start.y
  if (dx === 0 && dy === 0) return 'free'

  if (options.shiftKey) {
    return Math.abs(dx) >= Math.abs(dy) ? 'horizontal' : 'vertical'
  }

  const threshold = options.snapThresholdDeg ?? DEFAULT_AXIS_SNAP_DEG
  const angleDeg = (Math.atan2(Math.abs(dy), Math.abs(dx)) * 180) / Math.PI
  if (angleDeg <= threshold) return 'horizontal'
  if (angleDeg >= 90 - threshold) return 'vertical'
  return 'free'
}

/** Apply axis snap and return the adjusted end point plus resolved axis. */
export function snapEndPoint(
  start: ScaleRulerPoint,
  end: ScaleRulerPoint,
  options: ScaleRulerSnapOptions = {},
): { end: ScaleRulerPoint; axis: ScaleRulerAxis } {
  const axis = resolveSnapAxis(start, end, options)
  if (axis === 'horizontal') {
    return { end: { x: end.x, y: start.y }, axis }
  }
  if (axis === 'vertical') {
    return { end: { x: start.x, y: end.y }, axis }
  }
  return { end: { x: end.x, y: end.y }, axis }
}

/**
 * Convert a canvas pixel segment into a real-world measurement.
 * Optional Shift / near-axis snap adjusts the end point before conversion.
 */
export function measureScaleRuler(
  start: ScaleRulerPoint,
  end: ScaleRulerPoint,
  pxPerCm: number,
  options: ScaleRulerSnapOptions = {},
): ScaleRulerMeasurement {
  const { end: snappedEnd, axis } = snapEndPoint(start, end, options)
  const dxPx = snappedEnd.x - start.x
  const dyPx = snappedEnd.y - start.y

  const safePxPerCm = pxPerCm > 0 && Number.isFinite(pxPerCm) ? pxPerCm : 0
  const dxCm = safePxPerCm > 0 ? dxPx / safePxPerCm : 0
  const dyCm = safePxPerCm > 0 ? dyPx / safePxPerCm : 0
  const distanceCm = Math.hypot(dxCm, dyCm)

  const midpoint: ScaleRulerPoint = {
    x: (start.x + snappedEnd.x) / 2,
    y: (start.y + snappedEnd.y) / 2,
  }

  const absDx = Math.abs(dxCm)
  const absDy = Math.abs(dyCm)
  // Treat tiny residuals after snap / float noise as axis-aligned.
  const isDiagonal = axis === 'free' && absDx >= 0.05 && absDy >= 0.05

  return {
    start: { x: start.x, y: start.y },
    end: snappedEnd,
    dxCm,
    dyCm,
    distanceCm,
    midpoint,
    label: formatScaleLengthCm(distanceCm),
    deltaLabel: isDiagonal
      ? `ΔX ${formatScaleLengthCm(absDx)} · ΔY ${formatScaleLengthCm(absDy)}`
      : null,
    axis,
  }
}
