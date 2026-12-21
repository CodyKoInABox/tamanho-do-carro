import type { CarModel } from '../types/car'
import {
  checkGarageFit,
  classifyGarageFit,
  type GarageFitStatus,
  type ParkingSpot,
} from './garageFit'
import { findSimilarCars } from './similarity'

/** Quick-fit parking bay used by the detail-modal Raio-X card. */
export interface SnapshotGarageSpot {
  id: 'vaga-compacta' | 'vaga-padrao-br' | 'garagem-ampla'
  /** Short Portuguese label shown in the UI. */
  label: string
  /** Dimension hint shown beside the label (e.g. `4,30 × 2,00 m`). */
  sizeLabel: string
  lengthMm: number
  widthMm: number
}

/**
 * Practical Brazilian garage / parking presets for the quick verdict strip.
 * Sizes are intentionally slightly tighter than the longer garage simulator
 * presets so the detail modal answers “cabe na vaga do prédio?” fast.
 */
export const SNAPSHOT_GARAGE_SPOTS: readonly SnapshotGarageSpot[] = [
  {
    id: 'vaga-compacta',
    label: 'Vaga compacta',
    sizeLabel: '4,30 × 2,00 m',
    lengthMm: 4300,
    widthMm: 2000,
  },
  {
    id: 'vaga-padrao-br',
    label: 'Vaga padrão BR',
    sizeLabel: '4,80 × 2,20 m',
    lengthMm: 4800,
    widthMm: 2200,
  },
  {
    id: 'garagem-ampla',
    label: 'Garagem ampla',
    sizeLabel: '5,40 × 2,50 m',
    lengthMm: 5400,
    widthMm: 2500,
  },
] as const

/** Portuguese badge copy for garage fit status. */
export const SNAPSHOT_FIT_LABELS: Record<GarageFitStatus, string> = {
  folga: 'Cabe com folga',
  apertado: 'Apertado',
  'nao-cabe': 'Não cabe',
}

export interface GarageFitBadge {
  spot: SnapshotGarageSpot
  status: GarageFitStatus
  label: string
  lengthClearanceMm: number
  widthClearanceMm: number
  widthClearancePerSideMm: number
}

export type SnapshotRankMetric =
  | 'lengthMm'
  | 'widthMm'
  | 'trunkLiters'
  | 'groundClearanceMm'

export interface CatalogRank {
  metric: SnapshotRankMetric
  /** Portuguese label for the rank row. */
  label: string
  /**
   * 1-indexed position among the catalog (larger value = better / rank 1).
   * `null` when the car (or metric) has no usable value.
   */
  rank: number | null
  /** Always `catalog.length` — denominator for “Nº X de Y”. */
  outOf: number
  /** Raw metric value used for ranking, when available. */
  value: number | null
}

export interface CarSnapshot {
  garageBadges: GarageFitBadge[]
  ranks: CatalogRank[]
  /** Closest dimensionally similar catalog car, or `null` when alone. */
  closestRival: CarModel | null
}

const RANK_DEFS: readonly {
  metric: SnapshotRankMetric
  label: string
  optional: boolean
  getValue: (car: CarModel) => number | undefined
}[] = [
  {
    metric: 'lengthMm',
    label: 'Comprimento',
    optional: false,
    getValue: (car) => car.dimensions.lengthMm,
  },
  {
    metric: 'widthMm',
    label: 'Largura',
    optional: false,
    getValue: (car) => car.dimensions.widthMm,
  },
  {
    metric: 'trunkLiters',
    label: 'Porta-malas',
    optional: true,
    getValue: (car) => car.dimensions.trunkLiters,
  },
  {
    metric: 'groundClearanceMm',
    label: 'Vão livre',
    optional: true,
    getValue: (car) => car.dimensions.groundClearanceMm,
  },
]

function isPositiveNumber(value: number | undefined): value is number {
  return value !== undefined && Number.isFinite(value) && value > 0
}

function compareTieBreak(a: CarModel, b: CarModel): number {
  return (
    a.brand.localeCompare(b.brand, 'pt-BR') ||
    a.model.localeCompare(b.model, 'pt-BR') ||
    a.generation.localeCompare(b.generation, 'pt-BR') ||
    a.id.localeCompare(b.id, 'pt-BR')
  )
}

function toParkingSpot(spot: SnapshotGarageSpot): ParkingSpot {
  return {
    lengthMm: spot.lengthMm,
    widthMm: spot.widthMm,
  }
}

/**
 * Classify a car against one snapshot garage bay.
 * Uses body width (mirrors folded) — the practical “cabe na vaga?” check.
 */
export function evaluateGarageBadge(
  car: CarModel,
  spot: SnapshotGarageSpot,
): GarageFitBadge {
  const fit = checkGarageFit(car, toParkingSpot(spot), { useMirrors: false })
  const status = classifyGarageFit(fit)
  return {
    spot,
    status,
    label: SNAPSHOT_FIT_LABELS[status],
    lengthClearanceMm: fit.lengthClearanceMm,
    widthClearanceMm: fit.widthClearanceMm,
    widthClearancePerSideMm: fit.widthClearancePerSideMm,
  }
}

/** Build the three quick garage-fit badges for a car. */
export function buildGarageFitBadges(car: CarModel): GarageFitBadge[] {
  return SNAPSHOT_GARAGE_SPOTS.map((spot) => evaluateGarageBadge(car, spot))
}

/**
 * 1-indexed catalog rank for a single metric (larger value → better / rank 1).
 * Optional metrics return `rank: null` when the car has no usable value.
 * `outOf` is always the full catalog length.
 */
export function rankInCatalog(
  car: CarModel,
  catalog: readonly CarModel[],
  metric: SnapshotRankMetric,
): CatalogRank {
  const def = RANK_DEFS.find((entry) => entry.metric === metric)
  if (!def) {
    throw new Error(`Unknown snapshot rank metric: ${metric}`)
  }

  const outOf = catalog.length
  const carValue = def.getValue(car)

  if (def.optional && !isPositiveNumber(carValue)) {
    return {
      metric,
      label: def.label,
      rank: null,
      outOf,
      value: null,
    }
  }

  if (!isPositiveNumber(carValue)) {
    return {
      metric,
      label: def.label,
      rank: null,
      outOf,
      value: carValue ?? null,
    }
  }

  const eligible = catalog
    .map((entry) => ({ car: entry, value: def.getValue(entry) }))
    .filter(
      (entry): entry is { car: CarModel; value: number } =>
        isPositiveNumber(entry.value),
    )

  eligible.sort((a, b) => {
    const delta = b.value - a.value
    if (delta !== 0) return delta
    return compareTieBreak(a.car, b.car)
  })

  const index = eligible.findIndex((entry) => entry.car.id === car.id)
  return {
    metric,
    label: def.label,
    rank: index >= 0 ? index + 1 : null,
    outOf,
    value: carValue,
  }
}

/** Rank rows for comprimento / largura / porta-malas / vão livre. */
export function buildCatalogRanks(
  car: CarModel,
  catalog: readonly CarModel[],
): CatalogRank[] {
  return RANK_DEFS.map((def) => rankInCatalog(car, catalog, def.metric))
}

/**
 * Closest dimensionally similar rival in the catalog (excludes `car` itself).
 * Returns `null` when the catalog has no other models.
 */
export function findClosestRival(
  car: CarModel,
  catalog: readonly CarModel[],
): CarModel | null {
  const [match] = findSimilarCars(car, catalog, { limit: 1 })
  return match?.car ?? null
}

/**
 * Quick garage verdicts + catalog position + closest rival for a detail sheet.
 */
export function buildCarSnapshot(
  car: CarModel,
  catalog: readonly CarModel[],
): CarSnapshot {
  return {
    garageBadges: buildGarageFitBadges(car),
    ranks: buildCatalogRanks(car, catalog),
    closestRival: findClosestRival(car, catalog),
  }
}
