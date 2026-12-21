import {
  graphicSizeMm,
  imageUrlForView,
  type CarView,
} from './carGraphic'
import { formatCmLabel, formatDeltaBadge } from './format'
import type { CarModel } from '../types/car'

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
  return view === 'side' ? car.dimensions.lengthMm : car.dimensions.widthMm
}

function carBlock(
  car: CarModel,
  view: CarView,
  color: string,
  x: number,
  groundY: number,
  scale: number,
): string {
  const { widthMm, heightMm } = graphicSizeMm(car, view)
  const w = widthMm * scale
  const h = heightMm * scale
  const y = groundY - h
  const photo = imageUrlForView(car, view)
  const flip = view === 'side' && car.visual.flipSideHorizontal
  const label = escapeXml(`${car.brand} ${car.model}`)

  if (photo) {
    const href = escapeXml(photo)
    const transform = flip
      ? `transform="translate(${x + w} ${y}) scale(-1 1)"`
      : `transform="translate(${x} ${y})"`
    return [
      `<g ${transform}>`,
      `<image href="${href}" width="${w}" height="${h}" preserveAspectRatio="none" />`,
      `</g>`,
      `<text x="${x + w / 2}" y="${groundY + 22}" text-anchor="middle" font-family="system-ui,sans-serif" font-size="13" font-weight="600" fill="#14202b">${label}</text>`,
    ].join('')
  }

  return [
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="10" fill="${color}" opacity="0.88" />`,
    `<text x="${x + w / 2}" y="${y + h / 2}" text-anchor="middle" dominant-baseline="middle" font-family="system-ui,sans-serif" font-size="14" font-weight="700" fill="#ffffff">${label}</text>`,
    `<text x="${x + w / 2}" y="${groundY + 22}" text-anchor="middle" font-family="system-ui,sans-serif" font-size="12" fill="#5b6b78">Silhueta proporcional</text>`,
  ].join('')
}

function calloutBlock(
  title: string,
  color: string,
  primaryLabel: string,
  primaryMm: number,
  heightMm: number,
  peerPrimaryMm: number,
  peerHeightMm: number,
  x: number,
  y: number,
  width: number,
): string {
  const rows = [
    `${primaryLabel}: ${formatCmLabel(primaryMm)}`,
    `Altura: ${formatCmLabel(heightMm)}`,
    `Δ ${primaryLabel}: ${formatDeltaBadge(primaryMm, peerPrimaryMm)}`,
    `Δ Altura: ${formatDeltaBadge(heightMm, peerHeightMm)}`,
  ]
  const lines = rows
    .map(
      (row, index) =>
        `<text x="${x + 14}" y="${y + 48 + index * 20}" font-family="system-ui,sans-serif" font-size="13" fill="#14202b">${escapeXml(row)}</text>`,
    )
    .join('')

  return [
    `<rect x="${x}" y="${y}" width="${width}" height="140" rx="14" fill="#ffffff" stroke="#d5dee6" />`,
    `<circle cx="${x + 18}" cy="${y + 22}" r="5" fill="${color}" />`,
    `<text x="${x + 32}" y="${y + 26}" font-family="system-ui,sans-serif" font-size="14" font-weight="700" fill="#14202b">${escapeXml(title)}</text>`,
    lines,
  ].join('')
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
}: ExportComparisonOptions): string {
  const padding = 48
  const headerH = 56
  const calloutH = 160
  const footerH = 40
  const gap = 48

  const size1 = graphicSizeMm(car1, view)
  const size2 = graphicSizeMm(car2, view)
  const maxWidthMm =
    mode === 'overlay'
      ? Math.max(size1.widthMm, size2.widthMm)
      : size1.widthMm + size2.widthMm
  const maxHeightMm = Math.max(size1.heightMm, size2.heightMm)
  const usableWidth = widthPx - padding * 2
  const scale =
    mode === 'overlay'
      ? usableWidth / Math.max(maxWidthMm, 1)
      : usableWidth / Math.max(maxWidthMm + (gap / usableWidth) * maxWidthMm, 1)

  // Recompute scale for side-by-side with a fixed gap in px.
  const sideBySideScale =
    mode === 'side-by-side'
      ? (usableWidth - gap) / Math.max(size1.widthMm + size2.widthMm, 1)
      : scale
  const pxPerMm = mode === 'side-by-side' ? sideBySideScale : scale

  const stageH = maxHeightMm * pxPerMm
  const heightPx = headerH + stageH + 36 + calloutH + footerH + padding
  const groundY = headerH + stageH

  const primaryLabel = view === 'side' ? 'Comprimento' : 'Largura'
  const aPrimary = primaryDimensionMm(car1, view)
  const bPrimary = primaryDimensionMm(car2, view)

  let carsMarkup: string
  if (mode === 'overlay') {
    const w1 = size1.widthMm * pxPerMm
    const w2 = size2.widthMm * pxPerMm
    const maxW = Math.max(w1, w2)
    const x1 = padding + (maxW - w1)
    const x2 = padding + (maxW - w2)
    carsMarkup = [
      carBlock(car1, view, car1Color, x1, groundY, pxPerMm),
      carBlock(car2, view, car2Color, x2, groundY, pxPerMm),
    ].join('')
  } else {
    const w1 = size1.widthMm * pxPerMm
    const x1 = padding
    const x2 = padding + w1 + gap
    carsMarkup = [
      carBlock(car1, view, car1Color, x1, groundY, pxPerMm),
      carBlock(car2, view, car2Color, x2, groundY, pxPerMm),
    ].join('')
  }

  const calloutY = groundY + 40
  const calloutW = (widthPx - padding * 2 - 16) / 2
  const callouts = [
    calloutBlock(
      `Carro 1 · ${car1.brand} ${car1.model}`,
      car1Color,
      primaryLabel,
      aPrimary,
      car1.dimensions.heightMm,
      bPrimary,
      car2.dimensions.heightMm,
      padding,
      calloutY,
      calloutW,
    ),
    calloutBlock(
      `Carro 2 · ${car2.brand} ${car2.model}`,
      car2Color,
      primaryLabel,
      bPrimary,
      car2.dimensions.heightMm,
      aPrimary,
      car1.dimensions.heightMm,
      padding + calloutW + 16,
      calloutY,
      calloutW,
    ),
  ].join('')

  const title = escapeXml(
    `${car1.brand} ${car1.model} vs ${car2.brand} ${car2.model}`,
  )
  const viewLabel =
    view === 'side' ? 'Lateral' : view === 'front' ? 'Frontal' : 'Traseira'

  return [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${widthPx}" height="${heightPx}" viewBox="0 0 ${widthPx} ${heightPx}">`,
    `<rect width="100%" height="100%" fill="#f3f6f8" />`,
    `<text x="${padding}" y="36" font-family="system-ui,sans-serif" font-size="22" font-weight="700" fill="#14202b">${title}</text>`,
    `<text x="${widthPx - padding}" y="36" text-anchor="end" font-family="system-ui,sans-serif" font-size="13" fill="#5b6b78">Vista ${viewLabel} · escala verdadeira</text>`,
    `<line x1="${padding}" y1="${groundY}" x2="${widthPx - padding}" y2="${groundY}" stroke="#d5dee6" stroke-width="2" />`,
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
