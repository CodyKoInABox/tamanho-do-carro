import type { CarModel } from '../types/car'
import { axleLayout } from './axleLayout'
import {
  graphicSizeMm,
  imageUrlForView,
  type CarView,
} from './carGraphic'
import { footprintAreaM2 } from './carProfiles'
import { DEFAULT_BR_PARKING_SPOT } from './dimensions'
import {
  formatAreaDelta,
  formatAreaM2,
  formatCmLabel,
  formatDeltaBadge,
} from './format'
import { lineupColorAt } from './lineupScale'
import {
  BR_SPEED_BUMP_HEIGHT_MM,
  DEFAULT_HUMAN_HEIGHT_MM,
  formatHumanHeightLabel,
  HUMAN_SILHOUETTE_PATH,
  HUMAN_SILHOUETTE_VIEWBOX,
  humanSizePx,
} from './scaleReferences'

export type ComparisonExportMode = 'overlay' | 'side-by-side'

export interface ExportComparisonOptions {
  car1: CarModel
  car2: CarModel
  view: CarView
  mode?: ComparisonExportMode
  car1Color?: string
  car2Color?: string
  /** Target width of the exported artwork in CSS pixels. */
  widthPx?: number
  /** Include the true-to-scale human silhouette when true. */
  showHuman?: boolean
  /** Human height in millimeters (defaults to 1750). */
  humanHeightMm?: number
  /** Include wheelbase / ground-clearance callouts (side view only). */
  showWheelbaseClearance?: boolean
  /** Include the standard BR parking bay overlay (top view only). */
  showParkingSpot?: boolean
}

const DEFAULT_CAR1 = '#0f766e'
const DEFAULT_CAR2 = '#c2410c'

/** `<car1-id>-vs-<car2-id>-<view>` basename without extension. */
export function comparisonExportBasename(
  car1Id: string,
  car2Id: string,
  view: CarView,
): string {
  return `${car1Id}-vs-${car2Id}-${view}`
}

function escapeXml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;')
}

function primaryDimensionMm(car: CarModel, view: CarView): number {
  if (view === 'side' || view === 'top') return car.dimensions.lengthMm
  return car.dimensions.widthMm
}

function viewLabelPt(view: CarView): string {
  if (view === 'side') return 'Lateral'
  if (view === 'front') return 'Frontal'
  if (view === 'rear') return 'Traseira'
  return 'Superior'
}

function parkingSpotBlock(
  x: number,
  y: number,
  widthPx: number,
  heightPx: number,
): string {
  return [
    `<g data-testid="export-parking-spot">`,
    `<rect x="${x}" y="${y}" width="${widthPx}" height="${heightPx}" rx="8" fill="#0f766e" fill-opacity="0.08" stroke="#0f766e" stroke-width="2" stroke-dasharray="8 5" />`,
    `<text x="${x + 6}" y="${y - 8}" font-family="system-ui,sans-serif" font-size="11" font-weight="600" fill="#5b6b78">Vaga 2,50 × 5,00 m</text>`,
    `</g>`,
  ].join('')
}

function humanBlock(
  heightMm: number,
  x: number,
  groundY: number,
  scale: number,
): string {
  const { widthPx, heightPx } = humanSizePx(heightMm, scale)
  const y = groundY - heightPx
  const label = escapeXml(formatHumanHeightLabel(heightMm))
  return [
    `<g data-testid="export-human-scale">`,
    `<text x="${x + widthPx / 2}" y="${y - 6}" text-anchor="middle" font-family="system-ui,sans-serif" font-size="11" font-weight="600" fill="#5b6b78">${label}</text>`,
    `<svg x="${x}" y="${y}" width="${widthPx}" height="${heightPx}" viewBox="0 0 ${HUMAN_SILHOUETTE_VIEWBOX.width} ${HUMAN_SILHOUETTE_VIEWBOX.height}" overflow="visible">`,
    `<path d="${HUMAN_SILHOUETTE_PATH}" fill="#5b6b78" opacity="0.72" />`,
    `</svg>`,
    `</g>`,
  ].join('')
}

function wheelbaseClearanceBlock(
  car: CarModel,
  color: string,
  x: number,
  groundY: number,
  scale: number,
): string {
  const lengthMm = car.dimensions.lengthMm
  const heightMm = car.dimensions.heightMm
  const wheelbaseMm = car.dimensions.wheelbaseMm
  const clearanceMm = car.dimensions.groundClearanceMm
  const { frontX, rearX } = axleLayout(car)
  const h = heightMm * scale
  const y = groundY - h
  const midX = (frontX + rearX) / 2
  const wheelbaseY = heightMm - Math.min(heightMm * 0.08, 90)
  const tick = Math.max(heightMm * 0.018, 18)
  const stroke = Math.max(heightMm * 0.004, 8)
  const fontSize = Math.max(heightMm * 0.045, 55)
  const clearanceX = Math.min(
    Math.max(frontX * 0.45, lengthMm * 0.08),
    frontX - 40,
  )
  const bumpHeight = BR_SPEED_BUMP_HEIGHT_MM
  const bumpWidth = Math.max(lengthMm * 0.08, 180)
  const bumpX = clearanceX + 50

  const wheelbase = [
    `<line x1="${frontX}" y1="${wheelbaseY - tick}" x2="${frontX}" y2="${wheelbaseY + tick}" stroke="${color}" stroke-width="${stroke}" stroke-linecap="round" />`,
    `<line x1="${rearX}" y1="${wheelbaseY - tick}" x2="${rearX}" y2="${wheelbaseY + tick}" stroke="${color}" stroke-width="${stroke}" stroke-linecap="round" />`,
    `<line x1="${frontX}" y1="${wheelbaseY}" x2="${rearX}" y2="${wheelbaseY}" stroke="${color}" stroke-width="${stroke}" stroke-linecap="round" opacity="0.9" />`,
    `<rect x="${midX - lengthMm * 0.11}" y="${wheelbaseY - fontSize * 1.35}" width="${lengthMm * 0.22}" height="${fontSize * 1.15}" rx="${fontSize * 0.2}" fill="#ffffff" opacity="0.9" />`,
    `<text x="${midX}" y="${wheelbaseY - fontSize * 0.4}" text-anchor="middle" font-family="system-ui,sans-serif" font-size="${fontSize}" font-weight="700" fill="${color}">${escapeXml(formatCmLabel(wheelbaseMm))}</text>`,
  ]

  const clearance =
    clearanceMm === undefined
      ? []
      : [
          `<rect x="${bumpX}" y="${heightMm - bumpHeight}" width="${bumpWidth}" height="${bumpHeight}" rx="${Math.min(bumpHeight * 0.35, 28)}" fill="#d5dee6" opacity="0.7" />`,
          `<text x="${bumpX + bumpWidth / 2}" y="${heightMm - bumpHeight - fontSize * 0.35}" text-anchor="middle" font-family="system-ui,sans-serif" font-size="${fontSize * 0.72}" font-weight="600" fill="#5b6b78">lombada 10 cm</text>`,
          `<line x1="${clearanceX}" y1="${heightMm}" x2="${clearanceX}" y2="${heightMm - clearanceMm}" stroke="${color}" stroke-width="${stroke}" stroke-linecap="round" />`,
          `<line x1="${clearanceX - tick * 0.7}" y1="${heightMm}" x2="${clearanceX + tick * 0.7}" y2="${heightMm}" stroke="${color}" stroke-width="${stroke}" stroke-linecap="round" />`,
          `<line x1="${clearanceX - tick * 0.7}" y1="${heightMm - clearanceMm}" x2="${clearanceX + tick * 0.7}" y2="${heightMm - clearanceMm}" stroke="${color}" stroke-width="${stroke}" stroke-linecap="round" />`,
          `<text x="${clearanceX - fontSize * 0.35}" y="${heightMm - clearanceMm / 2}" text-anchor="end" dominant-baseline="middle" font-family="system-ui,sans-serif" font-size="${fontSize * 0.85}" font-weight="700" fill="${color}">${escapeXml(formatCmLabel(clearanceMm))}</text>`,
        ]

  return [
    `<g transform="translate(${x} ${y}) scale(${scale})" data-testid="export-wheelbase-clearance" data-car-id="${escapeXml(car.id)}">`,
    ...wheelbase,
    ...clearance,
    `</g>`,
  ].join('')
}

function carBlock(
  car: CarModel,
  view: CarView,
  color: string,
  x: number,
  groundY: number,
  scale: number,
  showWheelbaseClearance: boolean,
): string {
  const { widthMm, heightMm } = graphicSizeMm(car, view)
  const w = widthMm * scale
  const h = heightMm * scale
  const y = groundY - h
  const photo = imageUrlForView(car, view)
  const flip = view === 'side' && car.visual.flipSideHorizontal
  const label = escapeXml(`${car.brand} ${car.model}`)
  const overlays =
    showWheelbaseClearance && view === 'side'
      ? wheelbaseClearanceBlock(car, color, x, groundY, scale)
      : ''

  if (photo) {
    const href = escapeXml(photo)
    const transform = flip
      ? `transform="translate(${x + w} ${y}) scale(-1 1)"`
      : `transform="translate(${x} ${y})"`
    return [
      `<g ${transform}>`,
      `<image href="${href}" width="${w}" height="${h}" preserveAspectRatio="none" />`,
      `</g>`,
      overlays,
      `<text x="${x + w / 2}" y="${groundY + 22}" text-anchor="middle" font-family="system-ui,sans-serif" font-size="13" font-weight="600" fill="#14202b">${label}</text>`,
    ].join('')
  }

  return [
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="10" fill="${color}" opacity="0.88" />`,
    `<text x="${x + w / 2}" y="${y + h / 2}" text-anchor="middle" dominant-baseline="middle" font-family="system-ui,sans-serif" font-size="14" font-weight="700" fill="#ffffff">${label}</text>`,
    overlays,
    `<text x="${x + w / 2}" y="${groundY + 22}" text-anchor="middle" font-family="system-ui,sans-serif" font-size="12" fill="#5b6b78">Silhueta proporcional</text>`,
  ].join('')
}

function calloutBlock(
  title: string,
  color: string,
  rows: string[],
  x: number,
  y: number,
  width: number,
  height = 140,
): string {
  const lines = rows
    .map(
      (row, index) =>
        `<text x="${x + 14}" y="${y + 48 + index * 20}" font-family="system-ui,sans-serif" font-size="13" fill="#14202b">${escapeXml(row)}</text>`,
    )
    .join('')

  return [
    `<rect x="${x}" y="${y}" width="${width}" height="${height}" rx="14" fill="#ffffff" stroke="#d5dee6" />`,
    `<circle cx="${x + 18}" cy="${y + 22}" r="5" fill="${color}" />`,
    `<text x="${x + 32}" y="${y + 26}" font-family="system-ui,sans-serif" font-size="14" font-weight="700" fill="#14202b">${escapeXml(title)}</text>`,
    lines,
  ].join('')
}

function sideCalloutRows(
  primaryLabel: string,
  primaryMm: number,
  heightMm: number,
  peerPrimaryMm: number,
  peerHeightMm: number,
): string[] {
  return [
    `${primaryLabel}: ${formatCmLabel(primaryMm)}`,
    `Altura: ${formatCmLabel(heightMm)}`,
    `Δ ${primaryLabel}: ${formatDeltaBadge(primaryMm, peerPrimaryMm)}`,
    `Δ Altura: ${formatDeltaBadge(heightMm, peerHeightMm)}`,
  ]
}

function topCalloutRows(car: CarModel, peer: CarModel): string[] {
  const area = footprintAreaM2(car)
  const peerArea = footprintAreaM2(peer)
  const mirror = car.dimensions.widthWithMirrorsMm
  return [
    `Comprimento: ${formatCmLabel(car.dimensions.lengthMm)}`,
    `Largura (sem): ${formatCmLabel(car.dimensions.widthMm)}`,
    ...(mirror ? [`Largura (com): ${formatCmLabel(mirror)}`] : []),
    `Área: ${formatAreaM2(area)}`,
    `Δ Área: ${formatAreaDelta(area, peerArea)}`,
  ]
}

/**
 * Build a self-contained SVG of the true-to-scale comparison suitable for
 * download (titles, callouts, delta badges, watermark).
 */
export function buildComparisonExportSvg({
  car1,
  car2,
  view,
  mode = 'side-by-side',
  car1Color = DEFAULT_CAR1,
  car2Color = DEFAULT_CAR2,
  widthPx = 1200,
  showHuman = false,
  humanHeightMm = DEFAULT_HUMAN_HEIGHT_MM,
  showWheelbaseClearance = false,
  showParkingSpot = false,
}: ExportComparisonOptions): string {
  const padding = 48
  const headerH = 56
  const isTop = view === 'top'
  const calloutH = isTop ? 180 : 160
  const footerH = 40
  const gap = 48
  const includeWheelbase = showWheelbaseClearance && view === 'side'
  const includeParking = showParkingSpot && isTop

  const size1 = graphicSizeMm(car1, view)
  const size2 = graphicSizeMm(car2, view)
  const human = humanSizePx(humanHeightMm, 1)
  const humanGapMm = showHuman ? human.widthMm + 16 : 0
  const parkingLengthMm = includeParking ? DEFAULT_BR_PARKING_SPOT.lengthMm : 0
  const parkingWidthMm = includeParking ? DEFAULT_BR_PARKING_SPOT.widthMm : 0
  const maxWidthMm =
    mode === 'overlay'
      ? Math.max(size1.widthMm, size2.widthMm, parkingLengthMm) + humanGapMm
      : size1.widthMm + size2.widthMm + humanGapMm
  const maxHeightMm = Math.max(
    size1.heightMm,
    size2.heightMm,
    parkingWidthMm,
    showHuman ? humanHeightMm : 0,
  )
  const usableWidth = widthPx - padding * 2
  const scale =
    mode === 'overlay'
      ? usableWidth / Math.max(maxWidthMm, 1)
      : usableWidth / Math.max(maxWidthMm + (gap / usableWidth) * maxWidthMm, 1)

  // Recompute scale for side-by-side with a fixed gap in px.
  const sideBySideScale =
    mode === 'side-by-side'
      ? (usableWidth - gap * (showHuman ? 2 : 1)) /
        Math.max(size1.widthMm + size2.widthMm + humanGapMm, 1)
      : scale
  const pxPerMm = mode === 'side-by-side' ? sideBySideScale : scale
  const humanPx = humanSizePx(humanHeightMm, pxPerMm)

  const stageH = maxHeightMm * pxPerMm
  const heightPx = headerH + stageH + 36 + calloutH + footerH + padding
  const groundY = headerH + stageH

  const primaryLabel = view === 'side' || isTop ? 'Comprimento' : 'Largura'
  const aPrimary = primaryDimensionMm(car1, view)
  const bPrimary = primaryDimensionMm(car2, view)

  let carsMarkup: string
  if (mode === 'overlay') {
    const w1 = size1.widthMm * pxPerMm
    const w2 = size2.widthMm * pxPerMm
    const maxW = Math.max(w1, w2, parkingLengthMm * pxPerMm)
    const carsLeft = padding + (showHuman ? humanPx.widthPx + 16 : 0)
    const x1 = carsLeft + (maxW - w1)
    const x2 = carsLeft + (maxW - w2)
    const parkingW = parkingLengthMm * pxPerMm
    const parkingH = parkingWidthMm * pxPerMm
    const parkingX = carsLeft + (maxW - parkingW) / 2
    const parkingY = groundY - stageH / 2 - parkingH / 2
    carsMarkup = [
      includeParking ? parkingSpotBlock(parkingX, parkingY, parkingW, parkingH) : '',
      showHuman
        ? humanBlock(humanHeightMm, padding, groundY, pxPerMm)
        : '',
      carBlock(car1, view, car1Color, x1, groundY, pxPerMm, includeWheelbase),
      carBlock(car2, view, car2Color, x2, groundY, pxPerMm, includeWheelbase),
    ].join('')
  } else {
    const w1 = size1.widthMm * pxPerMm
    const humanW = showHuman ? humanPx.widthPx + gap : 0
    const xHuman = padding
    const x1 = padding + humanW
    const x2 = x1 + w1 + gap
    const parkingW = parkingLengthMm * pxPerMm
    const parkingH = parkingWidthMm * pxPerMm
    carsMarkup = [
      showHuman ? humanBlock(humanHeightMm, xHuman, groundY, pxPerMm) : '',
      includeParking
        ? parkingSpotBlock(
            x1 + (w1 - parkingW) / 2,
            groundY - size1.heightMm * pxPerMm + (size1.heightMm * pxPerMm - parkingH) / 2,
            parkingW,
            parkingH,
          )
        : '',
      carBlock(car1, view, car1Color, x1, groundY, pxPerMm, includeWheelbase),
      includeParking
        ? parkingSpotBlock(
            x2 + (size2.widthMm * pxPerMm - parkingW) / 2,
            groundY - size2.heightMm * pxPerMm + (size2.heightMm * pxPerMm - parkingH) / 2,
            parkingW,
            parkingH,
          )
        : '',
      carBlock(car2, view, car2Color, x2, groundY, pxPerMm, includeWheelbase),
    ].join('')
  }

  const calloutY = groundY + 40
  const calloutW = (widthPx - padding * 2 - 16) / 2
  const callouts = [
    calloutBlock(
      `Carro 1 · ${car1.brand} ${car1.model}`,
      car1Color,
      isTop
        ? topCalloutRows(car1, car2)
        : sideCalloutRows(
            primaryLabel,
            aPrimary,
            car1.dimensions.heightMm,
            bPrimary,
            car2.dimensions.heightMm,
          ),
      padding,
      calloutY,
      calloutW,
      calloutH - 20,
    ),
    calloutBlock(
      `Carro 2 · ${car2.brand} ${car2.model}`,
      car2Color,
      isTop
        ? topCalloutRows(car2, car1)
        : sideCalloutRows(
            primaryLabel,
            bPrimary,
            car2.dimensions.heightMm,
            aPrimary,
            car1.dimensions.heightMm,
          ),
      padding + calloutW + 16,
      calloutY,
      calloutW,
      calloutH - 20,
    ),
  ].join('')

  const title = escapeXml(
    `${car1.brand} ${car1.model} vs ${car2.brand} ${car2.model}`,
  )
  const viewLabel = viewLabelPt(view)

  return [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${widthPx}" height="${heightPx}" viewBox="0 0 ${widthPx} ${heightPx}">`,
    `<rect width="100%" height="100%" fill="#f3f6f8" />`,
    `<text x="${padding}" y="36" font-family="system-ui,sans-serif" font-size="22" font-weight="700" fill="#14202b">${title}</text>`,
    `<text x="${widthPx - padding}" y="36" text-anchor="end" font-family="system-ui,sans-serif" font-size="13" fill="#5b6b78">Vista ${viewLabel} · escala verdadeira</text>`,
    isTop
      ? ''
      : `<line x1="${padding}" y1="${groundY}" x2="${widthPx - padding}" y2="${groundY}" stroke="#d5dee6" stroke-width="2" />`,
    carsMarkup,
    callouts,
    `<text x="${widthPx - padding}" y="${heightPx - 16}" text-anchor="end" font-family="system-ui,sans-serif" font-size="12" fill="#9aabba">tamanhodocarro</text>`,
    `</svg>`,
  ].join('')
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  anchor.rel = 'noopener'
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  // Revoke on the next tick so the browser can start the download.
  window.setTimeout(() => URL.revokeObjectURL(url), 0)
}

async function svgToPngBlob(svg: string, widthPx: number): Promise<Blob | null> {
  if (typeof document === 'undefined') return null

  const canvas = document.createElement('canvas')
  const heightMatch = /height="(\d+(?:\.\d+)?)"/.exec(svg)
  const heightPx = heightMatch ? Number(heightMatch[1]) : Math.round(widthPx * 0.75)
  canvas.width = Math.max(1, Math.round(widthPx))
  canvas.height = Math.max(1, Math.round(heightPx))

  const ctx = canvas.getContext('2d')
  if (!ctx) return null

  const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' })
  const url = URL.createObjectURL(blob)

  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image()
      img.onload = () => resolve(img)
      img.onerror = () => reject(new Error('svg-rasterize-failed'))
      img.src = url
    })
    ctx.fillStyle = '#f3f6f8'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height)

    const png = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob((result) => resolve(result), 'image/png')
    })
    return png
  } catch {
    return null
  } finally {
    URL.revokeObjectURL(url)
  }
}

/**
 * Download the comparison as PNG when canvas export works; otherwise fall
 * back to a `.svg` file with the same basename.
 */
export async function downloadComparisonImage(
  options: ExportComparisonOptions,
): Promise<'png' | 'svg'> {
  const basename = comparisonExportBasename(
    options.car1.id,
    options.car2.id,
    options.view,
  )
  const svg = buildComparisonExportSvg(options)
  const widthPx = options.widthPx ?? 1200
  const png = await svgToPngBlob(svg, widthPx)

  if (png) {
    triggerDownload(png, `${basename}.png`)
    return 'png'
  }

  triggerDownload(
    new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }),
    `${basename}.svg`,
  )
  return 'svg'
}

export type LineupExportLayout = 'side-by-side' | 'stacked-rear'

export interface ExportLineupOptions {
  cars: readonly CarModel[]
  view: CarView
  layout?: LineupExportLayout
  /** Target width of the exported artwork in CSS pixels. */
  widthPx?: number
}

/** `<id1>-vs-<id2>-…-<view>` basename without extension. */
export function lineupExportBasename(
  carIds: readonly string[],
  view: CarView,
): string {
  return `${carIds.join('-vs-')}-${view}`
}

/**
 * Build a self-contained SVG of a 2–4 car true-to-scale lineup for download.
 */
export function buildLineupExportSvg({
  cars,
  view,
  layout = 'side-by-side',
  widthPx = 1400,
}: ExportLineupOptions): string {
  if (cars.length === 0) {
    return [
      `<?xml version="1.0" encoding="UTF-8"?>`,
      `<svg xmlns="http://www.w3.org/2000/svg" width="${widthPx}" height="200" viewBox="0 0 ${widthPx} 200">`,
      `<rect width="100%" height="100%" fill="#f3f6f8" />`,
      `<text x="24" y="40" font-family="system-ui,sans-serif" font-size="18" fill="#5b6b78">Linha vazia</text>`,
      `</svg>`,
    ].join('')
  }

  const padding = 48
  const headerH = 56
  const footerH = 40
  const gap = 36
  const labelReserve = 28
  const sizes = cars.map((car) => graphicSizeMm(car, view))
  const maxHeightMm = Math.max(...sizes.map((s) => s.heightMm))
  const maxWidthMm = Math.max(...sizes.map((s) => s.widthMm))
  const usableWidth = widthPx - padding * 2

  let pxPerMm: number
  let stageH: number
  let carsMarkup: string

  if (layout === 'stacked-rear') {
    const rowGap = 28
    const rowHeightMm = maxHeightMm
    pxPerMm = usableWidth / Math.max(maxWidthMm, 1)
    stageH =
      cars.length * (rowHeightMm * pxPerMm + rowGap) - rowGap + labelReserve
    carsMarkup = cars
      .map((car, index) => {
        const size = sizes[index]!
        const w = size.widthMm * pxPerMm
        const rowTop = headerH + index * (rowHeightMm * pxPerMm + rowGap)
        const groundY = rowTop + rowHeightMm * pxPerMm
        const x = padding + (maxWidthMm * pxPerMm - w)
        const color = lineupColorAt(index)
        return carBlock(car, view, color, x, groundY, pxPerMm, false)
      })
      .join('')
  } else {
    const totalWidthMm = sizes.reduce((sum, s) => sum + s.widthMm, 0)
    const gapBudget = gap * Math.max(cars.length - 1, 0)
    pxPerMm = (usableWidth - gapBudget) / Math.max(totalWidthMm, 1)
    stageH = maxHeightMm * pxPerMm + labelReserve
    const groundY = headerH + maxHeightMm * pxPerMm
    let x = padding
    carsMarkup = cars
      .map((car, index) => {
        const size = sizes[index]!
        const w = size.widthMm * pxPerMm
        const color = lineupColorAt(index)
        const block = carBlock(car, view, color, x, groundY, pxPerMm, false)
        x += w + gap
        return block
      })
      .join('')
  }

  const heightPx = headerH + stageH + footerH + padding * 0.25
  const groundY =
    layout === 'stacked-rear'
      ? headerH + stageH - labelReserve
      : headerH + maxHeightMm * pxPerMm

  const title = escapeXml(
    cars.map((car) => `${car.brand} ${car.model}`).join(' · '),
  )
  const viewLabel = viewLabelPt(view)
  const layoutLabel =
    layout === 'stacked-rear' ? 'Empilhado' : 'Lado a lado'

  return [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${widthPx}" height="${heightPx}" viewBox="0 0 ${widthPx} ${heightPx}">`,
    `<rect width="100%" height="100%" fill="#f3f6f8" />`,
    `<text x="${padding}" y="36" font-family="system-ui,sans-serif" font-size="20" font-weight="700" fill="#14202b">${title}</text>`,
    `<text x="${widthPx - padding}" y="36" text-anchor="end" font-family="system-ui,sans-serif" font-size="13" fill="#5b6b78">Vista ${viewLabel} · ${layoutLabel} · escala verdadeira</text>`,
    layout === 'side-by-side'
      ? `<line x1="${padding}" y1="${groundY}" x2="${widthPx - padding}" y2="${groundY}" stroke="#d5dee6" stroke-width="2" />`
      : '',
    carsMarkup,
    `<text x="${widthPx - padding}" y="${heightPx - 16}" text-anchor="end" font-family="system-ui,sans-serif" font-size="12" fill="#9aabba">tamanhodocarro</text>`,
    `</svg>`,
  ].join('')
}

/**
 * Download a multi-car lineup as PNG when canvas export works; otherwise
 * fall back to a `.svg` file with the same basename.
 */
export async function downloadLineupImage(
  options: ExportLineupOptions,
): Promise<'png' | 'svg'> {
  const basename = lineupExportBasename(
    options.cars.map((car) => car.id),
    options.view,
  )
  const svg = buildLineupExportSvg(options)
  const widthPx = options.widthPx ?? 1400
  const png = await svgToPngBlob(svg, widthPx)

  if (png) {
    triggerDownload(png, `${basename}.png`)
    return 'png'
  }

  triggerDownload(
    new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }),
    `${basename}.svg`,
  )
  return 'svg'
}
