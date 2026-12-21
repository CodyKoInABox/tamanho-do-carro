/**
 * Pure helpers for Brazilian side-by-side double garage (“garagem dupla”) UX.
 */

/** Catalog-facing car inputs for double-garage checks. */
export interface Car {
  id?: string
  brand?: string
  model?: string
  lengthMm: number
  widthMm: number
  widthWithMirrorsMm?: number
}

export type DoubleGaragePresetId =
  | 'condominio-estreita'
  | 'casa-padrao'
  | 'casa-ampla'

export interface DoubleGaragePreset {
  id: DoubleGaragePresetId
  /** Full Portuguese label with dimensions. */
  label: string
  /** Clear internal width of the double bay (millimeters). */
  widthMm: number
  /** Clear internal length / depth of the bay (millimeters). */
  lengthMm: number
}

/** Brazilian side-by-side double garage presets. */
export const DOUBLE_GARAGE_PRESETS: readonly DoubleGaragePreset[] = [
  {
    id: 'condominio-estreita',
    label: 'Vaga dupla condomínio (4,60 × 5,00 m)',
    widthMm: 4600,
    lengthMm: 5000,
  },
  {
    id: 'casa-padrao',
    label: 'Garagem dupla padrão (5,20 × 5,50 m)',
    widthMm: 5200,
    lengthMm: 5500,
  },
  {
    id: 'casa-ampla',
    label: 'Garagem ampla (6,00 × 6,00 m)',
    widthMm: 6000,
    lengthMm: 6000,
  },
] as const

export const DOUBLE_GARAGE_PRESET_BY_ID: Record<
  DoubleGaragePresetId,
  DoubleGaragePreset
> = Object.fromEntries(
  DOUBLE_GARAGE_PRESETS.map((item) => [item.id, item]),
) as Record<DoubleGaragePresetId, DoubleGaragePreset>

export const DEFAULT_DOUBLE_GARAGE_WIDTH_MM = 5200
export const DEFAULT_DOUBLE_GARAGE_LENGTH_MM = 5500

/** Interactive slider ranges for custom double-garage dimensions. */
export const DOUBLE_GARAGE_WIDTH_MIN_MM = 4000
export const DOUBLE_GARAGE_WIDTH_MAX_MM = 7000
export const DOUBLE_GARAGE_LENGTH_MIN_MM = 4500
export const DOUBLE_GARAGE_LENGTH_MAX_MM = 7000
export const DOUBLE_GARAGE_DIM_STEP_MM = 50

/**
 * Extra width kept when mirrors are folded (housing / hinge still sticks out).
 */
export const FOLDED_MIRROR_ALLOWANCE_MM = 60

/**
 * Estimated total mirror overhang when `widthWithMirrorsMm` is missing
 * (~110 mm per side).
 */
export const ESTIMATED_MIRROR_OVERHANG_MM = 220

/**
 * How remaining horizontal free space is split across wall-A / door / B-wall.
 * Center (door-opening) gap gets a slight preference.
 */
export const GAP_SPLIT = {
  wallRatio: 0.28,
  centerRatio: 0.44,
} as const

export const DOUBLE_GARAGE_THRESHOLDS = {
  comfortable: {
    centerGapMm: 700,
    sideGapMm: 400,
    lengthMarginMm: 300,
  },
  tight: {
    centerGapMm: 350,
    sideGapMm: 150,
    lengthMarginMm: 100,
  },
} as const

export type DoubleGarageFitStatus = 'comfortable' | 'tight' | 'no-fit'

export const DOUBLE_GARAGE_STATUS_LABELS: Record<DoubleGarageFitStatus, string> =
  {
    comfortable: 'Cabem com folga',
    tight: 'Cabem apertados',
    'no-fit': 'Não cabem juntos',
  }

export interface DoubleGarageFitResult {
  garageWidthMm: number
  garageLengthMm: number
  mirrorsFolded: boolean
  effectiveWidthAMm: number
  effectiveWidthBMm: number
  /** True when open-mirror width for A comes from catalog `widthWithMirrorsMm`. */
  mirrorWidthExactA: boolean
  /** True when open-mirror width for B comes from catalog `widthWithMirrorsMm`. */
  mirrorWidthExactB: boolean
  /** Remaining width after both effective car widths (may be negative). */
  remainingWidthMm: number
  /** Wall → Carro A gap (mm). */
  wallGapAMm: number
  /** Center door-opening gap between A and B (mm). */
  centerGapMm: number
  /** Carro B → wall gap (mm). */
  wallGapBMm: number
  /** Garage length − Carro A length (mm). */
  lengthClearanceAMm: number
  /** Garage length − Carro B length (mm). */
  lengthClearanceBMm: number
  /** True when both cars fit in width and length (clearances ≥ 0). */
  fitsPhysically: boolean
  status: DoubleGarageFitStatus
  /** Short Portuguese status chip. */
  statusLabel: string
  /** Clear pt-BR verdict with exact centimeter values. */
  verdict: string
}

/** Map a catalog car into double-garage `Car` inputs. */
export function carSpecFromModel(car: {
  id: string
  brand: string
  model: string
  dimensions: {
    lengthMm: number
    widthMm: number
    widthWithMirrorsMm?: number
  }
}): Car {
  return {
    id: car.id,
    brand: car.brand,
    model: car.model,
    lengthMm: car.dimensions.lengthMm,
    widthMm: car.dimensions.widthMm,
    widthWithMirrorsMm: car.dimensions.widthWithMirrorsMm,
  }
}

/**
 * Effective car width for a side-by-side bay.
 * Folded: body width + 60 mm allowance.
 * Open: catalog mirror span, or body + 220 mm estimated overhang.
 */
export function resolveDoubleGarageWidthMm(
  car: Car,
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

/** Clamp garage width to the interactive slider range (50 mm steps). */
export function clampDoubleGarageWidthMm(mm: number): number {
  if (!Number.isFinite(mm)) return DEFAULT_DOUBLE_GARAGE_WIDTH_MM
  const stepped =
    Math.round(mm / DOUBLE_GARAGE_DIM_STEP_MM) * DOUBLE_GARAGE_DIM_STEP_MM
  return Math.min(
    DOUBLE_GARAGE_WIDTH_MAX_MM,
    Math.max(DOUBLE_GARAGE_WIDTH_MIN_MM, stepped),
  )
}

/** Clamp garage length to the interactive slider range (50 mm steps). */
export function clampDoubleGarageLengthMm(mm: number): number {
  if (!Number.isFinite(mm)) return DEFAULT_DOUBLE_GARAGE_LENGTH_MM
  const stepped =
    Math.round(mm / DOUBLE_GARAGE_DIM_STEP_MM) * DOUBLE_GARAGE_DIM_STEP_MM
  return Math.min(
    DOUBLE_GARAGE_LENGTH_MAX_MM,
    Math.max(DOUBLE_GARAGE_LENGTH_MIN_MM, stepped),
  )
}

/** Split remaining horizontal free space into wall / center / wall gaps. */
export function splitHorizontalGaps(remainingWidthMm: number): {
  wallGapAMm: number
  centerGapMm: number
  wallGapBMm: number
} {
  const wallGapAMm = remainingWidthMm * GAP_SPLIT.wallRatio
  const centerGapMm = remainingWidthMm * GAP_SPLIT.centerRatio
  const wallGapBMm = remainingWidthMm * GAP_SPLIT.wallRatio
  return { wallGapAMm, centerGapMm, wallGapBMm }
}

/** Format millimeters as whole centimeters in pt-BR (e.g. `85` or `12`). */
export function formatCmNumber(mm: number): string {
  const cm = Math.round(Math.abs(mm) / 10)
  return cm.toLocaleString('pt-BR')
}

/**
 * Classify side-by-side fit into comfortable / tight / no-fit bands.
 * Comfortable requires generous door + wall + length margins.
 * Tight requires a physical fit plus minimum door / wall / length margins.
 */
export function classifyDoubleGarageFit(input: {
  centerGapMm: number
  wallGapAMm: number
  wallGapBMm: number
  lengthClearanceAMm: number
  lengthClearanceBMm: number
  fitsPhysically: boolean
}): DoubleGarageFitStatus {
  const {
    centerGapMm,
    wallGapAMm,
    wallGapBMm,
    lengthClearanceAMm,
    lengthClearanceBMm,
    fitsPhysically,
  } = input

  const sideMin = Math.min(wallGapAMm, wallGapBMm)
  const lengthMin = Math.min(lengthClearanceAMm, lengthClearanceBMm)
  const c = DOUBLE_GARAGE_THRESHOLDS.comfortable
  const t = DOUBLE_GARAGE_THRESHOLDS.tight

  if (
    centerGapMm >= c.centerGapMm &&
    sideMin >= c.sideGapMm &&
    lengthMin >= c.lengthMarginMm
  ) {
    return 'comfortable'
  }

  if (
    fitsPhysically &&
    centerGapMm >= t.centerGapMm &&
    sideMin >= t.sideGapMm &&
    lengthMin >= t.lengthMarginMm
  ) {
    return 'tight'
  }

  return 'no-fit'
}

/** Build a clear Portuguese verdict with exact centimeter values. */
export function doubleGarageVerdict(
  status: DoubleGarageFitStatus,
  gaps: {
    centerGapMm: number
    wallGapAMm: number
    wallGapBMm: number
    lengthClearanceAMm: number
    lengthClearanceBMm: number
    remainingWidthMm: number
  },
): string {
  const centerCm = formatCmNumber(gaps.centerGapMm)
  const sideCm = formatCmNumber(Math.min(gaps.wallGapAMm, gaps.wallGapBMm))
  const lengthCm = formatCmNumber(
    Math.min(gaps.lengthClearanceAMm, gaps.lengthClearanceBMm),
  )

  switch (status) {
    case 'comfortable':
      return `Cabem com folga — vão central ${centerCm} cm · laterais ${sideCm} cm · comprimento ${lengthCm} cm`
    case 'tight':
      return `Cabem apertados — vão central ${centerCm} cm · laterais ${sideCm} cm · comprimento ${lengthCm} cm`
    case 'no-fit': {
      if (gaps.remainingWidthMm < 0) {
        return `Não cabem juntos — faltam ${formatCmNumber(gaps.remainingWidthMm)} cm na largura`
      }
      const lengthShortfall = Math.min(
        gaps.lengthClearanceAMm,
        gaps.lengthClearanceBMm,
      )
      if (lengthShortfall < 0) {
        return `Não cabem juntos — faltam ${formatCmNumber(lengthShortfall)} cm no comprimento`
      }
      return `Não cabem juntos — vão central ${centerCm} cm · laterais ${sideCm} cm (folga insuficiente)`
    }
  }
}

/**
 * Evaluate whether two cars fit side-by-side in a double garage.
 * Pure — no DOM, no randomness.
 */
export function evaluateDoubleGarageFit(
  carA: Car,
  carB: Car,
  widthMm: number,
  lengthMm: number,
  mirrorsFolded: boolean,
): DoubleGarageFitResult {
  const resolvedA = resolveDoubleGarageWidthMm(carA, mirrorsFolded)
  const resolvedB = resolveDoubleGarageWidthMm(carB, mirrorsFolded)

  const effectiveWidthAMm = resolvedA.widthMm
  const effectiveWidthBMm = resolvedB.widthMm
  const remainingWidthMm = widthMm - effectiveWidthAMm - effectiveWidthBMm
  const { wallGapAMm, centerGapMm, wallGapBMm } =
    splitHorizontalGaps(remainingWidthMm)

  const lengthClearanceAMm = lengthMm - carA.lengthMm
  const lengthClearanceBMm = lengthMm - carB.lengthMm
  const fitsPhysically =
    remainingWidthMm >= 0 &&
    lengthClearanceAMm >= 0 &&
    lengthClearanceBMm >= 0

  const status = classifyDoubleGarageFit({
    centerGapMm,
    wallGapAMm,
    wallGapBMm,
    lengthClearanceAMm,
    lengthClearanceBMm,
    fitsPhysically,
  })

  const gaps = {
    centerGapMm,
    wallGapAMm,
    wallGapBMm,
    lengthClearanceAMm,
    lengthClearanceBMm,
    remainingWidthMm,
  }

  return {
    garageWidthMm: widthMm,
    garageLengthMm: lengthMm,
    mirrorsFolded,
    effectiveWidthAMm,
    effectiveWidthBMm,
    mirrorWidthExactA: resolvedA.exact,
    mirrorWidthExactB: resolvedB.exact,
    remainingWidthMm,
    wallGapAMm,
    centerGapMm,
    wallGapBMm,
    lengthClearanceAMm,
    lengthClearanceBMm,
    fitsPhysically,
    status,
    statusLabel: DOUBLE_GARAGE_STATUS_LABELS[status],
    verdict: doubleGarageVerdict(status, gaps),
  }
}
