import { ChevronDown, Trophy } from 'lucide-react'
import { useMemo, useState } from 'react'
import { cars as defaultCars } from '../data/cars'
import { pickDefaultFleetPairIds } from '../lib/fleetPercentiles'
import { formatYearRange } from '../lib/labels'
import {
  computeRanking,
  getRankingMetric,
  RANKING_CATEGORY_OPTIONS,
  RANKING_METRICS,
  type CarCategory,
  type RankingMetric,
} from '../lib/rankings'
import type { CarModel } from '../types/car'
import { FleetPercentileCard } from './FleetPercentileCard'
import { SizeQuizCard } from './SizeQuizCard'

export interface DimensionRankingsProps {
  onUseAsCar1: (carId: string) => void
  onUseAsCar2: (carId: string) => void
  /** Prefer a single callback that opens Comparar with both slots. */
  onComparePair?: (car1Id: string, car2Id: string) => void
  /** Catalog to rank (defaults to built-in cars). */
  catalog?: readonly CarModel[]
  /** Optional Carro A for the fleet percentile card. */
  car1?: CarModel
  /** Optional Carro B for the fleet percentile card. */
  car2?: CarModel
  /** Start expanded (default true). */
  defaultOpen?: boolean
  className?: string
}

const TOP_LIMIT = 8

function resolveFleetCarId(
  preferred: string | null | undefined,
  catalogById: ReadonlyMap<string, CarModel>,
  fallback: string | null,
): string | null {
  if (preferred && catalogById.has(preferred)) return preferred
  if (fallback && catalogById.has(fallback)) return fallback
  return null
}

function rankBadgeClass(rank: number): string {
  if (rank === 1) {
    return 'bg-[var(--color-accent)] text-[var(--color-on-accent)]'
  }
  if (rank === 2) {
    return 'bg-[color-mix(in_oklab,var(--color-accent)_55%,var(--color-border))] text-[var(--color-ink)]'
  }
  if (rank === 3) {
    return 'bg-[color-mix(in_oklab,var(--color-accent)_30%,var(--color-border))] text-[var(--color-ink)]'
  }
  return 'bg-[var(--color-bg)] text-[var(--color-muted)] border border-[var(--color-border)]'
}

/**
 * Interactive “Rankings do Brasil” leaderboard for catalog extremes —
 * biggest trunk, most compact, highest clearance, longest, widest, tallest.
 */
export function DimensionRankings({
  onUseAsCar1,
  onUseAsCar2,
  onComparePair,
  catalog = defaultCars,
  car1,
  car2,
  defaultOpen = true,
  className,
}: DimensionRankingsProps) {
  const [open, setOpen] = useState(defaultOpen)
  const [metric, setMetric] = useState<RankingMetric>('trunk')
  const [category, setCategory] = useState<CarCategory | 'all'>('all')

  const catalogById = useMemo(() => {
    const map = new Map<string, CarModel>()
    for (const entry of catalog) map.set(entry.id, entry)
    return map
  }, [catalog])

  const defaultPairIds = useMemo(
    () => pickDefaultFleetPairIds(catalog),
    [catalog],
  )

  const [localFleetCar1Id, setLocalFleetCar1Id] = useState<string | null>(null)
  const [localFleetCar2Id, setLocalFleetCar2Id] = useState<string | null>(null)

  const fleetCar1Id = resolveFleetCarId(
    car1?.id ?? localFleetCar1Id,
    catalogById,
    defaultPairIds?.[0] ?? null,
  )
  const fleetCar2Id = resolveFleetCarId(
    car2?.id ?? localFleetCar2Id,
    catalogById,
    defaultPairIds?.[1] ?? null,
  )

  const fleetCar1 = fleetCar1Id ? catalogById.get(fleetCar1Id) : undefined
  const fleetCar2 = fleetCar2Id ? catalogById.get(fleetCar2Id) : undefined

  const metricDef = getRankingMetric(metric)

  const rankings = useMemo(
    () =>
      computeRanking(catalog, metric, {
        category,
        limit: TOP_LIMIT,
      }),
    [catalog, metric, category],
  )

  const leaderId = rankings[0]?.car.id

  function compareWithLeader(carId: string) {
    if (!leaderId || leaderId === carId) return
    if (onComparePair) {
      onComparePair(leaderId, carId)
      return
    }
    onUseAsCar1(leaderId)
    onUseAsCar2(carId)
  }

  const rootClass = [
    'rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)]',
    className,
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <section
      className={rootClass}
      data-testid="dimension-rankings"
      aria-labelledby="rankings-titulo"
    >
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-3 px-4 py-4 text-left sm:px-5"
        data-testid="dimension-rankings-toggle"
      >
        <span className="inline-flex min-w-0 items-start gap-3">
          <Trophy
            className="mt-0.5 size-5 shrink-0 text-[var(--color-accent)]"
            aria-hidden="true"
          />
          <span className="min-w-0">
            <h2
              id="rankings-titulo"
              className="font-display text-xl font-bold tracking-tight text-[var(--color-ink)] sm:text-2xl"
            >
              Rankings do Brasil
            </h2>
            <span className="mt-1 block text-sm text-[var(--color-muted)]">
              Extremos do mercado em 1 clique — porta-malas, vaga apertada,
              lombadas e mais.
            </span>
          </span>
        </span>
        <ChevronDown
          className={`size-5 shrink-0 text-[var(--color-muted)] transition ${
            open ? 'rotate-180' : ''
          }`}
          aria-hidden="true"
        />
      </button>

      {open ? (
        <div
          className="flex flex-col gap-4 border-t border-[var(--color-border)] px-4 py-4 sm:px-5"
          data-testid="dimension-rankings-panel"
        >
          {fleetCar1 && fleetCar2 ? (
            <FleetPercentileCard
              car1={fleetCar1}
              car2={fleetCar2}
              cars={catalog}
              onChangeCar1={
                car1 && car2 ? undefined : setLocalFleetCar1Id
              }
              onChangeCar2={
                car1 && car2 ? undefined : setLocalFleetCar2Id
              }
            />
          ) : null}

          <SizeQuizCard catalog={catalog} onSelectPair={onComparePair} />

          <div className="flex flex-col gap-3">
            <fieldset data-testid="rankings-metric-pills">
              <legend className="mb-2 text-xs font-semibold tracking-wide text-[var(--color-muted)] uppercase">
                Métrica
              </legend>
              <div
                className="flex flex-wrap gap-2"
                role="group"
                aria-label="Métricas do ranking"
              >
                {RANKING_METRICS.map((option) => {
                  const active = metric === option.id
                  return (
                    <button
                      key={option.id}
                      type="button"
                      aria-pressed={active}
                      title={option.description}
                      onClick={() => setMetric(option.id)}
                      data-testid={`rankings-metric-${option.id}`}
                      className={
                        active
                          ? 'rounded-full bg-[var(--color-accent)] px-3 py-1.5 text-xs font-semibold text-[var(--color-on-accent)]'
                          : 'rounded-full border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-1.5 text-xs font-medium text-[var(--color-muted)] transition hover:border-[var(--color-accent)] hover:text-[var(--color-ink)]'
                      }
                    >
                      {option.shortLabel}
                    </button>
                  )
                })}
              </div>
            </fieldset>

            <fieldset data-testid="rankings-category-pills">
              <legend className="mb-2 text-xs font-semibold tracking-wide text-[var(--color-muted)] uppercase">
                Carroceria
              </legend>
              <div
                className="flex flex-wrap gap-2"
                role="group"
                aria-label="Filtro por carroceria"
              >
                {RANKING_CATEGORY_OPTIONS.map((option) => {
                  const active = category === option.id
                  return (
                    <button
                      key={option.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setCategory(option.id)}
                      data-testid={`rankings-category-${option.id}`}
                      className={
                        active
                          ? 'rounded-full bg-[var(--color-accent-soft)] px-3 py-1.5 text-xs font-semibold text-[var(--color-accent)]'
                          : 'rounded-full border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-1.5 text-xs font-medium text-[var(--color-muted)] transition hover:border-[var(--color-accent)] hover:text-[var(--color-ink)]'
                      }
                    >
                      {option.label}
                    </button>
                  )
                })}
              </div>
            </fieldset>
          </div>

          <div>
            <h3
              className="font-display text-base font-semibold text-[var(--color-ink)]"
              data-testid="rankings-active-label"
            >
              {metricDef.label}
            </h3>
            <p className="mt-0.5 text-sm text-[var(--color-muted)]">
              {metricDef.description} · Top {TOP_LIMIT}
            </p>
          </div>

          {rankings.length === 0 ? (
            <p
              className="rounded-xl border border-dashed border-[var(--color-border)] px-4 py-8 text-center text-sm text-[var(--color-muted)]"
              data-testid="rankings-empty"
            >
              Nenhum modelo com essa medida nesta carroceria.
            </p>
          ) : (
            <ol
              className="flex flex-col gap-2.5"
              data-testid="rankings-list"
              aria-label={`Top ${TOP_LIMIT} — ${metricDef.label}`}
            >
              {rankings.map((entry) => {
                const { car, rank, formattedValue, barPercent } = entry
                const isLeader = rank === 1
                return (
                  <li
                    key={car.id}
                    className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-3 sm:px-3.5"
                    data-testid={`rankings-row-${car.id}`}
                    data-rank={rank}
                  >
                    <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:gap-3">
                      <div className="flex min-w-0 flex-1 items-start gap-3">
                        <span
                          className={`inline-flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-bold tabular-nums ${rankBadgeClass(rank)}`}
                          data-testid={`rankings-badge-${car.id}`}
                          aria-label={`Posição ${rank}`}
                        >
                          #{rank}
                        </span>

                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                            <div className="min-w-0">
                              <p className="truncate font-display text-sm font-semibold text-[var(--color-ink)] sm:text-base">
                                {car.brand} {car.model}
                              </p>
                              <p className="text-xs text-[var(--color-muted)]">
                                {formatYearRange(car.yearStart, car.yearEnd)} ·{' '}
                                {car.generation}
                              </p>
                            </div>
                            <p
                              className="shrink-0 text-sm font-semibold tabular-nums text-[var(--color-ink)]"
                              data-testid={`rankings-value-${car.id}`}
                            >
                              {formattedValue}
                            </p>
                          </div>

                          <div
                            className="mt-2 h-2 overflow-hidden rounded-full bg-[color-mix(in_oklab,var(--color-border)_70%,transparent)]"
                            data-testid={`rankings-bar-track-${car.id}`}
                            aria-hidden="true"
                          >
                            <div
                              className="h-full rounded-full bg-[var(--color-accent)] transition-[width] duration-300 ease-out"
                              style={{ width: `${barPercent}%` }}
                              data-testid={`rankings-bar-${car.id}`}
                              data-bar-percent={barPercent}
                            />
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 sm:shrink-0 sm:justify-end">
                        <button
                          type="button"
                          onClick={() => onUseAsCar1(car.id)}
                          className="rounded-lg bg-[var(--color-accent)] px-2.5 py-1.5 text-xs font-semibold text-[var(--color-on-accent)] transition hover:opacity-90"
                          data-testid={`rankings-car1-${car.id}`}
                        >
                          Carro A
                        </button>
                        <button
                          type="button"
                          onClick={() => onUseAsCar2(car.id)}
                          className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1.5 text-xs font-semibold text-[var(--color-ink)] transition hover:border-[var(--color-accent)]"
                          data-testid={`rankings-car2-${car.id}`}
                        >
                          Carro B
                        </button>
                        {!isLeader ? (
                          <button
                            type="button"
                            onClick={() => compareWithLeader(car.id)}
                            className="rounded-lg border border-[var(--color-accent)] bg-[var(--color-accent-soft)] px-2.5 py-1.5 text-xs font-semibold text-[var(--color-accent)] transition hover:opacity-90"
                            data-testid={`rankings-compare-leader-${car.id}`}
                          >
                            Comparar com #1
                          </button>
                        ) : null}
                      </div>
                    </div>
                  </li>
                )
              })}
            </ol>
          )}
        </div>
      ) : null}
    </section>
  )
}
