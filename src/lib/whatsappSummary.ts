import type { CarModel } from '../types/car'

/** Minimal car shape accepted by the WhatsApp comparison formatter. */
export type WhatsAppCar = Pick<CarModel, 'brand' | 'model' | 'dimensions'>

/** Display name used in WhatsApp headers and verdicts. */
export function whatsappCarName(car: WhatsAppCar): string {
  return `${car.brand} ${car.model}`
}

/**
 * Absolute millimeter delta (A − B) in pt-BR, e.g. `+344 mm` / `−30 mm`.
 * Returns `null` when either side is missing.
 */
export function formatSignedMmDelta(
  aMm: number | undefined,
  bMm: number | undefined,
): string | null {
  if (aMm === undefined || bMm === undefined) return null
  const delta = aMm - bMm
  const abs = Math.abs(delta).toLocaleString('pt-BR', { useGrouping: false })
  if (delta > 0) return `+${abs} mm`
  if (delta < 0) return `−${abs} mm`
  return `0 mm`
}

/**
 * Absolute liter / kilogram delta (A − B) in pt-BR, e.g. `+40 L` / `−550 kg`.
 * Returns `null` when either side is missing.
 */
export function formatSignedUnitDelta(
  a: number | undefined,
  b: number | undefined,
  unit: string,
): string | null {
  if (a === undefined || b === undefined) return null
  const delta = a - b
  const abs = Math.abs(delta).toLocaleString('pt-BR')
  if (delta > 0) return `+${abs} ${unit}`
  if (delta < 0) return `−${abs} ${unit}`
  return `0 ${unit}`
}

function formatMm(mm: number | undefined): string {
  if (mm === undefined) return '—'
  // Match `formatLinearMm`: keep raw integer mm (no pt-BR thousands dots).
  return `${mm.toLocaleString('pt-BR', { useGrouping: false })} mm`
}

function formatUnit(value: number | undefined, unit: string): string {
  if (value === undefined) return '—'
  return `${value.toLocaleString('pt-BR')} ${unit}`
}

function widthWithMirrors(car: WhatsAppCar): number {
  return car.dimensions.widthWithMirrorsMm ?? car.dimensions.widthMm
}

/**
 * One comparison row for WhatsApp: bold label, both values, optional Δ.
 * Skips the line when both values are missing.
 */
function dimensionLine(
  emoji: string,
  label: string,
  valueA: string,
  valueB: string,
  delta: string | null,
  bothMissing: boolean,
): string | null {
  if (bothMissing) return null
  const deltaPart = delta ? ` (Δ ${delta})` : ''
  return `${emoji} *${label}:* ${valueA} vs ${valueB}${deltaPart}`
}

function joinAdjectives(parts: string[]): string {
  if (parts.length === 1) return parts[0]!
  if (parts.length === 2) return `${parts[0]} e ${parts[1]}`
  return `${parts.slice(0, -1).join(', ')} e ${parts[parts.length - 1]}`
}

/**
 * Crisp 1-line pt-BR verdict highlighting length, width, and/or trunk.
 * Falls back to a near-identical note when deltas are negligible.
 */
export function buildWhatsAppVerdict(
  carA: WhatsAppCar,
  carB: WhatsAppCar,
): string {
  const nameA = whatsappCarName(carA)
  const nameB = whatsappCarName(carB)
  const a = carA.dimensions
  const b = carB.dimensions

  const lengthDelta = a.lengthMm - b.lengthMm
  const widthDelta = widthWithMirrors(carA) - widthWithMirrors(carB)
  const trunkA = a.trunkLiters
  const trunkB = b.trunkLiters
  const hasTrunk = trunkA !== undefined && trunkB !== undefined
  const trunkDelta = hasTrunk ? trunkA - trunkB : null

  const SIGNIFICANT_MM = 30
  const SIGNIFICANT_L = 20

  const sizeTraits: string[] = []
  if (Math.abs(lengthDelta) >= SIGNIFICANT_MM) {
    sizeTraits.push(lengthDelta > 0 ? 'mais longo' : 'mais curto')
  }
  if (Math.abs(widthDelta) >= SIGNIFICANT_MM) {
    sizeTraits.push(widthDelta > 0 ? 'mais largo' : 'mais estreito')
  }

  const trunkClause =
    trunkDelta !== null && Math.abs(trunkDelta) >= SIGNIFICANT_L
      ? trunkDelta > 0
        ? 'porta-malas maior'
        : 'porta-malas menor'
      : null

  if (sizeTraits.length === 0 && trunkClause === null) {
    return `✅ ${nameA} e ${nameB} têm tamanho bem parecido.`
  }

  if (sizeTraits.length === 0 && trunkClause !== null) {
    return `✅ O ${nameA} tem ${trunkClause} que o ${nameB}.`
  }

  const sizePart = `é ${joinAdjectives(sizeTraits)}`
  if (trunkClause === null) {
    return `✅ O ${nameA} ${sizePart} que o ${nameB}.`
  }

  return `✅ O ${nameA} ${sizePart}, com ${trunkClause}.`
}

/**
 * WhatsApp-ready pt-BR comparison summary with bold markers and tasteful emojis.
 *
 * @example
 * ```
 * 🚗 *BYD Dolphin Mini vs Renault Kwid* — Tamanho do Carro
 * …
 * 🔗 Veja lado a lado: https://…
 * ```
 */
export function formatWhatsAppComparison(
  carA: WhatsAppCar,
  carB: WhatsAppCar,
  shareUrl: string,
): string {
  const nameA = whatsappCarName(carA)
  const nameB = whatsappCarName(carB)
  const a = carA.dimensions
  const b = carB.dimensions

  const widthA = widthWithMirrors(carA)
  const widthB = widthWithMirrors(carB)

  const lines: (string | null)[] = [
    `🚗 *${nameA} vs ${nameB}* — Tamanho do Carro`,
    '',
    dimensionLine(
      '📏',
      'Comprimento',
      formatMm(a.lengthMm),
      formatMm(b.lengthMm),
      formatSignedMmDelta(a.lengthMm, b.lengthMm),
      false,
    ),
    dimensionLine(
      '📐',
      'Largura (c/ retrovisores)',
      formatMm(widthA),
      formatMm(widthB),
      formatSignedMmDelta(widthA, widthB),
      false,
    ),
    dimensionLine(
      '⬆️',
      'Altura',
      formatMm(a.heightMm),
      formatMm(b.heightMm),
      formatSignedMmDelta(a.heightMm, b.heightMm),
      false,
    ),
    dimensionLine(
      '↔️',
      'Entre-eixos',
      formatMm(a.wheelbaseMm),
      formatMm(b.wheelbaseMm),
      formatSignedMmDelta(a.wheelbaseMm, b.wheelbaseMm),
      false,
    ),
    dimensionLine(
      '🛣️',
      'Vão livre',
      formatMm(a.groundClearanceMm),
      formatMm(b.groundClearanceMm),
      formatSignedMmDelta(a.groundClearanceMm, b.groundClearanceMm),
      a.groundClearanceMm === undefined && b.groundClearanceMm === undefined,
    ),
    dimensionLine(
      '🧳',
      'Porta-malas',
      formatUnit(a.trunkLiters, 'L'),
      formatUnit(b.trunkLiters, 'L'),
      formatSignedUnitDelta(a.trunkLiters, b.trunkLiters, 'L'),
      a.trunkLiters === undefined && b.trunkLiters === undefined,
    ),
    dimensionLine(
      '⚖️',
      'Peso',
      formatUnit(a.curbWeightKg, 'kg'),
      formatUnit(b.curbWeightKg, 'kg'),
      formatSignedUnitDelta(a.curbWeightKg, b.curbWeightKg, 'kg'),
      a.curbWeightKg === undefined && b.curbWeightKg === undefined,
    ),
    '',
    buildWhatsAppVerdict(carA, carB),
    '',
    `🔗 Veja lado a lado: ${shareUrl}`,
  ]

  return lines.filter((line): line is string => line !== null).join('\n')
}

/**
 * Builds a `wa.me` share URL with the message safely URI-encoded.
 * Uses `https://wa.me/?text=…` (no phone number) so WhatsApp opens the
 * share sheet / chat picker.
 */
export function buildWhatsAppShareUrl(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`
}
