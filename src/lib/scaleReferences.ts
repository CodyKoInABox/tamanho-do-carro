/** Typical Brazilian speed-bump height used as a clearance gauge. */
export const BR_SPEED_BUMP_HEIGHT_MM = 100

/** Compact height presets for the human silhouette selector. */
export const HUMAN_HEIGHT_OPTIONS = [
  { mm: 1600, label: '1,60 m' },
  { mm: 1750, label: '1,75 m' },
  { mm: 1900, label: '1,90 m' },
] as const

export type HumanHeightMm = (typeof HUMAN_HEIGHT_OPTIONS)[number]['mm']

/** Default adult height used by the “Pessoa” scale reference (1,75 m). */
export const DEFAULT_HUMAN_HEIGHT_MM: HumanHeightMm = 1750

/** Design viewBox for the human silhouette path (width × height). */
export const HUMAN_SILHOUETTE_VIEWBOX = {
  width: 280,
  height: 1000,
} as const

/**
 * Minimal standing human silhouette in `HUMAN_SILHOUETTE_VIEWBOX` units.
 * Feet sit on y = height; head near the top.
 */
export const HUMAN_SILHOUETTE_PATH =
  'M140 18 ' +
  'C175 18 202 48 202 88 ' +
  'C202 128 175 158 140 158 ' +
  'C105 158 78 128 78 88 ' +
  'C78 48 105 18 140 18 Z ' +
  'M108 168 ' +
  'C108 168 95 175 95 210 ' +
  'L70 390 ' +
  'C66 410 78 422 96 418 ' +
  'L118 408 ' +
  'L118 560 ' +
  'L78 920 ' +
  'C74 942 88 958 108 958 ' +
  'L148 958 ' +
  'L140 560 ' +
  'L172 560 ' +
  'L164 958 ' +
  'L204 958 ' +
  'C224 958 238 942 234 920 ' +
  'L194 560 ' +
  'L194 408 ' +
  'L216 418 ' +
  'C234 422 246 410 242 390 ' +
  'L217 210 ' +
  'C217 175 204 168 204 168 ' +
  'L172 168 ' +
  'L140 200 ' +
  'L108 168 Z'

/** Brazilian meter label for a human height in millimeters (e.g. `1,75 m`). */
export function formatHumanHeightLabel(heightMm: number): string {
  const meters = heightMm / 1000
  return `${meters.toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} m`
}

/** Pixel size of the human silhouette at the shared px/mm scale. */
export function humanSizePx(
  heightMm: number,
  scale: number,
): { widthPx: number; heightPx: number; widthMm: number } {
  const widthMm =
    (HUMAN_SILHOUETTE_VIEWBOX.width / HUMAN_SILHOUETTE_VIEWBOX.height) *
    heightMm
  return {
    widthMm,
    widthPx: widthMm * scale,
    heightPx: heightMm * scale,
  }
}

/** Extra top padding so the height label above the silhouette stays unclipped. */
export const HUMAN_LABEL_RESERVE_PX = 22
