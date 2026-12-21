import { cars, getCarById } from '../data/cars'
import { comparisonPresets } from '../data/presets'
import type { CarView } from './carGraphic'

/** Matches `ComparisonMode` in ComparisonCanvas (kept here to avoid lib→UI imports). */
export type ComparisonMode = 'overlay' | 'side-by-side'

export type { CarView }

export interface ComparisonUrlState {
  car1Id: string
  car2Id: string
  view: CarView
  mode: ComparisonMode
}

const VIEWS: readonly CarView[] = ['side', 'front', 'rear']
const MODES: readonly ComparisonMode[] = ['overlay', 'side-by-side']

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

function isCarId(id: string | null): id is string {
  return Boolean(id && getCarById(id))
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

/** Serialize comparison state to a query string (no leading `?`). */
export function serializeComparisonState(state: ComparisonUrlState): string {
  const params = new URLSearchParams()
  params.set('c1', state.car1Id)
  params.set('c2', state.car2Id)
  params.set('view', state.view)
  params.set('mode', state.mode)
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

/**
 * Sync `window.location.search` via `history.replaceState` without a navigation.
 * No-ops when `window` is unavailable (SSR / tests without jsdom location).
 */
export function syncComparisonUrl(state: ComparisonUrlState): void {
  if (typeof window === 'undefined') return

  const query = serializeComparisonState(state)
  const next = `${window.location.pathname}${query ? `?${query}` : ''}${window.location.hash}`
  const current = `${window.location.pathname}${window.location.search}${window.location.hash}`

  if (next === current) return

  window.history.replaceState(window.history.state, '', next)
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
