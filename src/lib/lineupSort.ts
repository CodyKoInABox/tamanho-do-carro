import type { CarModel } from '../types/car'

/** Dimension metric used to reorder a multi-car lineup. */
export type LineupSortMetric =
  | 'lengthMm'
  | 'widthMm'
  | 'heightMm'
  | 'trunkLiters'
  | 'groundClearanceMm'

export type LineupSortDirection = 'asc' | 'desc'

export interface LineupSortOption {
  id: LineupSortMetric
  /** Portuguese pill label. */
  label: string
}

/** Compact Portuguese labels for the lineup “Ordenar:” pill bar. */
export const LINEUP_SORT_OPTIONS: readonly LineupSortOption[] = [
  { id: 'lengthMm', label: 'Comprimento' },
  { id: 'widthMm', label: 'Largura' },
  { id: 'heightMm', label: 'Altura' },
  { id: 'trunkLiters', label: 'Porta-malas' },
  { id: 'groundClearanceMm', label: 'Vão livre' },
] as const

function metricValue(
  car: CarModel,
  metric: LineupSortMetric,
): number | undefined {
  return car.dimensions[metric]
}

function compareTieBreak(a: CarModel, b: CarModel): number {
  return (
    a.brand.localeCompare(b.brand, 'pt-BR') ||
    a.model.localeCompare(b.model, 'pt-BR') ||
    a.id.localeCompare(b.id, 'pt-BR')
  )
}

/**
 * Return a new array sorted by `metric` without mutating `cars`.
 * Cars with a missing optional metric (`undefined`) are placed last
 * regardless of direction. Equal values break ties by brand → model → id.
 */
export function sortLineupCars(
  cars: readonly CarModel[],
  metric: LineupSortMetric,
  direction: LineupSortDirection,
): CarModel[] {
  const indexed = cars.map((car, index) => ({ car, index }))

  indexed.sort((a, b) => {
    const aValue = metricValue(a.car, metric)
    const bValue = metricValue(b.car, metric)
    const aMissing = aValue === undefined
    const bMissing = bValue === undefined

    if (aMissing && bMissing) {
      const tie = compareTieBreak(a.car, b.car)
      return tie !== 0 ? tie : a.index - b.index
    }
    if (aMissing) return 1
    if (bMissing) return -1

    const delta = direction === 'asc' ? aValue - bValue : bValue - aValue
    if (delta !== 0) return delta

    const tie = compareTieBreak(a.car, b.car)
    return tie !== 0 ? tie : a.index - b.index
  })

  return indexed.map((entry) => entry.car)
}
