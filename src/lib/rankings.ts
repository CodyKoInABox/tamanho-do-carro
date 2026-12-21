import type { BodyType, CarModel } from '../types/car'
import { formatLinearMm, formatOptionalNumber } from './format'

/**
 * Ranking-facing car shape. Full catalog `CarModel` values satisfy this.
 */
export type CarSpec = Pick<
  CarModel,
  | 'id'
  | 'brand'
  | 'model'
  | 'generation'
  | 'yearStart'
  | 'yearEnd'
  | 'bodyType'
  | 'dimensions'
>

/** Body category used by ranking filters (`BodyType` alias). */
export type CarCategory = BodyType

export type RankingMetric =
  | 'trunk'
  | 'compact'
  | 'longest'
  | 'clearance'
  | 'widest'
  | 'tallest'

export type RankingDirection = 'asc' | 'desc'

export interface RankingMetricDef {
  id: RankingMetric
  /** Full Portuguese label for pills / headings. */
  label: string
  /** Short pill label when space is tight. */
  shortLabel: string
  /** One-line helper for Brazilian market context. */
  description: string
  direction: RankingDirection
  getValue: (car: CarSpec) => number | undefined
  formatValue: (value: number) => string
}

export interface RankingEntry {
  rank: number
  car: CarSpec
  value: number
  formattedValue: string
  /** Relative bar fill 0–100 (leader = 100). */
  barPercent: number
}

export interface ComputeRankingOptions {
  category?: CarCategory | 'all'
  /** Max rows to return (default 8). */
  limit?: number
}

function isPositiveNumber(value: number | undefined): value is number {
  return value !== undefined && Number.isFinite(value) && value > 0
}

function compareTieBreak(a: CarSpec, b: CarSpec): number {
  return (
    a.brand.localeCompare(b.brand, 'pt-BR') ||
    a.model.localeCompare(b.model, 'pt-BR') ||
    a.generation.localeCompare(b.generation, 'pt-BR')
  )
}

export const RANKING_METRICS: readonly RankingMetricDef[] = [
  {
    id: 'trunk',
    label: 'Maior porta-malas / caçamba',
    shortLabel: 'Porta-malas',
    description: 'Quem leva mais mala e compra no atacado.',
    direction: 'desc',
    getValue: (car) => car.dimensions.trunkLiters,
    formatValue: (value) => formatOptionalNumber(value, 'L'),
  },
  {
    id: 'compact',
    label: 'Mais compacto',
    shortLabel: 'Compacto',
    description: 'Menor comprimento — ideal para vaga apertada.',
    direction: 'asc',
    getValue: (car) => car.dimensions.lengthMm,
    formatValue: (value) => formatLinearMm(value, 'mm'),
  },
  {
    id: 'longest',
    label: 'Mais comprido',
    shortLabel: 'Comprido',
    description: 'Os maiores comprimentos do catálogo BR.',
    direction: 'desc',
    getValue: (car) => car.dimensions.lengthMm,
    formatValue: (value) => formatLinearMm(value, 'mm'),
  },
  {
    id: 'clearance',
    label: 'Maior vão livre',
    shortLabel: 'Vão livre',
    description: 'Mais altura do solo para lombadas brasileiras.',
    direction: 'desc',
    getValue: (car) => car.dimensions.groundClearanceMm,
    formatValue: (value) => formatLinearMm(value, 'mm'),
  },
  {
    id: 'widest',
    label: 'Mais largo',
    shortLabel: 'Largo',
    description: 'Maior largura (sem espelhos).',
    direction: 'desc',
    getValue: (car) => car.dimensions.widthMm,
    formatValue: (value) => formatLinearMm(value, 'mm'),
  },
  {
    id: 'tallest',
    label: 'Mais alto',
    shortLabel: 'Alto',
    description: 'Maior altura total.',
    direction: 'desc',
    getValue: (car) => car.dimensions.heightMm,
    formatValue: (value) => formatLinearMm(value, 'mm'),
  },
] as const

const METRIC_BY_ID: Record<RankingMetric, RankingMetricDef> = Object.fromEntries(
  RANKING_METRICS.map((metric) => [metric.id, metric]),
) as Record<RankingMetric, RankingMetricDef>

/** Look up a ranking metric definition by id. */
export function getRankingMetric(metric: RankingMetric): RankingMetricDef {
  return METRIC_BY_ID[metric]
}

/**
 * Rank cars by a dimension metric for Brazilian catalog discovery.
 * Filters out missing/non-positive values, optional body category, then
 * sorts with a deterministic brand/model/generation tie-breaker.
 */
export function computeRanking(
  cars: readonly CarSpec[],
  metric: RankingMetric,
  options: ComputeRankingOptions = {},
): RankingEntry[] {
  const def = getRankingMetric(metric)
  const limit = options.limit ?? 8
  const category = options.category ?? 'all'

  const eligible: { car: CarSpec; value: number }[] = []

  for (const car of cars) {
    if (category !== 'all' && car.bodyType !== category) continue
    const value = def.getValue(car)
    if (!isPositiveNumber(value)) continue
    eligible.push({ car, value })
  }

  eligible.sort((a, b) => {
    const delta =
      def.direction === 'asc' ? a.value - b.value : b.value - a.value
    if (delta !== 0) return delta
    return compareTieBreak(a.car, b.car)
  })

  const sliced = eligible.slice(0, Math.max(0, limit))
  if (sliced.length === 0) return []

  const leaderValue = sliced[0].value

  return sliced.map((item, index) => {
    let barPercent = 0
    if (leaderValue > 0 && item.value > 0) {
      const raw =
        def.direction === 'desc'
          ? (item.value / leaderValue) * 100
          : (leaderValue / item.value) * 100
      barPercent = Math.max(0, Math.min(100, Math.round(raw)))
    }

    return {
      rank: index + 1,
      car: item.car,
      value: item.value,
      formattedValue: def.formatValue(item.value),
      barPercent,
    }
  })
}

/** Category pills shown in the Rankings UI (subset of body types). */
export const RANKING_CATEGORY_OPTIONS: readonly {
  id: CarCategory | 'all'
  label: string
}[] = [
  { id: 'all', label: 'Todos' },
  { id: 'hatch', label: 'Hatch' },
  { id: 'sedan', label: 'Sedã' },
  { id: 'suv', label: 'SUV' },
  { id: 'pickup', label: 'Picape' },
  { id: 'minivan', label: 'Minivan/Van' },
] as const
