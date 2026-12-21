import { Pencil, Plus, Search, Trash2, X } from 'lucide-react'
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
} from 'react'
import { cars } from '../data/cars'
import {
  addCustomCar,
  deleteCustomCar,
  isCustomCarId,
  updateCustomCar,
} from '../lib/customCars'
import {
  listBrands,
  searchCars,
  type CatalogSortKey,
} from '../lib/catalog'
import {
  BODY_TYPE_LABELS,
  BODY_TYPE_OPTIONS,
  formatDimsCompact,
  formatYearRange,
  POWERTRAIN_LABELS,
  POWERTRAIN_OPTIONS,
  SORT_OPTIONS,
} from '../lib/labels'
import type { BodyType, CarModel, Powertrain } from '../types/car'
import { CustomCarModal } from './CustomCarModal'

export interface CarPickerModalProps {
  open: boolean
  title: string
  selectedId?: string
  /** Single id to hide from results (pair comparison). */
  excludeId?: string
  /** Multiple ids to hide (multi-car lineup). Merged with `excludeId`. */
  excludeIds?: readonly string[]
  /**
   * Combined catalog (custom + built-in). Defaults to built-in `cars`.
   * Pass `allCars` from `useCustomCars` so personalizados appear in search.
   */
  catalog?: readonly CarModel[]
  /**
   * Persist a created/updated custom car. Defaults to localStorage helpers.
   * Parent should update React state when provided.
   */
  onPersistCustomCar?: (car: CarModel) => void
  /**
   * Delete a custom car. Defaults to localStorage helper.
   * Parent should update React state when provided.
   */
  onDeleteCustomCar?: (carId: string) => void
  onClose: () => void
  onSelect: (carId: string) => void
}

const EMPTY_FILTERS = {
  brand: '' as string,
  bodyType: '' as '' | BodyType,
  powertrain: '' as '' | Powertrain,
  missingOnCarsized: false,
}

/**
 * Searchable catalog picker with brand / body / powertrain filters,
 * custom-car create/edit/delete, and a "Só fora do CarSized" toggle.
 */
export function CarPickerModal({
  open,
  title,
  selectedId,
  excludeId,
  excludeIds,
  catalog = cars,
  onPersistCustomCar,
  onDeleteCustomCar,
  onClose,
  onSelect,
}: CarPickerModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const searchRef = useRef<HTMLInputElement>(null)
  const titleId = useId()

  const [query, setQuery] = useState('')
  const [brand, setBrand] = useState(EMPTY_FILTERS.brand)
  const [bodyType, setBodyType] = useState(EMPTY_FILTERS.bodyType)
  const [powertrain, setPowertrain] = useState(EMPTY_FILTERS.powertrain)
  const [missingOnly, setMissingOnly] = useState(
    EMPTY_FILTERS.missingOnCarsized,
  )
  const [sortBy, setSortBy] = useState<CatalogSortKey>('name')
  const [customModalMode, setCustomModalMode] = useState<
    'closed' | 'create' | 'edit'
  >('closed')
  const [editingCar, setEditingCar] = useState<CarModel | null>(null)

  const brands = useMemo(() => listBrands(catalog), [catalog])

  const blockedIds = useMemo(() => {
    const ids = new Set<string>()
    if (excludeId) ids.add(excludeId)
    for (const id of excludeIds ?? []) ids.add(id)
    return ids
  }, [excludeId, excludeIds])

  const results = useMemo(() => {
    return searchCars(catalog, {
      query,
      filters: {
        brand: brand || undefined,
        bodyType: bodyType || undefined,
        powertrain: powertrain || undefined,
        missingOnCarsized: missingOnly ? true : undefined,
      },
      sortBy,
      sortDirection: sortBy === 'name' ? 'asc' : 'desc',
    }).filter((car) => !blockedIds.has(car.id))
  }, [
    catalog,
    query,
    brand,
    bodyType,
    powertrain,
    missingOnly,
    sortBy,
    blockedIds,
  ])

  const hasActiveFilters =
    Boolean(query.trim()) ||
    Boolean(brand) ||
    Boolean(bodyType) ||
    Boolean(powertrain) ||
    missingOnly

  function clearFilters() {
    setQuery('')
    setBrand('')
    setBodyType('')
    setPowertrain('')
    setMissingOnly(false)
    setSortBy('name')
    searchRef.current?.focus()
  }

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return

    if (open) {
      if (!dialog.open) dialog.showModal()
      requestAnimationFrame(() => searchRef.current?.focus())
    } else if (dialog.open) {
      dialog.close()
    }
  }, [open])

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return

    const handleClose = () => {
      onClose()
    }

    dialog.addEventListener('close', handleClose)
    return () => dialog.removeEventListener('close', handleClose)
  }, [onClose])

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog || !open) return
    if ('closedBy' in HTMLDialogElement.prototype) return

    let pressedOutside = false
    const outside = (event: PointerEvent) => {
      const rect = dialog.getBoundingClientRect()
      return (
        event.clientX < rect.left ||
        event.clientX > rect.right ||
        event.clientY < rect.top ||
        event.clientY > rect.bottom
      )
    }

    const onPointerDown = (event: PointerEvent) => {
      pressedOutside = outside(event)
    }
    const onPointerUp = (event: PointerEvent) => {
      if (pressedOutside && outside(event)) dialog.close()
    }

    dialog.addEventListener('pointerdown', onPointerDown)
    dialog.addEventListener('pointerup', onPointerUp)
    return () => {
      dialog.removeEventListener('pointerdown', onPointerDown)
      dialog.removeEventListener('pointerup', onPointerUp)
    }
  }, [open])

  function handleSelect(car: CarModel) {
    onSelect(car.id)
    dialogRef.current?.close()
  }

  function openCreateCustom() {
    setEditingCar(null)
    setCustomModalMode('create')
  }

  function openEditCustom(car: CarModel, event: ReactMouseEvent) {
    event.preventDefault()
    event.stopPropagation()
    setEditingCar(car)
    setCustomModalMode('edit')
  }

  function handleDeleteCustom(car: CarModel, event: ReactMouseEvent) {
    event.preventDefault()
    event.stopPropagation()
    if (onDeleteCustomCar) onDeleteCustomCar(car.id)
    else deleteCustomCar(car.id)
  }

  function handleCustomSave(car: CarModel) {
    if (onPersistCustomCar) onPersistCustomCar(car)
    else if (editingCar) updateCustomCar(car)
    else addCustomCar(car)

    setCustomModalMode('closed')
    setEditingCar(null)

    // Auto-select into the active picker slot after create (and after edit).
    onSelect(car.id)
    dialogRef.current?.close()
  }

  function handleCustomDelete(carId: string) {
    if (onDeleteCustomCar) onDeleteCustomCar(carId)
    else deleteCustomCar(carId)
    setCustomModalMode('closed')
    setEditingCar(null)
  }

  const customModalOpen = customModalMode !== 'closed'

  return (
    <>
      <dialog
        ref={dialogRef}
        aria-labelledby={titleId}
        closedby="any"
        className="car-picker-dialog m-0 max-h-[min(92vh,52rem)] w-[min(100vw-1.5rem,40rem)] max-w-[calc(100vw-1.5rem)] overflow-hidden rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-0 text-[var(--color-ink)] shadow-2xl open:flex open:flex-col sm:max-h-[min(88vh,52rem)]"
        data-testid="car-picker-modal"
      >
        <header className="flex items-start justify-between gap-3 border-b border-[var(--color-border)] px-4 py-3 sm:px-5">
          <div className="min-w-0">
            <h1 id={titleId} className="font-display text-lg font-bold">
              {title}
            </h1>
            <p className="text-sm text-[var(--color-muted)]">
              Busque o catálogo ou adicione um carro personalizado
            </p>
          </div>
          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            className="rounded-lg p-2 text-[var(--color-muted)] transition hover:bg-[var(--color-accent-soft)] hover:text-[var(--color-ink)]"
            aria-label="Fechar seletor de carros"
          >
            <X className="size-5" aria-hidden="true" />
          </button>
        </header>

        <div className="flex flex-col gap-3 border-b border-[var(--color-border)] px-4 py-3 sm:px-5">
          <button
            type="button"
            onClick={openCreateCustom}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-[var(--color-accent)] bg-[var(--color-accent-soft)] px-3 py-2.5 text-sm font-semibold text-[var(--color-accent)] transition hover:brightness-105"
            data-testid="add-custom-car-button"
          >
            <Plus className="size-4" aria-hidden="true" />
            Adicionar carro personalizado
          </button>

          <label className="relative block">
            <span className="sr-only">Buscar carros</span>
            <Search
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[var(--color-muted)]"
              aria-hidden="true"
            />
            <input
              ref={searchRef}
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Buscar marca, modelo…"
              autoComplete="off"
              className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] py-2.5 pr-3 pl-10 text-sm outline-none transition focus:border-[var(--color-accent)]"
              data-testid="car-picker-search"
            />
          </label>

          <div className="grid gap-2 sm:grid-cols-2">
            <label className="flex flex-col gap-1 text-xs font-medium text-[var(--color-muted)]">
              Marca
              <select
                value={brand}
                onChange={(event) => setBrand(event.target.value)}
                className="rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] px-2.5 py-2 text-sm text-[var(--color-ink)]"
                data-testid="filter-brand"
              >
                <option value="">Todas</option>
                {brands.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1 text-xs font-medium text-[var(--color-muted)]">
              Ordenar
              <select
                value={sortBy}
                onChange={(event) =>
                  setSortBy(event.target.value as CatalogSortKey)
                }
                className="rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] px-2.5 py-2 text-sm text-[var(--color-ink)]"
                data-testid="filter-sort"
              >
                {SORT_OPTIONS.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1 text-xs font-medium text-[var(--color-muted)]">
              Carroceria
              <select
                value={bodyType}
                onChange={(event) =>
                  setBodyType(event.target.value as '' | BodyType)
                }
                className="rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] px-2.5 py-2 text-sm text-[var(--color-ink)]"
                data-testid="filter-body"
              >
                <option value="">Todas</option>
                {BODY_TYPE_OPTIONS.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1 text-xs font-medium text-[var(--color-muted)]">
              Motorização
              <select
                value={powertrain}
                onChange={(event) =>
                  setPowertrain(event.target.value as '' | Powertrain)
                }
                className="rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] px-2.5 py-2 text-sm text-[var(--color-ink)]"
                data-testid="filter-powertrain"
              >
                <option value="">Todas</option>
                {POWERTRAIN_OPTIONS.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-[var(--color-ink)]">
              <input
                type="checkbox"
                checked={missingOnly}
                onChange={(event) => setMissingOnly(event.target.checked)}
                className="size-4 accent-[var(--color-accent)]"
                data-testid="filter-missing-carsized"
              />
              Só fora do CarSized
            </label>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="text-sm font-semibold text-[var(--color-accent)] hover:underline"
                data-testid="clear-filters"
              >
                Limpar filtros
              </button>
            )}
          </div>

          <p
            className="text-sm text-[var(--color-muted)]"
            data-testid="result-count"
            aria-live="polite"
          >
            {results.length}{' '}
            {results.length === 1 ? 'modelo encontrado' : 'modelos encontrados'}
          </p>
        </div>

        <ul
          className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 py-2 sm:px-3"
          role="listbox"
          aria-label="Resultados do catálogo"
        >
          {results.length === 0 ? (
            <li className="flex flex-col items-center gap-3 px-3 py-8 text-center">
              <p className="text-sm text-[var(--color-muted)]">
                Nenhum carro combina com esses filtros.
              </p>
              <button
                type="button"
                onClick={openCreateCustom}
                className="inline-flex items-center gap-2 rounded-xl bg-[var(--color-accent)] px-3.5 py-2 text-sm font-semibold text-[var(--color-on-accent)]"
                data-testid="add-custom-car-empty"
              >
                <Plus className="size-4" aria-hidden="true" />
                Adicionar carro personalizado
              </button>
            </li>
          ) : (
            results.map((car) => {
              const selected = car.id === selectedId
              const custom = isCustomCarId(car.id)
              return (
                <li key={car.id} className="relative">
                  <button
                    type="button"
                    role="option"
                    aria-selected={selected}
                    onClick={() => handleSelect(car)}
                    className={
                      selected
                        ? 'flex w-full flex-col gap-1 rounded-xl bg-[var(--color-accent-soft)] px-3 py-2.5 pr-20 text-left transition'
                        : 'flex w-full flex-col gap-1 rounded-xl px-3 py-2.5 pr-20 text-left transition hover:bg-[color-mix(in_oklab,var(--color-accent-soft)_55%,transparent)]'
                    }
                    data-testid={`car-option-${car.id}`}
                  >
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="font-display text-sm font-semibold text-[var(--color-ink)]">
                        {car.brand} {car.model}
                      </span>
                      {custom ? (
                        <span
                          className="rounded-md bg-[color-mix(in_oklab,var(--color-accent)_18%,transparent)] px-1.5 py-0.5 text-[10px] font-bold tracking-wide text-[var(--color-accent)] uppercase"
                          data-testid={`custom-car-pill-${car.id}`}
                        >
                          Personalizado
                        </span>
                      ) : null}
                      {car.missingOnCarsized && !custom ? (
                        <span className="rounded-md bg-[color-mix(in_oklab,#c2410c_18%,transparent)] px-1.5 py-0.5 text-[10px] font-bold tracking-wide text-[#c2410c] uppercase">
                          Fora do CarSized
                        </span>
                      ) : null}
                    </span>
                    <span className="flex flex-wrap gap-1.5 text-xs text-[var(--color-muted)]">
                      <span>
                        {formatYearRange(car.yearStart, car.yearEnd)}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{BODY_TYPE_LABELS[car.bodyType]}</span>
                      <span aria-hidden="true">·</span>
                      <span>{POWERTRAIN_LABELS[car.powertrain]}</span>
                    </span>
                    <span className="text-xs font-medium tabular-nums text-[var(--color-ink)]">
                      C × L × A · {formatDimsCompact(car.dimensions)}
                    </span>
                  </button>

                  {custom ? (
                    <div className="absolute top-2 right-2 flex items-center gap-1">
                      <button
                        type="button"
                        onClick={(event) => openEditCustom(car, event)}
                        className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-1.5 text-[var(--color-muted)] transition hover:text-[var(--color-ink)]"
                        aria-label={`Editar ${car.brand} ${car.model}`}
                        data-testid={`edit-custom-car-${car.id}`}
                      >
                        <Pencil className="size-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={(event) => handleDeleteCustom(car, event)}
                        className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-1.5 text-[var(--color-muted)] transition hover:text-[#b91c1c]"
                        aria-label={`Excluir ${car.brand} ${car.model}`}
                        data-testid={`delete-custom-car-${car.id}`}
                      >
                        <Trash2 className="size-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  ) : null}
                </li>
              )
            })
          )}
        </ul>
      </dialog>

      {customModalOpen ? (
        <CustomCarModal
          key={
            customModalMode === 'edit'
              ? `edit-${editingCar?.id ?? 'unknown'}`
              : 'create'
          }
          open
          car={customModalMode === 'edit' ? editingCar : null}
          onClose={() => {
            setCustomModalMode('closed')
            setEditingCar(null)
          }}
          onSave={handleCustomSave}
          onDelete={
            customModalMode === 'edit' ? handleCustomDelete : undefined
          }
        />
      ) : null}
    </>
  )
}
