/**
 * Pure helpers for Brazilian pickup-bed cargo fit
 * (“O que cabe na caçamba?”).
 *
 * Bed length / width are estimates from overall dimensions + segment
 * heuristics — never claim official interior caçamba figures.
 */

import type { CarModel } from '../types/car'

/** Minimal car inputs for pickup-bed estimates. */
export interface PickupBedCar {
  id?: string
  brand?: string
  model?: string
  bodyType: string
  segment?: string
  lengthMm: number
  widthMm: number
  /** Catalog caçamba volume when known (rare for BR pickups). */
  trunkLiters?: number
  /** Side-profile trunk/bed ratio when available (0–1). */
  trunkRatio?: number
}

/** Brazilian pickup bed size class used for heuristics. */
export type PickupBedSegment =
  | 'compacta'
  | 'intermediaria'
  | 'media'
  | 'grande'

export type PickupBedFitStatus =
  | 'fits_closed'
  | 'fits_open'
  | 'tight_or_no'

export type CargoPresetId =
  | 'moto'
  | 'bicicleta'
  | 'prancha'
  | 'geladeira'
  | 'quadriciclo'
  | 'kit-praia'

/** Optional sub-piece drawn inside the bed SVG (kit praia). */
export interface CargoPiece {
  label: string
  lengthMm: number
  widthMm: number
}

export interface CargoPreset {
  id: CargoPresetId
  /** Short pill label (pt-BR). */
  label: string
  /** One-line description for aria / helper text. */
  description: string
  /** Bounding-box length (mm) along the bed when loaded “along”. */
  lengthMm: number
  /** Bounding-box width (mm). */
  widthMm: number
  /**
   * When true, the item may rest above the wheelhouses and use max bed
   * width; otherwise floor width between arches is required.
   */
  allowsWheelhouseOverhang: boolean
  pieces?: readonly CargoPiece[]
}

export interface PickupBedEstimate {
  segment: PickupBedSegment
  /** Internal bed length with tailgate closed (mm). */
  lengthMm: number
  /** Usable width between wheelhouses (mm). */
  widthBetweenWheelhousesMm: number
  /** Max internal bed width above the arches (mm). */
  widthMaxMm: number
  /** Extra usable length when the tailgate is open / used as ramp (mm). */
  tailgateExtensionMm: number
  /** Open-bed usable length = closed + tailgate extension. */
  lengthOpenMm: number
}

export interface PickupBedFitResult {
  status: PickupBedFitStatus
  /** Short badge label (pt-BR). */
  statusLabel: string
  /** Crisp one-line pt-BR explanation. */
  explanation: string
  /**
   * Leftover length in cm after the best fitting orientation.
   * Positive = folga; negative = deficit (how much it overflows).
   */
  leftoverCm: number
  /** True when the winning orientation rotates cargo 90°. */
  rotated: boolean
  /** True when the winning fit uses the open tailgate length. */
  usesOpenTailgate: boolean
  /** True when the winning fit relies on a diagonal placement. */
  usesDiagonal: boolean
  /** Width used for the check (between arches or max). */
  usableWidthMm: number
  /** Length used for the check (closed or open). */
  usableLengthMm: number
  bed: PickupBedEstimate
  cargo: CargoPreset
}

export interface PickupBedFitComparison {
  a: PickupBedFitResult | null
  b: PickupBedFitResult | null
  /** Which side has more leftover (or less deficit); null if neither is a pickup. */
  advantage: 'a' | 'b' | 'tie' | null
}

/** Typical closed-bed defaults by Brazilian segment. */
export const PICKUP_BED_SEGMENT_DEFAULTS: Record<
  PickupBedSegment,
  {
    lengthMm: number
    widthBetweenMm: number
    widthMaxMm: number
    tailgateMm: number
    /** Prototype overall length used to scale soft adjustments. */
    prototypeLengthMm: number
  }
> = {
  compacta: {
    lengthMm: 1350,
    widthBetweenMm: 1030,
    widthMaxMm: 1420,
    tailgateMm: 500,
    prototypeLengthMm: 4474,
  },
  intermediaria: {
    lengthMm: 1100,
    widthBetweenMm: 1100,
    widthMaxMm: 1480,
    tailgateMm: 520,
    prototypeLengthMm: 5000,
  },
  media: {
    lengthMm: 1530,
    widthBetweenMm: 1130,
    widthMaxMm: 1560,
    tailgateMm: 550,
    prototypeLengthMm: 5325,
  },
  grande: {
    lengthMm: 1750,
    widthBetweenMm: 1280,
    widthMaxMm: 1680,
    tailgateMm: 600,
    prototypeLengthMm: 5885,
  },
}

export const PICKUP_BED_STATUS_LABELS: Record<PickupBedFitStatus, string> = {
  fits_closed: 'Cabe com tampa fechada',
  fits_open: 'Cabe com tampa aberta',
  tight_or_no: 'Não cabe / excede',
}

export const PICKUP_BED_DISCLAIMER =
  'Estimativa da caçamba a partir do comprimento, largura e segmento — não é a medida oficial do fabricante.'

/** Demo pair suggested when neither compared car is a pickup. */
export const PICKUP_BED_DEMO_IDS = {
  compact: 'fiat-strada-cd',
  midsize: 'toyota-hilux',
} as const

/** Brazilian cargo presets with footprint in mm. */
export const CARGO_PRESETS: readonly CargoPreset[] = [
  {
    id: 'moto',
    label: 'Moto',
    description: 'Honda CG 160 (≈ 2032 × 745 mm)',
    lengthMm: 2032,
    widthMm: 745,
    allowsWheelhouseOverhang: false,
  },
  {
    id: 'bicicleta',
    label: 'Bicicleta aro 29',
    description: 'Bicicleta aro 29 (≈ 1850 × 650 mm)',
    lengthMm: 1850,
    widthMm: 650,
    allowsWheelhouseOverhang: false,
  },
  {
    id: 'prancha',
    label: 'Prancha de surf',
    description: 'Prancha de surf (≈ 2100 × 520 mm)',
    lengthMm: 2100,
    widthMm: 520,
    allowsWheelhouseOverhang: true,
  },
  {
    id: 'geladeira',
    label: 'Geladeira duplex',
    description: 'Geladeira duplex deitada (≈ 1800 × 700 mm)',
    lengthMm: 1800,
    widthMm: 700,
    allowsWheelhouseOverhang: false,
  },
  {
    id: 'quadriciclo',
    label: 'Quadriciclo / ATV',
    description: 'Quadriciclo / ATV (≈ 2100 × 1150 mm)',
    lengthMm: 2100,
    widthMm: 1150,
    allowsWheelhouseOverhang: false,
  },
  {
    id: 'kit-praia',
    label: 'Kit praia / camping',
    description: 'Cooler + 2 cadeiras + 2 malas (≈ 1400 × 900 mm)',
    lengthMm: 1400,
    widthMm: 900,
    allowsWheelhouseOverhang: true,
    pieces: [
      { label: 'Cooler', lengthMm: 600, widthMm: 400 },
      { label: 'Cadeira', lengthMm: 900, widthMm: 150 },
      { label: 'Cadeira', lengthMm: 900, widthMm: 150 },
      { label: 'Mala', lengthMm: 700, widthMm: 450 },
      { label: 'Mala', lengthMm: 700, widthMm: 450 },
    ],
  },
] as const

export const CARGO_PRESET_BY_ID: Record<CargoPresetId, CargoPreset> =
  Object.fromEntries(
    CARGO_PRESETS.map((preset) => [preset.id, preset]),
  ) as Record<CargoPresetId, CargoPreset>

export const DEFAULT_CARGO_PRESET_ID: CargoPresetId = 'moto'

const INTERMEDIATE_MODEL_RE =
  /\b(toro|oroch|maverick|montana|rampage)\b/i
const COMPACT_MODEL_RE = /\b(strada|saveiro)\b/i
const MIDSIZE_MODEL_RE =
  /\b(hilux|s10|s-10|ranger|amarok|frontier|triton|l200|titano|poer|shark)\b/i
const FULLSIZE_MODEL_RE = /\b(f-?150|f-?250|ram\s*1500|ram\s*2500|2500|3500)\b/i

/** Map a catalog car into pickup-bed inputs. */
export function carSpecFromModel(car: CarModel): PickupBedCar {
  return {
    id: car.id,
    brand: car.brand,
    model: car.model,
    bodyType: car.bodyType,
    segment: car.segment,
    lengthMm: car.dimensions.lengthMm,
    widthMm: car.dimensions.widthMm,
    trunkLiters: car.dimensions.trunkLiters,
    trunkRatio: car.visual.trunkRatio,
  }
}

/** True when the car is a pickup / picape. */
export function isPickup(car: Pick<PickupBedCar, 'bodyType'> | CarModel): boolean {
  const body =
    'bodyType' in car
      ? String(car.bodyType)
      : ''
  const normalized = body.toLowerCase()
  return (
    normalized === 'pickup' ||
    normalized === 'picape' ||
    normalized.includes('pickup') ||
    normalized.includes('picape')
  )
}

/**
 * Classify a Brazilian pickup into bed-size segment.
 * Prefer model-name heuristics (Toro/Maverick are intermediárias even when
 * the catalog says “média” / “compacta”), then segment label, then length.
 */
export function classifyPickupBedSegment(car: PickupBedCar): PickupBedSegment {
  const name = `${car.brand ?? ''} ${car.model ?? ''} ${car.id ?? ''}`
  const segment = (car.segment ?? '').toLowerCase()

  if (FULLSIZE_MODEL_RE.test(name) || /full-?size|grande/.test(segment)) {
    return 'grande'
  }
  if (INTERMEDIATE_MODEL_RE.test(name)) {
    // Montana stays compacta despite the regex catch-all list order —
    // user groups Montana with Strada/Saveiro.
    if (/\bmontana\b/i.test(name)) return 'compacta'
    return 'intermediaria'
  }
  if (COMPACT_MODEL_RE.test(name) || /compacta/.test(segment)) {
    return 'compacta'
  }
  if (MIDSIZE_MODEL_RE.test(name)) {
    return 'media'
  }
  if (/intermedi/.test(segment)) return 'intermediaria'
  if (/média|media/.test(segment)) return 'media'

  // Length fallbacks tuned to the Brazilian catalog.
  if (car.lengthMm >= 5600) return 'grande'
  if (car.lengthMm >= 5200) return 'media'
  if (car.lengthMm >= 4800) return 'intermediaria'
  return 'compacta'
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

/**
 * Estimate internal bed length / widths from overall dimensions + segment.
 * Pure — no DOM, no randomness.
 */
export function estimatePickupBed(car: PickupBedCar): PickupBedEstimate {
  const segment = classifyPickupBedSegment(car)
  const defaults = PICKUP_BED_SEGMENT_DEFAULTS[segment]

  // Soft scale vs segment prototype so longer trucks get a slightly longer bed.
  const lengthScale = clamp(
    car.lengthMm / defaults.prototypeLengthMm,
    0.9,
    1.12,
  )
  let lengthMm = Math.round(defaults.lengthMm * lengthScale)

  // When visual trunkRatio is present, blend toward a bed-share of overall length.
  if (
    car.trunkRatio !== undefined &&
    Number.isFinite(car.trunkRatio) &&
    car.trunkRatio > 0.2 &&
    car.trunkRatio < 0.55
  ) {
    const fromRatio = Math.round(car.lengthMm * car.trunkRatio * 0.72)
    lengthMm = Math.round(lengthMm * 0.65 + fromRatio * 0.35)
  }

  // Width from body: walls ~300 mm total; wheelhouses eat another ~380–420 mm.
  const widthMaxMm = Math.round(
    clamp(car.widthMm - 300, defaults.widthMaxMm - 120, defaults.widthMaxMm + 140),
  )
  const widthBetweenWheelhousesMm = Math.round(
    clamp(
      car.widthMm - 700,
      defaults.widthBetweenMm - 100,
      defaults.widthBetweenMm + 120,
    ),
  )

  // Optional volume refinement when liters are known (assume ~480–530 mm height).
  if (
    car.trunkLiters !== undefined &&
    Number.isFinite(car.trunkLiters) &&
    car.trunkLiters > 200
  ) {
    const avgWidth =
      (widthBetweenWheelhousesMm + widthMaxMm) / 2
    const assumedHeightMm =
      segment === 'grande' ? 530 : segment === 'media' ? 500 : 460
    const fromVolume = Math.round(
      (car.trunkLiters * 1_000_000) / (avgWidth * assumedHeightMm),
    )
    if (fromVolume > 800 && fromVolume < 2500) {
      lengthMm = Math.round(lengthMm * 0.55 + fromVolume * 0.45)
    }
  }

  lengthMm = Math.round(clamp(lengthMm, 900, 2200))
  const tailgateExtensionMm = defaults.tailgateMm

  return {
    segment,
    lengthMm,
    widthBetweenWheelhousesMm: Math.round(
      clamp(widthBetweenWheelhousesMm, 900, 1500),
    ),
    widthMaxMm: Math.round(clamp(widthMaxMm, 1200, 1900)),
    tailgateExtensionMm,
    lengthOpenMm: lengthMm + tailgateExtensionMm,
  }
}

function mmToLeftoverCm(mm: number): number {
  return Math.round(mm / 10)
}

function formatCm(cm: number): string {
  return Math.abs(cm).toLocaleString('pt-BR')
}

interface OrientationAttempt {
  cargoLengthMm: number
  cargoWidthMm: number
  rotated: boolean
  usableLengthMm: number
  usableWidthMm: number
  usesOpenTailgate: boolean
  usesDiagonal: boolean
  leftoverLengthMm: number
  leftoverWidthMm: number
  fits: boolean
}

function tryAxisAligned(
  cargoLengthMm: number,
  cargoWidthMm: number,
  bedLengthMm: number,
  bedWidthMm: number,
  rotated: boolean,
  usesOpenTailgate: boolean,
): OrientationAttempt {
  const leftoverLengthMm = bedLengthMm - cargoLengthMm
  const leftoverWidthMm = bedWidthMm - cargoWidthMm
  return {
    cargoLengthMm,
    cargoWidthMm,
    rotated,
    usableLengthMm: bedLengthMm,
    usableWidthMm: bedWidthMm,
    usesOpenTailgate,
    usesDiagonal: false,
    leftoverLengthMm,
    leftoverWidthMm,
    fits: leftoverLengthMm >= 0 && leftoverWidthMm >= 0,
  }
}

/**
 * Diagonal: cargo length must fit within the bed diagonal, and the minor
 * cargo side must still clear the narrower bed side with a small margin.
 */
function tryDiagonal(
  cargoLengthMm: number,
  cargoWidthMm: number,
  bedLengthMm: number,
  bedWidthMm: number,
  usesOpenTailgate: boolean,
): OrientationAttempt {
  const diagonal = Math.hypot(bedLengthMm, bedWidthMm)
  // Practical packing loses ~8% of the pure geometric diagonal.
  const usableDiagonal = diagonal * 0.92
  const leftoverLengthMm = usableDiagonal - cargoLengthMm
  const leftoverWidthMm = Math.min(bedLengthMm, bedWidthMm) - cargoWidthMm
  return {
    cargoLengthMm,
    cargoWidthMm,
    rotated: false,
    usableLengthMm: Math.round(usableDiagonal),
    usableWidthMm: bedWidthMm,
    usesOpenTailgate,
    usesDiagonal: true,
    leftoverLengthMm,
    leftoverWidthMm,
    fits: leftoverLengthMm >= 0 && leftoverWidthMm >= -40,
  }
}

function pickBestAttempt(attempts: OrientationAttempt[]): OrientationAttempt {
  const fitting = attempts.filter((attempt) => attempt.fits)
  const pool = fitting.length > 0 ? fitting : attempts

  // Prefer closed → open → diagonal; among ties, maximize min leftover.
  const rank = (attempt: OrientationAttempt): number => {
    let score = Math.min(attempt.leftoverLengthMm, attempt.leftoverWidthMm)
    if (!attempt.usesOpenTailgate && !attempt.usesDiagonal) score += 10_000
    else if (attempt.usesOpenTailgate && !attempt.usesDiagonal) score += 5_000
    else if (attempt.usesDiagonal) score += 1_000
    if (!attempt.rotated) score += 50
    return score
  }

  return pool.reduce((best, current) =>
    rank(current) > rank(best) ? current : best,
  )
}

function buildExplanation(
  status: PickupBedFitStatus,
  attempt: OrientationAttempt,
  leftoverCm: number,
): string {
  const folga = formatCm(leftoverCm)
  if (status === 'fits_closed') {
    if (leftoverCm <= 2) {
      return 'Cabe com a tampa fechada — justo, quase sem folga.'
    }
    return `Cabe com a tampa fechada — sobram cerca de ${folga} cm no comprimento.`
  }
  if (status === 'fits_open') {
    if (attempt.usesDiagonal) {
      return `Cabe na diagonal com a tampa aberta — ultrapassa a caçamba fechada em cerca de ${folga} cm.`
    }
    return `Cabe com a tampa aberta (carga na tampa) — ultrapassa a caçamba fechada em cerca de ${folga} cm.`
  }
  if (attempt.leftoverWidthMm < 0 && attempt.leftoverLengthMm >= 0) {
    return `Não cabe na largura: falta cerca de ${formatCm(mmToLeftoverCm(attempt.leftoverWidthMm))} cm entre os para-lamas.`
  }
  return `Não cabe: falta cerca de ${folga} cm no comprimento mesmo com a tampa aberta.`
}

/**
 * Evaluate whether a cargo preset fits a pickup bed estimate.
 */
export function evaluatePickupBedFit(
  car: PickupBedCar,
  cargoId: CargoPresetId,
): PickupBedFitResult {
  const cargo = CARGO_PRESET_BY_ID[cargoId]
  const bed = estimatePickupBed(car)
  const usableWidthMm = cargo.allowsWheelhouseOverhang
    ? bed.widthMaxMm
    : bed.widthBetweenWheelhousesMm

  const orientations: Array<[number, number, boolean]> = [
    [cargo.lengthMm, cargo.widthMm, false],
    [cargo.widthMm, cargo.lengthMm, true],
  ]

  const attempts: OrientationAttempt[] = []
  for (const [cLen, cWid, rotated] of orientations) {
    attempts.push(
      tryAxisAligned(
        cLen,
        cWid,
        bed.lengthMm,
        usableWidthMm,
        rotated,
        false,
      ),
    )
    attempts.push(
      tryAxisAligned(
        cLen,
        cWid,
        bed.lengthOpenMm,
        usableWidthMm,
        rotated,
        true,
      ),
    )
  }

  // Diagonal only for long/narrow cargo (surf, bike, moto).
  if (cargo.lengthMm / cargo.widthMm >= 2) {
    attempts.push(
      tryDiagonal(
        cargo.lengthMm,
        cargo.widthMm,
        bed.lengthMm,
        usableWidthMm,
        false,
      ),
    )
    attempts.push(
      tryDiagonal(
        cargo.lengthMm,
        cargo.widthMm,
        bed.lengthOpenMm,
        usableWidthMm,
        true,
      ),
    )
  }

  const best = pickBestAttempt(attempts)

  let status: PickupBedFitStatus
  if (best.fits && !best.usesOpenTailgate && !best.usesDiagonal) {
    status = 'fits_closed'
  } else if (best.fits) {
    status = 'fits_open'
  } else {
    status = 'tight_or_no'
  }

  // Closed-bed length deficit for the same cargo orientation (for open-fit copy).
  const closedAlong = tryAxisAligned(
    best.cargoLengthMm,
    best.cargoWidthMm,
    bed.lengthMm,
    usableWidthMm,
    best.rotated,
    false,
  )
  const closedOverflowMm = Math.max(0, -closedAlong.leftoverLengthMm)

  let leftoverCm: number
  let explanationCm: number
  if (status === 'fits_closed') {
    leftoverCm = Math.abs(mmToLeftoverCm(best.leftoverLengthMm))
    explanationCm = leftoverCm
  } else if (status === 'fits_open') {
    // UI leftover = folga on the open (winning) length; explanation cites closed overflow.
    leftoverCm = Math.abs(mmToLeftoverCm(best.leftoverLengthMm))
    explanationCm = Math.max(1, mmToLeftoverCm(closedOverflowMm))
  } else {
    const deficitMm = Math.min(best.leftoverLengthMm, best.leftoverWidthMm)
    leftoverCm = -Math.abs(mmToLeftoverCm(deficitMm))
    explanationCm = Math.abs(leftoverCm)
  }

  const explanation = buildExplanation(status, best, explanationCm)

  return {
    status,
    statusLabel: PICKUP_BED_STATUS_LABELS[status],
    explanation,
    leftoverCm,
    rotated: best.rotated,
    usesOpenTailgate: best.usesOpenTailgate,
    usesDiagonal: best.usesDiagonal,
    usableWidthMm: best.usableWidthMm,
    usableLengthMm: best.usableLengthMm,
    bed,
    cargo,
  }
}

/** Compare two cars under the same cargo preset (null side when not a pickup). */
export function comparePickupBedFit(
  carA: PickupBedCar,
  carB: PickupBedCar,
  cargoId: CargoPresetId,
): PickupBedFitComparison {
  const a = isPickup(carA) ? evaluatePickupBedFit(carA, cargoId) : null
  const b = isPickup(carB) ? evaluatePickupBedFit(carB, cargoId) : null

  if (!a && !b) return { a, b, advantage: null }
  if (a && !b) return { a, b, advantage: 'a' }
  if (!a && b) return { a, b, advantage: 'b' }

  const leftoverA = a!.leftoverCm
  const leftoverB = b!.leftoverCm
  // Prefer better status first, then leftover.
  const statusRank: Record<PickupBedFitStatus, number> = {
    fits_closed: 2,
    fits_open: 1,
    tight_or_no: 0,
  }
  const rankA = statusRank[a!.status] * 1000 + leftoverA
  const rankB = statusRank[b!.status] * 1000 + leftoverB

  let advantage: 'a' | 'b' | 'tie' = 'tie'
  if (rankA > rankB) advantage = 'a'
  else if (rankB > rankA) advantage = 'b'

  return { a, b, advantage }
}

/** Format leftover for badges (e.g. `+12 cm` / `−35 cm`). */
export function formatBedLeftoverCm(leftoverCm: number): string {
  const abs = Math.abs(leftoverCm).toLocaleString('pt-BR')
  if (leftoverCm > 0) return `+${abs} cm`
  if (leftoverCm < 0) return `−${abs} cm`
  return '0 cm'
}
