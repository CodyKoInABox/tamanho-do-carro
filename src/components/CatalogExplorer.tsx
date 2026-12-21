import { ArrowDownAZ, Search } from 'lucide-react'
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { cars } from '../data/cars'
import { useCarReferencePhoto } from '../hooks/useCarReferencePhoto'
import {
  listBrands,
  searchCars,
  type CatalogSortKey,
} from '../lib/catalog'
import { formatLinearMm, formatOptionalNumber } from '../lib/format'
import {
  BODY_TYPE_LABELS,
  BODY_TYPE_OPTIONS,
  formatYearRange,
  POWERTRAIN_LABELS,
  POWERTRAIN_OPTIONS,
  SORT_OPTIONS,
} from '../lib/labels'
import type { BodyType, CarModel, Powertrain } from '../types/car'
import { CarGraphic } from './CarGraphic'
import { SaveCarButton } from './SaveCarButton'

export interface CatalogExplorerProps {
  onUseAsCar1: (carId: string) => void
  onUseAsCar2: (carId: string) => void
  savedCarIds?: string[]
  onToggleSaved?: (carId: string) => void
}

/**
 * Browse & research view for the Brazilian catalog: search, filters,
 * sortable specs table / cards, and quick “use as Carro 1/2” actions.
 */
export function CatalogExplorer({
  onUseAsCar1,
  onUseAsCar2,
  savedCarIds = [],
  onToggleSaved,
}: CatalogExplorerProps) {
  const [query, setQuery] = useState('')
  const [brand, setBrand] = useState('')
  const [bodyType, setBodyType] = useState<'' | BodyType>('')
  const [powertrain, setPowertrain] = useState<'' | Powertrain>('')
  const [missingOnly, setMissingOnly] = useState(false)
  const [sortBy, setSortBy] = useState<CatalogSortKey>('name')
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc')

  const brands = useMemo(() => listBrands(cars), [])

  const stats = useMemo(() => {
    const brandCount = listBrands(cars).length
    const missingCount = cars.filter((car) => car.missingOnCarsized).length
    return {
      total: cars.length,
      brands: brandCount,
      missing: missingCount,
    }
  }, [])

  const results = useMemo(() => {
    return searchCars(cars, {
      query,
      filters: {
        brand: brand || undefined,
        bodyType: bodyType || undefined,
        powertrain: powertrain || undefined,
        missingOnCarsized: missingOnly ? true : undefined,
      },
      sortBy,
      sortDirection,
    })
  }, [query, brand, bodyType, powertrain, missingOnly, sortBy, sortDirection])

  const hasActiveFilters =
    Boolean(query.trim()) ||
    Boolean(brand) ||
    Boolean(bodyType) ||
    Boolean(powertrain) ||
    missingOnly ||
    sortBy !== 'name' ||
    sortDirection !== 'asc'

  function clearFilters() {
    setQuery('')
    setBrand('')
    setBodyType('')
    setPowertrain('')
    setMissingOnly(false)
    setSortBy('name')
    setSortDirection('asc')
  }

  function toggleSort(next: CatalogSortKey) {
    if (sortBy === next) {
      setSortDirection((dir) => (dir === 'asc' ? 'desc' : 'asc'))
      return
    }
    setSortBy(next)
    setSortDirection(next === 'name' ? 'asc' : 'desc')
  }

  return (
    <section
      aria-labelledby="catalogo-titulo"
      className="animate-fade-up-delay flex flex-col gap-6"
      data-testid="catalog-explorer"
    >
      <div>
        <h1
          id="catalogo-titulo"
          className="font-display text-3xl font-bold tracking-tight text-[var(--color-ink)] sm:text-4xl"
        >
          Explorar catálogo
        </h1>
        <p className="mt-3 max-w-2xl text-base text-[var(--color-muted)] sm:text-lg">
          Pesquise, filtre e ordene os modelos brasileiros — depois use qualquer
          carro na comparação visual com um clique.
        </p>
      </div>

      <dl
        className="grid grid-cols-1 gap-3 sm:grid-cols-3"
        data-testid="catalog-stats"
      >
        <StatCard label="Modelos no catálogo" value={String(stats.total)} />
        <StatCard label="Marcas" value={String(stats.brands)} />
        <StatCard
          label="Fora do CarSized"
          value={String(stats.missing)}
          hint="Modelos raros ou ausentes no carsized.com"
        />
      </dl>

      <div className="flex flex-col gap-3 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 sm:p-5">
        <label className="relative block">
          <span className="sr-only">Buscar no catálogo</span>
          <Search
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[var(--color-muted)]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Buscar marca, modelo, segmento…"
            autoComplete="off"
            className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] py-2.5 pr-3 pl-10 text-sm outline-none transition focus:border-[var(--color-accent)]"
            data-testid="catalog-search"
          />
        </label>

        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          <FilterSelect
            label="Marca"
            value={brand}
            onChange={setBrand}
            testId="catalog-filter-brand"
          >
            <option value="">Todas</option>
            {brands.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </FilterSelect>

          <FilterSelect
            label="Carroceria"
            value={bodyType}
            onChange={(value) => setBodyType(value as '' | BodyType)}
            testId="catalog-filter-body"
          >
            <option value="">Todas</option>
            {BODY_TYPE_OPTIONS.map((option) => (
              <option key={option.id} value={option.id}>
                {option.label}
              </option>
            ))}
          </FilterSelect>

          <FilterSelect
            label="Motorização"
            value={powertrain}
            onChange={(value) => setPowertrain(value as '' | Powertrain)}
            testId="catalog-filter-powertrain"
          >
            <option value="">Todas</option>
            {POWERTRAIN_OPTIONS.map((option) => (
              <option key={option.id} value={option.id}>
                {option.label}
              </option>
            ))}
          </FilterSelect>

          <FilterSelect
            label="Ordenar"
            value={sortBy}
            onChange={(value) => {
              const next = value as CatalogSortKey
              setSortBy(next)
              setSortDirection(next === 'name' ? 'asc' : 'desc')
            }}
            testId="catalog-filter-sort"
          >
            {SORT_OPTIONS.map((option) => (
              <option key={option.id} value={option.id}>
                {option.label}
              </option>
            ))}
          </FilterSelect>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-[var(--color-ink)]">
            <input
              type="checkbox"
              checked={missingOnly}
              onChange={(event) => setMissingOnly(event.target.checked)}
              className="size-4 accent-[var(--color-accent)]"
              data-testid="catalog-filter-missing"
            />
            Só fora do CarSized
          </label>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() =>
                setSortDirection((dir) => (dir === 'asc' ? 'desc' : 'asc'))
              }
              className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--color-muted)] transition hover:text-[var(--color-ink)]"
              data-testid="catalog-sort-direction"
              aria-label={
                sortDirection === 'asc'
                  ? 'Ordenação crescente; clicar para decrescente'
                  : 'Ordenação decrescente; clicar para crescente'
              }
            >
              <ArrowDownAZ className="size-4" aria-hidden="true" />
              {sortDirection === 'asc' ? 'Crescente' : 'Decrescente'}
            </button>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="text-sm font-semibold text-[var(--color-accent)] hover:underline"
                data-testid="catalog-clear-filters"
              >
                Limpar filtros
              </button>
            )}
          </div>
        </div>

        <p
          className="text-sm text-[var(--color-muted)]"
          data-testid="catalog-result-count"
          aria-live="polite"
        >
          {results.length}{' '}
          {results.length === 1 ? 'modelo encontrado' : 'modelos encontrados'}
        </p>
      </div>

      {/* Mobile / tablet cards */}
      <ul
        className="grid gap-3 lg:hidden"
        data-testid="catalog-card-grid"
        aria-label="Resultados do catálogo"
      >
        {results.length === 0 ? (
          <li className="rounded-2xl border border-dashed border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-10 text-center text-sm text-[var(--color-muted)]">
            Nenhum carro combina com esses filtros.
          </li>
        ) : (
          results.map((car) => (
            <li key={car.id}>
              <CatalogCard
                car={car}
                onUseAsCar1={onUseAsCar1}
                onUseAsCar2={onUseAsCar2}
                saved={savedCarIds.includes(car.id)}
                onToggleSaved={onToggleSaved}
              />
            </li>
          ))
        )}
      </ul>

      {/* Desktop table */}
      <div
        className="hidden overflow-x-auto rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] lg:block"
        data-testid="catalog-table-wrap"
      >
        <table
          className="w-full min-w-[64rem] border-collapse text-left text-sm"
          data-testid="catalog-table"
        >
          <thead className="border-b border-[var(--color-border)] bg-[color-mix(in_oklab,var(--color-bg)_70%,transparent)] text-xs tracking-wide text-[var(--color-muted)] uppercase">
            <tr>
              <SortableTh
                label="Modelo"
                active={sortBy === 'name'}
                direction={sortDirection}
                onClick={() => toggleSort('name')}
              />
              <th className="px-3 py-3 font-semibold">Tipo</th>
              <SortableTh
                label="Comp."
                active={sortBy === 'length'}
                direction={sortDirection}
                onClick={() => toggleSort('length')}
              />
              <SortableTh
                label="Larg."
                active={sortBy === 'width'}
                direction={sortDirection}
                onClick={() => toggleSort('width')}
              />
              <SortableTh
                label="Alt."
                active={sortBy === 'height'}
                direction={sortDirection}
                onClick={() => toggleSort('height')}
              />
              <SortableTh
                label="Eixos"
                active={sortBy === 'wheelbase'}
                direction={sortDirection}
                onClick={() => toggleSort('wheelbase')}
              />
              <SortableTh
                label="Porta-malas"
                active={sortBy === 'trunk'}
                direction={sortDirection}
                onClick={() => toggleSort('trunk')}
              />
              <SortableTh
                label="Peso"
                active={sortBy === 'weight'}
                direction={sortDirection}
                onClick={() => toggleSort('weight')}
              />
              <th className="px-3 py-3 font-semibold">Ações</th>
            </tr>
          </thead>
          <tbody>
            {results.length === 0 ? (
              <tr>
                <td
                  colSpan={9}
                  className="px-4 py-10 text-center text-[var(--color-muted)]"
                >
                  Nenhum carro combina com esses filtros.
                </td>
              </tr>
            ) : (
              results.map((car) => (
                <tr
                  key={car.id}
                  className="border-b border-[var(--color-border)] last:border-b-0"
                  data-testid={`catalog-row-${car.id}`}
                >
                  <td className="px-3 py-3 align-top">
                    <div className="flex flex-col gap-1.5">
                      <span className="font-display font-semibold text-[var(--color-ink)]">
                        {car.brand} {car.model}
                      </span>
                      <span className="text-xs text-[var(--color-muted)]">
                        {formatYearRange(car.yearStart, car.yearEnd)} ·{' '}
                        {car.generation}
                      </span>
                      <BadgeRow car={car} />
                    </div>
                  </td>
                  <td className="px-3 py-3 align-top text-[var(--color-muted)]">
                    {BODY_TYPE_LABELS[car.bodyType]}
                  </td>
                  <td className="px-3 py-3 align-top tabular-nums">
                    {formatLinearMm(car.dimensions.lengthMm, 'mm')}
                  </td>
                  <td className="px-3 py-3 align-top tabular-nums">
                    {formatLinearMm(car.dimensions.widthMm, 'mm')}
                  </td>
                  <td className="px-3 py-3 align-top tabular-nums">
                    {formatLinearMm(car.dimensions.heightMm, 'mm')}
                  </td>
                  <td className="px-3 py-3 align-top tabular-nums">
                    {formatLinearMm(car.dimensions.wheelbaseMm, 'mm')}
                  </td>
                  <td className="px-3 py-3 align-top tabular-nums">
                    {formatOptionalNumber(car.dimensions.trunkLiters, 'L')}
                  </td>
                  <td className="px-3 py-3 align-top tabular-nums">
                    {formatOptionalNumber(car.dimensions.curbWeightKg, 'kg')}
                  </td>
                  <td className="px-3 py-3 align-top">
                    <ActionButtons
                      car={car}
                      onUseAsCar1={onUseAsCar1}
                      onUseAsCar2={onUseAsCar2}
                      saved={savedCarIds.includes(car.id)}
                      onToggleSaved={onToggleSaved}
                      testIdSuffix="table"
                    />
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  )
}

function StatCard({
  label,
  value,
  hint,
}: {
  label: string
  value: string
  hint?: string
}) {
  return (
    <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-3">
      <dt className="text-xs font-medium tracking-wide text-[var(--color-muted)] uppercase">
        {label}
      </dt>
      <dd className="mt-1 font-display text-2xl font-bold tabular-nums text-[var(--color-ink)]">
        {value}
      </dd>
      {hint ? (
        <p className="mt-1 text-xs text-[var(--color-muted)]">{hint}</p>
      ) : null}
    </div>
  )
}

function FilterSelect({
  label,
  value,
  onChange,
  testId,
  children,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  testId: string
  children: ReactNode
}) {
  return (
    <label className="flex flex-col gap-1 text-xs font-medium text-[var(--color-muted)]">
      {label}
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] px-2.5 py-2 text-sm text-[var(--color-ink)]"
        data-testid={testId}
      >
        {children}
      </select>
    </label>
  )
}

function SortableTh({
  label,
  active,
  direction,
  onClick,
}: {
  label: string
  active: boolean
  direction: 'asc' | 'desc'
  onClick: () => void
}) {
  return (
    <th className="px-3 py-3 font-semibold">
      <button
        type="button"
        onClick={onClick}
        className={
          active
            ? 'inline-flex items-center gap-1 text-[var(--color-accent)]'
            : 'inline-flex items-center gap-1 transition hover:text-[var(--color-ink)]'
        }
        aria-sort={
          active ? (direction === 'asc' ? 'ascending' : 'descending') : 'none'
        }
      >
        {label}
        {active ? (
          <span aria-hidden="true">{direction === 'asc' ? '↑' : '↓'}</span>
        ) : null}
      </button>
    </th>
  )
}

function BadgeRow({ car }: { car: CarModel }) {
  return (
    <span className="flex flex-wrap gap-1.5">
      {car.missingOnCarsized ? (
        <span className="rounded-md bg-[color-mix(in_oklab,#c2410c_18%,transparent)] px-1.5 py-0.5 text-[10px] font-bold tracking-wide text-[#c2410c] uppercase">
          Fora do CarSized
        </span>
      ) : null}
      <span className="rounded-md bg-[var(--color-accent-soft)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--color-accent)]">
        {POWERTRAIN_LABELS[car.powertrain]}
      </span>
      <span className="rounded-md border border-[var(--color-border)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--color-muted)]">
        {BODY_TYPE_LABELS[car.bodyType]}
      </span>
    </span>
  )
}

function ActionButtons({
  car,
  onUseAsCar1,
  onUseAsCar2,
  saved,
  onToggleSaved,
  testIdSuffix,
}: {
  car: CarModel
  onUseAsCar1: (carId: string) => void
  onUseAsCar2: (carId: string) => void
  saved?: boolean
  onToggleSaved?: (carId: string) => void
  testIdSuffix: 'table' | 'card'
}) {
  return (
    <div className="flex flex-col gap-1.5 sm:flex-row sm:flex-wrap sm:items-center">
      {onToggleSaved ? (
        <SaveCarButton
          carId={car.id}
          carLabel={`${car.brand} ${car.model}`}
          saved={Boolean(saved)}
          onToggle={onToggleSaved}
          compact
          testId={`save-car-catalog-${car.id}-${testIdSuffix}`}
        />
      ) : null}
      <button
        type="button"
        onClick={() => onUseAsCar1(car.id)}
        className="rounded-lg bg-[var(--color-accent)] px-2.5 py-1.5 text-xs font-semibold text-[var(--color-on-accent)] transition hover:opacity-90"
        data-testid={`use-as-car1-${car.id}-${testIdSuffix}`}
      >
        Usar como Carro 1
      </button>
      <button
        type="button"
        onClick={() => onUseAsCar2(car.id)}
        className="rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] px-2.5 py-1.5 text-xs font-semibold text-[var(--color-ink)] transition hover:border-[var(--color-accent)]"
        data-testid={`use-as-car2-${car.id}-${testIdSuffix}`}
      >
        Usar como Carro 2
      </button>
    </div>
  )
}

function CatalogCard({
  car,
  onUseAsCar1,
  onUseAsCar2,
  saved,
  onToggleSaved,
}: {
  car: CarModel
  onUseAsCar1: (carId: string) => void
  onUseAsCar2: (carId: string) => void
  saved?: boolean
  onToggleSaved?: (carId: string) => void
}) {
  return (
    <article
      className="flex flex-col gap-3 overflow-hidden rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)]"
      data-testid={`catalog-card-${car.id}`}
    >
      <CatalogCardPhoto car={car} />

      <div className="flex flex-col gap-3 px-4 pb-4">
        <div className="flex items-start justify-between gap-2">
          <div className="flex min-w-0 flex-col gap-1.5">
            <h2 className="font-display text-base font-semibold text-[var(--color-ink)]">
              {car.brand} {car.model}
            </h2>
            <p className="text-xs text-[var(--color-muted)]">
              {formatYearRange(car.yearStart, car.yearEnd)} · {car.generation}
            </p>
            <BadgeRow car={car} />
          </div>
          {onToggleSaved ? (
            <SaveCarButton
              carId={car.id}
              carLabel={`${car.brand} ${car.model}`}
              saved={Boolean(saved)}
              onToggle={onToggleSaved}
              compact
              testId={`save-car-catalog-${car.id}-card-header`}
            />
          ) : null}
        </div>

        <dl className="grid grid-cols-2 gap-x-3 gap-y-2 text-sm">
          <Spec
            label="Comprimento"
            value={formatLinearMm(car.dimensions.lengthMm, 'mm')}
          />
          <Spec
            label="Largura"
            value={formatLinearMm(car.dimensions.widthMm, 'mm')}
          />
          <Spec
            label="Altura"
            value={formatLinearMm(car.dimensions.heightMm, 'mm')}
          />
          <Spec
            label="Entre-eixos"
            value={formatLinearMm(car.dimensions.wheelbaseMm, 'mm')}
          />
          <Spec
            label="Porta-malas"
            value={formatOptionalNumber(car.dimensions.trunkLiters, 'L')}
          />
          <Spec
            label="Peso"
            value={formatOptionalNumber(car.dimensions.curbWeightKg, 'kg')}
          />
        </dl>

        <ActionButtons
          car={car}
          onUseAsCar1={onUseAsCar1}
          onUseAsCar2={onUseAsCar2}
          testIdSuffix="card"
        />
      </div>
    </article>
  )
}

/**
 * Lazy Wikimedia thumbnail for catalog cards. Only fetches once the card
 * scrolls into view (IntersectionObserver); falls back to the proportional SVG.
 */
function CatalogCardPhoto({ car }: { car: CarModel }) {
  const rootRef = useRef<HTMLDivElement>(null)
  const [inView, setInView] = useState(false)
  const [imgFailed, setImgFailed] = useState(false)
  const { photo, loading } = useCarReferencePhoto(car.id, { enabled: inView })
  const silhouetteScale = 200 / Math.max(car.dimensions.lengthMm, 1)
  const showPhoto = Boolean(photo?.imageUrl) && !imgFailed

  useEffect(() => {
    const node = rootRef.current
    if (!node) return

    // jsdom / SSR: keep silhouette-only until a real observer is available.
    if (typeof IntersectionObserver === 'undefined') {
      return
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setInView(true)
            observer.disconnect()
            break
          }
        }
      },
      { rootMargin: '120px 0px', threshold: 0.01 },
    )
    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  return (
    <div
      ref={rootRef}
      className="relative aspect-[16/9] overflow-hidden bg-[color-mix(in_oklab,var(--color-grid)_70%,transparent)]"
      data-testid={`catalog-card-photo-${car.id}`}
      data-in-view={inView ? 'true' : 'false'}
    >
      {loading && !showPhoto ? (
        <div
          className="absolute inset-0 animate-pulse bg-[color-mix(in_oklab,var(--color-border)_50%,transparent)]"
          aria-hidden="true"
        />
      ) : null}

      {showPhoto ? (
        <img
          src={photo!.imageUrl}
          alt=""
          className="absolute inset-0 h-full w-full object-cover"
          loading="lazy"
          decoding="async"
          onError={() => setImgFailed(true)}
          data-testid={`catalog-card-photo-img-${car.id}`}
        />
      ) : (
        <div
          className="absolute inset-0 flex items-end justify-center px-6 pb-4 pt-8"
          data-testid={`catalog-card-silhouette-${car.id}`}
        >
          <CarGraphic
            car={car}
            view="side"
            scale={silhouetteScale}
            color={car.visual.defaultColor}
            opacity={0.95}
            label={`Silhueta de ${car.brand} ${car.model}`}
          />
        </div>
      )}

      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-[var(--color-surface)] to-transparent"
        aria-hidden="true"
      />
    </div>
  )
}

function Spec({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs text-[var(--color-muted)]">{label}</dt>
      <dd className="font-medium tabular-nums text-[var(--color-ink)]">{value}</dd>
    </div>
  )
}
