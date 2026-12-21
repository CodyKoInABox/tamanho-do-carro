import type { CarModel, CarVisualMeta } from '../types/car'
import { graphicSizeMm, type CarView } from './carGraphic'

/** Views that support real cutout photos (top-down is silhouette-only). */
export type CustomPhotoView = 'side' | 'front' | 'rear'

/** localStorage key for user-calibrated real car photos. */
export const CUSTOM_PHOTOS_STORAGE_KEY = 'tdc-custom-photos'

export interface CustomPhotoEntry {
  dataUrl: string
  flipHorizontal?: boolean
  updatedAt: number
}

/** Full map keyed by `${carId}:${view}`. */
export type CustomPhotoMap = Record<string, CustomPhotoEntry>

export interface CalibratedCropParams {
  /** Source image natural width in pixels. */
  sourceWidth: number
  /** Source image natural height in pixels. */
  sourceHeight: number
  /** Target bounding-box aspect (mm width / mm height). */
  targetAspect: number
  /** Zoom multiplier (0.5–2). 1 = cover the crop box. */
  zoom: number
  /** Horizontal offset as percent of crop width (−50…50). */
  offsetX: number
  /** Vertical offset as percent of crop height (−50…50). */
  offsetY: number
  flipHorizontal?: boolean
}

export interface CalibratedDrawRect {
  drawWidth: number
  drawHeight: number
  dx: number
  dy: number
  flipHorizontal: boolean
  outputWidth: number
  outputHeight: number
}

function isBrowser(): boolean {
  return typeof window !== 'undefined'
}

function readRaw(key: string): string | null {
  if (!isBrowser()) return null
  try {
    return window.localStorage.getItem(key)
  } catch {
    return null
  }
}

function writeRaw(key: string, value: string): boolean {
  if (!isBrowser()) return false
  try {
    window.localStorage.setItem(key, value)
    return true
  } catch {
    // quota exceeded / private mode
    return false
  }
}

function removeRaw(key: string): void {
  if (!isBrowser()) return
  try {
    window.localStorage.removeItem(key)
  } catch {
    // ignore
  }
}

/** Storage key for a single calibrated photo. */
export function customPhotoKey(
  carId: string,
  view: CustomPhotoView,
): string {
  return `${carId}:${view}`
}

export function isCustomPhotoView(
  view: CarView,
): view is CustomPhotoView {
  return view === 'side' || view === 'front' || view === 'rear'
}

/** Coerce comparison view to a calibratable photo view (top → side). */
export function toCustomPhotoView(view: CarView): CustomPhotoView {
  return isCustomPhotoView(view) ? view : 'side'
}

function isDataUrl(value: unknown): value is string {
  return typeof value === 'string' && value.startsWith('data:image/')
}

function isValidEntry(value: unknown): value is CustomPhotoEntry {
  if (!value || typeof value !== 'object') return false
  const entry = value as Record<string, unknown>
  if (!isDataUrl(entry.dataUrl)) return false
  if (typeof entry.updatedAt !== 'number' || !Number.isFinite(entry.updatedAt)) {
    return false
  }
  if (
    entry.flipHorizontal !== undefined &&
    typeof entry.flipHorizontal !== 'boolean'
  ) {
    return false
  }
  return true
}

function parseMap(raw: string | null): CustomPhotoMap {
  if (!raw) return {}
  try {
    const parsed: unknown = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {}
    }
    const result: CustomPhotoMap = {}
    for (const [key, value] of Object.entries(parsed as Record<string, unknown>)) {
      if (!key.includes(':')) continue
      if (!isValidEntry(value)) continue
      result[key] = {
        dataUrl: value.dataUrl,
        updatedAt: value.updatedAt,
        ...(value.flipHorizontal ? { flipHorizontal: true } : {}),
      }
    }
    return result
  } catch {
    return {}
  }
}

function writeMap(map: CustomPhotoMap): boolean {
  return writeRaw(CUSTOM_PHOTOS_STORAGE_KEY, JSON.stringify(map))
}

/** Load every saved custom photo (invalid entries dropped). */
export function loadAllCustomPhotos(): CustomPhotoMap {
  return parseMap(readRaw(CUSTOM_PHOTOS_STORAGE_KEY))
}

/** Load one calibrated photo, or null when missing. */
export function loadCustomPhoto(
  carId: string,
  view: CustomPhotoView,
): CustomPhotoEntry | null {
  const map = loadAllCustomPhotos()
  return map[customPhotoKey(carId, view)] ?? null
}

/** Whether a local calibrated photo exists for this car/view. */
export function hasCustomPhoto(
  carId: string,
  view: CustomPhotoView,
): boolean {
  return loadCustomPhoto(carId, view) != null
}

/**
 * Persist a calibrated photo. Returns false when storage is unavailable
 * (SSR, private mode) or the write hits quota.
 */
export function saveCustomPhoto(
  carId: string,
  view: CustomPhotoView,
  entry: Omit<CustomPhotoEntry, 'updatedAt'> & { updatedAt?: number },
): boolean {
  if (!isDataUrl(entry.dataUrl)) return false
  const map = loadAllCustomPhotos()
  map[customPhotoKey(carId, view)] = {
    dataUrl: entry.dataUrl,
    updatedAt: entry.updatedAt ?? Date.now(),
    ...(entry.flipHorizontal ? { flipHorizontal: true } : {}),
  }
  return writeMap(map)
}

/** Remove a local calibrated photo. */
export function removeCustomPhoto(
  carId: string,
  view: CustomPhotoView,
): void {
  const map = loadAllCustomPhotos()
  const key = customPhotoKey(carId, view)
  if (!(key in map)) return
  delete map[key]
  if (Object.keys(map).length === 0) {
    removeRaw(CUSTOM_PHOTOS_STORAGE_KEY)
    return
  }
  writeMap(map)
}

/** True when a visual image URL is a browser-local data URL cutout. */
export function isLocalCustomPhotoUrl(url: string | undefined): boolean {
  return Boolean(url?.startsWith('data:image/'))
}

/** Whether the car currently shows a local custom photo for this view. */
export function hasLocalCustomPhotoOnCar(
  car: CarModel,
  view: CarView,
): boolean {
  if (!isCustomPhotoView(view)) return false
  if (view === 'side') return isLocalCustomPhotoUrl(car.visual.sideImageUrl)
  if (view === 'front') return isLocalCustomPhotoUrl(car.visual.frontImageUrl)
  return isLocalCustomPhotoUrl(car.visual.rearImageUrl)
}

function imageFieldForView(
  view: CustomPhotoView,
): keyof Pick<
  CarVisualMeta,
  'sideImageUrl' | 'frontImageUrl' | 'rearImageUrl'
> {
  if (view === 'side') return 'sideImageUrl'
  if (view === 'front') return 'frontImageUrl'
  return 'rearImageUrl'
}

/**
 * Merge any saved local custom photos for this car into a shallow-cloned
 * `CarModel` whose `visual` URLs point at data URLs. Catalog fields win when
 * no local entry exists for a view.
 */
export function mergeCarWithCustomPhotos(car: CarModel): CarModel {
  const map = loadAllCustomPhotos()
  const views: CustomPhotoView[] = ['side', 'front', 'rear']
  let visual: CarVisualMeta | null = null

  for (const view of views) {
    const entry = map[customPhotoKey(car.id, view)]
    if (!entry) continue
    if (!visual) visual = { ...car.visual }
    visual[imageFieldForView(view)] = entry.dataUrl
    // Applied crops bake flip into the bitmap so CarGraphic can render
    // without an extra scaleX(-1). Clear any catalog flip for that view.
    if (view === 'side') {
      visual.flipSideHorizontal = false
    }
  }

  if (!visual) return car
  return { ...car, visual }
}

/**
 * Pure draw math for the calibration crop: cover-fit the source into an
 * output canvas matching `targetAspect`, then apply zoom / pan / flip.
 */
export function computeCalibratedDrawRect(
  params: CalibratedCropParams & { outputWidth?: number },
): CalibratedDrawRect {
  const {
    sourceWidth,
    sourceHeight,
    targetAspect,
    zoom,
    offsetX,
    offsetY,
    flipHorizontal = false,
    outputWidth: requestedWidth,
  } = params

  const safeAspect =
    Number.isFinite(targetAspect) && targetAspect > 0 ? targetAspect : 1
  const clampedZoom = Math.min(2, Math.max(0.5, zoom || 1))
  const clampedOffsetX = Math.min(50, Math.max(-50, offsetX || 0))
  const clampedOffsetY = Math.min(50, Math.max(-50, offsetY || 0))

  const outputWidth = Math.max(
    64,
    Math.round(requestedWidth ?? Math.min(1600, Math.max(sourceWidth, 800))),
  )
  const outputHeight = Math.max(64, Math.round(outputWidth / safeAspect))

  const coverScale =
    Math.max(outputWidth / sourceWidth, outputHeight / sourceHeight) *
    clampedZoom
  const drawWidth = sourceWidth * coverScale
  const drawHeight = sourceHeight * coverScale
  const cx = outputWidth / 2 + (clampedOffsetX / 100) * outputWidth
  const cy = outputHeight / 2 + (clampedOffsetY / 100) * outputHeight

  return {
    drawWidth,
    drawHeight,
    dx: cx - drawWidth / 2,
    dy: cy - drawHeight / 2,
    flipHorizontal,
    outputWidth,
    outputHeight,
  }
}

/**
 * Millimeter aspect ratio for the orthographic crop box of a car/view
 * (`lengthMm / heightMm` side, `widthWithMirrorsMm / heightMm` front/rear).
 */
export function orthographicAspectForView(
  car: CarModel,
  view: CustomPhotoView,
): number {
  const { widthMm, heightMm } = graphicSizeMm(car, view)
  if (heightMm <= 0) return 1
  return widthMm / heightMm
}

export interface BakeCalibratedCropOptions extends CalibratedCropParams {
  image: CanvasImageSource
  mimeType?: 'image/png' | 'image/webp'
  quality?: number
  outputWidth?: number
  /**
   * When true, horizontal flip is drawn into the bitmap (for contributor
   * export). When false, flip is left for `CarGraphic` / stored metadata.
   */
  bakeFlip?: boolean
}

/**
 * Bake zoom / pan / optional flip into a tightly cropped transparent
 * PNG or WebP data URL matching the car's exact orthographic aspect ratio.
 */
export function bakeCalibratedCrop(
  options: BakeCalibratedCropOptions,
): string {
  const bakeFlip = options.bakeFlip ?? true
  const rect = computeCalibratedDrawRect({
    ...options,
    flipHorizontal: bakeFlip ? Boolean(options.flipHorizontal) : false,
  })

  const canvas = document.createElement('canvas')
  canvas.width = rect.outputWidth
  canvas.height = rect.outputHeight
  const ctx = canvas.getContext('2d')
  if (!ctx) {
    throw new Error('Canvas 2D context unavailable')
  }

  ctx.clearRect(0, 0, rect.outputWidth, rect.outputHeight)

  if (rect.flipHorizontal) {
    ctx.translate(rect.outputWidth, 0)
    ctx.scale(-1, 1)
  }
  ctx.drawImage(
    options.image,
    rect.dx,
    rect.dy,
    rect.drawWidth,
    rect.drawHeight,
  )

  const mime = options.mimeType ?? 'image/png'
  if (mime === 'image/webp' && options.quality != null) {
    return canvas.toDataURL(mime, options.quality)
  }
  return canvas.toDataURL(mime)
}

/** TypeScript snippet for CONTRIBUTING.md / cars.ts visual fields. */
export function buildContributorVisualSnippet(
  carId: string,
  view: CustomPhotoView,
  flipHorizontal = false,
): string {
  const file = `cars/${carId}/${view}.webp`
  const urlField =
    view === 'side'
      ? 'sideImageUrl'
      : view === 'front'
        ? 'frontImageUrl'
        : 'rearImageUrl'

  const lines = [
    'visual: {',
    '  // ...',
    `  ${urlField}: '${file}',`,
  ]
  if (view === 'side') {
    lines.push(
      `  flipSideHorizontal: ${flipHorizontal ? 'true' : 'false'}, // true se a foto apontar para a direita`,
    )
  }
  lines.push(
    "  photoAttribution: 'Nome do autor',",
    "  photoLicense: 'CC-BY-4.0',",
    "  photoSourceUrl: 'https://…',",
    '}',
  )
  return lines.join('\n')
}

/** Trigger a browser download for a data URL. */
export function downloadDataUrl(dataUrl: string, filename: string): void {
  if (!isBrowser()) return
  const anchor = document.createElement('a')
  anchor.href = dataUrl
  anchor.download = filename
  anchor.rel = 'noopener'
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
}
