import {
  curatedCollections,
  type ComparisonCollection,
} from '../data/collections'
import { mmToUnit } from '../lib/format'
import type { CarModel } from '../types/car'
import { GenerationEvolutionCard } from './GenerationEvolutionCard'

export interface CuratedCollectionsProps {
  catalogById: ReadonlyMap<string, CarModel>
  /** Open a featured pair in the Comparar tab. */
  onComparePair?: (car1Id: string, car2Id: string) => void
  /** Open a collection’s cars in the Linha tab (up to 4). */
  onOpenLineup?: (carIds: string[]) => void
  className?: string
}

function CollectionCard({
  collection,
  catalogById,
  onComparePair,
  onOpenLineup,
}: {
  collection: ComparisonCollection
  catalogById: ReadonlyMap<string, CarModel>
  onComparePair?: (car1Id: string, car2Id: string) => void
  onOpenLineup?: (carIds: string[]) => void
}) {
  const carsInCollection = collection.carIds
    .map((id) => catalogById.get(id))
    .filter((car): car is CarModel => Boolean(car))
  const lineupCount = carsInCollection.length
  const [featuredA, featuredB] = collection.featuredPair

  return (
    <article
      role="listitem"
      className="flex min-w-0 flex-col gap-3 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4"
      data-testid={`catalog-collection-${collection.id}`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="font-display text-base font-semibold leading-snug text-[var(--color-ink)]">
            {collection.title}
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-[var(--color-muted)]">
            {collection.subtitle}
          </p>
        </div>
        <span className="shrink-0 rounded-md bg-[var(--color-accent-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--color-accent)]">
          {collection.badge}
        </span>
      </div>

      <ul
        className="flex flex-wrap gap-1.5"
        aria-label={`Carros em ${collection.title}`}
      >
        {carsInCollection.map((car) => (
          <li
            key={car.id}
            className="inline-flex items-center gap-1 rounded-md border border-[var(--color-border)] bg-[var(--color-bg)] px-2 py-1 text-[11px] text-[var(--color-ink)]"
            data-testid={`catalog-collection-chip-${collection.id}-${car.id}`}
          >
            <span className="max-w-[9rem] truncate font-medium">
              {car.model}
            </span>
            <span className="tabular-nums text-[var(--color-muted)]">
              {mmToUnit(car.dimensions.lengthMm, 'm').toLocaleString('pt-BR', {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}{' '}
              m
            </span>
          </li>
        ))}
      </ul>

      <div className="mt-auto flex flex-wrap gap-2">
        <button
          type="button"
          disabled={!onComparePair}
          onClick={() => onComparePair?.(featuredA, featuredB)}
          className="inline-flex flex-1 items-center justify-center rounded-xl bg-[var(--color-accent)] px-3 py-2 text-xs font-semibold text-[var(--color-on-accent)] transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
          data-testid={`catalog-collection-compare-${collection.id}`}
        >
          Comparar destaque
        </button>
        {onOpenLineup ? (
          <button
            type="button"
            onClick={() =>
              onOpenLineup(carsInCollection.map((car) => car.id))
            }
            className="inline-flex flex-1 items-center justify-center rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-2 text-xs font-semibold text-[var(--color-ink)] transition hover:border-[var(--color-accent)] disabled:cursor-not-allowed disabled:opacity-50"
            data-testid={`catalog-collection-lineup-${collection.id}`}
          >
            Ver linha ({lineupCount})
          </button>
        ) : null}
      </div>
    </article>
  )
}

/**
 * Ready-made Brazilian comparison collections plus the interactive
 * “Evolução das Gerações” showcase.
 */
export function CuratedCollections({
  catalogById,
  onComparePair,
  onOpenLineup,
  className,
}: CuratedCollectionsProps) {
  const rootClass = ['flex flex-col gap-5', className].filter(Boolean).join(' ')

  return (
    <div className={rootClass} data-testid="catalog-collections">
      <div className="flex flex-col gap-3">
        <div>
          <h2 className="font-display text-xl font-bold tracking-tight text-[var(--color-ink)] sm:text-2xl">
            Coleções prontas para comparar
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-[var(--color-muted)]">
            Comparações prontas do mercado brasileiro — abra o destaque em um
            clique ou veja a linha completa em escala.
          </p>
        </div>

        <div
          className="grid auto-cols-[minmax(17.5rem,20rem)] grid-flow-col gap-3 overflow-x-auto pb-1 sm:auto-cols-[minmax(18rem,1fr)] sm:grid-flow-row sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
          role="list"
          aria-label="Coleções prontas para comparar"
        >
          {curatedCollections.map((collection) => (
            <CollectionCard
              key={collection.id}
              collection={collection}
              catalogById={catalogById}
              onComparePair={onComparePair}
              onOpenLineup={onOpenLineup}
            />
          ))}
        </div>
      </div>

      <GenerationEvolutionCard
        catalogById={catalogById}
        onSelectPair={onComparePair}
      />
    </div>
  )
}
