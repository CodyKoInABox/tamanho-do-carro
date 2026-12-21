/**
 * Pure helpers for Brazilian underground garage / shopping-mall roof clearance
 * and roof-box / bike-rack height checks.
 */

/** Minimal car inputs for roof clearance (height in millimeters). */
export interface RoofClearanceCar {
  id?: string
  brand?: string
  model?: string
  heightMm: number
}

export type RoofAccessoryId = 'none' | 'bars' | 'box' | 'bike'

export interface RoofAccessory {
  id: RoofAccessoryId
  /** Full Portuguese label (e.g. "Maleiro / bagageiro"). */
  label: string
  /** Short chip label for the UI (e.g. "Maleiro +40 cm"). */
  chipLabel: string
  /** Extra height added on top of the car roof (mm). */
  heightMm: number
}

/** Roof add-on presets common in Brazilian daily life. */
export const ROOF_ACCESSORIES: readonly RoofAccessory[] = [
  {
    id: 'none',
    label: 'Sem rack',
    chipLabel: 'Sem rack',
    heightMm: 0,
  },
  {
    id: 'bars',
    label: 'Rack + barras',
    chipLabel: 'Rack +12 cm',
    heightMm: 120,
  },
  {
    id: 'box',
    label: 'Maleiro / bagageiro',
    chipLabel: 'Maleiro +40 cm',
    heightMm: 400,
  },
  {
    id: 'bike',
    label: 'Bike no teto',
    chipLabel: 'Bike +95 cm',
    heightMm: 950,
  },
] as const

export const ROOF_ACCESSORY_BY_ID: Record<RoofAccessoryId, RoofAccessory> =
  Object.fromEntries(
    ROOF_ACCESSORIES.map((item) => [item.id, item]),
  ) as Record<RoofAccessoryId, RoofAccessory>

export type CeilingPresetId =
  | 'subsolo-antigo'
  | 'shopping-padrao'
  | 'condominio-predio'
  | 'galpao-coberto'

export interface CeilingPreset {
  id: CeilingPresetId
  /** Full Portuguese label. */
  label: string
  /** Short chip label (meters, pt-BR). */
  chipLabel: string
  heightMm: number
}

/** Brazilian underground garage / shopping mall height limits. */
export const CEILING_PRESETS: readonly CeilingPreset[] = [
  {
    id: 'subsolo-antigo',
    label: 'Subsolo antigo',
    chipLabel: '1,85 m',
    heightMm: 1850,
  },
  {
    id: 'shopping-padrao',
    label: 'Shopping padrão',
    chipLabel: '2,00 m',
    heightMm: 2000,
  },
  {
    id: 'condominio-predio',
    label: 'Condomínio / prédio',
    chipLabel: '2,10 m',
    heightMm: 2100,
  },
  {
    id: 'galpao-coberto',
    label: 'Galpão / coberto',
    chipLabel: '2,30 m',
    heightMm: 2300,
  },
] as const

export const CEILING_PRESET_BY_ID: Record<CeilingPresetId, CeilingPreset> =
  Object.fromEntries(
    CEILING_PRESETS.map((item) => [item.id, item]),
  ) as Record<CeilingPresetId, CeilingPreset>

export const DEFAULT_CEILING_MM = 2000
export const CEILING_MIN_MM = 1600
export const CEILING_MAX_MM = 2600

/**
 * Clearance status bands (mm of free space above the car + accessory):
 * - comfortable ≥ 150
 * - tight ≥ 40 and < 150
 * - danger ≥ 0 and < 40
 * - hit < 0
 */
export type RoofClearanceStatus = 'comfortable' | 'tight' | 'danger' | 'hit'

export const ROOF_CLEARANCE_THRESHOLDS = {
  comfortableMm: 150,
  tightMm: 40,
} as const

export const ROOF_CLEARANCE_STATUS_LABELS: Record<RoofClearanceStatus, string> =
  {
    comfortable: 'Folga confortável',
    tight: 'Passa apertado',
    danger: 'Passa raspando',
    hit: 'Bate no teto',
  }

export interface RoofClearanceResult {
  carHeightMm: number
  accessoryId: RoofAccessoryId
  accessoryHeightMm: number
  totalHeightMm: number
  ceilingMm: number
  clearanceMm: number
  status: RoofClearanceStatus
  /** Short Portuguese verdict (e.g. "Folga de 32 cm"). */
  verdictLabel: string
  /** Practical tip for the driver. */
  tip: string
}

/** Map a catalog car into roof-clearance inputs. */
export function carSpecFromModel(car: {
  id: string
  brand: string
  model: string
  dimensions: { heightMm: number }
}): RoofClearanceCar {
  return {
    id: car.id,
    brand: car.brand,
    model: car.model,
    heightMm: car.dimensions.heightMm,
  }
}

/** Classify free vertical clearance into UX status bands. */
export function classifyRoofClearanceStatus(
  clearanceMm: number,
): RoofClearanceStatus {
  if (clearanceMm < 0) return 'hit'
  if (clearanceMm >= ROOF_CLEARANCE_THRESHOLDS.comfortableMm) {
    return 'comfortable'
  }
  if (clearanceMm >= ROOF_CLEARANCE_THRESHOLDS.tightMm) return 'tight'
  return 'danger'
}

/** Format millimeters as whole centimeters in pt-BR (e.g. `32` or `7`). */
export function formatClearanceCmNumber(mm: number): string {
  const cm = Math.round(Math.abs(mm) / 10)
  return cm.toLocaleString('pt-BR')
}

/** Build the short Portuguese verdict label for a clearance result. */
export function roofClearanceVerdictLabel(
  status: RoofClearanceStatus,
  clearanceMm: number,
): string {
  const cm = formatClearanceCmNumber(clearanceMm)
  switch (status) {
    case 'comfortable':
      return `Folga de ${cm} cm`
    case 'tight':
      return `Passa apertado (${cm} cm)`
    case 'danger':
      return `Passa raspando (${cm} cm)`
    case 'hit':
      return `Bate no teto por ${cm} cm!`
  }
}

/** Practical tip matching the clearance status. */
export function roofClearanceTip(status: RoofClearanceStatus): string {
  switch (status) {
    case 'comfortable':
      return 'Entra tranquilo no subsolo / shopping com essa altura.'
    case 'tight':
      return 'Folga justa — vá devagar e evite irregularidades no piso.'
    case 'danger':
      return 'Risco alto de raspar o teto ou o acessório. Melhor remover o bagageiro.'
    case 'hit':
      return 'Não entre — remova o maleiro/bike ou use outra entrada.'
  }
}

/** Clamp a ceiling slider value into the supported range. */
export function clampCeilingMm(ceilingMm: number): number {
  return Math.min(
    CEILING_MAX_MM,
    Math.max(CEILING_MIN_MM, Math.round(ceilingMm)),
  )
}

/**
 * Evaluate whether a car (plus optional roof accessory) clears a height barrier.
 */
export function evaluateRoofClearance(
  car: RoofClearanceCar,
  ceilingMm: number,
  accessoryId: RoofAccessoryId,
): RoofClearanceResult {
  const accessory = ROOF_ACCESSORY_BY_ID[accessoryId]
  const accessoryHeightMm = accessory.heightMm
  const carHeightMm = car.heightMm
  const totalHeightMm = carHeightMm + accessoryHeightMm
  const clearanceMm = ceilingMm - totalHeightMm
  const status = classifyRoofClearanceStatus(clearanceMm)

  return {
    carHeightMm,
    accessoryId,
    accessoryHeightMm,
    totalHeightMm,
    ceilingMm,
    clearanceMm,
    status,
    verdictLabel: roofClearanceVerdictLabel(status, clearanceMm),
    tip: roofClearanceTip(status),
  }
}
