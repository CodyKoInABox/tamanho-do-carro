import { cars } from '../data/cars'
import { comparisonPresets, DEFAULT_LINEUP_CAR_IDS } from '../data/presets'
import { resolveCarById } from './customCars'
import { DEFAULT_BR_PARKING_SPOT } from './dimensions'
import {
  LINEUP_MAX_CARS,
  LINEUP_MIN_CARS,
} from './lineupScale'
import type { CarView } from './carGraphic'

/** Matches `ComparisonMode` in ComparisonCanvas (kept here to avoid lib→UI imports). */
export type ComparisonMode = 'overlay' | 'side-by-side'

/** Active top-level app tab, mirrored in `?tab=`. */
export type AppTab = 'comparar' | 'linha' | 'catalogo' | 'garagem'

/**
 * Lineup layout as stored in the URL (`llayout`).
 * Maps to MultiCarLineup's `side-by-side` / `stacked-rear`.
 */
export type LineupLayoutParam = 'row' | 'stacked'

export type { CarView }

export interface ComparisonUrlState {
  car1Id: string
  car2Id: string
  view: CarView
  mode: ComparisonMode
}

export interface LineupUrlState {
  carIds: string[]
  view: CarView
  layout: LineupLayoutParam
}

/**
 * Shareable garage / parking-bay dimensions (`gl`, `gw`, `gh`, `fold`).
 * Values are millimeters. `heightMm: null` means “ignore roof height”.
 */
export interface GarageUrlState {
  lengthMm: number
  widthMm: number
  heightMm: number | null
  foldMirrors: boolean
}

export interface AppUrlState {
  tab: AppTab
  comparison: ComparisonUrlState
  lineup: LineupUrlState
  garage: GarageUrlState
}

/** Inclusive millimeter bounds for garage query params. */
export const GARAGE_URL_BOUNDS = {
  lengthMm: { min: 2500, max: 15000 },
  widthMm: { min: 1500, max: 8000 },
  heightMm: { min: 1500, max: 6000 },
} as const

const VIEWS: readonly CarView[] = ['side', 'front', 'rear', 'top']
const MODES: readonly ComparisonMode[] = ['overlay', 'side-by-side']
const TABS: readonly AppTab[] = ['comparar', 'linha', 'catalogo', 'garagem']
const LINEUP_LAYOUTS: readonly LineupLayoutParam[] = ['row', 'stacked']

function defaultPresetIds(): [string, string] {
  const preset = comparisonPresets[0]
  return [...preset.carIds]
}

/** Default comparison state from the first curated preset. */
export function getDefaultComparisonState(): ComparisonUrlState {
  const [car1Id, car2Id] = defaultPresetIds()
  return {
    car1Id,
    car2Id,
    view: 'side',
    mode: 'overlay',
  }
}

/** Default 2–4 car lineup (shared scale stage). */
export function getDefaultLineupState(): LineupUrlState {
  return {
    carIds: [...DEFAULT_LINEUP_CAR_IDS],
    view: 'side',
    layout: 'row',
  }
}

/** Default garage bay (vaga padrão) with mirrors open. */
export function getDefaultGarageState(): GarageUrlState {
  return {
    lengthMm: DEFAULT_BR_PARKING_SPOT.lengthMm,
    widthMm: DEFAULT_BR_PARKING_SPOT.widthMm,
    heightMm: DEFAULT_BR_PARKING_SPOT.heightMm,
    foldMirrors: false,
  }
}

/** Full app URL defaults: Comparar tab + default comparison + default lineup. */
export function getDefaultAppState(): AppUrlState {
  return {
    tab: 'comparar',
    comparison: getDefaultComparisonState(),
    lineup: getDefaultLineupState(),
    garage: getDefaultGarageState(),
  }
}

function isCarId(id: string | null | undefined): id is string {
  return Boolean(id && resolveCarById(id))
}

function parseView(value: string | null): CarView {
  if (value && (VIEWS as readonly string[]).includes(value)) {
    return value as CarView
  }
  return 'side'
}

function parseMode(value: string | null): ComparisonMode {
  if (value && (MODES as readonly string[]).includes(value)) {
    return value as ComparisonMode
  }
  return 'overlay'
}

function parseTab(value: string | null): AppTab {
  if (value && (TABS as readonly string[]).includes(value)) {
    return value as AppTab
  }
  return 'comparar'
}

function parseLineupLayout(value: string | null): LineupLayoutParam {
  if (value && (LINEUP_LAYOUTS as readonly string[]).includes(value)) {
    return value as LineupLayoutParam
  }
  return 'row'
}

/**
 * Parse a comma-separated `cars=` list into 2–4 unique valid catalog IDs.
 * Invalid / duplicate / out-of-range lists fall back to the default lineup.
 */
export function parseLineupCarIds(
  raw: string | null,
  fallback: readonly string[] = DEFAULT_LINEUP_CAR_IDS,
): string[] {
  if (!raw || !raw.trim()) {
    return [...fallback]
  }

  const seen = new Set<string>()
  const ids: string[] = []
  for (const part of raw.split(',')) {
    const id = part.trim()
    if (!isCarId(id) || seen.has(id)) continue
    seen.add(id)
    ids.push(id)
    if (ids.length >= LINEUP_MAX_CARS) break
  }

  if (ids.length < LINEUP_MIN_CARS) {
    return [...fallback]
  }

  return ids
}

/**
 * Parse comparison state from a query string / search params.
 * Invalid car IDs fall back to the default preset pair.
 * Same-id pairs fall back so Carro 1 and Carro 2 stay distinct.
 */
export function parseComparisonState(
  search: string | URLSearchParams = '',
): ComparisonUrlState {
  const defaults = getDefaultComparisonState()
  const params =
    typeof search === 'string' ? new URLSearchParams(search) : search

  let car1Id = params.get('c1')
  let car2Id = params.get('c2')

  if (!isCarId(car1Id) || !isCarId(car2Id) || car1Id === car2Id) {
    car1Id = defaults.car1Id
    car2Id = defaults.car2Id
  }

  return {
    car1Id,
    car2Id,
    view: parseView(params.get('view')),
    mode: parseMode(params.get('mode')),
  }
}

/** Parse multi-car lineup state from `cars`, `lview`, and `llayout`. */
export function parseLineupState(
  search: string | URLSearchParams = '',
): LineupUrlState {
  const defaults = getDefaultLineupState()
  const params =
    typeof search === 'string' ? new URLSearchParams(search) : search

  return {
    carIds: parseLineupCarIds(params.get('cars'), defaults.carIds),
    view: parseView(params.get('lview')),
    layout: parseLineupLayout(params.get('llayout')),
  }
}

/**
 * Clamp a positive integer mm value into inclusive bounds.
 * Returns `fallback` when the raw value is missing, non-numeric, or out of range.
 */
export function parseBoundedMm(
  raw: string | null,
  bounds: { readonly min: number; readonly max: number },
  fallback: number,
): number {
  if (raw === null || raw.trim() === '') return fallback
  const value = Number(raw)
  if (!Number.isFinite(value) || !Number.isInteger(value)) return fallback
  if (value < bounds.min || value > bounds.max) return fallback
  return value
}

/**
 * Parse garage bay params (`gl`, `gw`, `gh`, `fold`) with bounds validation.
 * Invalid / out-of-range values fall back per-field to the default vaga padrão.
 * An explicit empty `gh=` (or `gh=0`) disables roof-height checking (`heightMm: null`).
 */
export function parseGarageState(
  search: string | URLSearchParams = '',
): GarageUrlState {
  const defaults = getDefaultGarageState()
  const params =
    typeof search === 'string' ? new URLSearchParams(search) : search

  const lengthMm = parseBoundedMm(
    params.get('gl'),
    GARAGE_URL_BOUNDS.lengthMm,
    defaults.lengthMm,
  )
  const widthMm = parseBoundedMm(
    params.get('gw'),
    GARAGE_URL_BOUNDS.widthMm,
    defaults.widthMm,
  )

  let heightMm: number | null = defaults.heightMm
  if (params.has('gh')) {
    const raw = params.get('gh')
    if (raw === null || raw.trim() === '' || raw.trim() === '0') {
      heightMm = null
    } else {
      heightMm = parseBoundedMm(raw, GARAGE_URL_BOUNDS.heightMm, defaults.heightMm!)
    }
  }

  const foldRaw = params.get('fold')
  const foldMirrors = foldRaw === '1' || foldRaw === 'true'

  return { lengthMm, widthMm, heightMm, foldMirrors }
}

/** Serialize garage bay state (`gl`, `gw`, `gh`, `fold`) without a leading `?`. */
export function serializeGarageState(state: GarageUrlState): string {
  const params = new URLSearchParams()
  params.set('gl', String(state.lengthMm))
  params.set('gw', String(state.widthMm))
  if (state.heightMm === null) {
    params.set('gh', '0')
  } else {
    params.set('gh', String(state.heightMm))
  }
  if (state.foldMirrors) {
    params.set('fold', '1')
  }
  return params.toString()
}

/**
 * Parse the full app URL state (tab + comparison + lineup + garage).
 * Existing `?c1=&c2=&view=&mode=` URLs keep working with tab=`comparar`.
 */
export function parseAppState(
  search: string | URLSearchParams = '',
): AppUrlState {
  const params =
    typeof search === 'string' ? new URLSearchParams(search) : search

  return {
    tab: parseTab(params.get('tab')),
    comparison: parseComparisonState(params),
    lineup: parseLineupState(params),
    garage: parseGarageState(params),
  }
}

/** Serialize comparison state to a query string (no leading `?`). */
export function serializeComparisonState(state: ComparisonUrlState): string {
  const params = new URLSearchParams()
  params.set('c1', state.car1Id)
  params.set('c2', state.car2Id)
  params.set('view', state.view)
  params.set('mode', state.mode)
  return params.toString()
}

/** Serialize lineup state (`cars`, `lview`, `llayout`) without a leading `?`. */
export function serializeLineupState(state: LineupUrlState): string {
  const params = new URLSearchParams()
  params.set('cars', state.carIds.join(','))
  params.set('lview', state.view)
  params.set('llayout', state.layout)
  return params.toString()
}

/**
 * Serialize app state for the URL.
 * - `comparar` (default): only comparison params — keeps 2-car URLs clean.
 * - `linha`: `tab=linha` + lineup params.
 * - `catalogo`: `tab=catalogo` + comparison params (browse without losing the pair).
 * - `garagem`: `tab=garagem` + comparison cars + garage bay params.
 */
export function serializeAppState(state: AppUrlState): string {
  const params = new URLSearchParams()

  if (state.tab === 'linha') {
    params.set('tab', 'linha')
    params.set('cars', state.lineup.carIds.join(','))
    params.set('lview', state.lineup.view)
    params.set('llayout', state.lineup.layout)
    return params.toString()
  }

  if (state.tab === 'catalogo') {
    params.set('tab', 'catalogo')
  }

  if (state.tab === 'garagem') {
    params.set('tab', 'garagem')
  }

  params.set('c1', state.comparison.car1Id)
  params.set('c2', state.comparison.car2Id)
  params.set('view', state.comparison.view)
  params.set('mode', state.comparison.mode)

  if (state.tab === 'garagem') {
    params.set('gl', String(state.garage.lengthMm))
    params.set('gw', String(state.garage.widthMm))
    params.set('gh', state.garage.heightMm === null ? '0' : String(state.garage.heightMm))
    if (state.garage.foldMirrors) {
      params.set('fold', '1')
    }
  }

  return params.toString()
}

/** Build a shareable absolute URL for the current comparison. */
export function buildShareableUrl(
  state: ComparisonUrlState,
  origin = typeof window !== 'undefined' ? window.location.origin : '',
  pathname = typeof window !== 'undefined' ? window.location.pathname : '/',
): string {
  const query = serializeComparisonState(state)
  const base = origin ? `${origin}${pathname}` : pathname
  return query ? `${base}?${query}` : base
}

/** Build a shareable absolute URL for a multi-car lineup (always includes `tab=linha`). */
export function buildLineupShareableUrl(
  state: LineupUrlState,
  origin = typeof window !== 'undefined' ? window.location.origin : '',
  pathname = typeof window !== 'undefined' ? window.location.pathname : '/',
): string {
  const query = serializeAppState({
    tab: 'linha',
    comparison: getDefaultComparisonState(),
    lineup: state,
    garage: getDefaultGarageState(),
  })
  const base = origin ? `${origin}${pathname}` : pathname
  return query ? `${base}?${query}` : base
}

/**
 * Build a shareable absolute URL for a garage bay simulation
 * (`tab=garagem` + car pair + `gl`/`gw`/`gh`/`fold`).
 */
export function buildGarageShareableUrl(
  garage: GarageUrlState,
  comparison: ComparisonUrlState = getDefaultComparisonState(),
  origin = typeof window !== 'undefined' ? window.location.origin : '',
  pathname = typeof window !== 'undefined' ? window.location.pathname : '/',
): string {
  const query = serializeAppState({
    tab: 'garagem',
    comparison,
    lineup: getDefaultLineupState(),
    garage,
  })
  const base = origin ? `${origin}${pathname}` : pathname
  return query ? `${base}?${query}` : base
}

function replaceHistorySearch(query: string): void {
  if (typeof window === 'undefined') return

  const next = `${window.location.pathname}${query ? `?${query}` : ''}${window.location.hash}`
  const current = `${window.location.pathname}${window.location.search}${window.location.hash}`

  if (next === current) return

  window.history.replaceState(window.history.state, '', next)
}

/**
 * Sync `window.location.search` via `history.replaceState` without a navigation.
 * No-ops when `window` is unavailable (SSR / tests without jsdom location).
 */
export function syncComparisonUrl(state: ComparisonUrlState): void {
  replaceHistorySearch(serializeComparisonState(state))
}

/** Sync the full app URL (tab + comparison or lineup) via `replaceState`. */
export function syncAppUrl(state: AppUrlState): void {
  replaceHistorySearch(serializeAppState(state))
}

/** Map URL layout param ↔ MultiCarLineup layout ids. */
export function lineupLayoutFromParam(
  layout: LineupLayoutParam,
): 'side-by-side' | 'stacked-rear' {
  return layout === 'stacked' ? 'stacked-rear' : 'side-by-side'
}

export function lineupLayoutToParam(
  layout: 'side-by-side' | 'stacked-rear',
): LineupLayoutParam {
  return layout === 'stacked-rear' ? 'stacked' : 'row'
}

/** Map App tab ↔ internal AppMode-style ids used by the shell. */
export function appTabToMode(tab: AppTab): 'compare' | 'lineup' | 'explore' {
  if (tab === 'linha') return 'lineup'
  if (tab === 'catalogo') return 'explore'
  // `garagem` deep-links into the compare shell (garage checker section).
  return 'compare'
}

export function appModeToTab(mode: 'compare' | 'lineup' | 'explore'): AppTab {
  if (mode === 'lineup') return 'linha'
  if (mode === 'explore') return 'catalogo'
  return 'comparar'
}

/** Pick two distinct random cars from the catalog. */
export function pickRandomCarPair(
  catalog: readonly { id: string }[] = cars,
): [string, string] {
  if (catalog.length < 2) {
    return defaultPresetIds()
  }

  const firstIndex = Math.floor(Math.random() * catalog.length)
  let secondIndex = Math.floor(Math.random() * (catalog.length - 1))
  if (secondIndex >= firstIndex) secondIndex += 1

  return [catalog[firstIndex].id, catalog[secondIndex].id]
}
