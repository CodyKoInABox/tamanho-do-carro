import {
  CATALOG_GARAGE_BOUNDS_STORAGE_KEY,
  readSavedGarageBounds,
  saveGarageBounds,
  type GarageFilterBounds,
} from './catalogGarageFilter'
import {
  COMPARISON_FAVORITES_STORAGE_KEY,
  COMPARISON_HISTORY_STORAGE_KEY,
  DEFAULT_MAX_FAVORITES,
  DEFAULT_MAX_HISTORY,
  loadFavorites,
  loadHistory,
  saveFavorites,
  saveHistory,
  type ComparisonPair,
} from './comparisonHistory'
import {
  CUSTOM_CARS_STORAGE_KEY,
  CUSTOM_CAR_BOUNDS,
  isCustomCarId,
  loadCustomCars,
  writeCustomCars,
} from './customCars'
import { BEST_STREAK_STORAGE_KEY, saveBestStreak } from './sizeQuiz'
import type { BodyType, CarModel, Powertrain } from '../types/car'

export const USER_DATA_BACKUP_VERSION = 1 as const
export const USER_DATA_BACKUP_APP = 'tamanho-do-carro' as const

export type UserDataImportMode = 'merge' | 'replace'

export interface UserDataBackupData {
  customCars: CarModel[]
  favorites: ComparisonPair[]
  history: ComparisonPair[]
  garageBounds: GarageFilterBounds | null
  quizBestStreak: number | null
}

export interface UserDataBackup {
  version: typeof USER_DATA_BACKUP_VERSION
  exportedAt: string
  app: typeof USER_DATA_BACKUP_APP
  data: UserDataBackupData
}

export interface UserDataCounts {
  customCars: number
  favorites: number
  history: number
  hasGarageBounds: boolean
  quizBestStreak: number | null
}

export interface UserDataImportSummary {
  customCars: number
  favorites: number
  history: number
  garageBounds: boolean
  quizBestStreak: boolean
  mode: UserDataImportMode
  /** Short pt-BR sentence summarizing restored counts. */
  message: string
}

export class UserDataBackupError extends Error {
  readonly code: string

  constructor(code: string, message: string) {
    super(message)
    this.name = 'UserDataBackupError'
    this.code = code
  }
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

function removeRaw(key: string): void {
  if (!isBrowser()) return
  try {
    window.localStorage.removeItem(key)
  } catch {
    // ignore
  }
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

function isValidBackupCustomCar(value: unknown): value is CarModel {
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

function isValidComparisonPair(value: unknown): value is ComparisonPair {
  if (!value || typeof value !== 'object') return false
  const pair = value as Record<string, unknown>
  if (typeof pair.carAId !== 'string' || typeof pair.carBId !== 'string') {
    return false
  }
  if (pair.carAId.length === 0 || pair.carBId.length === 0) return false
  if (pair.carAId === pair.carBId) return false
  if (typeof pair.timestamp !== 'number' || !Number.isFinite(pair.timestamp)) {
    return false
  }
  return true
}

function isValidGarageBounds(value: unknown): value is GarageFilterBounds {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  const bounds = value as Record<string, unknown>
  if (!isFiniteNumber(bounds.lengthMm) || bounds.lengthMm <= 0) return false
  if (!isFiniteNumber(bounds.widthMm) || bounds.widthMm <= 0) return false
  if (
    bounds.heightMm !== undefined &&
    (!isFiniteNumber(bounds.heightMm) || bounds.heightMm <= 0)
  ) {
    return false
  }
  if (
    bounds.minMarginMm !== undefined &&
    (!isFiniteNumber(bounds.minMarginMm) || bounds.minMarginMm < 0)
  ) {
    return false
  }
  return true
}

function normalizeGarageBounds(
  bounds: GarageFilterBounds,
): GarageFilterBounds {
  const cleaned: GarageFilterBounds = {
    lengthMm: Math.round(bounds.lengthMm),
    widthMm: Math.round(bounds.widthMm),
  }
  if (bounds.heightMm !== undefined) {
    cleaned.heightMm = Math.round(bounds.heightMm)
  }
  if (bounds.minMarginMm !== undefined) {
    cleaned.minMarginMm = Math.round(bounds.minMarginMm)
  }
  return cleaned
}

function pairDedupeKey(pair: ComparisonPair): string {
  return pair.carAId < pair.carBId
    ? `${pair.carAId}|${pair.carBId}`
    : `${pair.carBId}|${pair.carAId}`
}

function mergePairsByKey(
  primary: ComparisonPair[],
  secondary: ComparisonPair[],
  maxItems: number,
): ComparisonPair[] {
  const seen = new Set<string>()
  const result: ComparisonPair[] = []
  for (const pair of [...primary, ...secondary]) {
    if (!isValidComparisonPair(pair)) continue
    const key = pairDedupeKey(pair)
    if (seen.has(key)) continue
    seen.add(key)
    result.push({
      carAId: pair.carAId,
      carBId: pair.carBId,
      timestamp: pair.timestamp,
    })
    if (result.length >= maxItems) break
  }
  return result
}

function mergeCustomCars(
  primary: CarModel[],
  secondary: CarModel[],
): CarModel[] {
  const seen = new Set<string>()
  const result: CarModel[] = []
  for (const car of [...primary, ...secondary]) {
    if (!isValidBackupCustomCar(car)) continue
    if (seen.has(car.id)) continue
    seen.add(car.id)
    result.push(car)
  }
  return result
}

function readQuizBestStreakRaw(): number | null {
  const raw = readRaw(BEST_STREAK_STORAGE_KEY)
  if (raw === null) return null
  const parsed = Number.parseInt(raw, 10)
  if (!Number.isFinite(parsed) || parsed < 0) return null
  return parsed
}

/** Live counts of user-saved data currently on this device. */
export function getStoredUserDataCounts(): UserDataCounts {
  const quizRaw = readQuizBestStreakRaw()
  return {
    customCars: loadCustomCars().length,
    favorites: loadFavorites().length,
    history: loadHistory().length,
    hasGarageBounds: readSavedGarageBounds() !== null,
    quizBestStreak: quizRaw,
  }
}

/** Collect all user-saved localStorage data into a versioned backup payload. */
export function exportUserData(now = new Date()): UserDataBackup {
  const quizBestStreak = readQuizBestStreakRaw()
  return {
    version: USER_DATA_BACKUP_VERSION,
    exportedAt: now.toISOString(),
    app: USER_DATA_BACKUP_APP,
    data: {
      customCars: loadCustomCars(),
      favorites: loadFavorites(),
      history: loadHistory(),
      garageBounds: readSavedGarageBounds(),
      quizBestStreak,
    },
  }
}

/**
 * Serialize a backup to pretty JSON (for downloads).
 */
export function serializeUserDataBackup(backup: UserDataBackup): string {
  return `${JSON.stringify(backup, null, 2)}\n`
}

/**
 * Build the download filename `tamanho-do-carro-backup-YYYY-MM-DD.json`.
 */
export function backupDownloadFilename(date = new Date()): string {
  const yyyy = date.getFullYear()
  const mm = String(date.getMonth() + 1).padStart(2, '0')
  const dd = String(date.getDate()).padStart(2, '0')
  return `tamanho-do-carro-backup-${yyyy}-${mm}-${dd}.json`
}

/**
 * Parse and validate a backup JSON string.
 * Throws `UserDataBackupError` with a clear pt-BR message on failure.
 */
export function parseAndValidateBackup(rawJson: string): UserDataBackup {
  if (typeof rawJson !== 'string' || rawJson.trim().length === 0) {
    throw new UserDataBackupError(
      'empty',
      'Arquivo de backup vazio ou inválido.',
    )
  }

  let parsed: unknown
  try {
    parsed = JSON.parse(rawJson)
  } catch {
    throw new UserDataBackupError(
      'invalid-json',
      'Não foi possível ler o JSON. Verifique se o arquivo está intacto.',
    )
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new UserDataBackupError(
      'invalid-schema',
      'Formato de backup inválido: esperado um objeto JSON.',
    )
  }

  const root = parsed as Record<string, unknown>

  if (root.version !== USER_DATA_BACKUP_VERSION) {
    throw new UserDataBackupError(
      'unsupported-version',
      `Versão de backup não suportada (esperado ${USER_DATA_BACKUP_VERSION}).`,
    )
  }

  if (root.app !== USER_DATA_BACKUP_APP) {
    throw new UserDataBackupError(
      'wrong-app',
      'Este arquivo não é um backup do Tamanho do Carro.',
    )
  }

  if (typeof root.exportedAt !== 'string' || Number.isNaN(Date.parse(root.exportedAt))) {
    throw new UserDataBackupError(
      'invalid-exported-at',
      'Data de exportação ausente ou inválida no backup.',
    )
  }

  if (!root.data || typeof root.data !== 'object' || Array.isArray(root.data)) {
    throw new UserDataBackupError(
      'missing-data',
      'Backup sem a seção "data" com os dados salvos.',
    )
  }

  const data = root.data as Record<string, unknown>

  if (!Array.isArray(data.customCars)) {
    throw new UserDataBackupError(
      'invalid-custom-cars',
      'Lista de carros customizados inválida no backup.',
    )
  }
  for (let i = 0; i < data.customCars.length; i += 1) {
    if (!isValidBackupCustomCar(data.customCars[i])) {
      throw new UserDataBackupError(
        'malformed-custom-car',
        `Carro customizado inválido na posição ${i + 1} do backup.`,
      )
    }
  }

  if (!Array.isArray(data.favorites)) {
    throw new UserDataBackupError(
      'invalid-favorites',
      'Lista de favoritos inválida no backup.',
    )
  }
  for (let i = 0; i < data.favorites.length; i += 1) {
    if (!isValidComparisonPair(data.favorites[i])) {
      throw new UserDataBackupError(
        'malformed-favorite',
        `Favorito inválido na posição ${i + 1} do backup.`,
      )
    }
  }

  if (!Array.isArray(data.history)) {
    throw new UserDataBackupError(
      'invalid-history',
      'Histórico de comparações inválido no backup.',
    )
  }
  for (let i = 0; i < data.history.length; i += 1) {
    if (!isValidComparisonPair(data.history[i])) {
      throw new UserDataBackupError(
        'malformed-history',
        `Entrada de histórico inválida na posição ${i + 1} do backup.`,
      )
    }
  }

  let garageBounds: GarageFilterBounds | null = null
  if (data.garageBounds !== null && data.garageBounds !== undefined) {
    if (!isValidGarageBounds(data.garageBounds)) {
      throw new UserDataBackupError(
        'invalid-garage',
        'Dimensões de garagem inválidas no backup.',
      )
    }
    garageBounds = normalizeGarageBounds(data.garageBounds)
  }

  let quizBestStreak: number | null = null
  if (data.quizBestStreak !== null && data.quizBestStreak !== undefined) {
    if (
      typeof data.quizBestStreak !== 'number' ||
      !Number.isFinite(data.quizBestStreak) ||
      data.quizBestStreak < 0 ||
      !Number.isInteger(data.quizBestStreak)
    ) {
      throw new UserDataBackupError(
        'invalid-quiz-streak',
        'Recorde do quiz inválido no backup.',
      )
    }
    quizBestStreak = data.quizBestStreak
  }

  const customCars = mergeCustomCars(data.customCars as CarModel[], [])
  const favorites = mergePairsByKey(
    data.favorites as ComparisonPair[],
    [],
    DEFAULT_MAX_FAVORITES,
  )
  const history = mergePairsByKey(
    data.history as ComparisonPair[],
    [],
    DEFAULT_MAX_HISTORY,
  )

  return {
    version: USER_DATA_BACKUP_VERSION,
    exportedAt: root.exportedAt,
    app: USER_DATA_BACKUP_APP,
    data: {
      customCars,
      favorites,
      history,
      garageBounds,
      quizBestStreak,
    },
  }
}

function formatImportSummary(
  summary: Omit<UserDataImportSummary, 'message'>,
): string {
  const parts: string[] = []
  if (summary.customCars > 0) {
    parts.push(
      `${summary.customCars} carro${summary.customCars === 1 ? '' : 's'} customizado${summary.customCars === 1 ? '' : 's'}`,
    )
  }
  if (summary.favorites > 0) {
    parts.push(
      `${summary.favorites} favorito${summary.favorites === 1 ? '' : 's'}`,
    )
  }
  if (summary.history > 0) {
    parts.push(
      `${summary.history} no histórico`,
    )
  }
  if (summary.garageBounds) {
    parts.push('garagem salva')
  }
  if (summary.quizBestStreak) {
    parts.push('recorde do quiz')
  }

  if (parts.length === 0) {
    return summary.mode === 'replace'
      ? 'Backup aplicado: dados locais substituídos (nenhum item no arquivo).'
      : 'Nada novo para mesclar a partir deste backup.'
  }

  const verb = summary.mode === 'replace' ? 'Substituído' : 'Restaurado'
  return `${verb}: ${parts.join(', ')}.`
}

/**
 * Merge or replace localStorage entries from a validated backup.
 * Returns a summary of restored item counts.
 */
export function importUserData(
  backup: UserDataBackup,
  mode: UserDataImportMode,
): UserDataImportSummary {
  const incoming = backup.data

  let nextCustomCars: CarModel[]
  let nextFavorites: ComparisonPair[]
  let nextHistory: ComparisonPair[]
  let nextGarage: GarageFilterBounds | null
  let nextQuiz: number | null

  if (mode === 'replace') {
    nextCustomCars = mergeCustomCars(incoming.customCars, [])
    nextFavorites = mergePairsByKey(
      incoming.favorites,
      [],
      DEFAULT_MAX_FAVORITES,
    )
    nextHistory = mergePairsByKey(incoming.history, [], DEFAULT_MAX_HISTORY)
    nextGarage = incoming.garageBounds
    nextQuiz = incoming.quizBestStreak
  } else {
    // Backup entries win on id/key conflicts; existing items fill the rest.
    nextCustomCars = mergeCustomCars(incoming.customCars, loadCustomCars())
    nextFavorites = mergePairsByKey(
      incoming.favorites,
      loadFavorites(),
      DEFAULT_MAX_FAVORITES,
    )
    nextHistory = mergePairsByKey(
      incoming.history,
      loadHistory(),
      DEFAULT_MAX_HISTORY,
    )
    nextGarage = incoming.garageBounds ?? readSavedGarageBounds()
    const currentQuiz = readQuizBestStreakRaw()
    if (incoming.quizBestStreak == null) {
      nextQuiz = currentQuiz
    } else if (currentQuiz == null) {
      nextQuiz = incoming.quizBestStreak
    } else {
      nextQuiz = Math.max(incoming.quizBestStreak, currentQuiz)
    }
  }

  writeCustomCars(nextCustomCars)
  saveFavorites(nextFavorites)
  saveHistory(nextHistory)

  if (nextGarage) {
    saveGarageBounds(nextGarage)
  } else if (mode === 'replace') {
    removeRaw(CATALOG_GARAGE_BOUNDS_STORAGE_KEY)
  }

  if (nextQuiz != null) {
    saveBestStreak(nextQuiz)
  } else if (mode === 'replace') {
    removeRaw(BEST_STREAK_STORAGE_KEY)
  }

  // Ensure empty replace clears arrays even if write helpers no-op on [].
  if (mode === 'replace') {
    if (nextCustomCars.length === 0) {
      removeRaw(CUSTOM_CARS_STORAGE_KEY)
      writeCustomCars([])
    }
    if (nextFavorites.length === 0) {
      removeRaw(COMPARISON_FAVORITES_STORAGE_KEY)
      saveFavorites([])
    }
    if (nextHistory.length === 0) {
      removeRaw(COMPARISON_HISTORY_STORAGE_KEY)
      saveHistory([])
    }
  }

  const summaryBase: Omit<UserDataImportSummary, 'message'> = {
    customCars: nextCustomCars.length,
    favorites: nextFavorites.length,
    history: nextHistory.length,
    garageBounds: nextGarage !== null,
    quizBestStreak: nextQuiz != null,
    mode,
  }

  return {
    ...summaryBase,
    message: formatImportSummary(summaryBase),
  }
}

/** Convenience: parse + import in one step. */
export function importUserDataFromJson(
  rawJson: string,
  mode: UserDataImportMode,
): UserDataImportSummary {
  return importUserData(parseAndValidateBackup(rawJson), mode)
}

/** Trigger a browser download of the current backup JSON. */
export function downloadUserDataBackup(now = new Date()): UserDataBackup {
  const backup = exportUserData(now)
  if (!isBrowser()) return backup

  const blob = new Blob([serializeUserDataBackup(backup)], {
    type: 'application/json;charset=utf-8',
  })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = backupDownloadFilename(now)
  anchor.rel = 'noopener'
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  URL.revokeObjectURL(url)
  return backup
}
