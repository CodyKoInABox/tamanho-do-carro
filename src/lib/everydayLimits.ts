/**
 * Pure helpers for Brazilian everyday fit checks:
 * wash tunnel, tow-truck platform, and coastal ferry lane.
 */

/** Estimated total mirror overhang when `widthWithMirrorsMm` is missing. */
export const ESTIMATED_MIRROR_OVERHANG_MM = 240

export type EverydayVerdict = 'passa' | 'atencao' | 'nao-recomendado'

export const EVERYDAY_VERDICT_LABELS: Record<EverydayVerdict, string> = {
  passa: 'Passa tranquilo',
  atencao: 'Atenção',
  'nao-recomendado': 'Não recomendado',
}

export type EverydayScenarioId = 'tunel' | 'guincho' | 'balsa'

export interface EverydayScenarioMeta {
  id: EverydayScenarioId
  /** Full Portuguese title. */
  label: string
  /** Short chip label for the tab row. */
  chipLabel: string
  /** One-line helper under the title. */
  description: string
}

export const EVERYDAY_SCENARIOS: readonly EverydayScenarioMeta[] = [
  {
    id: 'tunel',
    label: 'Túnel de Lavagem Automática',
    chipLabel: 'Túnel',
    description:
      'Largura com espelhos, altura e vão livre para o trilho do esteira (posto / shopping).',
  },
  {
    id: 'guincho',
    label: 'Guincho Plataforma',
    chipLabel: 'Guincho',
    description:
      'Comprimento, peso em ordem de marcha e alerta de vão baixo (seguro auto).',
  },
  {
    id: 'balsa',
    label: 'Balsa Litorânea',
    chipLabel: 'Balsa',
    description:
      'Faixa com espelhos e classe de comprimento (ex.: Santos–Guarujá / Ilhabela).',
  },
] as const

/** Catalog-facing car inputs for everyday limit checks. */
export interface EverydayLimitsCar {
  id?: string
  brand?: string
  model?: string
  lengthMm: number
  widthMm: number
  widthWithMirrorsMm?: number
  heightMm: number
  groundClearanceMm?: number
  curbWeightKg?: number
}

export interface TunelLimits {
  /** Max tunnel width with mirrors open (mm). */
  maxWidthMm: number
  /** Max tunnel height (mm). */
  maxHeightMm: number
  /** Minimum ground clearance to clear the conveyor rail (mm). */
  minClearanceMm: number
}

export interface GuinchoLimits {
  /** Max platform length (mm). */
  maxLengthMm: number
  /** Max curb weight (kg). */
  maxWeightKg: number
  /** Below this clearance, warn about lowered ramps / wood planks (mm). */
  lowClearanceWarnMm: number
}

export interface BalsaLimits {
  /** Max ferry lane width with mirrors (mm). */
  maxLaneWidthMm: number
  /** Length ≤ this → compacto; above → médio/grande (mm). */
  compactMaxLengthMm: number
}

export const DEFAULT_TUNEL_LIMITS: TunelLimits = {
  maxWidthMm: 2150,
  maxHeightMm: 2050,
  minClearanceMm: 120,
}

export const DEFAULT_GUINCHO_LIMITS: GuinchoLimits = {
  maxLengthMm: 5200,
  maxWeightKg: 2400,
  lowClearanceWarnMm: 130,
}

export const DEFAULT_BALSA_LIMITS: BalsaLimits = {
  maxLaneWidthMm: 2200,
  compactMaxLengthMm: 4500,
}

/** Slider ranges for customizable limits (mm / kg). */
export const TUNEL_WIDTH_RANGE = { min: 1900, max: 2400, step: 10 } as const
export const TUNEL_HEIGHT_RANGE = { min: 1800, max: 2300, step: 10 } as const
export const TUNEL_CLEARANCE_RANGE = { min: 80, max: 180, step: 5 } as const

export const GUINCHO_LENGTH_RANGE = { min: 4500, max: 6000, step: 50 } as const
export const GUINCHO_WEIGHT_RANGE = { min: 1500, max: 3500, step: 50 } as const

export const BALSA_LANE_RANGE = { min: 2000, max: 2600, step: 10 } as const

/** Soft margin band: positive but below this → Atenção. */
export const LINEAR_TIGHT_MARGIN_MM = 50
export const WEIGHT_TIGHT_MARGIN_KG = 100
export const CLEARANCE_TIGHT_MARGIN_MM = 20

export type BalsaLengthClass = 'compacto' | 'medio-grande'

export const BALSA_LENGTH_CLASS_LABELS: Record<BalsaLengthClass, string> = {
  compacto: 'Compacto (até 450 cm)',
  'medio-grande': 'Médio / grande (> 450 cm)',
}

export interface MarginCheckMm {
  /** Car measurement used in the check (mm), or null when unknown. */
  valueMm: number | null
  /** Limit compared against (mm). */
  limitMm: number
  /**
   * Positive = room left / surplus clearance.
   * Negative = over limit / short on clearance.
   * Null when the car value is unknown.
   */
  marginMm: number | null
}

export interface MarginCheckKg {
  valueKg: number | null
  limitKg: number
  marginKg: number | null
}

export interface TunelFitResult {
  scenario: 'tunel'
  verdict: EverydayVerdict
  width: MarginCheckMm
  height: MarginCheckMm
  clearance: MarginCheckMm
  /** True when open-mirror width came from catalog. */
  mirrorWidthExact: boolean
  /** True when ground clearance was missing from the catalog. */
  clearanceUnknown: boolean
}

export interface GuinchoFitResult {
  scenario: 'guincho'
  verdict: EverydayVerdict
  length: MarginCheckMm
  weight: MarginCheckKg
  /**
   * True when clearance is known and below the low-clearance warning threshold.
   * Suggests prancha rebaixada / madeira.
   */
  lowClearanceWarning: boolean
  clearanceMm: number | null
  weightUnknown: boolean
  clearanceUnknown: boolean
}

export interface BalsaFitResult {
  scenario: 'balsa'
  verdict: EverydayVerdict
  laneWidth: MarginCheckMm
  lengthClass: BalsaLengthClass
  lengthMm: number
  mirrorWidthExact: boolean
}

export type EverydayFitResult =
  | TunelFitResult
  | GuinchoFitResult
  | BalsaFitResult

export interface EverydayComparison {
  carA: EverydayFitResult
  carB: EverydayFitResult
}

/** Map a catalog car into everyday-limit `EverydayLimitsCar`. */
export function carSpecFromModel(car: {
  id: string
  brand: string
  model: string
  dimensions: {
    lengthMm: number
    widthMm: number
    widthWithMirrorsMm?: number
    heightMm: number
    groundClearanceMm?: number
    curbWeightKg?: number
  }
}): EverydayLimitsCar {
  return {
    id: car.id,
    brand: car.brand,
    model: car.model,
    lengthMm: car.dimensions.lengthMm,
    widthMm: car.dimensions.widthMm,
    widthWithMirrorsMm: car.dimensions.widthWithMirrorsMm,
    heightMm: car.dimensions.heightMm,
    groundClearanceMm: car.dimensions.groundClearanceMm,
    curbWeightKg: car.dimensions.curbWeightKg,
  }
}

/** Resolve open-mirror width (catalog or estimated). */
export function resolveMirrorWidthMm(car: EverydayLimitsCar): {
  widthMm: number
  exact: boolean
} {
  if (car.widthWithMirrorsMm !== undefined) {
    return { widthMm: car.widthWithMirrorsMm, exact: true }
  }
  return {
    widthMm: car.widthMm + ESTIMATED_MIRROR_OVERHANG_MM,
    exact: false,
  }
}

function worstVerdict(
  a: EverydayVerdict,
  b: EverydayVerdict,
): EverydayVerdict {
  const rank: Record<EverydayVerdict, number> = {
    passa: 0,
    atencao: 1,
    'nao-recomendado': 2,
  }
  return rank[a] >= rank[b] ? a : b
}

function verdictFromMarginMm(
  marginMm: number | null,
  tightMm: number = LINEAR_TIGHT_MARGIN_MM,
): EverydayVerdict {
  if (marginMm === null) return 'atencao'
  if (marginMm < 0) return 'nao-recomendado'
  if (marginMm < tightMm) return 'atencao'
  return 'passa'
}

function verdictFromMarginKg(
  marginKg: number | null,
  tightKg: number = WEIGHT_TIGHT_MARGIN_KG,
): EverydayVerdict {
  if (marginKg === null) return 'atencao'
  if (marginKg < 0) return 'nao-recomendado'
  if (marginKg < tightKg) return 'atencao'
  return 'passa'
}

/**
 * Wash-tunnel fit: width with mirrors, height, and conveyor-rail clearance.
 */
export function evaluateTunelFit(
  car: EverydayLimitsCar,
  limits: TunelLimits = DEFAULT_TUNEL_LIMITS,
): TunelFitResult {
  const { widthMm, exact: mirrorWidthExact } = resolveMirrorWidthMm(car)
  const widthMarginMm = limits.maxWidthMm - widthMm
  const heightMarginMm = limits.maxHeightMm - car.heightMm

  const clearanceUnknown = car.groundClearanceMm === undefined
  const clearanceMarginMm =
    car.groundClearanceMm === undefined
      ? null
      : car.groundClearanceMm - limits.minClearanceMm

  const widthVerdict = verdictFromMarginMm(widthMarginMm)
  const heightVerdict = verdictFromMarginMm(heightMarginMm)
  const clearanceVerdict = verdictFromMarginMm(
    clearanceMarginMm,
    CLEARANCE_TIGHT_MARGIN_MM,
  )

  const verdict = worstVerdict(
    worstVerdict(widthVerdict, heightVerdict),
    clearanceVerdict,
  )

  return {
    scenario: 'tunel',
    verdict,
    width: {
      valueMm: widthMm,
      limitMm: limits.maxWidthMm,
      marginMm: widthMarginMm,
    },
    height: {
      valueMm: car.heightMm,
      limitMm: limits.maxHeightMm,
      marginMm: heightMarginMm,
    },
    clearance: {
      valueMm: car.groundClearanceMm ?? null,
      limitMm: limits.minClearanceMm,
      marginMm: clearanceMarginMm,
    },
    mirrorWidthExact,
    clearanceUnknown,
  }
}

/**
 * Flatbed tow-truck fit: length, curb weight, and low-clearance warning.
 */
export function evaluateGuinchoFit(
  car: EverydayLimitsCar,
  limits: GuinchoLimits = DEFAULT_GUINCHO_LIMITS,
): GuinchoFitResult {
  const lengthMarginMm = limits.maxLengthMm - car.lengthMm
  const weightUnknown = car.curbWeightKg === undefined
  const weightMarginKg =
    car.curbWeightKg === undefined
      ? null
      : limits.maxWeightKg - car.curbWeightKg

  const clearanceUnknown = car.groundClearanceMm === undefined
  const lowClearanceWarning =
    car.groundClearanceMm !== undefined &&
    car.groundClearanceMm < limits.lowClearanceWarnMm

  let verdict = worstVerdict(
    verdictFromMarginMm(lengthMarginMm),
    verdictFromMarginKg(weightMarginKg),
  )

  if (lowClearanceWarning || clearanceUnknown) {
    verdict = worstVerdict(verdict, 'atencao')
  }

  return {
    scenario: 'guincho',
    verdict,
    length: {
      valueMm: car.lengthMm,
      limitMm: limits.maxLengthMm,
      marginMm: lengthMarginMm,
    },
    weight: {
      valueKg: car.curbWeightKg ?? null,
      limitKg: limits.maxWeightKg,
      marginKg: weightMarginKg,
    },
    lowClearanceWarning,
    clearanceMm: car.groundClearanceMm ?? null,
    weightUnknown,
    clearanceUnknown,
  }
}

/**
 * Coastal ferry lane fit: mirror width + length class (compact vs mid/large).
 */
export function evaluateBalsaFit(
  car: EverydayLimitsCar,
  limits: BalsaLimits = DEFAULT_BALSA_LIMITS,
): BalsaFitResult {
  const { widthMm, exact: mirrorWidthExact } = resolveMirrorWidthMm(car)
  const laneMarginMm = limits.maxLaneWidthMm - widthMm
  const lengthClass: BalsaLengthClass =
    car.lengthMm <= limits.compactMaxLengthMm ? 'compacto' : 'medio-grande'

  let verdict = verdictFromMarginMm(laneMarginMm)
  // Médio/grande needs more care on ferry lanes / overhang fees.
  if (lengthClass === 'medio-grande') {
    verdict = worstVerdict(verdict, 'atencao')
  }

  return {
    scenario: 'balsa',
    verdict,
    laneWidth: {
      valueMm: widthMm,
      limitMm: limits.maxLaneWidthMm,
      marginMm: laneMarginMm,
    },
    lengthClass,
    lengthMm: car.lengthMm,
    mirrorWidthExact,
  }
}

export function evaluateEverydayFit(
  car: EverydayLimitsCar,
  scenario: EverydayScenarioId,
  limits?: {
    tunel?: TunelLimits
    guincho?: GuinchoLimits
    balsa?: BalsaLimits
  },
): EverydayFitResult {
  switch (scenario) {
    case 'tunel':
      return evaluateTunelFit(car, limits?.tunel)
    case 'guincho':
      return evaluateGuinchoFit(car, limits?.guincho)
    case 'balsa':
      return evaluateBalsaFit(car, limits?.balsa)
  }
}

/** Side-by-side evaluation for Carro A and Carro B. */
export function compareEverydayFit(
  carA: EverydayLimitsCar,
  carB: EverydayLimitsCar,
  scenario: EverydayScenarioId,
  limits?: {
    tunel?: TunelLimits
    guincho?: GuinchoLimits
    balsa?: BalsaLimits
  },
): EverydayComparison {
  return {
    carA: evaluateEverydayFit(carA, scenario, limits),
    carB: evaluateEverydayFit(carB, scenario, limits),
  }
}

export function clampTunelWidthMm(mm: number): number {
  return Math.min(
    TUNEL_WIDTH_RANGE.max,
    Math.max(TUNEL_WIDTH_RANGE.min, Math.round(mm)),
  )
}

export function clampTunelHeightMm(mm: number): number {
  return Math.min(
    TUNEL_HEIGHT_RANGE.max,
    Math.max(TUNEL_HEIGHT_RANGE.min, Math.round(mm)),
  )
}

export function clampTunelClearanceMm(mm: number): number {
  return Math.min(
    TUNEL_CLEARANCE_RANGE.max,
    Math.max(TUNEL_CLEARANCE_RANGE.min, Math.round(mm)),
  )
}

export function clampGuinchoLengthMm(mm: number): number {
  return Math.min(
    GUINCHO_LENGTH_RANGE.max,
    Math.max(GUINCHO_LENGTH_RANGE.min, Math.round(mm)),
  )
}

export function clampGuinchoWeightKg(kg: number): number {
  return Math.min(
    GUINCHO_WEIGHT_RANGE.max,
    Math.max(GUINCHO_WEIGHT_RANGE.min, Math.round(kg)),
  )
}

export function clampBalsaLaneMm(mm: number): number {
  return Math.min(
    BALSA_LANE_RANGE.max,
    Math.max(BALSA_LANE_RANGE.min, Math.round(mm)),
  )
}
