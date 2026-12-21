import type { CarModel } from '../types/car'
import {
  buildSideBodyPaths,
  shadeHex,
  sideProfileFeatures,
  sideProfileGeometry,
} from './carProfiles'
import { formatCmLabel, formatOptionalNumber } from './format'
import { formatYearRange } from './labels'
import { lineupColorAt } from './lineupScale'
import { resolveTheme, type Theme } from './theme'

/** Fixed landscape width for shareable lineup PNGs. */
export const LINEUP_EXPORT_WIDTH = 1600

/** Default download filename for the scale lineup PNG. */
export const LINEUP_EXPORT_FILENAME = 'linha-tamanho-do-carro.png'

export const LINEUP_EXPORT_BRAND = 'Tamanho do Carro'

export type LineupExportTheme = Theme

export interface LineupExportOptions {
  cars: readonly CarModel[]
  /** Override theme; defaults to the app’s resolved light/dark preference. */
  theme?: LineupExportTheme
  /** Canvas width in CSS pixels (default 1600). */
  widthPx?: number
}

interface ThemePalette {
  bg: string
  surface: string
  ink: string
  muted: string
  border: string
  badgeBg: string
  badgeInk: string
  ground: string
  wash: string
}

function themePalette(theme: LineupExportTheme): ThemePalette {
  if (theme === 'dark') {
    return {
      bg: '#0f1418',
      surface: '#182028',
      ink: '#e8eef3',
      muted: '#9aabba',
      border: '#2a3642',
      badgeBg: '#134e4a',
      badgeInk: '#2dd4bf',
      ground: '#2a3642',
      wash: 'rgba(45,212,191,0.08)',
    }
  }
  return {
    bg: '#f3f6f8',
    surface: '#ffffff',
    ink: '#14202b',
    muted: '#5b6b78',
    border: '#d5dee6',
    badgeBg: '#ccfbf1',
    badgeInk: '#0f766e',
    ground: '#d5dee6',
    wash: 'rgba(15,118,110,0.08)',
  }
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.min(r, w / 2, h / 2)
  ctx.beginPath()
  ctx.moveTo(x + radius, y)
  ctx.arcTo(x + w, y, x + w, y + h, radius)
  ctx.arcTo(x + w, y + h, x, y + h, radius)
  ctx.arcTo(x, y + h, x, y, radius)
  ctx.arcTo(x, y, x + w, y, radius)
  ctx.closePath()
}

function drawSideCar(
  ctx: CanvasRenderingContext2D,
  car: CarModel,
  color: string,
  originX: number,
  groundY: number,
  scale: number,
): void {
  const geometry = sideProfileGeometry(car)
  const features = sideProfileFeatures(car)
  const paths = buildSideBodyPaths(car, geometry, features)
  const dark = shadeHex(color, -28)
  const glass = '#7fa8bc'
  const tire = '#1a1f24'
  const rim = '#c5ced6'

  ctx.save()
  ctx.translate(originX, groundY - geometry.heightMm * scale)
  ctx.scale(scale, scale)

  const body = new Path2D(paths.bodyPath)
  ctx.fillStyle = color
  ctx.fill(body)
  ctx.strokeStyle = dark
  ctx.lineWidth = geometry.heightMm * 0.008
  ctx.stroke(body)

  const glassPath = new Path2D(paths.windowPath)
  ctx.fillStyle = glass
  ctx.globalAlpha = 0.88
  ctx.fill(glassPath)
  ctx.globalAlpha = 1

  const belt = new Path2D(paths.beltLinePath)
  ctx.strokeStyle = shadeHex(color, 40)
  ctx.lineWidth = geometry.heightMm * 0.006
  ctx.stroke(belt)

  for (const cx of [geometry.frontX, geometry.rearX]) {
    const cy = geometry.groundY - geometry.tireR
    ctx.beginPath()
    ctx.arc(cx, cy, geometry.tireR, 0, Math.PI * 2)
    ctx.fillStyle = tire
    ctx.fill()
    ctx.beginPath()
    ctx.arc(cx, cy, geometry.tireR * 0.58, 0, Math.PI * 2)
    ctx.fillStyle = rim
    ctx.fill()
    ctx.beginPath()
    ctx.arc(cx, cy, geometry.tireR * 0.2, 0, Math.PI * 2)
    ctx.fillStyle = dark
    ctx.fill()
  }

  ctx.restore()
}

function calloutLines(car: CarModel): string[] {
  return [
    `C ${formatCmLabel(car.dimensions.lengthMm)}`,
    `L ${formatCmLabel(car.dimensions.widthMm)}`,
    `A ${formatCmLabel(car.dimensions.heightMm)}`,
    `Porta-malas ${formatOptionalNumber(car.dimensions.trunkLiters, 'L')}`,
  ]
}

/**
 * Compute canvas height so 2–4 proportional silhouettes + callouts fit cleanly
 * at the given width (default 1600×~900 landscape).
 */
export function lineupExportSize(
  carCount: number,
  widthPx = LINEUP_EXPORT_WIDTH,
): { width: number; height: number } {
  const count = Math.max(2, Math.min(4, carCount || 2))
  // Slightly taller for denser callouts when four cars share the stage.
  const height = count >= 4 ? 960 : 900
  return { width: widthPx, height }
}

/**
 * Render a crisp, shareable high-res PNG of a 2–4 car lineup to scale
 * (Canvas 2D silhouettes, names, years, dimension callouts, brand footer).
 */
export function renderLineupExportCanvas(
  options: LineupExportOptions,
): HTMLCanvasElement {
  const cars = options.cars.slice(0, 4)
  const theme = options.theme ?? resolveTheme()
  const palette = themePalette(theme)
  const { width, height } = lineupExportSize(cars.length, options.widthPx)
  const padding = 48
  const headerH = 88
  const footerH = 52
  const calloutH = 118
  const gap = cars.length >= 4 ? 28 : 40

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) {
    throw new Error('Canvas 2D context unavailable')
  }

  ctx.fillStyle = palette.bg
  ctx.fillRect(0, 0, width, height)

  const wash = ctx.createRadialGradient(
    width * 0.18,
    height * 0.08,
    30,
    width * 0.35,
    height * 0.28,
    width * 0.72,
  )
  wash.addColorStop(0, palette.wash)
  wash.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = wash
  ctx.fillRect(0, 0, width, height)

  // Brand badge
  ctx.font = '700 14px system-ui, sans-serif'
  const brand = LINEUP_EXPORT_BRAND
  const brandW = ctx.measureText(brand).width + 28
  roundRect(ctx, padding, padding - 4, brandW, 30, 999)
  ctx.fillStyle = palette.badgeBg
  ctx.fill()
  ctx.fillStyle = palette.badgeInk
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  ctx.fillText(brand, padding + 14, padding - 4 + 15)

  // Title
  const title =
    cars.length === 0
      ? 'Linha vazia'
      : cars.map((car) => `${car.brand} ${car.model}`).join(' · ')
  ctx.fillStyle = palette.ink
  ctx.font = '750 26px system-ui, sans-serif'
  ctx.textBaseline = 'alphabetic'
  ctx.fillText(title, padding, padding + 56)

  ctx.fillStyle = palette.muted
  ctx.font = '500 14px system-ui, sans-serif'
  ctx.textAlign = 'right'
  ctx.fillText(
    'Linha em escala verdadeira · silhuetas proporcionais',
    width - padding,
    padding + 20,
  )
  ctx.textAlign = 'left'

  const stageX = padding
  const stageY = headerH + padding * 0.35
  const stageW = width - padding * 2
  const stageH = height - stageY - calloutH - footerH - 8

  roundRect(ctx, stageX, stageY, stageW, stageH, 20)
  ctx.fillStyle = palette.surface
  ctx.fill()
  ctx.strokeStyle = palette.border
  ctx.lineWidth = 1.5
  ctx.stroke()

  const groundY = stageY + stageH - 56
  ctx.strokeStyle = palette.ground
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.moveTo(stageX + 24, groundY)
  ctx.lineTo(stageX + stageW - 24, groundY)
  ctx.stroke()

  if (cars.length > 0) {
    const maxLength = Math.max(...cars.map((car) => car.dimensions.lengthMm))
    const maxHeight = Math.max(...cars.map((car) => car.dimensions.heightMm))
    const usableW = stageW - 64 - gap * Math.max(cars.length - 1, 0)
    const usableH = groundY - (stageY + 36)
    // Shared px/mm so longer cars are visually longer (true-to-scale).
    const totalLengthMm = cars.reduce(
      (sum, car) => sum + car.dimensions.lengthMm,
      0,
    )
    const scaleByWidth = usableW / Math.max(totalLengthMm, 1)
    const scaleByHeight = usableH / Math.max(maxHeight, 1)
    const scale = Math.min(scaleByWidth, scaleByHeight, usableW / maxLength)

    const drawnWidths = cars.map((car) => car.dimensions.lengthMm * scale)
    const totalDrawn =
      drawnWidths.reduce((sum, w) => sum + w, 0) +
      gap * Math.max(cars.length - 1, 0)
    let x = stageX + 32 + Math.max(0, (stageW - 64 - totalDrawn) / 2)

    cars.forEach((car, index) => {
      const color = lineupColorAt(index)
      const carW = drawnWidths[index]!
      drawSideCar(ctx, car, color, x, groundY, scale)

      ctx.fillStyle = color
      ctx.font = '700 15px system-ui, sans-serif'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'top'
      ctx.fillText(`${car.brand} ${car.model}`, x + carW / 2, groundY + 12)

      ctx.fillStyle = palette.muted
      ctx.font = '500 12px system-ui, sans-serif'
      ctx.fillText(
        formatYearRange(car.yearStart, car.yearEnd),
        x + carW / 2,
        groundY + 32,
      )

      x += carW + gap
    })

    // 1 m scale bar
    const meterPx = 1000 * scale
    if (meterPx > 24) {
      const barX = stageX + 32
      const barY = stageY + 22
      ctx.strokeStyle = palette.ink
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(barX, barY)
      ctx.lineTo(barX + meterPx, barY)
      ctx.moveTo(barX, barY - 6)
      ctx.lineTo(barX, barY + 6)
      ctx.moveTo(barX + meterPx, barY - 6)
      ctx.lineTo(barX + meterPx, barY + 6)
      ctx.stroke()
      ctx.fillStyle = palette.muted
      ctx.font = '600 12px system-ui, sans-serif'
      ctx.textAlign = 'left'
      ctx.textBaseline = 'middle'
      ctx.fillText('1 m', barX + meterPx + 8, barY)
    }
  }

  // Per-car callout strip
  const calloutY = stageY + stageH + 16
  const calloutGap = 12
  const calloutW =
    (stageW - calloutGap * Math.max(cars.length - 1, 0)) /
    Math.max(cars.length, 1)

  cars.forEach((car, index) => {
    const color = lineupColorAt(index)
    const x = stageX + index * (calloutW + calloutGap)
    roundRect(ctx, x, calloutY, calloutW, calloutH - 24, 14)
    ctx.fillStyle = palette.surface
    ctx.fill()
    ctx.strokeStyle = palette.border
    ctx.lineWidth = 1.5
    ctx.stroke()

    ctx.beginPath()
    ctx.arc(x + 16, calloutY + 18, 5, 0, Math.PI * 2)
    ctx.fillStyle = color
    ctx.fill()

    ctx.fillStyle = palette.ink
    ctx.font = '700 13px system-ui, sans-serif'
    ctx.textAlign = 'left'
    ctx.textBaseline = 'middle'
    ctx.fillText(`${car.brand} ${car.model}`, x + 28, calloutY + 18)

    ctx.fillStyle = palette.muted
    ctx.font = '500 12px system-ui, sans-serif'
    calloutLines(car).forEach((line, lineIndex) => {
      ctx.fillText(line, x + 14, calloutY + 42 + lineIndex * 16)
    })
  })

  // Branding footer
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = palette.muted
  ctx.font = '600 13px system-ui, sans-serif'
  ctx.fillText(LINEUP_EXPORT_BRAND, padding, height - 22)
  ctx.textAlign = 'right'
  ctx.font = '500 12px system-ui, sans-serif'
  ctx.fillText(
    'codykoinabox.github.io/tamanho-do-carro',
    width - padding,
    height - 22,
  )

  return canvas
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
  window.setTimeout(() => URL.revokeObjectURL(url), 0)
}

/** Rasterize the lineup canvas to a PNG blob. */
export async function lineupExportToPngBlob(
  options: LineupExportOptions,
): Promise<Blob> {
  const canvas = renderLineupExportCanvas(options)
  const blob = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob((result) => resolve(result), 'image/png')
  })
  if (!blob) {
    throw new Error('Falha ao gerar PNG da linha')
  }
  return blob
}

/**
 * Render the current 2–4 car lineup to a high-res PNG and trigger a browser
 * download as `linha-tamanho-do-carro.png`.
 */
export async function downloadLineupScalePng(
  options: LineupExportOptions,
): Promise<string> {
  const blob = await lineupExportToPngBlob(options)
  triggerDownload(blob, LINEUP_EXPORT_FILENAME)
  return LINEUP_EXPORT_FILENAME
}
