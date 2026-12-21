import { ArrowDownAZ, ChevronDown, ParkingSquare, Ruler, Search } from 'lucide-react'
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { cars } from '../data/cars'
import {
  curatedCollections,
  type ComparisonCollection,
} from '../data/collections'
import { useCarReferencePhoto } from '../hooks/useCarReferencePhoto'
import {
  computeBrandSpotlight,
  listBrands,
  searchCars,
  type BrandSpotlightStat,
  type CatalogSortKey,
} from '../lib/catalog'
import {
  CATALOG_GARAGE_PRESETS,
  defaultBrazilianParkingBounds,
  evaluateCarGarageFit,
  filterCarsByGarage,
  formatGarageFitBadge,
  readSavedGarageBounds,
  saveGarageBounds,
  type CatalogGaragePresetId,
  type GarageFilterBounds,
  type GarageFilterMode,
  type GarageFitEvaluation,
  type GarageFitFilterStatus,
} from '../lib/catalogGarageFilter'
import {
  formatLinearMm,
  formatOptionalNumber,
  mmToUnit,
  type LinearUnit,
} from '../lib/format'
import {
  BODY_TYPE_LABELS,
  BODY_TYPE_OPTIONS,
  formatYearRange,
  POWERTRAIN_LABELS,
  POWERTRAIN_OPTIONS,
  SORT_OPTIONS,
} from '../lib/labels'
import {
  filterByMaxDimensions,
  type MaxDimensionCaps,
} from '../lib/similarity'
import type { BodyType, CarModel, Powertrain } from '../types/car'
import { CarDetailModal } from './CarDetailModal'
import { CarGraphic } from './CarGraphic'
import { DimensionRankings } from './DimensionRankings'
import { SaveCarButton } from './SaveCarButton'

type LengthInputUnit = Extract<LinearUnit, 'cm' | 'm'>

type DimensionPresetId =
  | 'vaga-apertada'
  | 'compacto'
  | 'porta-malas-450'

const DIMENSION_PRESETS: {
  id: DimensionPresetId
  label: string
  caps: MaxDimensionCaps
}[] = [
  {
    id: 'vaga-apertada',
    label: 'Vaga apertada ≤ 4,30 m',
    caps: { maxLengthMm: 4300 },
  },
  {
    id: 'compacto',
    label: 'Compacto ≤ 4,50 m',
    caps: { maxLengthMm: 4500 },
  },
  {
    id: 'porta-malas-450',
    label: 'Porta-malas ≥ 450 L',
    caps: { minTrunkLiters: 450 },
  },
]

function parsePositiveNumber(raw: string): number | null {
  const normalized = raw.trim().replace(',', '.')
  if (!normalized) return null
  const value = Number(normalized)
  if (!Number.isFinite(value) || value <= 0) return null
  return value
}

function parseLengthToMm(raw: string, unit: LengthInputUnit): number | undefined {
  const value = parsePositiveNumber(raw)
  if (value === null) return undefined
  return unit === 'm' ? Math.round(value * 1000) : Math.round(value * 10)
}

function parseCmToMm(raw: string): number | undefined {
  const value = parsePositiveNumber(raw)
  if (value === null) return undefined
  return Math.round(value * 10)
}

function mmToLengthInput(mm: number, unit: LengthInputUnit): string {
  const value = mmToUnit(mm, unit)
  return value.toLocaleString('pt-BR', {
    minimumFractionDigits: unit === 'm' ? 2 : 0,
    maximumFractionDigits: unit === 'm' ? 2 : 0,
    useGrouping: false,
  })
}

function mmToCmInput(mm: number): string {
  const value = mmToUnit(mm, 'cm')
  return value.toLocaleString('pt-BR', {
    minimumFractionDigits: Number.isInteger(value) ? 0 : 1,
    maximumFractionDigits: 1,
    useGrouping: false,
  })
}

function mmToMetersInput(mm: number): string {
  return mmToLengthInput(mm, 'm')
}

function parseMetersToMm(raw: string): number | null {
  const value = parsePositiveNumber(raw)
  if (value === null) return null
  return Math.round(value * 1000)
}

function matchCatalogGaragePreset(
  lengthMm: number,
  widthMm: number,
): CatalogGaragePresetId | null {
  const match = CATALOG_GARAGE_PRESETS.find(
    (preset) => preset.lengthMm === lengthMm && preset.widthMm === widthMm,
  )
  return match?.id ?? null
}

const GARAGE_MODE_OPTIONS: {
  id: GarageFilterMode
  label: string
}[] = [
  { id: 'all', label: 'Todos' },
  { id: 'fits', label: 'Cabe na vaga' },
  { id: 'comfortable', label: 'Cabe com folga' },
]

const GARAGE_FIT_BADGE_STYLES: Record<GarageFitFilterStatus, string> = {
  comfortable:
    'bg-emerald-500/15 text-emerald-700 ring-1 ring-emerald-500/30 dark:text-emerald-300',
  tight:
    'bg-amber-500/15 text-amber-800 ring-1 ring-amber-500/30 dark:text-amber-200',
  'no-fit':
    'bg-red-500/15 text-red-700 ring-1 ring-red-500/30 dark:text-red-300',
}

export interface CatalogExplorerProps {
  onUseAsCar1: (carId: string) => void
  onUseAsCar2: (carId: string) => void
  /** Open a featured pair in the Comparar tab. */
  onComparePair?: (car1Id: string, car2Id: string) => void
  /** Open a collection’s cars in the Linha tab (up to 4). */
  onOpenLineup?: (carIds: string[]) => void
  /** Append a single car to the Linha tab (from the detail sheet). */
  onAddToLineup?: (carId: string) => void
  savedCarIds?: string[]
  onToggleSaved?: (carId: string) => void
  /** Combined catalog (custom + built-in). Defaults to built-in `cars`. */
  catalog?: readonly CarModel[]
}

/**
 * Browse & research view for the Brazilian catalog: search, filters,
 * sortable specs table / cards, and quick “use as Carro 1/2” actions.
 */
export function CatalogExplorer({
  onUseAsCar1,
  onUseAsCar2,
  onComparePair,
  onOpenLineup,
  onAddToLineup,
  savedCarIds = [],
  onToggleSaved,
  catalog = cars,
}: CatalogExplorerProps) {
  const [query, setQuery] = useState('')
  const [brand, setBrand] = useState('')
  const [bodyType, setBodyType] = useState<'' | BodyType>('')
  const [powertrain, setPowertrain] = useState<'' | Powertrain>('')
  const [missingOnly, setMissingOnly] = useState(false)
  const [sortBy, setSortBy] = useState<CatalogSortKey>('name')
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc')
  const [dimensionsOpen, setDimensionsOpen] = useState(false)
  const [lengthUnit, setLengthUnit] = useState<LengthInputUnit>('m')
  const [maxLengthInput, setMaxLengthInput] = useState('')
  const [maxWidthInput, setMaxWidthInput] = useState('')
  const [maxHeightInput, setMaxHeightInput] = useState('')
  const [minTrunkInput, setMinTrunkInput] = useState('')
  const [activeDimPreset, setActiveDimPreset] = useState<
    DimensionPresetId | null
  >(null)
  const [detailCar, setDetailCar] = useState<CarModel | null>(null)

  const [garageFilterActive, setGarageFilterActive] = useState(false)
  const [garageFilterMode, setGarageFilterMode] =
    useState<GarageFilterMode>('fits')
  const [garageLengthInput, setGarageLengthInput] = useState(() => {
    const saved = readSavedGarageBounds() ?? defaultBrazilianParkingBounds()
    return mmToMetersInput(saved.lengthMm)
  })
  const [garageWidthInput, setGarageWidthInput] = useState(() => {
    const saved = readSavedGarageBounds() ?? defaultBrazilianParkingBounds()
    return mmToMetersInput(saved.widthMm)
  })
  const [garagePresetId, setGaragePresetId] = useState<
    CatalogGaragePresetId | null
  >(() => {
    const saved = readSavedGarageBounds() ?? defaultBrazilianParkingBounds()
    return matchCatalogGaragePreset(saved.lengthMm, saved.widthMm)
  })

  const brands = useMemo(() => listBrands(catalog), [catalog])
  const catalogById = useMemo(() => {
    const map = new Map<string, CarModel>()
    for (const car of catalog) map.set(car.id, car)
    return map
  }, [catalog])

  const brandSpotlight = useMemo(
    () => computeBrandSpotlight(catalog),
    [catalog],
  )

  const stats = useMemo(() => {
    const brandCount = listBrands(catalog).length
    const missingCount = catalog.filter((car) => car.missingOnCarsized).length
    return {
      total: catalog.length,
      brands: brandCount,
      missing: missingCount,
    }
  }, [catalog])

  const dimensionCaps = useMemo<MaxDimensionCaps>(() => {
    const minTrunk = parsePositiveNumber(minTrunkInput)
    return {
      maxLengthMm: parseLengthToMm(maxLengthInput, lengthUnit),
      maxWidthMm: parseCmToMm(maxWidthInput),
      maxHeightMm: parseCmToMm(maxHeightInput),
      minTrunkLiters: minTrunk === null ? undefined : Math.round(minTrunk),
    }
  }, [
    maxLengthInput,
    maxWidthInput,
    maxHeightInput,
    minTrunkInput,
    lengthUnit,
  ])

  const hasDimensionFilters =
    dimensionCaps.maxLengthMm !== undefined ||
    dimensionCaps.maxWidthMm !== undefined ||
    dimensionCaps.maxHeightMm !== undefined ||
    dimensionCaps.minTrunkLiters !== undefined

  const garageBounds = useMemo<GarageFilterBounds>(() => {
    const fallback = defaultBrazilianParkingBounds()
    return {
      lengthMm: parseMetersToMm(garageLengthInput) ?? fallback.lengthMm,
      widthMm: parseMetersToMm(garageWidthInput) ?? fallback.widthMm,
      minMarginMm: 0,
    }
  }, [garageLengthInput, garageWidthInput])

  useEffect(() => {
    if (!garageFilterActive) return
    saveGarageBounds(garageBounds)
  }, [garageFilterActive, garageBounds])

  const baseResults = useMemo(() => {
    const searched = searchCars(catalog, {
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
    return hasDimensionFilters
      ? filterByMaxDimensions(searched, dimensionCaps)
      : searched
  }, [
    catalog,
    query,
    brand,
    bodyType,
    powertrain,
    missingOnly,
    sortBy,
    sortDirection,
    dimensionCaps,
    hasDimensionFilters,
  ])

  const garageFitCount = useMemo(() => {
    if (!garageFilterActive) return null
    return filterCarsByGarage(baseResults, garageBounds, 'fits').length
  }, [garageFilterActive, baseResults, garageBounds])

  const results = useMemo(() => {
    if (!garageFilterActive) return baseResults
    return filterCarsByGarage(baseResults, garageBounds, garageFilterMode)
  }, [garageFilterActive, baseResults, garageBounds, garageFilterMode])

  const hasActiveFilters =
    Boolean(query.trim()) ||
    Boolean(brand) ||
    Boolean(bodyType) ||
    Boolean(powertrain) ||
    missingOnly ||
    hasDimensionFilters ||
    garageFilterActive ||
    sortBy !== 'name' ||
    sortDirection !== 'asc'

  function clearDimensionFilters() {
    setMaxLengthInput('')
    setMaxWidthInput('')
    setMaxHeightInput('')
    setMinTrunkInput('')
    setActiveDimPreset(null)
  }

  function clearGarageFilter() {
    const defaults = defaultBrazilianParkingBounds()
    setGarageFilterActive(false)
    setGarageFilterMode('fits')
    setGarageLengthInput(mmToMetersInput(defaults.lengthMm))
    setGarageWidthInput(mmToMetersInput(defaults.widthMm))
    setGaragePresetId('padrao')
  }

  function clearFilters() {
    setQuery('')
    setBrand('')
    setBodyType('')
    setPowertrain('')
    setMissingOnly(false)
    setSortBy('name')
    setSortDirection('asc')
    clearDimensionFilters()
    clearGarageFilter()
  }

  function applyGaragePreset(id: CatalogGaragePresetId) {
    const preset = CATALOG_GARAGE_PRESETS.find((item) => item.id === id)
    if (!preset) return
    setGaragePresetId(id)
    setGarageLengthInput(mmToMetersInput(preset.lengthMm))
    setGarageWidthInput(mmToMetersInput(preset.widthMm))
    setGarageFilterActive(true)
  }

  function updateGarageLength(raw: string) {
    setGarageLengthInput(raw)
    const lengthMm = parseMetersToMm(raw)
    const widthMm = parseMetersToMm(garageWidthInput)
    if (lengthMm !== null && widthMm !== null) {
      setGaragePresetId(matchCatalogGaragePreset(lengthMm, widthMm))
    } else {
      setGaragePresetId(null)
    }
  }

  function updateGarageWidth(raw: string) {
    setGarageWidthInput(raw)
    const lengthMm = parseMetersToMm(garageLengthInput)
    const widthMm = parseMetersToMm(raw)
    if (lengthMm !== null && widthMm !== null) {
      setGaragePresetId(matchCatalogGaragePreset(lengthMm, widthMm))
    } else {
      setGaragePresetId(null)
    }
  }

  const garageFitById = useMemo(() => {
    if (!garageFilterActive) return null
    const map = new Map<string, GarageFitEvaluation>()
    for (const car of results) {
      map.set(car.id, evaluateCarGarageFit(car, garageBounds))
    }
    return map
  }, [garageFilterActive, results, garageBounds])

  function applyDimensionPreset(id: DimensionPresetId) {
    const preset = DIMENSION_PRESETS.find((item) => item.id === id)
    if (!preset) return
    setDimensionsOpen(true)
    setActiveDimPreset(id)
    setMaxLengthInput(
      preset.caps.maxLengthMm !== undefined
        ? mmToLengthInput(preset.caps.maxLengthMm, lengthUnit)
        : '',
    )
    setMaxWidthInput(
      preset.caps.maxWidthMm !== undefined
        ? mmToCmInput(preset.caps.maxWidthMm)
        : '',
    )
    setMaxHeightInput(
      preset.caps.maxHeightMm !== undefined
        ? mmToCmInput(preset.caps.maxHeightMm)
        : '',
    )
    setMinTrunkInput(
      preset.caps.minTrunkLiters !== undefined
        ? String(preset.caps.minTrunkLiters)
        : '',
    )
  }

  function switchLengthUnit(next: LengthInputUnit) {
    if (next === lengthUnit) return
    const lengthMm = parseLengthToMm(maxLengthInput, lengthUnit)
    setLengthUnit(next)
    if (lengthMm !== undefined) {
      setMaxLengthInput(mmToLengthInput(lengthMm, next))
    }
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

      <CollectionsSection
        catalogById={catalogById}
        onComparePair={onComparePair}
        onOpenLineup={onOpenLineup}
      />

      <BrandSpotlightBar
        brands={brandSpotlight}
        activeBrand={brand}
        onSelectBrand={(next) => {
          setBrand(next)
          setQuery('')
        }}
      />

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

      <DimensionRankings
        catalog={catalog}
        onUseAsCar1={onUseAsCar1}
        onUseAsCar2={onUseAsCar2}
        onComparePair={onComparePair}
      />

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

        <div
          className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)]"
          data-testid="catalog-garage-filter"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-3">
            <button
              type="button"
              aria-pressed={garageFilterActive}
              onClick={() => setGarageFilterActive((active) => !active)}
              className={
                garageFilterActive
                  ? 'inline-flex items-center gap-2 rounded-full bg-[var(--color-accent)] px-3 py-1.5 text-sm font-semibold text-[var(--color-on-accent)]'
                  : 'inline-flex items-center gap-2 rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1.5 text-sm font-semibold text-[var(--color-ink)] transition hover:border-[var(--color-accent)]'
              }
              data-testid="catalog-garage-filter-toggle"
            >
              <ParkingSquare className="size-4 shrink-0" aria-hidden="true" />
              Cabe na minha garagem?
            </button>

            {garageFilterActive ? (
              <p
                className="text-xs text-[var(--color-muted)]"
                data-testid="catalog-garage-fit-count"
                aria-live="polite"
              >
                {garageFitCount ?? 0} de {baseResults.length}{' '}
                {baseResults.length === 1
                  ? 'modelo cabe na sua vaga'
                  : 'modelos cabem na sua vaga'}
              </p>
            ) : null}
          </div>

          {garageFilterActive ? (
            <div
              className="flex flex-col gap-3 border-t border-[var(--color-border)] px-3.5 py-3"
              data-testid="catalog-garage-filter-panel"
            >
              <div className="grid gap-2 sm:grid-cols-2">
                <label className="flex flex-col gap-1 text-xs font-medium text-[var(--color-muted)]">
                  Comp. (m)
                  <input
                    type="text"
                    inputMode="decimal"
                    name="garage-length-m"
                    value={garageLengthInput}
                    onChange={(event) => updateGarageLength(event.target.value)}
                    placeholder="4,80"
                    className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-2 text-sm text-[var(--color-ink)] outline-none transition focus:border-[var(--color-accent)]"
                    data-testid="catalog-garage-length"
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs font-medium text-[var(--color-muted)]">
                  Larg. (m)
                  <input
                    type="text"
                    inputMode="decimal"
                    name="garage-width-m"
                    value={garageWidthInput}
                    onChange={(event) => updateGarageWidth(event.target.value)}
                    placeholder="2,30"
                    className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-2 text-sm text-[var(--color-ink)] outline-none transition focus:border-[var(--color-accent)]"
                    data-testid="catalog-garage-width"
                  />
                </label>
              </div>

              <div
                className="flex flex-wrap gap-2"
                role="group"
                aria-label="Presets de vaga"
              >
                {CATALOG_GARAGE_PRESETS.map((preset) => {
                  const active = garagePresetId === preset.id
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => applyGaragePreset(preset.id)}
                      data-testid={`catalog-garage-preset-${preset.id}`}
                      className={
                        active
                          ? 'rounded-full bg-[var(--color-accent)] px-3 py-1.5 text-xs font-semibold text-[var(--color-on-accent)]'
                          : 'rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1.5 text-xs font-medium text-[var(--color-muted)] transition hover:border-[var(--color-accent)] hover:text-[var(--color-ink)]'
                      }
                    >
                      {preset.label}
                    </button>
                  )
                })}
              </div>

              <div
                className="flex flex-wrap gap-2"
                role="radiogroup"
                aria-label="Modo de filtro da garagem"
              >
                {GARAGE_MODE_OPTIONS.map((option) => {
                  const active = garageFilterMode === option.id
                  return (
                    <button
                      key={option.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => setGarageFilterMode(option.id)}
                      data-testid={`catalog-garage-mode-${option.id}`}
                      className={
                        active
                          ? 'rounded-full bg-[color-mix(in_oklab,var(--color-accent)_18%,transparent)] px-3 py-1.5 text-xs font-semibold text-[var(--color-accent)] ring-1 ring-[var(--color-accent)]'
                          : 'rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1.5 text-xs font-medium text-[var(--color-muted)] transition hover:border-[var(--color-accent)] hover:text-[var(--color-ink)]'
                      }
                    >
                      {option.label}
                    </button>
                  )
                })}
              </div>
            </div>
          ) : null}
        </div>

        <div
          className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)]"
          data-testid="catalog-dimension-filters"
        >
          <button
            type="button"
            onClick={() => setDimensionsOpen((open) => !open)}
            aria-expanded={dimensionsOpen}
            className="flex w-full items-center justify-between gap-3 px-3.5 py-3 text-left"
            data-testid="catalog-dimension-toggle"
          >
            <span className="inline-flex min-w-0 items-center gap-2 text-sm font-semibold text-[var(--color-ink)]">
              <Ruler
                className="size-4 shrink-0 text-[var(--color-accent)]"
                aria-hidden="true"
              />
              <span className="min-w-0">
                Filtrar por dimensões (cabe na minha vaga)
                {hasDimensionFilters ? (
                  <span className="mt-0.5 block text-xs font-medium text-[var(--color-muted)]">
                    Filtros de vaga ativos
                  </span>
                ) : null}
              </span>
            </span>
            <ChevronDown
              className={`size-4 shrink-0 text-[var(--color-muted)] transition ${
                dimensionsOpen ? 'rotate-180' : ''
              }`}
              aria-hidden="true"
            />
          </button>

          {dimensionsOpen ? (
            <div
              className="flex flex-col gap-3 border-t border-[var(--color-border)] px-3.5 py-3"
              data-testid="catalog-dimension-panel"
            >
              <div
                className="flex flex-wrap gap-2"
                role="group"
                aria-label="Presets de dimensões"
              >
                {DIMENSION_PRESETS.map((preset) => {
                  const active = activeDimPreset === preset.id
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => applyDimensionPreset(preset.id)}
                      data-testid={`catalog-dim-preset-${preset.id}`}
                      className={
                        active
                          ? 'rounded-full bg-[var(--color-accent)] px-3 py-1.5 text-xs font-semibold text-[var(--color-on-accent)]'
                          : 'rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1.5 text-xs font-medium text-[var(--color-muted)] transition hover:border-[var(--color-accent)] hover:text-[var(--color-ink)]'
                      }
                    >
                      {preset.label}
                    </button>
                  )
                })}
              </div>

              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                <label className="flex flex-col gap-1 text-xs font-medium text-[var(--color-muted)]">
                  <span className="inline-flex items-center justify-between gap-2">
                    Comp. máx.
                    <span
                      className="inline-flex gap-0.5 rounded-md border border-[var(--color-border)] p-0.5"
                      data-testid="catalog-length-unit-toggle"
                    >
                      {(['m', 'cm'] as const).map((unit) => {
                        const active = lengthUnit === unit
                        return (
                          <button
                            key={unit}
                            type="button"
                            aria-pressed={active}
                            onClick={() => switchLengthUnit(unit)}
                            className={
                              active
                                ? 'rounded px-1.5 py-0.5 text-[10px] font-semibold text-[var(--color-on-accent)] bg-[var(--color-accent)]'
                                : 'rounded px-1.5 py-0.5 text-[10px] font-medium text-[var(--color-muted)]'
                            }
                          >
                            {unit}
                          </button>
                        )
                      })}
                    </span>
                  </span>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={maxLengthInput}
                    onChange={(event) => {
                      setMaxLengthInput(event.target.value)
                      setActiveDimPreset(null)
                    }}
                    placeholder={lengthUnit === 'm' ? 'ex. 4,30' : 'ex. 430'}
                    className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-2 text-sm text-[var(--color-ink)] outline-none transition focus:border-[var(--color-accent)]"
                    data-testid="catalog-filter-max-length"
                  />
                </label>

                <label className="flex flex-col gap-1 text-xs font-medium text-[var(--color-muted)]">
                  Larg. máx. (cm)
                  <input
                    type="text"
                    inputMode="decimal"
                    value={maxWidthInput}
                    onChange={(event) => {
                      setMaxWidthInput(event.target.value)
                      setActiveDimPreset(null)
                    }}
                    placeholder="ex. 180"
                    className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-2 text-sm text-[var(--color-ink)] outline-none transition focus:border-[var(--color-accent)]"
                    data-testid="catalog-filter-max-width"
                  />
                </label>

                <label className="flex flex-col gap-1 text-xs font-medium text-[var(--color-muted)]">
                  Alt. máx. (cm)
                  <input
                    type="text"
                    inputMode="decimal"
                    value={maxHeightInput}
                    onChange={(event) => {
                      setMaxHeightInput(event.target.value)
                      setActiveDimPreset(null)
                    }}
                    placeholder="ex. 160"
                    className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-2 text-sm text-[var(--color-ink)] outline-none transition focus:border-[var(--color-accent)]"
                    data-testid="catalog-filter-max-height"
                  />
                </label>

                <label className="flex flex-col gap-1 text-xs font-medium text-[var(--color-muted)]">
                  Porta-malas mín. (L)
                  <input
                    type="text"
                    inputMode="numeric"
                    value={minTrunkInput}
                    onChange={(event) => {
                      setMinTrunkInput(event.target.value)
                      setActiveDimPreset(null)
                    }}
                    placeholder="ex. 450"
                    className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-2 text-sm text-[var(--color-ink)] outline-none transition focus:border-[var(--color-accent)]"
                    data-testid="catalog-filter-min-trunk"
                  />
                </label>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <p
                  className="text-xs text-[var(--color-muted)]"
                  data-testid="catalog-dimension-match-hint"
                >
                  {hasDimensionFilters
                    ? `${results.length} ${
                        results.length === 1
                          ? 'modelo cabe nessas medidas'
                          : 'modelos cabem nessas medidas'
                      }`
                    : 'Informe limites para ver o que cabe na sua vaga.'}
                </p>
                {hasDimensionFilters ? (
                  <button
                    type="button"
                    onClick={clearDimensionFilters}
                    className="text-sm font-semibold text-[var(--color-accent)] hover:underline"
                    data-testid="catalog-clear-dimensions"
                  >
                    Limpar dimensões
                  </button>
                ) : null}
              </div>
            </div>
          ) : null}
        </div>

        <p
          className="text-sm text-[var(--color-muted)]"
          data-testid="catalog-result-count"
          aria-live="polite"
        >
          {results.length}{' '}
          {results.length === 1 ? 'modelo encontrado' : 'modelos encontrados'}
          {garageFilterActive && garageFilterMode !== 'all'
            ? ` · filtro de garagem ativo`
            : ''}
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
                onOpenDetail={setDetailCar}
                saved={savedCarIds.includes(car.id)}
                onToggleSaved={onToggleSaved}
                garageFit={garageFitById?.get(car.id) ?? null}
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
                      <button
                        type="button"
                        onClick={() => setDetailCar(car)}
                        className="w-fit text-left font-display font-semibold text-[var(--color-ink)] transition hover:text-[var(--color-accent)] hover:underline"
                        data-testid={`catalog-open-detail-title-${car.id}-table`}
                      >
                        {car.brand} {car.model}
                      </button>
                      <span className="text-xs text-[var(--color-muted)]">
                        {formatYearRange(car.yearStart, car.yearEnd)} ·{' '}
                        {car.generation}
                      </span>
                      <BadgeRow
                        car={car}
                        garageFit={garageFitById?.get(car.id) ?? null}
                      />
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
                      onOpenDetail={setDetailCar}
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

      <CarDetailModal
        open={detailCar !== null}
        car={detailCar}
        onClose={() => setDetailCar(null)}
        onUseAsCar1={onUseAsCar1}
        onUseAsCar2={onUseAsCar2}
        onAddToLineup={onAddToLineup}
        savedCarIds={savedCarIds}
        onToggleSaved={onToggleSaved}
        catalog={catalog}
      />
    </section>
  )
}

function CollectionsSection({
  catalogById,
  onComparePair,
  onOpenLineup,
}: {
  catalogById: ReadonlyMap<string, CarModel>
  onComparePair?: (car1Id: string, car2Id: string) => void
  onOpenLineup?: (carIds: string[]) => void
}) {
  return (
    <div
      className="flex flex-col gap-3"
      data-testid="catalog-collections"
    >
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
  )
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

function BrandSpotlightBar({
  brands,
  activeBrand,
  onSelectBrand,
}: {
  brands: readonly BrandSpotlightStat[]
  activeBrand: string
  onSelectBrand: (brand: string) => void
}) {
  return (
    <div
      className="flex flex-col gap-2"
      data-testid="catalog-brand-spotlight"
    >
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-sm font-semibold text-[var(--color-ink)]">
          Resumo por marca
        </h2>
        <p className="text-xs text-[var(--color-muted)]">
          Toque para filtrar o catálogo
        </p>
      </div>
      <div
        className="flex gap-2 overflow-x-auto pb-1"
        role="list"
        aria-label="Resumo por marca"
      >
        {brands.map((stat) => {
          const active = activeBrand === stat.brand
          const avgLength = mmToUnit(stat.avgLengthMm, 'm').toLocaleString(
            'pt-BR',
            { minimumFractionDigits: 2, maximumFractionDigits: 2 },
          )
          const avgWidth = mmToUnit(stat.avgWidthMm, 'cm').toLocaleString(
            'pt-BR',
            { maximumFractionDigits: 0 },
          )
          return (
            <button
              key={stat.brand}
              type="button"
              role="listitem"
              aria-pressed={active}
              onClick={() =>
                onSelectBrand(active ? '' : stat.brand)
              }
              className={
                active
                  ? 'shrink-0 rounded-xl bg-[var(--color-accent)] px-3 py-2 text-left transition'
                  : 'shrink-0 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-left transition hover:border-[var(--color-accent)]'
              }
              data-testid={`catalog-brand-pill-${stat.brand}`}
            >
              <span
                className={
                  active
                    ? 'block text-sm font-semibold text-[var(--color-on-accent)]'
                    : 'block text-sm font-semibold text-[var(--color-ink)]'
                }
              >
                {stat.brand}
              </span>
              <span
                className={
                  active
                    ? 'mt-0.5 block text-[11px] text-[color-mix(in_oklab,var(--color-on-accent)_85%,transparent)]'
                    : 'mt-0.5 block text-[11px] text-[var(--color-muted)]'
                }
              >
                {stat.count} {stat.count === 1 ? 'modelo' : 'modelos'} · média{' '}
                {avgLength} m × {avgWidth} cm
              </span>
            </button>
          )
        })}
      </div>
    </div>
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

function GarageFitBadge({ fit }: { fit: GarageFitEvaluation }) {
  return (
    <span
      className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold tracking-wide ${GARAGE_FIT_BADGE_STYLES[fit.status]}`}
      data-testid={`catalog-garage-fit-badge-${fit.status}`}
      title={
        fit.status === 'comfortable'
          ? 'Cabe com folga para abrir portas'
          : fit.status === 'tight'
            ? 'Cabe, mas apertado'
            : 'Não cabe nesta vaga'
      }
    >
      {formatGarageFitBadge(fit)}
    </span>
  )
}

function BadgeRow({
  car,
  garageFit,
}: {
  car: CarModel
  garageFit?: GarageFitEvaluation | null
}) {
  return (
    <span className="flex flex-wrap gap-1.5">
      {garageFit ? <GarageFitBadge fit={garageFit} /> : null}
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
  onOpenDetail,
  saved,
  onToggleSaved,
  testIdSuffix,
}: {
  car: CarModel
  onUseAsCar1: (carId: string) => void
  onUseAsCar2: (carId: string) => void
  onOpenDetail?: (car: CarModel) => void
  saved?: boolean
  onToggleSaved?: (carId: string) => void
  testIdSuffix: 'table' | 'card'
}) {
  return (
    <div className="flex flex-col gap-1.5 sm:flex-row sm:flex-wrap sm:items-center">
      {onOpenDetail ? (
        <button
          type="button"
          onClick={() => onOpenDetail(car)}
          className="rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] px-2.5 py-1.5 text-xs font-semibold text-[var(--color-muted)] transition hover:border-[var(--color-accent)] hover:text-[var(--color-ink)]"
          data-testid={`catalog-ver-ficha-${car.id}-${testIdSuffix}`}
        >
          Ver ficha
        </button>
      ) : null}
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
  onOpenDetail,
  saved,
  onToggleSaved,
  garageFit,
}: {
  car: CarModel
  onUseAsCar1: (carId: string) => void
  onUseAsCar2: (carId: string) => void
  onOpenDetail: (car: CarModel) => void
  saved?: boolean
  onToggleSaved?: (carId: string) => void
  garageFit?: GarageFitEvaluation | null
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
            <button
              type="button"
              onClick={() => onOpenDetail(car)}
              className="w-fit text-left font-display text-base font-semibold text-[var(--color-ink)] transition hover:text-[var(--color-accent)] hover:underline"
              data-testid={`catalog-open-detail-title-${car.id}-card`}
            >
              <h2 className="font-display text-base font-semibold">
                {car.brand} {car.model}
              </h2>
            </button>
            <p className="text-xs text-[var(--color-muted)]">
              {formatYearRange(car.yearStart, car.yearEnd)} · {car.generation}
            </p>
            <BadgeRow car={car} garageFit={garageFit} />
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
          onOpenDetail={onOpenDetail}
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
