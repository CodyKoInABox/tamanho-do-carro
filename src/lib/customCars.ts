import { cars, getCarById } from '../data/cars'
import type {
  BodyType,
  CarModel,
  CarVisualMeta,
  Powertrain,
} from '../types/car'

/** localStorage key for user-defined custom cars. */
export const CUSTOM_CARS_STORAGE_KEY = 'tamanho-do-carro:custom-cars-v1'

/** Prefix shared by every custom car id (`custom-<slug>-<shortid>`). */
export const CUSTOM_CAR_ID_PREFIX = 'custom-'

/** Sane dimension bounds for the custom-car builder (mm / L). */
export const CUSTOM_CAR_BOUNDS = {
  lengthMm: { min: 2000, max: 7000 },
  widthMm: { min: 1200, max: 2600 },
  heightMm: { min: 1000, max: 2600 },
  wheelbaseMm: { min: 1200, max: 4500 },
  widthWithMirrorsMm: { min: 1200, max: 3200 },
  groundClearanceMm: { min: 80, max: 400 },
  trunkLiters: { min: 1, max: 2000 },
  year: { min: 1980, max: 2100 },
} as const

/** Form / builder input for creating or updating a custom car. */
export interface CustomCarInput {
  brand: string
  model: string
  /** Optional model year (stored as yearStart / yearEnd). */
  year?: number | null
  bodyType: BodyType
  powertrain: Powertrain
  lengthMm: number
  widthMm: number
  heightMm: number
  /** Defaults to ~60% of length when omitted. */
  wheelbaseMm?: number
  widthWithMirrorsMm?: number
  groundClearanceMm?: number
  trunkLiters?: number
  /** When set, `createCustomCar` keeps this id (edit path). */
  id?: string
}

export type CustomCarField =
  | 'brand'
  | 'model'
  | 'year'
  | 'bodyType'
  | 'powertrain'
  | 'lengthMm'
  | 'widthMm'
  | 'heightMm'
  | 'wheelbaseMm'
  | 'widthWithMirrorsMm'
  | 'groundClearanceMm'
  | 'trunkLiters'

export interface CustomCarValidationIssue {
  field: CustomCarField
  message: string
}

export interface CustomCarValidationResult {
  ok: boolean
  issues: CustomCarValidationIssue[]
}

const BODY_TYPES = new Set<BodyType>([
  'hatch',
  'sedan',
  'suv',
  'pickup',
  'coupe',
  'wagon',
  'minivan',
])

const POWERTRAINS = new Set<Powertrain>([
  'flex',
  'gasolina',
  'diesel',
  'hibrido',
  'hibrido-plug-in',
  'eletrico',
])

/** Average silhouette ratios by body type (from the curated BR catalog). */
const VISUAL_BY_BODY: Record<
  BodyType,
  Pick<CarVisualMeta, 'hoodRatio' | 'cabinRatio' | 'trunkRatio' | 'roofSlope'>
> = {
  hatch: {
    hoodRatio: 0.23,
    cabinRatio: 0.52,
    trunkRatio: 0.25,
    roofSlope: 0.32,
  },
  sedan: {
    hoodRatio: 0.28,
    cabinRatio: 0.45,
    trunkRatio: 0.27,
    roofSlope: 0.42,
  },
  suv: {
    hoodRatio: 0.27,
    cabinRatio: 0.47,
    trunkRatio: 0.26,
    roofSlope: 0.3,
  },
  pickup: {
    hoodRatio: 0.31,
    cabinRatio: 0.29,
    trunkRatio: 0.4,
    roofSlope: 0.12,
  },
  coupe: {
    hoodRatio: 0.3,
    cabinRatio: 0.45,
    trunkRatio: 0.25,
    roofSlope: 0.55,
  },
  wagon: {
    hoodRatio: 0.25,
    cabinRatio: 0.5,
    trunkRatio: 0.25,
    roofSlope: 0.25,
  },
  minivan: {
    hoodRatio: 0.22,
    cabinRatio: 0.55,
    trunkRatio: 0.23,
    roofSlope: 0.15,
  },
}

const CUSTOM_COLORS = [
  '#5B8C5A',
  '#3D7A8C',
  '#C45C26',
  '#6B5B95',
  '#2F5D50',
  '#8B4513',
  '#4A6FA5',
] as const

function isBrowser(): boolean {
  return typeof window !== 'undefined'
}

function readRaw(key: string): string | null {
  if (!isBrowser()) return null
  try {
    return window.localStorage.getItem(key)
  } catch {
    return null
  }
}

function writeRaw(key: string, value: string): void {
  if (!isBrowser()) return
  try {
    window.localStorage.setItem(key, value)
  } catch {
    // quota / privacy — ignore
  }
}

function removeRaw(key: string): void {
  if (!isBrowser()) return
  try {
    window.localStorage.removeItem(key)
  } catch {
    // ignore
  }
}

/** Whether an id looks like a custom-car id (`custom-…`). */
export function isCustomCarId(id: string): boolean {
  return id.startsWith(CUSTOM_CAR_ID_PREFIX)
}

/** URL-safe slug from brand / model text. */
export function slugifyCarName(text: string): string {
  const slug = text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
  return slug || 'carro'
}

function shortId(): string {
  if (typeof crypto !== 'undefined' && 'getRandomValues' in crypto) {
    const bytes = new Uint8Array(4)
    crypto.getRandomValues(bytes)
    return Array.from(bytes, (b) => (b % 36).toString(36)).join('')
  }
  return Math.random().toString(36).slice(2, 8)
}

/** Build a stable custom car id: `custom-<slug>-<shortid>`. */
export function buildCustomCarId(brand: string, model: string): string {
  const slug = slugifyCarName(`${brand}-${model}`)
  return `${CUSTOM_CAR_ID_PREFIX}${slug}-${shortId()}`
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

function inBounds(
  value: number,
  bounds: { readonly min: number; readonly max: number },
): boolean {
  return value >= bounds.min && value <= bounds.max
}

function pushIssue(
  issues: CustomCarValidationIssue[],
  field: CustomCarField,
  message: string,
): void {
  issues.push({ field, message })
}

/**
 * Validate custom-car form input. Returns Portuguese messages suitable
 * for inline field errors.
 */
export function validateCustomCarInput(
  input: CustomCarInput,
): CustomCarValidationResult {
  const issues: CustomCarValidationIssue[] = []

  const brand = input.brand?.trim() ?? ''
  const model = input.model?.trim() ?? ''

  if (!brand) {
    pushIssue(issues, 'brand', 'Informe a marca.')
  }
  if (!model) {
    pushIssue(issues, 'model', 'Informe o modelo.')
  }

  if (!BODY_TYPES.has(input.bodyType)) {
    pushIssue(issues, 'bodyType', 'Selecione uma carroceria válida.')
  }
  if (!POWERTRAINS.has(input.powertrain)) {
    pushIssue(issues, 'powertrain', 'Selecione uma motorização válida.')
  }

  if (input.year != null && input.year !== undefined) {
    if (!isFiniteNumber(input.year) || !Number.isInteger(input.year)) {
      pushIssue(issues, 'year', 'Ano inválido.')
    } else if (!inBounds(input.year, CUSTOM_CAR_BOUNDS.year)) {
      pushIssue(
        issues,
        'year',
        `Ano entre ${CUSTOM_CAR_BOUNDS.year.min} e ${CUSTOM_CAR_BOUNDS.year.max}.`,
      )
    }
  }

  if (!isFiniteNumber(input.lengthMm)) {
    pushIssue(issues, 'lengthMm', 'Informe o comprimento em mm.')
  } else if (!inBounds(input.lengthMm, CUSTOM_CAR_BOUNDS.lengthMm)) {
    pushIssue(
      issues,
      'lengthMm',
      `Comprimento entre ${CUSTOM_CAR_BOUNDS.lengthMm.min} e ${CUSTOM_CAR_BOUNDS.lengthMm.max} mm.`,
    )
  }

  if (!isFiniteNumber(input.widthMm)) {
    pushIssue(issues, 'widthMm', 'Informe a largura em mm.')
  } else if (!inBounds(input.widthMm, CUSTOM_CAR_BOUNDS.widthMm)) {
    pushIssue(
      issues,
      'widthMm',
      `Largura entre ${CUSTOM_CAR_BOUNDS.widthMm.min} e ${CUSTOM_CAR_BOUNDS.widthMm.max} mm.`,
    )
  }

  if (!isFiniteNumber(input.heightMm)) {
    pushIssue(issues, 'heightMm', 'Informe a altura em mm.')
  } else if (!inBounds(input.heightMm, CUSTOM_CAR_BOUNDS.heightMm)) {
    pushIssue(
      issues,
      'heightMm',
      `Altura entre ${CUSTOM_CAR_BOUNDS.heightMm.min} e ${CUSTOM_CAR_BOUNDS.heightMm.max} mm.`,
    )
  }

  if (input.wheelbaseMm !== undefined && input.wheelbaseMm !== null) {
    if (!isFiniteNumber(input.wheelbaseMm)) {
      pushIssue(issues, 'wheelbaseMm', 'Entre-eixos inválido.')
    } else if (!inBounds(input.wheelbaseMm, CUSTOM_CAR_BOUNDS.wheelbaseMm)) {
      pushIssue(
        issues,
        'wheelbaseMm',
        `Entre-eixos entre ${CUSTOM_CAR_BOUNDS.wheelbaseMm.min} e ${CUSTOM_CAR_BOUNDS.wheelbaseMm.max} mm.`,
      )
    } else if (
      isFiniteNumber(input.lengthMm) &&
      input.wheelbaseMm >= input.lengthMm
    ) {
      pushIssue(
        issues,
        'wheelbaseMm',
        'Entre-eixos deve ser menor que o comprimento.',
      )
    }
  }

  if (
    input.widthWithMirrorsMm !== undefined &&
    input.widthWithMirrorsMm !== null
  ) {
    if (!isFiniteNumber(input.widthWithMirrorsMm)) {
      pushIssue(issues, 'widthWithMirrorsMm', 'Largura com retrovisores inválida.')
    } else if (
      !inBounds(input.widthWithMirrorsMm, CUSTOM_CAR_BOUNDS.widthWithMirrorsMm)
    ) {
      pushIssue(
        issues,
        'widthWithMirrorsMm',
        `Largura c/ retrovisores entre ${CUSTOM_CAR_BOUNDS.widthWithMirrorsMm.min} e ${CUSTOM_CAR_BOUNDS.widthWithMirrorsMm.max} mm.`,
      )
    } else if (
      isFiniteNumber(input.widthMm) &&
      input.widthWithMirrorsMm < input.widthMm
    ) {
      pushIssue(
        issues,
        'widthWithMirrorsMm',
        'Largura c/ retrovisores deve ser ≥ largura.',
      )
    }
  }

  if (
    input.groundClearanceMm !== undefined &&
    input.groundClearanceMm !== null
  ) {
    if (!isFiniteNumber(input.groundClearanceMm)) {
      pushIssue(issues, 'groundClearanceMm', 'Vão livre inválido.')
    } else if (
      !inBounds(input.groundClearanceMm, CUSTOM_CAR_BOUNDS.groundClearanceMm)
    ) {
      pushIssue(
        issues,
        'groundClearanceMm',
        `Vão livre entre ${CUSTOM_CAR_BOUNDS.groundClearanceMm.min} e ${CUSTOM_CAR_BOUNDS.groundClearanceMm.max} mm.`,
      )
    }
  }

  if (input.trunkLiters !== undefined && input.trunkLiters !== null) {
    if (!isFiniteNumber(input.trunkLiters)) {
      pushIssue(issues, 'trunkLiters', 'Porta-malas inválido.')
    } else if (!inBounds(input.trunkLiters, CUSTOM_CAR_BOUNDS.trunkLiters)) {
      pushIssue(
        issues,
        'trunkLiters',
        `Porta-malas entre ${CUSTOM_CAR_BOUNDS.trunkLiters.min} e ${CUSTOM_CAR_BOUNDS.trunkLiters.max} L.`,
      )
    }
  }

  if (input.id !== undefined && input.id !== '') {
    if (!isCustomCarId(input.id)) {
      pushIssue(issues, 'brand', 'ID de carro personalizado inválido.')
    }
  }

  return { ok: issues.length === 0, issues }
}

/** Default wheelbase ≈ 60% of length (clamped to bounds). */
export function defaultWheelbaseMm(lengthMm: number): number {
  const raw = Math.round(lengthMm * 0.6)
  return Math.min(
    CUSTOM_CAR_BOUNDS.wheelbaseMm.max,
    Math.max(CUSTOM_CAR_BOUNDS.wheelbaseMm.min, raw),
  )
}

function pickColor(seed: string): string {
  let hash = 0
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0
  }
  return CUSTOM_COLORS[hash % CUSTOM_COLORS.length]!
}

function inferSegment(bodyType: BodyType, lengthMm: number): string {
  if (bodyType === 'pickup') {
    return lengthMm >= 5200 ? 'Picape média' : 'Picape compacta'
  }
  if (bodyType === 'suv') {
    if (lengthMm < 4300) return 'B-SUV'
    if (lengthMm < 4700) return 'C-SUV'
    return 'D-SUV'
  }
  if (bodyType === 'minivan') return 'Minivan'
  if (bodyType === 'coupe') return 'Cupê'
  if (bodyType === 'wagon') return 'Perua'
  if (lengthMm < 4000) return 'A'
  if (lengthMm < 4300) return 'B'
  if (lengthMm < 4600) return 'C'
  return 'D'
}

function defaultVisual(bodyType: BodyType, seed: string): CarVisualMeta {
  const ratios = VISUAL_BY_BODY[bodyType]
  return {
    ...ratios,
    defaultColor: pickColor(seed),
  }
}

/**
 * Build a valid `CarModel` from custom input.
 * Throws if validation fails — call `validateCustomCarInput` first for UI errors.
 */
export function createCustomCar(input: CustomCarInput): CarModel {
  const result = validateCustomCarInput(input)
  if (!result.ok) {
    const summary = result.issues.map((issue) => issue.message).join(' ')
    throw new Error(summary || 'Dados do carro personalizado inválidos.')
  }

  const brand = input.brand.trim()
  const model = input.model.trim()
  const year =
    input.year == null || input.year === undefined
      ? null
      : Math.trunc(input.year)
  const yearStart = year ?? new Date().getFullYear()
  const wheelbaseMm =
    input.wheelbaseMm !== undefined && input.wheelbaseMm !== null
      ? Math.round(input.wheelbaseMm)
      : defaultWheelbaseMm(input.lengthMm)

  const id =
    input.id && isCustomCarId(input.id)
      ? input.id
      : buildCustomCarId(brand, model)

  const seed = `${brand}-${model}`

  return {
    id,
    brand,
    model,
    generation: year ? String(year) : 'Personalizado',
    yearStart,
    yearEnd: year,
    bodyType: input.bodyType,
    segment: inferSegment(input.bodyType, input.lengthMm),
    powertrain: input.powertrain,
    popularInBrazil: false,
    missingOnCarsized: true,
    dimensions: {
      lengthMm: Math.round(input.lengthMm),
      widthMm: Math.round(input.widthMm),
      heightMm: Math.round(input.heightMm),
      wheelbaseMm,
      ...(input.widthWithMirrorsMm != null
        ? { widthWithMirrorsMm: Math.round(input.widthWithMirrorsMm) }
        : {}),
      ...(input.groundClearanceMm != null
        ? { groundClearanceMm: Math.round(input.groundClearanceMm) }
        : {}),
      ...(input.trunkLiters != null
        ? { trunkLiters: Math.round(input.trunkLiters) }
        : {}),
    },
    visual: defaultVisual(input.bodyType, seed),
  }
}

function isValidStoredCar(value: unknown): value is CarModel {
  if (!value || typeof value !== 'object') return false
  const car = value as CarModel
  if (typeof car.id !== 'string' || !isCustomCarId(car.id)) return false
  if (typeof car.brand !== 'string' || !car.brand.trim()) return false
  if (typeof car.model !== 'string' || !car.model.trim()) return false
  if (!BODY_TYPES.has(car.bodyType)) return false
  if (!POWERTRAINS.has(car.powertrain)) return false
  if (!car.dimensions || typeof car.dimensions !== 'object') return false
  const d = car.dimensions
  if (
    !isFiniteNumber(d.lengthMm) ||
    !isFiniteNumber(d.widthMm) ||
    !isFiniteNumber(d.heightMm) ||
    !isFiniteNumber(d.wheelbaseMm)
  ) {
    return false
  }
  if (!inBounds(d.lengthMm, CUSTOM_CAR_BOUNDS.lengthMm)) return false
  if (!inBounds(d.widthMm, CUSTOM_CAR_BOUNDS.widthMm)) return false
  if (!inBounds(d.heightMm, CUSTOM_CAR_BOUNDS.heightMm)) return false
  if (!car.visual || typeof car.visual !== 'object') return false
  if (
    !isFiniteNumber(car.visual.hoodRatio) ||
    !isFiniteNumber(car.visual.cabinRatio) ||
    !isFiniteNumber(car.visual.trunkRatio) ||
    !isFiniteNumber(car.visual.roofSlope) ||
    typeof car.visual.defaultColor !== 'string'
  ) {
    return false
  }
  return true
}

function parseStoredList(raw: string | null): CarModel[] {
  if (!raw) return []
  try {
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    const seen = new Set<string>()
    const result: CarModel[] = []
    for (const item of parsed) {
      if (!isValidStoredCar(item)) continue
      if (seen.has(item.id)) continue
      seen.add(item.id)
      result.push(item)
    }
    return result
  } catch {
    return []
  }
}

/** Load custom cars from localStorage (safe JSON parse + shape validation). */
export function loadCustomCars(): CarModel[] {
  return parseStoredList(readRaw(CUSTOM_CARS_STORAGE_KEY))
}

/** Persist a cleaned list of custom cars. */
export function writeCustomCars(list: readonly CarModel[]): CarModel[] {
  const cleaned = list.filter(isValidStoredCar)
  const seen = new Set<string>()
  const unique: CarModel[] = []
  for (const car of cleaned) {
    if (seen.has(car.id)) continue
    seen.add(car.id)
    unique.push(car)
  }
  writeRaw(CUSTOM_CARS_STORAGE_KEY, JSON.stringify(unique))
  return unique
}

/** Add (or replace by id) a custom car — newest first. */
export function addCustomCar(car: CarModel): CarModel[] {
  if (!isValidStoredCar(car)) return loadCustomCars()
  const rest = loadCustomCars().filter((existing) => existing.id !== car.id)
  return writeCustomCars([car, ...rest])
}

/** Update an existing custom car in place (no-op if id missing). */
export function updateCustomCar(car: CarModel): CarModel[] {
  if (!isValidStoredCar(car)) return loadCustomCars()
  const current = loadCustomCars()
  const index = current.findIndex((existing) => existing.id === car.id)
  if (index < 0) return current
  const next = [...current]
  next[index] = car
  return writeCustomCars(next)
}

/** Remove a custom car by id. */
export function deleteCustomCar(id: string): CarModel[] {
  const next = loadCustomCars().filter((car) => car.id !== id)
  return writeCustomCars(next)
}

/** Look up a single custom car from storage. */
export function getCustomCarById(id: string): CarModel | undefined {
  if (!isCustomCarId(id)) return undefined
  return loadCustomCars().find((car) => car.id === id)
}

/**
 * Resolve a car id against an optional custom list, then the built-in catalog.
 * Prefer passing the live `customCars` array from React state for consistency.
 */
export function resolveCarById(
  id: string,
  customCars?: readonly CarModel[],
): CarModel | undefined {
  if (customCars) {
    const fromCustom = customCars.find((car) => car.id === id)
    if (fromCustom) return fromCustom
  } else if (isCustomCarId(id)) {
    const fromStorage = getCustomCarById(id)
    if (fromStorage) return fromStorage
  }
  return getCarById(id)
}

/** Merge custom cars (first) with the built-in catalog. */
export function mergeCatalog(
  customCars: readonly CarModel[],
  catalog: readonly CarModel[] = cars,
): CarModel[] {
  const seen = new Set<string>()
  const merged: CarModel[] = []
  for (const car of customCars) {
    if (seen.has(car.id)) continue
    seen.add(car.id)
    merged.push(car)
  }
  for (const car of catalog) {
    if (seen.has(car.id)) continue
    seen.add(car.id)
    merged.push(car)
  }
  return merged
}

/** Clear all custom cars (tests / reset). */
export function clearCustomCars(): void {
  removeRaw(CUSTOM_CARS_STORAGE_KEY)
}
