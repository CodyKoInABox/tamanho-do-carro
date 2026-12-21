import type { CarModel } from '../types/car'

/** localStorage key for catalog “Cabe na minha garagem?” bay dimensions. */
export const CATALOG_GARAGE_BOUNDS_STORAGE_KEY = 'tdc-catalog-garage-bounds'

/**
 * Brazilian building-bay default used when the user has not saved custom dims.
 * (“Vaga padrão de prédio” — 4,80 m × 2,30 m.)
 */
export const DEFAULT_BR_BUILDING_BAY = {
  lengthMm: 4800,
  widthMm: 2300,
} as const

/** Comfortable door-opening margins (total, not per side). */
export const GARAGE_FILTER_COMFORT_THRESHOLDS = {
  lengthMarginMm: 250,
  widthMarginMm: 350,
} as const

export type GarageFilterMode = 'all' | 'fits' | 'comfortable'

export type GarageFitFilterStatus = 'comfortable' | 'tight' | 'no-fit'

export interface GarageFilterBounds {
  lengthMm: number
  widthMm: number
  heightMm?: number
  /** Extra required clearance on length and width. Defaults to 0. */
  minMarginMm?: number
}

export interface GarageFitEvaluation {
  fits: boolean
  status: GarageFitFilterStatus
  lengthMarginMm: number
  widthMarginMm: number
  heightMarginMm: number | null
}

/** Flat dims or a catalog `CarModel` (reads `dimensions`). */
export type GarageFilterCarInput =
  | {
      lengthMm: number
      widthMm: number
      heightMm?: number
    }
  | Pick<CarModel, 'dimensions'>

export type CatalogGaragePresetId = 'compacta' | 'padrao' | 'ampla'

export const CATALOG_GARAGE_PRESETS: readonly {
  id: CatalogGaragePresetId
  label: string
  lengthMm: number
  widthMm: number
}[] = [
  {
    id: 'compacta',
    label: 'Compacta 4,5×2,2m',
    lengthMm: 4500,
    widthMm: 2200,
  },
  {
    id: 'padrao',
    label: 'Padrão 4,8×2,3m',
    lengthMm: 4800,
    widthMm: 2300,
  },
  {
    id: 'ampla',
    label: 'Ampla 5,2×2,5m',
    lengthMm: 5200,
    widthMm: 2500,
  },
] as const

function isBrowser(): boolean {
  return typeof window !== 'undefined'
}

function readRaw(key: string): string | null {
  if (!isBrowser()) return null
  try {
    return window.localStorage.getItem(key)
  } catch {
    // private mode / blocked storage
    return null
  }
}

function writeRaw(key: string, value: string): boolean {
  if (!isBrowser()) return false
  try {
    window.localStorage.setItem(key, value)
    return true
  } catch {
    // quota / privacy errors
    return false
  }
}

function isPositiveFinite(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0
}

function normalizeBounds(
  value: Partial<GarageFilterBounds> | null | undefined,
): GarageFilterBounds | null {
  if (!value) return null
  if (!isPositiveFinite(value.lengthMm) || !isPositiveFinite(value.widthMm)) {
    return null
  }
  const bounds: GarageFilterBounds = {
    lengthMm: Math.round(value.lengthMm),
    widthMm: Math.round(value.widthMm),
  }
  if (isPositiveFinite(value.heightMm)) {
    bounds.heightMm = Math.round(value.heightMm)
  }
  if (
    typeof value.minMarginMm === 'number' &&
    Number.isFinite(value.minMarginMm) &&
    value.minMarginMm >= 0
  ) {
    bounds.minMarginMm = Math.round(value.minMarginMm)
  }
  return bounds
}

/** Default Brazilian building bay when nothing is saved yet. */
export function defaultBrazilianParkingBounds(): GarageFilterBounds {
  return {
    lengthMm: DEFAULT_BR_BUILDING_BAY.lengthMm,
    widthMm: DEFAULT_BR_BUILDING_BAY.widthMm,
    minMarginMm: 0,
  }
}

/**
 * Load saved garage bay dims from localStorage.
 * Returns `null` when missing, corrupt, or unavailable (SSR / private mode).
 */
export function readSavedGarageBounds(): GarageFilterBounds | null {
  const raw = readRaw(CATALOG_GARAGE_BOUNDS_STORAGE_KEY)
  if (!raw) return null
  try {
    const parsed: unknown = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return null
    }
    return normalizeBounds(parsed as Partial<GarageFilterBounds>)
  } catch {
    return null
  }
}

/**
 * Persist garage bay dims. No-ops safely under SSR / private mode.
 * Returns whether the write succeeded.
 */
export function saveGarageBounds(bounds: GarageFilterBounds): boolean {
  const cleaned = normalizeBounds(bounds)
  if (!cleaned) return false
  return writeRaw(CATALOG_GARAGE_BOUNDS_STORAGE_KEY, JSON.stringify(cleaned))
}

/** Resolve car dims from a flat object or `CarModel`. */
export function resolveGarageFilterCarDims(
  car: GarageFilterCarInput,
): { lengthMm: number; widthMm: number; heightMm?: number } {
  if ('dimensions' in car) {
    return {
      lengthMm: car.dimensions.lengthMm,
      widthMm: car.dimensions.widthMm,
      heightMm: car.dimensions.heightMm,
    }
  }
  return {
    lengthMm: car.lengthMm,
    widthMm: car.widthMm,
    heightMm: car.heightMm,
  }
}

/**
 * Evaluate whether a car fits the given garage bounds.
 *
 * - `comfortable`: fits with ≥ 250 mm length margin AND ≥ 350 mm width margin
 * - `tight`: fits, but tighter than comfortable
 * - `no-fit`: exceeds length, width, height, or `minMarginMm`
 */
export function evaluateCarGarageFit(
  car: GarageFilterCarInput,
  bounds: GarageFilterBounds,
): GarageFitEvaluation {
  const dims = resolveGarageFilterCarDims(car)
  const minMarginMm = bounds.minMarginMm ?? 0

  const lengthMarginMm = bounds.lengthMm - dims.lengthMm
  const widthMarginMm = bounds.widthMm - dims.widthMm
  const heightMarginMm =
    bounds.heightMm === undefined || dims.heightMm === undefined
      ? null
      : bounds.heightMm - dims.heightMm

  const fitsLength = lengthMarginMm >= minMarginMm
  const fitsWidth = widthMarginMm >= minMarginMm
  const fitsHeight = heightMarginMm === null ? true : heightMarginMm >= 0
  const fits = fitsLength && fitsWidth && fitsHeight

  if (!fits) {
    return {
      fits: false,
      status: 'no-fit',
      lengthMarginMm,
      widthMarginMm,
      heightMarginMm,
    }
  }

  const comfortable =
    lengthMarginMm >= GARAGE_FILTER_COMFORT_THRESHOLDS.lengthMarginMm &&
    widthMarginMm >= GARAGE_FILTER_COMFORT_THRESHOLDS.widthMarginMm

  return {
    fits: true,
    status: comfortable ? 'comfortable' : 'tight',
    lengthMarginMm,
    widthMarginMm,
    heightMarginMm,
  }
}

/** Filter cars by garage fit mode. `'all'` returns the input list unchanged. */
export function filterCarsByGarage<T extends GarageFilterCarInput>(
  cars: readonly T[],
  bounds: GarageFilterBounds,
  mode: GarageFilterMode,
): T[] {
  if (mode === 'all') return [...cars]
  return cars.filter((car) => {
    const result = evaluateCarGarageFit(car, bounds)
    if (mode === 'fits') return result.fits
    return result.status === 'comfortable'
  })
}

/**
 * Compact Portuguese badge label for a fit evaluation.
 * Comfortable examples: `Folga +42 cm` (limiting margin, rounded to cm).
 */
export function formatGarageFitBadge(result: GarageFitEvaluation): string {
  if (result.status === 'no-fit') return 'Não cabe'
  if (result.status === 'tight') return 'Apertado'

  const limitingMm = Math.min(result.lengthMarginMm, result.widthMarginMm)
  const cm = Math.round(limitingMm / 10)
  return `Folga +${cm.toLocaleString('pt-BR')} cm`
}
