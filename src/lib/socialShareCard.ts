import type { CarModel } from '../types/car'
import { diffCm, diffMm } from './dimensions'
import {
  buildSideBodyPaths,
  shadeHex,
  sideProfileFeatures,
  sideProfileGeometry,
} from './carProfiles'

/** Alias matching the social-card API; same shape as catalog `CarModel`. */
export type CarSpec = CarModel

export type SocialShareFormat = 'landscape' | 'stories'
export type SocialShareTheme = 'dark' | 'light'

export const SOCIAL_SHARE_SIZES = {
  landscape: { width: 1200, height: 675 },
  stories: { width: 1080, height: 1920 },
} as const

/** Matches ComparisonCanvas / export accent for Carro A. */
export const SOCIAL_CAR_A_COLOR = '#0f766e'
/** Matches ComparisonCanvas / export accent for Carro B. */
export const SOCIAL_CAR_B_COLOR = '#c2410c'

export const SOCIAL_SHARE_WATERMARK =
  'codykoinabox.github.io/tamanho-do-carro'

export interface SocialShareCardOptions {
  format: SocialShareFormat
  theme: SocialShareTheme
  carA: CarSpec
  carB: CarSpec
  carAColor?: string
  carBColor?: string
}

export interface SocialShareCardSize {
  width: number
  height: number
}

export type SpecDeltaKind =
  | 'length'
  | 'width'
  | 'height'
  | 'wheelbase'
  | 'trunk'
  | 'clearance'

export interface SpecDeltaCard {
  id: SpecDeltaKind
  label: string
  valueA: string
  valueB: string
  delta: string
  /** Positive when A > B, negative when A < B, zero when equal / both missing. */
  sign: -1 | 0 | 1
}

export interface SocialShareLayout {
  width: number
  height: number
  padding: number
  headerY: number
  stage: { x: number; y: number; width: number; height: number }
  specs: { x: number; y: number; width: number; height: number; columns: number; rows: number }
  footerY: number
}

interface ThemePalette {
  bg: string
  surface: string
  ink: string
  muted: string
  border: string
  badgeBg: string
  badgeInk: string
  cardBg: string
  ground: string
}

function themePalette(theme: SocialShareTheme): ThemePalette {
  if (theme === 'dark') {
    return {
      bg: '#0f1418',
      surface: '#182028',
      ink: '#e8eef3',
      muted: '#9aabba',
      border: '#2a3642',
      badgeBg: '#134e4a',
      badgeInk: '#2dd4bf',
      cardBg: '#1c262f',
      ground: '#2a3642',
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
    cardBg: '#ffffff',
    ground: '#d5dee6',
  }
}

/** Pixel size for a share format (16:9 landscape or 9:16 stories). */
export function socialShareCardSize(format: SocialShareFormat): SocialShareCardSize {
  return { ...SOCIAL_SHARE_SIZES[format] }
}

/** Display name used on the card title and legend. */
export function carDisplayName(car: CarSpec): string {
  return `${car.brand} ${car.model}`
}

/**
 * Download basename without extension:
 * `tamanho-do-carro-<slugA>-vs-<slugB>-<format>`.
 */
export function socialShareBasename(
  carAId: string,
  carBId: string,
  format: SocialShareFormat,
): string {
  return `tamanho-do-carro-${carAId}-vs-${carBId}-${format}`
}

/** Signed centimeter delta (A − B), e.g. `+12,0 cm` / `−3,5 cm` / `0,0 cm`. */
export function formatSignedCmDelta(aMm: number, bMm: number): string {
  const cm = diffCm(aMm, bMm)
  const formatted = Math.abs(cm).toLocaleString('pt-BR', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })
  if (cm > 0) return `+${formatted} cm`
  if (cm < 0) return `−${formatted} cm`
  return `0,0 cm`
}

/** Signed millimeter delta (A − B), e.g. `+15 mm`. */
export function formatSignedMmDelta(
  aMm: number | undefined,
  bMm: number | undefined,
): string {
  if (aMm === undefined || bMm === undefined) return '—'
  const delta = diffMm(aMm, bMm)
  const abs = Math.abs(delta).toLocaleString('pt-BR')
  if (delta > 0) return `+${abs} mm`
  if (delta < 0) return `−${abs} mm`
  return `0 mm`
}

/** Signed liter delta (A − B), e.g. `+40 L`. */
export function formatSignedLiterDelta(
  aL: number | undefined,
  bL: number | undefined,
): string {
  if (aL === undefined || bL === undefined) return '—'
  const delta = aL - bL
  const abs = Math.abs(delta).toLocaleString('pt-BR')
  if (delta > 0) return `+${abs} L`
  if (delta < 0) return `−${abs} L`
  return `0 L`
}

function formatMmValue(mm: number | undefined): string {
  if (mm === undefined) return '—'
  return `${mm.toLocaleString('pt-BR')} mm`
}

function formatLiterValue(liters: number | undefined): string {
  if (liters === undefined) return '—'
  return `${liters.toLocaleString('pt-BR')} L`
}

function deltaSign(a: number | undefined, b: number | undefined): -1 | 0 | 1 {
  if (a === undefined || b === undefined) return 0
  if (a > b) return 1
  if (a < b) return -1
  return 0
}

/**
 * Six key comparison rows for the card: length, width, height, wheelbase,
 * trunk volume, and ground clearance — with pt-BR values and deltas.
 */
export function buildSpecDeltaCards(carA: CarSpec, carB: CarSpec): SpecDeltaCard[] {
  const a = carA.dimensions
  const b = carB.dimensions

  return [
    {
      id: 'length',
      label: 'Comprimento',
      valueA: formatMmValue(a.lengthMm),
      valueB: formatMmValue(b.lengthMm),
      delta: formatSignedCmDelta(a.lengthMm, b.lengthMm),
      sign: deltaSign(a.lengthMm, b.lengthMm),
    },
    {
      id: 'width',
      label: 'Largura',
      valueA: formatMmValue(a.widthMm),
      valueB: formatMmValue(b.widthMm),
      delta: formatSignedCmDelta(a.widthMm, b.widthMm),
      sign: deltaSign(a.widthMm, b.widthMm),
    },
    {
      id: 'height',
      label: 'Altura',
      valueA: formatMmValue(a.heightMm),
      valueB: formatMmValue(b.heightMm),
      delta: formatSignedCmDelta(a.heightMm, b.heightMm),
      sign: deltaSign(a.heightMm, b.heightMm),
    },
    {
      id: 'wheelbase',
      label: 'Entre-eixos',
      valueA: formatMmValue(a.wheelbaseMm),
      valueB: formatMmValue(b.wheelbaseMm),
      delta: formatSignedCmDelta(a.wheelbaseMm, b.wheelbaseMm),
      sign: deltaSign(a.wheelbaseMm, b.wheelbaseMm),
    },
    {
      id: 'trunk',
      label: 'Porta-malas',
      valueA: formatLiterValue(a.trunkLiters),
      valueB: formatLiterValue(b.trunkLiters),
      delta: formatSignedLiterDelta(a.trunkLiters, b.trunkLiters),
      sign: deltaSign(a.trunkLiters, b.trunkLiters),
    },
    {
      id: 'clearance',
      label: 'Vão livre',
      valueA: formatMmValue(a.groundClearanceMm),
      valueB: formatMmValue(b.groundClearanceMm),
      delta: formatSignedMmDelta(a.groundClearanceMm, b.groundClearanceMm),
      sign: deltaSign(a.groundClearanceMm, b.groundClearanceMm),
    },
  ]
}

/** Pure layout regions for a given format (no canvas required). */
export function layoutSocialShareCard(format: SocialShareFormat): SocialShareLayout {
  const { width, height } = socialShareCardSize(format)
  const padding = format === 'stories' ? 56 : 40
  const headerY = padding
  const footerY = height - padding * 0.55

  if (format === 'stories') {
    const stageY = padding + 160
    const stageHeight = Math.round(height * 0.38)
    const specsY = stageY + stageHeight + 36
    return {
      width,
      height,
      padding,
      headerY,
      stage: {
        x: padding,
        y: stageY,
        width: width - padding * 2,
        height: stageHeight,
      },
      specs: {
        x: padding,
        y: specsY,
        width: width - padding * 2,
        height: footerY - specsY - 28,
        columns: 2,
        rows: 3,
      },
      footerY,
    }
  }

  const stageY = padding + 78
  const stageHeight = Math.round(height * 0.42)
  const specsY = stageY + stageHeight + 18
  return {
    width,
    height,
    padding,
    headerY,
    stage: {
      x: padding,
      y: stageY,
      width: width - padding * 2,
      height: stageHeight,
    },
    specs: {
      x: padding,
      y: specsY,
      width: width - padding * 2,
      height: footerY - specsY - 20,
      columns: 3,
      rows: 2,
    },
    footerY,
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

function drawPill(
  ctx: CanvasRenderingContext2D,
  label: string,
  x: number,
  y: number,
  color: string,
  ink: string,
): number {
  ctx.font = '600 14px system-ui, sans-serif'
  const textW = ctx.measureText(label).width
  const padX = 12
  const h = 28
  const w = textW + padX * 2 + 14
  roundRect(ctx, x, y, w, h, 999)
  ctx.fillStyle = color
  ctx.fill()
  ctx.beginPath()
  ctx.arc(x + 12, y + h / 2, 5, 0, Math.PI * 2)
  ctx.fillStyle = ink
  ctx.fill()
  ctx.fillStyle = ink
  ctx.textBaseline = 'middle'
  ctx.fillText(label, x + 22, y + h / 2 + 0.5)
  return w
}

function drawSideCar(
  ctx: CanvasRenderingContext2D,
  car: CarSpec,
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

function drawDimensionMarkers(
  ctx: CanvasRenderingContext2D,
  car: CarSpec,
  color: string,
  originX: number,
  groundY: number,
  scale: number,
  ink: string,
): void {
  const lengthPx = car.dimensions.lengthMm * scale
  const heightPx = car.dimensions.heightMm * scale
  const topY = groundY - heightPx

  ctx.save()
  ctx.strokeStyle = color
  ctx.fillStyle = color
  ctx.lineWidth = 2
  ctx.setLineDash([])

  // Length marker under the car
  const lengthY = groundY + 18
  ctx.beginPath()
  ctx.moveTo(originX, lengthY)
  ctx.lineTo(originX + lengthPx, lengthY)
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(originX, lengthY - 6)
  ctx.lineTo(originX, lengthY + 6)
  ctx.moveTo(originX + lengthPx, lengthY - 6)
  ctx.lineTo(originX + lengthPx, lengthY + 6)
  ctx.stroke()

  ctx.font = '600 13px system-ui, sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'top'
  ctx.fillStyle = ink
  ctx.fillText(
    `${car.dimensions.lengthMm.toLocaleString('pt-BR')} mm`,
    originX + lengthPx / 2,
    lengthY + 8,
  )

  // Height marker on the left of the car
  const heightX = originX - 16
  ctx.strokeStyle = color
  ctx.beginPath()
  ctx.moveTo(heightX, topY)
  ctx.lineTo(heightX, groundY)
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(heightX - 6, topY)
  ctx.lineTo(heightX + 6, topY)
  ctx.moveTo(heightX - 6, groundY)
  ctx.lineTo(heightX + 6, groundY)
  ctx.stroke()

  ctx.save()
  ctx.translate(heightX - 10, (topY + groundY) / 2)
  ctx.rotate(-Math.PI / 2)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'bottom'
  ctx.fillStyle = ink
  ctx.fillText(`${car.dimensions.heightMm.toLocaleString('pt-BR')} mm`, 0, 0)
  ctx.restore()

  ctx.restore()
}

function drawCarsStage(
  ctx: CanvasRenderingContext2D,
  layout: SocialShareLayout,
  carA: CarSpec,
  carB: CarSpec,
  colorA: string,
  colorB: string,
  palette: ThemePalette,
): void {
  const { stage } = layout
  const gap = layout.width >= 1100 ? 48 : 36
  const labelReserve = 44
  const markerReserve = 28
  const usableW = stage.width - markerReserve * 2
  const usableH = stage.height - labelReserve - 8

  const maxHeight = Math.max(carA.dimensions.heightMm, carB.dimensions.heightMm)
  const scaleByWidth = (usableW - gap) / (carA.dimensions.lengthMm + carB.dimensions.lengthMm)
  const scaleByHeight = usableH / maxHeight
  const scale = Math.min(scaleByWidth, scaleByHeight)

  const totalCarsW =
    carA.dimensions.lengthMm * scale + gap + carB.dimensions.lengthMm * scale
  const startX = stage.x + markerReserve + (usableW - totalCarsW) / 2
  const groundY = stage.y + usableH

  // Soft stage panel
  roundRect(ctx, stage.x, stage.y, stage.width, stage.height, 18)
  ctx.fillStyle = palette.surface
  ctx.fill()

  // Ground line
  ctx.strokeStyle = palette.ground
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.moveTo(stage.x + 20, groundY)
  ctx.lineTo(stage.x + stage.width - 20, groundY)
  ctx.stroke()

  const aX = startX
  const bX = startX + carA.dimensions.lengthMm * scale + gap

  drawSideCar(ctx, carA, colorA, aX, groundY, scale)
  drawSideCar(ctx, carB, colorB, bX, groundY, scale)
  drawDimensionMarkers(ctx, carA, colorA, aX, groundY, scale, palette.muted)
  drawDimensionMarkers(ctx, carB, colorB, bX, groundY, scale, palette.muted)

  // Labels under cars
  ctx.font = '700 15px system-ui, sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'top'
  ctx.fillStyle = colorA
  ctx.fillText(carDisplayName(carA), aX + (carA.dimensions.lengthMm * scale) / 2, groundY + 36)
  ctx.fillStyle = colorB
  ctx.fillText(carDisplayName(carB), bX + (carB.dimensions.lengthMm * scale) / 2, groundY + 36)
}

function drawSpecCards(
  ctx: CanvasRenderingContext2D,
  layout: SocialShareLayout,
  cards: SpecDeltaCard[],
  colorA: string,
  colorB: string,
  palette: ThemePalette,
): void {
  const { specs } = layout
  const gapX = 12
  const gapY = 12
  const cellW = (specs.width - gapX * (specs.columns - 1)) / specs.columns
  const cellH = (specs.height - gapY * (specs.rows - 1)) / specs.rows

  cards.forEach((card, index) => {
    const col = index % specs.columns
    const row = Math.floor(index / specs.columns)
    const x = specs.x + col * (cellW + gapX)
    const y = specs.y + row * (cellH + gapY)

    roundRect(ctx, x, y, cellW, cellH, 14)
    ctx.fillStyle = palette.cardBg
    ctx.fill()
    ctx.strokeStyle = palette.border
    ctx.lineWidth = 1.5
    ctx.stroke()

    ctx.textAlign = 'left'
    ctx.textBaseline = 'alphabetic'
    ctx.fillStyle = palette.muted
    ctx.font = '600 13px system-ui, sans-serif'
    ctx.fillText(card.label, x + 14, y + 22)

    const deltaColor =
      card.sign > 0 ? colorA : card.sign < 0 ? colorB : palette.muted
    ctx.textAlign = 'right'
    ctx.fillStyle = deltaColor
    ctx.font = '700 13px system-ui, sans-serif'
    ctx.fillText(card.delta, x + cellW - 14, y + 22)

    ctx.textAlign = 'left'
    ctx.font = '600 12px system-ui, sans-serif'
    ctx.fillStyle = colorA
    ctx.fillText(`A  ${card.valueA}`, x + 14, y + cellH * 0.55)
    ctx.fillStyle = colorB
    ctx.fillText(`B  ${card.valueB}`, x + 14, y + cellH * 0.82)
  })
}

/**
 * Render a polished comparison card onto an offscreen `<canvas>`.
 * Uses `carProfiles` side geometry so silhouettes match the app.
 */
export function renderSocialShareCard(
  options: SocialShareCardOptions,
): HTMLCanvasElement {
  const {
    format,
    theme,
    carA,
    carB,
    carAColor = SOCIAL_CAR_A_COLOR,
    carBColor = SOCIAL_CAR_B_COLOR,
  } = options

  const layout = layoutSocialShareCard(format)
  const palette = themePalette(theme)
  const canvas = document.createElement('canvas')
  canvas.width = layout.width
  canvas.height = layout.height

  const ctx = canvas.getContext('2d')
  if (!ctx) {
    throw new Error('Canvas 2D context unavailable')
  }

  // Background
  ctx.fillStyle = palette.bg
  ctx.fillRect(0, 0, layout.width, layout.height)

  // Soft radial wash
  const wash = ctx.createRadialGradient(
    layout.width * 0.2,
    layout.height * 0.1,
    40,
    layout.width * 0.35,
    layout.height * 0.25,
    layout.width * 0.7,
  )
  wash.addColorStop(0, theme === 'dark' ? 'rgba(45,212,191,0.08)' : 'rgba(15,118,110,0.08)')
  wash.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = wash
  ctx.fillRect(0, 0, layout.width, layout.height)

  // Brand badge
  const badgeLabel = 'Tamanho do Carro'
  ctx.font = '700 13px system-ui, sans-serif'
  const badgeTextW = ctx.measureText(badgeLabel).width
  const badgeW = badgeTextW + 28
  const badgeH = 30
  roundRect(ctx, layout.padding, layout.headerY, badgeW, badgeH, 999)
  ctx.fillStyle = palette.badgeBg
  ctx.fill()
  ctx.fillStyle = palette.badgeInk
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  ctx.fillText(badgeLabel, layout.padding + 14, layout.headerY + badgeH / 2)

  // Title
  const title = `${carDisplayName(carA)} vs ${carDisplayName(carB)}`
  const titleY = layout.headerY + (format === 'stories' ? 64 : 48)
  ctx.fillStyle = palette.ink
  ctx.font =
    format === 'stories'
      ? '750 36px system-ui, sans-serif'
      : '750 28px system-ui, sans-serif'
  ctx.textBaseline = 'alphabetic'
  ctx.fillText(title, layout.padding, titleY)

  // Legend pills
  const pillY = titleY + (format === 'stories' ? 22 : 16)
  const pillA = drawPill(
    ctx,
    `Carro A · ${carDisplayName(carA)}`,
    layout.padding,
    pillY,
    shadeHex(carAColor, theme === 'dark' ? -45 : 90),
    carAColor,
  )
  drawPill(
    ctx,
    `Carro B · ${carDisplayName(carB)}`,
    layout.padding + pillA + 10,
    pillY,
    shadeHex(carBColor, theme === 'dark' ? -45 : 90),
    carBColor,
  )

  drawCarsStage(ctx, layout, carA, carB, carAColor, carBColor, palette)
  drawSpecCards(
    ctx,
    layout,
    buildSpecDeltaCards(carA, carB),
    carAColor,
    carBColor,
    palette,
  )

  // Footer watermark
  ctx.textAlign = 'right'
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = palette.muted
  ctx.font = '500 13px system-ui, sans-serif'
  ctx.fillText(SOCIAL_SHARE_WATERMARK, layout.width - layout.padding, layout.footerY)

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

/** Rasterize the card to a PNG blob. */
export async function socialShareCardToPngBlob(
  options: SocialShareCardOptions,
): Promise<Blob> {
  const canvas = renderSocialShareCard(options)
  const blob = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob((result) => resolve(result), 'image/png')
  })
  if (!blob) {
    throw new Error('Falha ao gerar PNG do card')
  }
  return blob
}

/** Download `tamanho-do-carro-<a>-vs-<b>-<format>.png`. */
export async function downloadSocialShareCard(
  options: SocialShareCardOptions,
): Promise<string> {
  const blob = await socialShareCardToPngBlob(options)
  const filename = `${socialShareBasename(options.carA.id, options.carB.id, options.format)}.png`
  triggerDownload(blob, filename)
  return filename
}

export type SocialShareResult = 'shared' | 'unsupported' | 'aborted' | 'error'

/**
 * Share via Web Share API with a PNG file when `canShare({ files })` allows it.
 * Returns a status code for UI feedback; never throws for user abort.
 */
export async function shareSocialShareCard(
  options: SocialShareCardOptions,
): Promise<SocialShareResult> {
  if (typeof navigator === 'undefined' || typeof navigator.share !== 'function') {
    return 'unsupported'
  }

  try {
    const blob = await socialShareCardToPngBlob(options)
    const filename = `${socialShareBasename(options.carA.id, options.carB.id, options.format)}.png`
    const file = new File([blob], filename, { type: 'image/png' })
    const title = `${carDisplayName(options.carA)} vs ${carDisplayName(options.carB)}`
    const text = `Comparação de tamanho: ${title}`
    const url = `https://${SOCIAL_SHARE_WATERMARK}`
    const payload: ShareData = { files: [file], title, text, url }

    if (
      typeof navigator.canShare === 'function' &&
      !navigator.canShare(payload)
    ) {
      return 'unsupported'
    }

    await navigator.share(payload)
    return 'shared'
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      return 'aborted'
    }
    return 'error'
  }
}
