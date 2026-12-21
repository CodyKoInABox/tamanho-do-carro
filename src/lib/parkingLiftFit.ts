/**
 * Pure helpers for Brazilian mechanical parking stackers
 * (“duplicador de vaga”) and building car elevators (“monta-autos”).
 *
 * Checks length, width (body + mirrors), height, and curb weight —
 * the last being a frequent pain point with heavier SUVs and EVs/hybrids.
 */

/** Catalog-facing car inputs for parking-lift checks. */
export interface ParkingLiftCar {
  id?: string
  brand?: string
  model?: string
  lengthMm: number
  widthMm: number
  widthWithMirrorsMm?: number
  heightMm: number
  curbWeightKg?: number
}

export type ParkingLiftPresetId =
  | 'duplicador-compacto'
  | 'duplicador-padrao'
  | 'duplicador-reforcado'
  | 'elevador-monta-autos'

export interface ParkingLiftPreset {
  id: ParkingLiftPresetId
  /** Full Portuguese label with dimensions + weight. */
  label: string
  /** Short chip label for the UI. */
  chipLabel: string
  /** Clear platform length (millimeters). */
  lengthMm: number
  /** Clear platform width (millimeters). */
  widthMm: number
  /** Clear platform / deck height (millimeters). */
  heightMm: number
  /** Rated maximum curb weight (kilograms). */
  maxWeightKg: number
  /**
   * How the platform is named in failure messages
   * (e.g. “plataforma inferior”, “elevador monta-autos”).
   */
  limitLabel: string
}

/**
 * Realistic Brazilian mechanical-parking presets.
 * Dimensions: length × width × height; weight is the rated max load.
 */
export const PARKING_LIFT_PRESETS: readonly ParkingLiftPreset[] = [
  {
    id: 'duplicador-compacto',
    label: 'Duplicador compacto — vaga inferior (4,80 × 2,00 × 1,60 m · 2.000 kg)',
    chipLabel: 'Compacto 1,60 m / 2 t',
    lengthMm: 4800,
    widthMm: 2000,
    heightMm: 1600,
    maxWeightKg: 2000,
    limitLabel: 'plataforma inferior',
  },
  {
    id: 'duplicador-padrao',
    label: 'Duplicador padrão — vaga superior (5,00 × 2,10 × 1,85 m · 2.200 kg)',
    chipLabel: 'Padrão 1,85 m / 2,2 t',
    lengthMm: 5000,
    widthMm: 2100,
    heightMm: 1850,
    maxWeightKg: 2200,
    limitLabel: 'plataforma superior',
  },
  {
    id: 'duplicador-reforcado',
    label: 'Duplicador reforçado — SUV/EV (5,20 × 2,20 × 1,95 m · 2.600 kg)',
    chipLabel: 'Reforçado SUV/EV 2,6 t',
    lengthMm: 5200,
    widthMm: 2200,
    heightMm: 1950,
    maxWeightKg: 2600,
    limitLabel: 'plataforma reforçada',
  },
  {
    id: 'elevador-monta-autos',
    label: 'Elevador monta-autos de prédio (5,30 × 2,35 × 2,10 m · 2.500 kg)',
    chipLabel: 'Monta-autos 2,10 m / 2,5 t',
    lengthMm: 5300,
    widthMm: 2350,
    heightMm: 2100,
    maxWeightKg: 2500,
    limitLabel: 'elevador monta-autos',
  },
] as const

export const PARKING_LIFT_PRESET_BY_ID: Record<
  ParkingLiftPresetId,
  ParkingLiftPreset
> = Object.fromEntries(
  PARKING_LIFT_PRESETS.map((item) => [item.id, item]),
) as Record<ParkingLiftPresetId, ParkingLiftPreset>

export const DEFAULT_PARKING_LIFT_PRESET_ID: ParkingLiftPresetId =
  'duplicador-padrao'

export const DEFAULT_PARKING_LIFT_LENGTH_MM = 5000
export const DEFAULT_PARKING_LIFT_WIDTH_MM = 2100
export const DEFAULT_PARKING_LIFT_HEIGHT_MM = 1850
export const DEFAULT_PARKING_LIFT_MAX_WEIGHT_KG = 2200

/** Interactive slider / input ranges for custom platform dimensions. */
export const PARKING_LIFT_LENGTH_MIN_MM = 4200
export const PARKING_LIFT_LENGTH_MAX_MM = 6000
export const PARKING_LIFT_WIDTH_MIN_MM = 1800
export const PARKING_LIFT_WIDTH_MAX_MM = 2800
export const PARKING_LIFT_HEIGHT_MIN_MM = 1400
export const PARKING_LIFT_HEIGHT_MAX_MM = 2500
export const PARKING_LIFT_WEIGHT_MIN_KG = 1500
export const PARKING_LIFT_WEIGHT_MAX_KG = 3500
export const PARKING_LIFT_DIM_STEP_MM = 50
export const PARKING_LIFT_WEIGHT_STEP_KG = 50

/**
 * Extra width kept when mirrors are folded (housing / hinge still sticks out).
 */
export const FOLDED_MIRROR_ALLOWANCE_MM = 60

/**
 * Estimated total mirror overhang when `widthWithMirrorsMm` is missing
 * (~120 mm per side — typical Brazilian hatch/sedan span).
 */
export const ESTIMATED_MIRROR_OVERHANG_MM = 240

/**
 * Minimum clearances to classify a fit as comfortable (“Aprovado com folga”).
 * Weight margin uses kilograms of spare capacity under the rated max.
 */
export const PARKING_LIFT_FOLGA_THRESHOLDS = {
  lengthMm: 200,
  widthPerSideMm: 50,
  heightMm: 80,
  weightKg: 150,
} as const

export type ParkingLiftStatus = 'folga' | 'atencao' | 'excede'

export const PARKING_LIFT_STATUS_LABELS: Record<ParkingLiftStatus, string> = {
  folga: 'Aprovado com folga',
  atencao: 'No limite — atenção',
  excede: 'Não cabe / Excede limite',
}

export type ParkingLiftConstraint =
  | 'length'
  | 'width'
  | 'height'
  | 'weight'
  | 'weight-unknown'

export interface ParkingLiftPlatform {
  lengthMm: number
  widthMm: number
  heightMm: number
  maxWeightKg: number
  /** Optional label used in failure messages. */
  limitLabel?: string
}

export interface ParkingLiftFitOptions {
  /** When true, use body width + folded-mirror allowance. Default false (open). */
  foldMirrors?: boolean
}

export interface ParkingLiftFitResult {
  platform: ParkingLiftPlatform
  mirrorsFolded: boolean
  bodyWidthMm: number
  /** Width used when mirrors are open (catalog or estimated). */
  openWidthMm: number
  /** Width used when mirrors are folded (body + allowance). */
  foldedWidthMm: number
  /** Effective width for the active mirror mode. */
  effectiveWidthMm: number
  /** True when open-mirror width comes from catalog `widthWithMirrorsMm`. */
  mirrorWidthExact: boolean
  carLengthMm: number
  carHeightMm: number
  curbWeightKg: number | null
  lengthClearanceMm: number
  widthClearanceMm: number
  widthClearancePerSideMm: number
  /** Open-mirror total width clearance (platform − open width). */
  widthClearanceOpenMm: number
  /** Folded-mirror total width clearance (platform − folded width). */
  widthClearanceFoldedMm: number
  heightClearanceMm: number
  /** Platform max − curb weight; null when curb weight is unknown. */
  weightClearanceKg: number | null
  fitsLength: boolean
  fitsWidth: boolean
  fitsHeight: boolean
  /** False when weight is known and exceeds the limit; true when unknown. */
  fitsWeight: boolean
  weightUnknown: boolean
  /** True when length, width, height, and known weight all clear. */
  fits: boolean
  status: ParkingLiftStatus
  statusLabel: string
  /** Constraints that failed or need attention (weight-unknown). */
  failedConstraints: ParkingLiftConstraint[]
  /** Explicit pt-BR messages naming each failed constraint. */
  failureMessages: string[]
  /**
   * Mirror tip when body/folded fits but open mirrors do not (or folding helps).
   * Null when there is nothing useful to say.
   */
  mirrorWarning: string | null
  /** Short Portuguese overall verdict. */
  verdict: string
}

export interface ParkingLiftComparison {
  carA: ParkingLiftFitResult
  carB: ParkingLiftFitResult
  /** Length clearance of A minus B (positive ⇒ A has more room). */
  deltaLengthMm: number
  /** Per-side width clearance of A minus B. */
  deltaWidthPerSideMm: number
  /** Height clearance of A minus B. */
  deltaHeightMm: number
  /** Weight clearance of A minus B; null when either curb weight is unknown. */
  deltaWeightKg: number | null
}

/** Map a catalog car into parking-lift inputs. */
export function carSpecFromModel(car: {
  id: string
  brand: string
  model: string
  dimensions: {
    lengthMm: number
    widthMm: number
    widthWithMirrorsMm?: number
    heightMm: number
    curbWeightKg?: number
  }
}): ParkingLiftCar {
  return {
    id: car.id,
    brand: car.brand,
    model: car.model,
    lengthMm: car.dimensions.lengthMm,
    widthMm: car.dimensions.widthMm,
    widthWithMirrorsMm: car.dimensions.widthWithMirrorsMm,
    heightMm: car.dimensions.heightMm,
    curbWeightKg: car.dimensions.curbWeightKg,
  }
}

/** Platform limits from a named preset. */
export function platformFromPreset(
  id: ParkingLiftPresetId,
): ParkingLiftPlatform {
  const preset = PARKING_LIFT_PRESET_BY_ID[id]
  return {
    lengthMm: preset.lengthMm,
    widthMm: preset.widthMm,
    heightMm: preset.heightMm,
    maxWeightKg: preset.maxWeightKg,
    limitLabel: preset.limitLabel,
  }
}

/** Clamp length to the interactive range (50 mm steps). */
export function clampParkingLiftLengthMm(mm: number): number {
  if (!Number.isFinite(mm)) return DEFAULT_PARKING_LIFT_LENGTH_MM
  const stepped =
    Math.round(mm / PARKING_LIFT_DIM_STEP_MM) * PARKING_LIFT_DIM_STEP_MM
  return Math.min(
    PARKING_LIFT_LENGTH_MAX_MM,
    Math.max(PARKING_LIFT_LENGTH_MIN_MM, stepped),
  )
}

/** Clamp width to the interactive range (50 mm steps). */
export function clampParkingLiftWidthMm(mm: number): number {
  if (!Number.isFinite(mm)) return DEFAULT_PARKING_LIFT_WIDTH_MM
  const stepped =
    Math.round(mm / PARKING_LIFT_DIM_STEP_MM) * PARKING_LIFT_DIM_STEP_MM
  return Math.min(
    PARKING_LIFT_WIDTH_MAX_MM,
    Math.max(PARKING_LIFT_WIDTH_MIN_MM, stepped),
  )
}

/** Clamp height to the interactive range (50 mm steps). */
export function clampParkingLiftHeightMm(mm: number): number {
  if (!Number.isFinite(mm)) return DEFAULT_PARKING_LIFT_HEIGHT_MM
  const stepped =
    Math.round(mm / PARKING_LIFT_DIM_STEP_MM) * PARKING_LIFT_DIM_STEP_MM
  return Math.min(
    PARKING_LIFT_HEIGHT_MAX_MM,
    Math.max(PARKING_LIFT_HEIGHT_MIN_MM, stepped),
  )
}

/** Clamp max weight to the interactive range (50 kg steps). */
export function clampParkingLiftWeightKg(kg: number): number {
  if (!Number.isFinite(kg)) return DEFAULT_PARKING_LIFT_MAX_WEIGHT_KG
  const stepped =
    Math.round(kg / PARKING_LIFT_WEIGHT_STEP_KG) * PARKING_LIFT_WEIGHT_STEP_KG
  return Math.min(
    PARKING_LIFT_WEIGHT_MAX_KG,
    Math.max(PARKING_LIFT_WEIGHT_MIN_KG, stepped),
  )
}

/**
 * Resolve open / folded widths for a car.
 * Folded: body + 60 mm allowance.
 * Open: catalog mirror span, or body + 240 mm estimated overhang.
 */
export function resolveParkingLiftWidths(car: ParkingLiftCar): {
  bodyWidthMm: number
  openWidthMm: number
  foldedWidthMm: number
  mirrorWidthExact: boolean
} {
  const bodyWidthMm = car.widthMm
  const foldedWidthMm = bodyWidthMm + FOLDED_MIRROR_ALLOWANCE_MM
  if (car.widthWithMirrorsMm !== undefined) {
    return {
      bodyWidthMm,
      openWidthMm: car.widthWithMirrorsMm,
      foldedWidthMm,
      mirrorWidthExact: true,
    }
  }
  return {
    bodyWidthMm,
    openWidthMm: bodyWidthMm + ESTIMATED_MIRROR_OVERHANG_MM,
    foldedWidthMm,
    mirrorWidthExact: false,
  }
}

/** Format millimeters as whole centimeters in pt-BR (e.g. `8` or `145`). */
export function formatCmNumber(mm: number): string {
  const cm = Math.round(Math.abs(mm) / 10)
  return cm.toLocaleString('pt-BR')
}

/** Format kilograms as whole numbers in pt-BR (e.g. `145` or `2.150`). */
export function formatKgNumber(kg: number): string {
  return Math.round(Math.abs(kg)).toLocaleString('pt-BR')
}

function resolveLimitLabel(platform: ParkingLiftPlatform): string {
  return platform.limitLabel ?? 'plataforma'
}

/**
 * Build explicit pt-BR failure messages for each failed constraint.
 */
export function buildFailureMessages(input: {
  platform: ParkingLiftPlatform
  lengthClearanceMm: number
  widthClearanceMm: number
  heightClearanceMm: number
  weightClearanceKg: number | null
  weightUnknown: boolean
}): string[] {
  const messages: string[] = []
  const label = resolveLimitLabel(input.platform)

  if (input.lengthClearanceMm < 0) {
    messages.push(
      `Comprimento ${formatCmNumber(input.lengthClearanceMm)} cm acima do limite da ${label}`,
    )
  }
  if (input.widthClearanceMm < 0) {
    messages.push(
      `Largura ${formatCmNumber(input.widthClearanceMm)} cm acima do limite da ${label}`,
    )
  }
  if (input.heightClearanceMm < 0) {
    messages.push(
      `Altura ${formatCmNumber(input.heightClearanceMm)} cm acima do limite da ${label}`,
    )
  }
  if (
    !input.weightUnknown &&
    input.weightClearanceKg !== null &&
    input.weightClearanceKg < 0
  ) {
    messages.push(
      `Excede o peso máximo em ${formatKgNumber(input.weightClearanceKg)} kg`,
    )
  }
  if (input.weightUnknown) {
    messages.push(
      'Peso em ordem de marcha não informado — confirme a capacidade da plataforma',
    )
  }

  return messages
}

/**
 * Mirror tip when folding would change the width outcome.
 */
export function buildMirrorWarning(input: {
  mirrorsFolded: boolean
  widthClearanceOpenMm: number
  widthClearanceFoldedMm: number
}): string | null {
  const { mirrorsFolded, widthClearanceOpenMm, widthClearanceFoldedMm } = input

  if (!mirrorsFolded && widthClearanceOpenMm < 0 && widthClearanceFoldedMm >= 0) {
    return `Com retrovisores abertos a largura excede em ${formatCmNumber(widthClearanceOpenMm)} cm — rebatidos, caberia com ${formatCmNumber(widthClearanceFoldedMm)} cm de folga`
  }

  if (mirrorsFolded && widthClearanceFoldedMm >= 0 && widthClearanceOpenMm < 0) {
    return `Retrovisores rebatidos liberam a passagem; abertos, a largura excederia em ${formatCmNumber(widthClearanceOpenMm)} cm`
  }

  if (!mirrorsFolded && widthClearanceOpenMm >= 0 && widthClearanceFoldedMm > widthClearanceOpenMm) {
    const gainMm = widthClearanceFoldedMm - widthClearanceOpenMm
    if (widthClearanceOpenMm < PARKING_LIFT_FOLGA_THRESHOLDS.widthPerSideMm * 2) {
      return `Largura justa com retrovisores abertos — rebatidos ganharia +${formatCmNumber(gainMm)} cm de folga`
    }
  }

  return null
}

/**
 * Classify lift fit into folga / atenção / excede bands.
 */
export function classifyParkingLiftFit(input: {
  fits: boolean
  lengthClearanceMm: number
  widthClearancePerSideMm: number
  heightClearanceMm: number
  weightClearanceKg: number | null
  weightUnknown: boolean
}): ParkingLiftStatus {
  if (!input.fits) return 'excede'

  const t = PARKING_LIFT_FOLGA_THRESHOLDS
  const tightLength = input.lengthClearanceMm < t.lengthMm
  const tightWidth = input.widthClearancePerSideMm < t.widthPerSideMm
  const tightHeight = input.heightClearanceMm < t.heightMm
  const tightWeight =
    input.weightUnknown ||
    (input.weightClearanceKg !== null && input.weightClearanceKg < t.weightKg)

  if (tightLength || tightWidth || tightHeight || tightWeight) {
    return 'atencao'
  }
  return 'folga'
}

/** Short Portuguese overall verdict for a fit result. */
export function parkingLiftVerdict(
  status: ParkingLiftStatus,
  failureMessages: string[],
  margins: {
    lengthClearanceMm: number
    widthClearancePerSideMm: number
    heightClearanceMm: number
    weightClearanceKg: number | null
    weightUnknown: boolean
  },
): string {
  switch (status) {
    case 'folga': {
      const weightPart =
        margins.weightClearanceKg === null
          ? ''
          : ` · peso +${formatKgNumber(margins.weightClearanceKg)} kg`
      return `Aprovado com folga — comprimento +${formatCmNumber(margins.lengthClearanceMm)} cm · lateral +${formatCmNumber(margins.widthClearancePerSideMm)} cm · altura +${formatCmNumber(margins.heightClearanceMm)} cm${weightPart}`
    }
    case 'atencao': {
      if (margins.weightUnknown) {
        return 'No limite — atenção: dimensões passam, mas o peso em ordem de marcha não está informado'
      }
      return `No limite — atenção: comprimento +${formatCmNumber(margins.lengthClearanceMm)} cm · lateral +${formatCmNumber(margins.widthClearancePerSideMm)} cm · altura +${formatCmNumber(margins.heightClearanceMm)} cm`
    }
    case 'excede':
      return failureMessages[0] ?? 'Não cabe / Excede limite da plataforma'
  }
}

/**
 * Evaluate whether a car fits a mechanical parking stacker / car elevator.
 * Pure — no DOM, no randomness.
 */
export function evaluateParkingLiftFit(
  car: ParkingLiftCar,
  platform: ParkingLiftPlatform = platformFromPreset(
    DEFAULT_PARKING_LIFT_PRESET_ID,
  ),
  options: ParkingLiftFitOptions = {},
): ParkingLiftFitResult {
  const mirrorsFolded = options.foldMirrors ?? false
  const widths = resolveParkingLiftWidths(car)
  const effectiveWidthMm = mirrorsFolded
    ? widths.foldedWidthMm
    : widths.openWidthMm

  const lengthClearanceMm = platform.lengthMm - car.lengthMm
  const widthClearanceMm = platform.widthMm - effectiveWidthMm
  const widthClearancePerSideMm = widthClearanceMm / 2
  const widthClearanceOpenMm = platform.widthMm - widths.openWidthMm
  const widthClearanceFoldedMm = platform.widthMm - widths.foldedWidthMm
  const heightClearanceMm = platform.heightMm - car.heightMm

  const weightUnknown =
    car.curbWeightKg === undefined || !Number.isFinite(car.curbWeightKg)
  const curbWeightKg = weightUnknown ? null : (car.curbWeightKg as number)
  const weightClearanceKg =
    curbWeightKg === null ? null : platform.maxWeightKg - curbWeightKg

  const fitsLength = lengthClearanceMm >= 0
  const fitsWidth = widthClearanceMm >= 0
  const fitsHeight = heightClearanceMm >= 0
  const fitsWeight =
    weightUnknown || (weightClearanceKg !== null && weightClearanceKg >= 0)
  const fits = fitsLength && fitsWidth && fitsHeight && fitsWeight

  const failedConstraints: ParkingLiftConstraint[] = []
  if (!fitsLength) failedConstraints.push('length')
  if (!fitsWidth) failedConstraints.push('width')
  if (!fitsHeight) failedConstraints.push('height')
  if (!weightUnknown && weightClearanceKg !== null && weightClearanceKg < 0) {
    failedConstraints.push('weight')
  }
  if (weightUnknown) failedConstraints.push('weight-unknown')

  const failureMessages = buildFailureMessages({
    platform,
    lengthClearanceMm,
    widthClearanceMm,
    heightClearanceMm,
    weightClearanceKg,
    weightUnknown,
  })

  const mirrorWarning = buildMirrorWarning({
    mirrorsFolded,
    widthClearanceOpenMm,
    widthClearanceFoldedMm,
  })

  const status = classifyParkingLiftFit({
    fits,
    lengthClearanceMm,
    widthClearancePerSideMm,
    heightClearanceMm,
    weightClearanceKg,
    weightUnknown,
  })

  const margins = {
    lengthClearanceMm,
    widthClearancePerSideMm,
    heightClearanceMm,
    weightClearanceKg,
    weightUnknown,
  }

  return {
    platform: {
      lengthMm: platform.lengthMm,
      widthMm: platform.widthMm,
      heightMm: platform.heightMm,
      maxWeightKg: platform.maxWeightKg,
      limitLabel: resolveLimitLabel(platform),
    },
    mirrorsFolded,
    bodyWidthMm: widths.bodyWidthMm,
    openWidthMm: widths.openWidthMm,
    foldedWidthMm: widths.foldedWidthMm,
    effectiveWidthMm,
    mirrorWidthExact: widths.mirrorWidthExact,
    carLengthMm: car.lengthMm,
    carHeightMm: car.heightMm,
    curbWeightKg,
    lengthClearanceMm,
    widthClearanceMm,
    widthClearancePerSideMm,
    widthClearanceOpenMm,
    widthClearanceFoldedMm,
    heightClearanceMm,
    weightClearanceKg,
    fitsLength,
    fitsWidth,
    fitsHeight,
    fitsWeight,
    weightUnknown,
    fits,
    status,
    statusLabel: PARKING_LIFT_STATUS_LABELS[status],
    failedConstraints,
    failureMessages,
    mirrorWarning,
    verdict: parkingLiftVerdict(status, failureMessages, margins),
  }
}

/**
 * Compare how two cars fit the same parking lift / stacker platform.
 * Deltas are A − B (positive means car A has more clearance).
 */
export function compareParkingLiftFit(
  carA: ParkingLiftCar,
  carB: ParkingLiftCar,
  platform: ParkingLiftPlatform = platformFromPreset(
    DEFAULT_PARKING_LIFT_PRESET_ID,
  ),
  options: ParkingLiftFitOptions = {},
): ParkingLiftComparison {
  const resultA = evaluateParkingLiftFit(carA, platform, options)
  const resultB = evaluateParkingLiftFit(carB, platform, options)

  const deltaWeightKg =
    resultA.weightClearanceKg === null || resultB.weightClearanceKg === null
      ? null
      : resultA.weightClearanceKg - resultB.weightClearanceKg

  return {
    carA: resultA,
    carB: resultB,
    deltaLengthMm: resultA.lengthClearanceMm - resultB.lengthClearanceMm,
    deltaWidthPerSideMm:
      resultA.widthClearancePerSideMm - resultB.widthClearancePerSideMm,
    deltaHeightMm: resultA.heightClearanceMm - resultB.heightClearanceMm,
    deltaWeightKg,
  }
}
