import { History, Star, Trash2, X } from 'lucide-react'
import { getCarById } from '../data/cars'
import type { RecentComparison } from '../lib/garageStorage'
import type { CarModel } from '../types/car'

export interface MinhaGaragemProps {
  savedCarIds: string[]
  recentComparisons: RecentComparison[]
  onUseAsCar1: (carId: string) => void
  onUseAsCar2: (carId: string) => void
  onRemoveSaved: (carId: string) => void
  onRestoreComparison: (pair: RecentComparison) => void
  onClearRecent: () => void
  /** Resolve ids including custom cars (defaults to built-in catalog). */
  resolveCar?: (id: string) => CarModel | undefined
  className?: string
}

function carLabel(car: CarModel): string {
  return `${car.brand} ${car.model}`
}

/**
 * Compact collapsible strip for saved favorites and recent comparison history.
 */
export function MinhaGaragem({
  savedCarIds,
  recentComparisons,
  onUseAsCar1,
  onUseAsCar2,
  onRemoveSaved,
  onRestoreComparison,
  onClearRecent,
  resolveCar = getCarById,
  className,
}: MinhaGaragemProps) {
  const savedCars = savedCarIds
    .map((id) => resolveCar(id))
    .filter((car): car is CarModel => Boolean(car))

  const recentPairs = recentComparisons
    .map((pair) => {
      const car1 = resolveCar(pair.car1Id)
      const car2 = resolveCar(pair.car2Id)
      if (!car1 || !car2) return null
      return { pair, car1, car2 }
    })
    .filter(
      (
        entry,
      ): entry is {
        pair: RecentComparison
        car1: CarModel
        car2: CarModel
      } => entry !== null,
    )

  const badgeCount = savedCars.length
  const isEmpty = savedCars.length === 0 && recentPairs.length === 0

  return (
    <details
      className={
        className ??
        'group rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)]'
      }
      data-testid="minha-garagem"
    >
      <summary
        className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 marker:content-none [&::-webkit-details-marker]:hidden"
        data-testid="minha-garagem-toggle"
      >
        <span className="flex min-w-0 items-center gap-2.5">
          <span
            className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-[var(--color-accent-soft)] text-[var(--color-accent)]"
            aria-hidden="true"
          >
            <Star className="size-4" strokeWidth={2.25} fill="currentColor" />
          </span>
          <span className="min-w-0">
            <span className="block font-display text-sm font-bold tracking-tight text-[var(--color-ink)]">
              Minha Garagem
            </span>
            <span className="block text-xs text-[var(--color-muted)]">
              Favoritos e comparações recentes
            </span>
          </span>
        </span>

        <span className="flex shrink-0 items-center gap-2">
          {badgeCount > 0 ? (
            <span
              className="inline-flex min-w-6 items-center justify-center rounded-full bg-[var(--color-accent)] px-1.5 py-0.5 text-xs font-bold text-[var(--color-on-accent)] tabular-nums"
              data-testid="minha-garagem-badge"
              aria-label={`${badgeCount} carros salvos`}
            >
              {badgeCount}
            </span>
          ) : null}
          <span
            className="text-xs font-semibold text-[var(--color-muted)] group-open:hidden"
            aria-hidden="true"
          >
            Abrir
          </span>
          <span
            className="hidden text-xs font-semibold text-[var(--color-muted)] group-open:inline"
            aria-hidden="true"
          >
            Fechar
          </span>
        </span>
      </summary>

      <div className="border-t border-[var(--color-border)] px-4 py-4">
        {isEmpty ? (
          <p
            className="text-sm text-[var(--color-muted)]"
            data-testid="minha-garagem-empty"
          >
            Salve seu carro atual ou favoritos para comparar rápido
          </p>
        ) : (
          <div className="flex flex-col gap-5">
            <section aria-labelledby="garagem-salvos-titulo">
              <h3
                id="garagem-salvos-titulo"
                className="mb-2 flex items-center gap-1.5 text-xs font-semibold tracking-wide text-[var(--color-muted)] uppercase"
              >
                <Star className="size-3.5" aria-hidden="true" strokeWidth={2.25} />
                Salvos
              </h3>
              {savedCars.length === 0 ? (
                <p className="text-sm text-[var(--color-muted)]">
                  Nenhum carro salvo ainda.
                </p>
              ) : (
                <ul
                  className="flex flex-col gap-2"
                  data-testid="minha-garagem-saved-list"
                >
                  {savedCars.map((car) => (
                    <li
                      key={car.id}
                      className="flex flex-col gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between"
                      data-testid={`garagem-saved-${car.id}`}
                    >
                      <span className="min-w-0">
                        <span className="block truncate font-display text-sm font-semibold text-[var(--color-ink)]">
                          {carLabel(car)}
                        </span>
                      </span>
                      <span className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onUseAsCar1(car.id)}
                          className="rounded-lg bg-[var(--color-accent)] px-2.5 py-1.5 text-xs font-semibold text-[var(--color-on-accent)] transition hover:opacity-90"
                          data-testid={`garagem-use-car1-${car.id}`}
                        >
                          Carro 1
                        </button>
                        <button
                          type="button"
                          onClick={() => onUseAsCar2(car.id)}
                          className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1.5 text-xs font-semibold text-[var(--color-ink)] transition hover:border-[var(--color-accent)]"
                          data-testid={`garagem-use-car2-${car.id}`}
                        >
                          Carro 2
                        </button>
                        <button
                          type="button"
                          onClick={() => onRemoveSaved(car.id)}
                          className="inline-flex size-8 items-center justify-center rounded-lg text-[var(--color-muted)] transition hover:bg-[color-mix(in_oklab,#c2410c_12%,transparent)] hover:text-[#c2410c]"
                          aria-label={`Remover ${carLabel(car)} da garagem`}
                          data-testid={`garagem-remove-${car.id}`}
                        >
                          <X className="size-3.5" aria-hidden="true" />
                        </button>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section aria-labelledby="garagem-recentes-titulo">
              <div className="mb-2 flex items-center justify-between gap-2">
                <h3
                  id="garagem-recentes-titulo"
                  className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-[var(--color-muted)] uppercase"
                >
                  <History
                    className="size-3.5"
                    aria-hidden="true"
                    strokeWidth={2.25}
                  />
                  Recentes
                </h3>
                {recentPairs.length > 0 ? (
                  <button
                    type="button"
                    onClick={onClearRecent}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--color-muted)] transition hover:text-[#c2410c]"
                    data-testid="garagem-clear-recent"
                  >
                    <Trash2 className="size-3" aria-hidden="true" />
                    Limpar histórico
                  </button>
                ) : null}
              </div>

              {recentPairs.length === 0 ? (
                <p className="text-sm text-[var(--color-muted)]">
                  Nenhuma comparação recente.
                </p>
              ) : (
                <ul
                  className="flex flex-col gap-2"
                  data-testid="minha-garagem-recent-list"
                >
                  {recentPairs.map(({ pair, car1, car2 }) => (
                    <li key={`${pair.car1Id}|${pair.car2Id}`}>
                      <button
                        type="button"
                        onClick={() => onRestoreComparison(pair)}
                        className="flex w-full items-center justify-between gap-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-2.5 text-left transition hover:border-[var(--color-accent)]"
                        data-testid={`garagem-recent-${pair.car1Id}-${pair.car2Id}`}
                      >
                        <span className="min-w-0 truncate text-sm font-medium text-[var(--color-ink)]">
                          <span className="font-semibold">{carLabel(car1)}</span>
                          <span className="text-[var(--color-muted)]"> vs </span>
                          <span className="font-semibold">{carLabel(car2)}</span>
                        </span>
                        <span className="shrink-0 text-xs font-semibold text-[var(--color-accent)]">
                          Restaurar
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        )}
      </div>
    </details>
  )
}
