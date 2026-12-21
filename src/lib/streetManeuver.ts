/**
 * Pure helpers for Brazilian narrow-gate / mirror clearance and turning-circle UX.
 */

/** Catalog-facing car inputs for street maneuver checks. */
export interface CarSpec {
  id?: string
  brand?: string
  model?: string
  widthMm: number
  widthWithMirrorsMm?: number
  wheelbaseMm: number
  /** Official kerb-to-kerb turning circle diameter in meters, when known. */
  turningCircleM?: number
}

export type GatePresetId =
  | 'portao-antigo'
  | 'corredor-padrao'
  | 'cancela-shopping'
  | 'portao-largo'

export interface GatePreset {
  id: GatePresetId
  label: string
  widthMm: number
}

/** Brazilian gate / corridor width presets (clear opening in millimeters). */
export const GATE_PRESETS: readonly GatePreset[] = [
  { id: 'portao-antigo', label: 'Portão antigo 2,10 m', widthMm: 2100 },
  { id: 'corredor-padrao', label: 'Corredor padrão 2,30 m', widthMm: 2300 },
  { id: 'cancela-shopping', label: 'Cancela shopping 2,50 m', widthMm: 2500 },
  { id: 'portao-largo', label: 'Portão largo 2,80 m', widthMm: 2800 },
] as const

export const GATE_WIDTH_MIN_MM = 1900
export const GATE_WIDTH_MAX_MM = 3200
export const DEFAULT_GATE_WIDTH_MM = 2300

/**
 * Extra width kept when mirrors are folded (housing / hinge still sticks out).
 */
export const FOLDED_MIRROR_ALLOWANCE_MM = 60

/**
 * Total estimated mirror overhang when `widthWithMirrorsMm` is missing
 * (~120 mm per side — typical Brazilian hatch/sedan span).
 */
export const ESTIMATED_MIRROR_OVERHANG_MM = 240

/**
 * Wheelbase → turning diameter factor (diameter ≈ 4 × wheelbase).
 * Matches common passenger-car steer geometry (~30° max) for urban estimates.
 */
export const TURNING_CIRCLE_WHEELBASE_FACTOR = 4

export type GatePassVerdict = 'folgado' | 'atencao' | 'apertado' | 'nao-passa'

export const GATE_PASS_THRESHOLDS = {
  folgadoPerSideMm: 150,
  atencaoPerSideMm: 60,
} as const

export const GATE_PASS_LABELS: Record<GatePassVerdict, string> = {
  folgado: 'Folgado',
  atencao: 'Atenção',
  apertado: 'Apertado',
  'nao-passa': 'Não passa',
}

export interface GatePassResult {
  /** Width used for the gate check (body+folded allowance or mirror span). */
  effectiveWidthMm: number
  /**
   * True when open-mirror width comes from catalog `widthWithMirrorsMm`.
   * False when folded (60 mm allowance) or open mirrors were estimated.
   */
  mirrorWidthExact: boolean
  totalClearanceMm: number
  perSideClearanceMm: number
  verdict: GatePassVerdict
}

export type TurningAgility = 'excelente' | 'boa' | 'media' | 'ampla'

export const TURNING_AGILITY_THRESHOLDS_M = {
  excelente: 10.2,
  boa: 11.2,
  media: 12.2,
} as const

export const TURNING_AGILITY_LABELS: Record<TurningAgility, string> = {
  excelente: 'Excelente',
  boa: 'Boa',
  media: 'Média',
  ampla: 'Ampla',
}

export interface TurningCircleResult {
  /** Kerb-to-kerb turning circle diameter in meters. */
  diameterM: number
  /** True when taken from catalog `turningCircleM`; false when estimated. */
  exact: boolean
  agility: TurningAgility
}

/** Standard Brazilian urban lane widths (mm). */
export const URBAN_LANE_WIDTHS_MM = {
  estreita: 2750,
  padrao: 3000,
} as const

export type UrbanLaneId = keyof typeof URBAN_LANE_WIDTHS_MM

export interface LaneFitResult {
  laneWidthMm: number
  carWidthMm: number
  totalClearanceMm: number
  perSideClearanceMm: number
  /** Reuses gate verdict bands for lane shoulder comfort. */
  verdict: GatePassVerdict
}

/** Map a catalog car into street-maneuver `CarSpec`. */
export function carSpecFromModel(car: {
  id: string
  brand: string
  model: string
  dimensions: {
    widthMm: number
    widthWithMirrorsMm?: number
    wheelbaseMm: number
    turningCircleM?: number
  }
}): CarSpec {
  return {
    id: car.id,
    brand: car.brand,
    model: car.model,
    widthMm: car.dimensions.widthMm,
    widthWithMirrorsMm: car.dimensions.widthWithMirrorsMm,
    wheelbaseMm: car.dimensions.wheelbaseMm,
    turningCircleM: car.dimensions.turningCircleM,
  }
}

/**
 * Effective car width for a gate / corridor pass.
 * Folded: body width + 60 mm allowance.
 * Open: catalog mirror span, or body + estimated overhang.
 */
export function resolveGateWidthMm(
  car: CarSpec,
  mirrorsFolded: boolean,
): { widthMm: number; exact: boolean } {
  if (mirrorsFolded) {
    return {
      widthMm: car.widthMm + FOLDED_MIRROR_ALLOWANCE_MM,
      exact: false,
    }
  }

  if (car.widthWithMirrorsMm !== undefined) {
    return { widthMm: car.widthWithMirrorsMm, exact: true }
  }

  return {
    widthMm: car.widthMm + ESTIMATED_MIRROR_OVERHANG_MM,
    exact: false,
  }
}

/** Classify per-side clearance into Portuguese gate-pass verdicts. */
export function classifyGatePass(perSideClearanceMm: number): GatePassVerdict {
  if (perSideClearanceMm <= 0) return 'nao-passa'
  if (perSideClearanceMm >= GATE_PASS_THRESHOLDS.folgadoPerSideMm) {
    return 'folgado'
  }
  if (perSideClearanceMm >= GATE_PASS_THRESHOLDS.atencaoPerSideMm) {
    return 'atencao'
  }
  return 'apertado'
}

/** Mirror-to-mirror (or folded) clearance check against a gate opening. */
export function evaluateGatePass(
  car: CarSpec,
  gateWidthMm: number,
  mirrorsFolded: boolean,
): GatePassResult {
  const { widthMm: effectiveWidthMm, exact: mirrorWidthExact } =
    resolveGateWidthMm(car, mirrorsFolded)
  const totalClearanceMm = gateWidthMm - effectiveWidthMm
  const perSideClearanceMm = totalClearanceMm / 2

  return {
    effectiveWidthMm,
    mirrorWidthExact,
    totalClearanceMm,
    perSideClearanceMm,
    verdict: classifyGatePass(perSideClearanceMm),
  }
}

/** Estimate kerb-to-kerb turning diameter (m) from wheelbase. */
export function estimateTurningCircleFromWheelbaseM(
  wheelbaseMm: number,
): number {
  const diameter =
    (wheelbaseMm / 1000) * TURNING_CIRCLE_WHEELBASE_FACTOR
  return Math.round(diameter * 10) / 10
}

export function classifyTurningAgility(diameterM: number): TurningAgility {
  if (diameterM <= TURNING_AGILITY_THRESHOLDS_M.excelente) return 'excelente'
  if (diameterM <= TURNING_AGILITY_THRESHOLDS_M.boa) return 'boa'
  if (diameterM <= TURNING_AGILITY_THRESHOLDS_M.media) return 'media'
  return 'ampla'
}

/**
 * Turning circle diameter: catalog value when present, otherwise wheelbase estimate.
 */
export function evaluateTurningCircle(car: CarSpec): TurningCircleResult {
  if (
    car.turningCircleM !== undefined &&
    Number.isFinite(car.turningCircleM) &&
    car.turningCircleM > 0
  ) {
    const diameterM = Math.round(car.turningCircleM * 10) / 10
    return {
      diameterM,
      exact: true,
      agility: classifyTurningAgility(diameterM),
    }
  }

  const diameterM = estimateTurningCircleFromWheelbaseM(car.wheelbaseMm)
  return {
    diameterM,
    exact: false,
    agility: classifyTurningAgility(diameterM),
  }
}

/**
 * How comfortably a car sits in an urban lane (open-mirror width).
 */
export function evaluateLaneFit(
  car: CarSpec,
  laneWidthMm: number,
): LaneFitResult {
  const { widthMm: carWidthMm } = resolveGateWidthMm(car, false)
  const totalClearanceMm = laneWidthMm - carWidthMm
  const perSideClearanceMm = totalClearanceMm / 2
  return {
    laneWidthMm,
    carWidthMm,
    totalClearanceMm,
    perSideClearanceMm,
    verdict: classifyGatePass(perSideClearanceMm),
  }
}

/** Clamp a gate slider value into the supported range. */
export function clampGateWidthMm(widthMm: number): number {
  return Math.min(
    GATE_WIDTH_MAX_MM,
    Math.max(GATE_WIDTH_MIN_MM, Math.round(widthMm)),
  )
}
