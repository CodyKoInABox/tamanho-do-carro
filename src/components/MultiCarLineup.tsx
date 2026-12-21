import {
  ArrowDown,
  ArrowLeftRight,
  ArrowUp,
  Camera,
  ChevronLeft,
  ChevronRight,
  Download,
  Link2,
  Plus,
  Ruler,
  Trash2,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { getCarById } from '../data/cars'
import {
  DEFAULT_LINEUP_CAR_IDS,
  lineupPresets,
} from '../data/presets'
import {
  getCarGraphicSizePx,
  hasPhotoForView,
  type CarView,
} from '../lib/carGraphic'
import {
  hasLocalCustomPhotoOnCar,
  mergeCarWithCustomPhotos,
  toCustomPhotoView,
} from '../lib/customPhotoStorage'
import { downloadLineupImage } from '../lib/exportComparisonImage'
import { downloadLineupScalePng } from '../lib/lineupExport'
import {
  LINEUP_MAX_CARS,
  LINEUP_MIN_CARS,
  lineupColorAt,
  lineupPixelsPerMm,
} from '../lib/lineupScale'
import {
  LINEUP_SORT_OPTIONS,
  sortLineupCars,
  type LineupSortDirection,
  type LineupSortMetric,
} from '../lib/lineupSort'
import {
  LINEUP_CONVOY_GAP_MM,
  computeLineupStats,
  formatConvoyLengthLabel,
  lineupStatsCarLabel,
} from '../lib/lineupStats'
import type { CarModel } from '../types/car'
import { CarGraphic } from './CarGraphic'
import { CarPickerModal } from './CarPickerModal'
import { LineupSpecsMatrix } from './LineupSpecsMatrix'
import { PhotoCalibrationModal } from './PhotoCalibrationModal'

export type LineupLayout = 'side-by-side' | 'stacked-rear'
/** Auto uses cutout photos when available; Silhueta forces SVG profiles. */
export type LineupVisualMode = 'auto' | 'silhouette'

const VIEW_OPTIONS: { id: CarView; label: string }[] = [
  { id: 'side', label: 'Lateral' },
  { id: 'front', label: 'Frontal' },
  { id: 'rear', label: 'Traseira' },
  { id: 'top', label: 'Superior' },
]

const LAYOUT_OPTIONS: { id: LineupLayout; label: string }[] = [
  { id: 'side-by-side', label: 'Lado a lado' },
  { id: 'stacked-rear', label: 'Empilhado alinhado pela traseira' },
]

const VISUAL_OPTIONS: { id: LineupVisualMode; label: string }[] = [
  { id: 'auto', label: 'Auto' },
  { id: 'silhouette', label: 'Silhueta' },
]

function SegmentedControl<T extends string>({
  legend,
  options,
  value,
  onChange,
  name,
}: {
  legend: string
  options: { id: T; label: string }[]
  value: T
  onChange: (next: T) => void
  name: string
}) {
  return (
    <fieldset className="min-w-0" name={name}>
      <legend className="sr-only">{legend}</legend>
      <div className="inline-flex max-w-full flex-wrap gap-1 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-1">
        {options.map((option) => {
          const active = option.id === value
          return (
            <button
              key={option.id}
              type="button"
              aria-pressed={active}
              onClick={() => onChange(option.id)}
              className={
                active
                  ? 'rounded-lg bg-[var(--color-accent)] px-3 py-1.5 text-sm font-semibold text-[var(--color-on-accent)] transition'
                  : 'rounded-lg px-3 py-1.5 text-sm font-medium text-[var(--color-muted)] transition hover:bg-[var(--color-accent-soft)] hover:text-[var(--color-ink)]'
              }
            >
              {option.label}
            </button>
          )
        })}
      </div>
    </fieldset>
  )
}

function resolveLineupCars(
  ids: readonly string[],
  resolveCar: (id: string) => CarModel | undefined = getCarById,
): CarModel[] {
  return ids
    .map((id) => resolveCar(id))
    .filter((car): car is CarModel => car != null)
}

export interface MultiCarLineupProps {
  className?: string
  /** Controlled car IDs (2–4). Falls back to the default lineup when omitted. */
  carIds?: string[]
  onCarIdsChange?: (carIds: string[]) => void
  view?: CarView
  onViewChange?: (view: CarView) => void
  layout?: LineupLayout
  onLayoutChange?: (layout: LineupLayout) => void
  /** Copy a shareable lineup URL (parent builds the URL). */
  onCopyLink?: () => void | Promise<void>
  /** Open the first two lineup cars in the 2-car comparator. */
  onCompareFirstTwo?: (car1Id: string, car2Id: string) => void
  /**
   * Bumps when App (or tests) need the lineup to re-merge local custom photos
   * from localStorage without changing car IDs.
   */
  customPhotoRevision?: number
  /** Notify parent after a local photo is applied or removed. */
  onCustomPhotosChange?: () => void
  /** Combined catalog (custom + built-in) for the picker. */
  catalog?: readonly CarModel[]
  /** Resolve car ids including user-defined custom cars. */
  resolveCar?: (id: string) => CarModel | undefined
  onPersistCustomCar?: (car: CarModel) => void
  onDeleteCustomCar?: (carId: string) => void
}

/**
 * Multi-car Brazilian lineup (2–4 cars) on one shared true-to-scale stage,
 * with presets, reorder controls, and a specs comparison matrix.
 */
export function MultiCarLineup({
  className,
  carIds: carIdsProp,
  onCarIdsChange,
  view: viewProp,
  onViewChange,
  layout: layoutProp,
  onLayoutChange,
  onCopyLink,
  onCompareFirstTwo,
  customPhotoRevision = 0,
  onCustomPhotosChange,
  catalog,
  resolveCar = getCarById,
  onPersistCustomCar,
  onDeleteCustomCar,
}: MultiCarLineupProps) {
  const [uncontrolledCarIds, setUncontrolledCarIds] = useState<string[]>(() => [
    ...DEFAULT_LINEUP_CAR_IDS,
  ])
  const [uncontrolledView, setUncontrolledView] = useState<CarView>('side')
  const [uncontrolledLayout, setUncontrolledLayout] =
    useState<LineupLayout>('side-by-side')
  const [pickerMode, setPickerMode] = useState<
    null | { type: 'add' } | { type: 'replace'; index: number }
  >(null)
  const [copied, setCopied] = useState(false)
  const [exporting, setExporting] = useState(false)
  const [exportFormat, setExportFormat] = useState<'png' | 'svg' | null>(null)
  const [exportingScalePng, setExportingScalePng] = useState(false)
  const [visualMode, setVisualMode] = useState<LineupVisualMode>('auto')
  const [localPhotoTick, setLocalPhotoTick] = useState(0)
  const [calibrateCarId, setCalibrateCarId] = useState<string | null>(null)
  const [sortMetric, setSortMetric] = useState<LineupSortMetric | null>(null)
  const [sortDirection, setSortDirection] =
    useState<LineupSortDirection>('desc')

  const carIds = carIdsProp ?? uncontrolledCarIds
  const view = viewProp ?? uncontrolledView
  const layout = layoutProp ?? uncontrolledLayout
  const preferSilhouette = visualMode === 'silhouette'
  const photoRevision = customPhotoRevision + localPhotoTick

  function setCarIds(next: string[] | ((current: string[]) => string[])) {
    const resolved = typeof next === 'function' ? next(carIds) : next
    if (onCarIdsChange) onCarIdsChange(resolved)
    else setUncontrolledCarIds(resolved)
  }

  function setView(next: CarView) {
    if (onViewChange) onViewChange(next)
    else setUncontrolledView(next)
  }

  function setLayout(next: LineupLayout) {
    if (onLayoutChange) onLayoutChange(next)
    else setUncontrolledLayout(next)
  }

  useEffect(() => {
    if (!copied) return
    const timer = window.setTimeout(() => setCopied(false), 1800)
    return () => window.clearTimeout(timer)
  }, [copied])

  const cars = useMemo(() => {
    return resolveLineupCars(carIds, resolveCar).map(mergeCarWithCustomPhotos)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- photoRevision bump
  }, [carIds, photoRevision, resolveCar])
  const hasAnyPhoto = useMemo(
    () => cars.some((car) => hasPhotoForView(car, view)),
    [cars, view],
  )
  const calibrateCar = calibrateCarId
    ? (cars.find((car) => car.id === calibrateCarId) ??
      resolveCar(calibrateCarId) ??
      null)
    : null
  const activePresetId = useMemo(() => {
    return (
      lineupPresets.find(
        (preset) =>
          preset.carIds.length === carIds.length &&
          preset.carIds.every((id, i) => id === carIds[i]),
      )?.id ?? null
    )
  }, [carIds])

  const stageRef = useRef<HTMLDivElement>(null)
  const [stageWidth, setStageWidth] = useState(720)

  useEffect(() => {
    const node = stageRef.current
    if (!node) return
    const update = () => setStageWidth(node.clientWidth || 720)
    update()
    const observer = new ResizeObserver(update)
    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  const paddingPx = 40
  const carGapPx = 28
  const scale = useMemo(
    () => lineupPixelsPerMm(cars, view, stageWidth, paddingPx),
    [cars, view, stageWidth],
  )

  const sizes = useMemo(
    () => cars.map((car) => getCarGraphicSizePx(car, view, scale)),
    [cars, view, scale],
  )
  const maxHeightPx = Math.max(0, ...sizes.map((s) => s.heightPx))
  const maxWidthPx = Math.max(0, ...sizes.map((s) => s.widthPx))
  const meterPx = 1000 * scale

  const sideBySideWidth =
    paddingPx * 2 +
    sizes.reduce((sum, s) => sum + s.widthPx, 0) +
    Math.max(0, cars.length - 1) * carGapPx

  const stackedRowHeight = maxHeightPx + 44
  const stackedHeight = cars.length * stackedRowHeight + 48
  const stageHeight =
    layout === 'side-by-side'
      ? Math.max(maxHeightPx + 72, 220)
      : Math.max(stackedHeight + 36, 220)

  function applyPreset(presetId: string) {
    const preset = lineupPresets.find((p) => p.id === presetId)
    if (!preset) return
    setCarIds([...preset.carIds])
  }

  function removeAt(index: number) {
    if (carIds.length <= LINEUP_MIN_CARS) return
    setCarIds((current) => current.filter((_, i) => i !== index))
  }

  function move(index: number, direction: -1 | 1) {
    const next = index + direction
    if (next < 0 || next >= carIds.length) return
    setCarIds((current) => {
      const copy = [...current]
      const tmp = copy[index]!
      copy[index] = copy[next]!
      copy[next] = tmp
      return copy
    })
  }

  function replaceAt(index: number, carId: string) {
    setCarIds((current) => {
      if (current.includes(carId) && current[index] !== carId) return current
      const copy = [...current]
      copy[index] = carId
      return copy
    })
  }

  function addCar(carId: string) {
    setCarIds((current) => {
      if (current.length >= LINEUP_MAX_CARS) return current
      if (current.includes(carId)) return current
      return [...current, carId]
    })
  }

  const pickerExcludeIds = useMemo(() => {
    if (!pickerMode) return [] as string[]
    if (pickerMode.type === 'add') return carIds
    return carIds.filter((_, i) => i !== pickerMode.index)
  }, [pickerMode, carIds])

  const canAdd = carIds.length < LINEUP_MAX_CARS
  const canRemove = carIds.length > LINEUP_MIN_CARS

  async function handleCopyLink() {
    if (!onCopyLink) return
    await onCopyLink()
    setCopied(true)
  }

  async function handleDownload() {
    if (exporting || cars.length < LINEUP_MIN_CARS) return
    setExporting(true)
    try {
      const format = await downloadLineupImage({
        cars,
        view,
        layout,
      })
      setExportFormat(format)
    } finally {
      setExporting(false)
    }
  }

  async function handleDownloadScalePng() {
    if (exportingScalePng || cars.length < LINEUP_MIN_CARS) return
    setExportingScalePng(true)
    try {
      await downloadLineupScalePng({ cars })
    } finally {
      setExportingScalePng(false)
    }
  }

  function applySort(
    metric: LineupSortMetric,
    direction: LineupSortDirection,
  ) {
    const sorted = sortLineupCars(cars, metric, direction)
    setCarIds(sorted.map((car) => car.id))
    setSortMetric(metric)
    setSortDirection(direction)
  }

  function handleSortMetric(metric: LineupSortMetric) {
    const direction =
      sortMetric === metric ? sortDirection : ('desc' as const)
    applySort(metric, direction)
  }

  function handleSortDirectionToggle() {
    const next: LineupSortDirection =
      sortDirection === 'asc' ? 'desc' : 'asc'
    const metric = sortMetric ?? 'lengthMm'
    applySort(metric, next)
  }

  function handleCompareFirstTwo() {
    if (!onCompareFirstTwo || carIds.length < 2) return
    onCompareFirstTwo(carIds[0]!, carIds[1]!)
  }

  const groupStats = useMemo(() => computeLineupStats(cars), [cars])

  function handleCompareExtremes() {
    if (!onCompareFirstTwo || !groupStats) return
    onCompareFirstTwo(groupStats.longest.id, groupStats.shortest.id)
  }

  const rootClass = ['flex flex-col gap-6', className].filter(Boolean).join(' ')

  return (
    <section
      className={rootClass}
      aria-labelledby="lineup-titulo"
      data-testid="multi-car-lineup"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1
            id="lineup-titulo"
            className="font-display text-3xl font-bold tracking-tight text-[var(--color-ink)] sm:text-4xl"
          >
            Linha comparativa
          </h1>
          <p className="mt-3 max-w-2xl text-base text-[var(--color-muted)] sm:text-lg">
            Compare até {LINEUP_MAX_CARS} carros brasileiros na mesma escala 1:1
            — comprimento, largura e altura em milímetros oficiais.
          </p>
        </div>
        <div
          className="flex flex-wrap items-center gap-2"
          data-testid="lineup-share-actions"
        >
          {onCompareFirstTwo ? (
            <button
              type="button"
              onClick={handleCompareFirstTwo}
              className="inline-flex items-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm font-semibold text-[var(--color-ink)] transition hover:bg-[var(--color-accent-soft)]"
              aria-label="Comparar os dois primeiros carros da linha 2 a 2"
              data-testid="lineup-compare-first-two"
            >
              <ArrowLeftRight className="size-4" aria-hidden="true" />
              Comparar esses 2
            </button>
          ) : null}
          {onCopyLink ? (
            <button
              type="button"
              onClick={() => {
                void handleCopyLink()
              }}
              className="inline-flex items-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm font-semibold text-[var(--color-ink)] transition hover:bg-[var(--color-accent-soft)]"
              aria-label="Copiar link da linha"
              data-testid="lineup-copy-link"
            >
              <Link2 className="size-4" aria-hidden="true" />
              {copied ? 'Link copiado!' : 'Copiar link'}
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => {
              void handleDownload()
            }}
            disabled={exporting}
            className="inline-flex items-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm font-semibold text-[var(--color-ink)] transition hover:bg-[var(--color-accent-soft)] disabled:opacity-60"
            aria-label="Baixar imagem da linha"
            data-testid="lineup-download-png"
            data-export-format={exportFormat ?? undefined}
          >
            <Download className="size-4" aria-hidden="true" />
            {exporting ? 'Gerando…' : 'Baixar PNG'}
          </button>
          <button
            type="button"
            onClick={() => {
              void handleDownloadScalePng()
            }}
            disabled={exportingScalePng}
            className="inline-flex items-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm font-semibold text-[var(--color-ink)] transition hover:bg-[var(--color-accent-soft)] disabled:opacity-60"
            aria-label="Baixar PNG da linha em alta resolução"
            data-testid="lineup-download-scale-png"
          >
            <Download className="size-4" aria-hidden="true" />
            {exportingScalePng ? 'Gerando…' : 'Baixar PNG da linha'}
          </button>
        </div>
      </div>

      <div>
        <p className="mb-2 text-sm font-medium text-[var(--color-muted)]">
          Linhas rápidas
        </p>
        <div
          className="flex gap-2 overflow-x-auto pb-1"
          role="group"
          aria-label="Presets de linha comparativa"
          data-testid="lineup-presets"
        >
          {lineupPresets.map((preset) => {
            const active = preset.id === activePresetId
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => applyPreset(preset.id)}
                aria-pressed={active}
                data-testid={`lineup-preset-${preset.id}`}
                className={
                  active
                    ? 'shrink-0 rounded-full bg-[var(--color-accent)] px-3.5 py-1.5 text-sm font-semibold text-[var(--color-on-accent)]'
                    : 'shrink-0 rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-1.5 text-sm font-medium text-[var(--color-muted)] transition hover:border-[var(--color-accent)] hover:text-[var(--color-ink)]'
                }
              >
                {preset.title}
              </button>
            )
          })}
        </div>
      </div>

      <div
        className="flex flex-col gap-3"
        data-testid="lineup-slots"
        aria-label="Carros da linha"
      >
        {cars.map((car, index) => {
          const color = lineupColorAt(index)
          return (
            <div
              key={`${car.id}-${index}`}
              className="flex flex-wrap items-center gap-2 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2.5 sm:gap-3"
              data-testid={`lineup-slot-${index}`}
            >
              <span
                className="size-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: color }}
                aria-hidden="true"
              />
              <button
                type="button"
                className="min-w-0 flex-1 text-left"
                onClick={() =>
                  setPickerMode({ type: 'replace', index })
                }
                data-testid={`lineup-change-${index}`}
              >
                <span className="block truncate font-display text-sm font-semibold text-[var(--color-ink)]">
                  {car.brand} {car.model}
                </span>
                <span className="block truncate text-xs text-[var(--color-muted)]">
                  Trocar modelo
                </span>
              </button>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  aria-label={`Foto real / calibrar foto de ${car.brand} ${car.model}`}
                  onClick={() => setCalibrateCarId(car.id)}
                  data-testid={`lineup-foto-real-${index}`}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--color-border)] px-2.5 py-1.5 text-xs font-semibold text-[var(--color-ink)] transition hover:bg-[var(--color-accent-soft)]"
                >
                  <Camera className="size-3.5" aria-hidden="true" />
                  Foto real
                </button>
                <button
                  type="button"
                  aria-label={`Mover ${car.brand} ${car.model} para a esquerda`}
                  disabled={index === 0}
                  onClick={() => move(index, -1)}
                  data-testid={`lineup-move-left-${index}`}
                  className="inline-flex size-9 items-center justify-center rounded-xl border border-[var(--color-border)] text-[var(--color-ink)] transition hover:bg-[var(--color-accent-soft)] disabled:opacity-40"
                >
                  <ChevronLeft className="size-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label={`Mover ${car.brand} ${car.model} para a direita`}
                  disabled={index === cars.length - 1}
                  onClick={() => move(index, 1)}
                  data-testid={`lineup-move-right-${index}`}
                  className="inline-flex size-9 items-center justify-center rounded-xl border border-[var(--color-border)] text-[var(--color-ink)] transition hover:bg-[var(--color-accent-soft)] disabled:opacity-40"
                >
                  <ChevronRight className="size-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label={`Remover ${car.brand} ${car.model} da linha`}
                  disabled={!canRemove}
                  onClick={() => removeAt(index)}
                  data-testid={`lineup-remove-${index}`}
                  className="inline-flex size-9 items-center justify-center rounded-xl border border-[var(--color-border)] text-[var(--color-ink)] transition hover:bg-[var(--color-accent-soft)] disabled:opacity-40"
                >
                  <Trash2 className="size-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          )
        })}

        {canAdd ? (
          <button
            type="button"
            onClick={() => setPickerMode({ type: 'add' })}
            data-testid="lineup-add-car"
            className="inline-flex items-center justify-center gap-2 rounded-2xl border border-dashed border-[var(--color-border)] bg-[var(--color-bg)] px-4 py-3 text-sm font-semibold text-[var(--color-accent)] transition hover:border-[var(--color-accent)] hover:bg-[var(--color-accent-soft)]"
          >
            <Plus className="size-4" aria-hidden="true" />
            Adicionar carro ({cars.length}/{LINEUP_MAX_CARS})
          </button>
        ) : (
          <p
            className="text-center text-xs text-[var(--color-muted)]"
            data-testid="lineup-full-hint"
          >
            Linha cheia ({LINEUP_MAX_CARS}/{LINEUP_MAX_CARS}). Remova um carro
            para adicionar outro.
          </p>
        )}
      </div>

      <div
        className="flex flex-wrap items-center gap-2"
        data-testid="lineup-sort-bar"
        role="group"
        aria-label="Ordenar linha por tamanho"
      >
        <span className="text-sm font-medium text-[var(--color-muted)]">
          Ordenar:
        </span>
        <div className="inline-flex max-w-full flex-wrap gap-1 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-1">
          {LINEUP_SORT_OPTIONS.map((option) => {
            const active = sortMetric === option.id
            return (
              <button
                key={option.id}
                type="button"
                aria-pressed={active}
                onClick={() => handleSortMetric(option.id)}
                data-testid={`lineup-sort-${option.id}`}
                className={
                  active
                    ? 'rounded-lg bg-[var(--color-accent)] px-2.5 py-1.5 text-sm font-semibold text-[var(--color-on-accent)] transition'
                    : 'rounded-lg px-2.5 py-1.5 text-sm font-medium text-[var(--color-muted)] transition hover:bg-[var(--color-accent-soft)] hover:text-[var(--color-ink)]'
                }
              >
                {option.label}
              </button>
            )
          })}
          <button
            type="button"
            onClick={handleSortDirectionToggle}
            aria-label={
              sortDirection === 'asc'
                ? 'Ordem crescente — clicar para decrescente'
                : 'Ordem decrescente — clicar para crescente'
            }
            data-testid="lineup-sort-direction"
            data-direction={sortDirection}
            className="inline-flex size-9 items-center justify-center rounded-lg text-[var(--color-ink)] transition hover:bg-[var(--color-accent-soft)]"
          >
            {sortDirection === 'asc' ? (
              <ArrowUp className="size-4" aria-hidden="true" />
            ) : (
              <ArrowDown className="size-4" aria-hidden="true" />
            )}
            <span className="sr-only">
              {sortDirection === 'asc' ? '↑' : '↓'}
            </span>
          </button>
        </div>
      </div>

      {groupStats ? (
        <div
          className="flex flex-col gap-3 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-3 sm:px-4"
          data-testid="lineup-group-summary"
          aria-labelledby="lineup-group-summary-title"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2
              id="lineup-group-summary-title"
              className="font-display text-sm font-semibold tracking-tight text-[var(--color-ink)] sm:text-base"
            >
              Resumo do Grupo &amp; Comboio em Fila
            </h2>
            {onCompareFirstTwo &&
            groupStats.longest.id !== groupStats.shortest.id ? (
              <button
                type="button"
                onClick={handleCompareExtremes}
                className="inline-flex items-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-1.5 text-xs font-semibold text-[var(--color-ink)] transition hover:bg-[var(--color-accent-soft)] sm:text-sm"
                aria-label={`Comparar extremos: ${lineupStatsCarLabel(groupStats.longest)} × ${lineupStatsCarLabel(groupStats.shortest)}`}
                data-testid="lineup-compare-extremes"
              >
                <ArrowLeftRight className="size-3.5" aria-hidden="true" />
                Comparar extremos (maior × menor)
              </button>
            ) : null}
          </div>
          <ul
            className="m-0 flex list-none flex-wrap gap-2 p-0"
            data-testid="lineup-group-summary-pills"
          >
            <li
              className="inline-flex max-w-full items-baseline gap-1.5 rounded-lg border border-[var(--color-accent)]/30 bg-[var(--color-accent-soft)] px-2.5 py-1 text-xs font-semibold text-[var(--color-accent)]"
              data-testid="lineup-stat-longest"
            >
              <span className="shrink-0 opacity-80">Mais longo</span>
              <span className="truncate text-[var(--color-ink)]">
                {lineupStatsCarLabel(groupStats.longest)}
              </span>
            </li>
            <li
              className="inline-flex max-w-full items-baseline gap-1.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] px-2.5 py-1 text-xs font-semibold text-[var(--color-muted)]"
              data-testid="lineup-stat-shortest"
            >
              <span className="shrink-0 opacity-80">Mais curto</span>
              <span className="truncate text-[var(--color-ink)]">
                {lineupStatsCarLabel(groupStats.shortest)}
              </span>
            </li>
            <li
              className="inline-flex max-w-full items-baseline gap-1.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] px-2.5 py-1 text-xs font-semibold text-[var(--color-muted)]"
              data-testid="lineup-stat-widest"
            >
              <span className="shrink-0 opacity-80">Mais largo</span>
              <span className="truncate text-[var(--color-ink)]">
                {lineupStatsCarLabel(groupStats.widest)}
              </span>
            </li>
            {groupStats.largestTrunk ? (
              <li
                className="inline-flex max-w-full items-baseline gap-1.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] px-2.5 py-1 text-xs font-semibold text-[var(--color-muted)]"
                data-testid="lineup-stat-largest-trunk"
              >
                <span className="shrink-0 opacity-80">Maior porta-malas</span>
                <span className="truncate text-[var(--color-ink)]">
                  {lineupStatsCarLabel(groupStats.largestTrunk)}
                </span>
              </li>
            ) : null}
            <li
              className="inline-flex max-w-full items-baseline gap-1.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] px-2.5 py-1 text-xs font-semibold tabular-nums text-[var(--color-ink)]"
              data-testid="lineup-stat-convoy"
              title={`${groupStats.totalLengthMm.toLocaleString('pt-BR')} mm de carroceria + ${(cars.length - 1) * LINEUP_CONVOY_GAP_MM} mm de folgas`}
            >
              <span className="shrink-0 text-[var(--color-muted)] opacity-80">
                Fila total
              </span>
              <span>
                {formatConvoyLengthLabel(groupStats.convoyLengthWithGapsMm)}
              </span>
            </li>
          </ul>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center gap-3">
        <SegmentedControl
          legend="Vista"
          name="lineup-view"
          options={VIEW_OPTIONS}
          value={view}
          onChange={setView}
        />
        <SegmentedControl
          legend="Layout"
          name="lineup-layout"
          options={LAYOUT_OPTIONS}
          value={layout}
          onChange={setLayout}
        />
        {hasAnyPhoto ? (
          <SegmentedControl
            legend="Visual"
            name="lineup-visual"
            options={VISUAL_OPTIONS}
            value={visualMode}
            onChange={setVisualMode}
          />
        ) : null}
        <span className="inline-flex items-center gap-1.5 text-xs text-[var(--color-muted)] sm:ml-auto">
          <Ruler className="size-3.5" aria-hidden="true" />
          Escala compartilhada ·{' '}
          {scale > 0 ? `${(scale * 1000).toFixed(1)} px/m` : '—'}
        </span>
      </div>

      <div
        ref={stageRef}
        className="animate-grid relative overflow-x-auto overflow-y-hidden rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)]"
        data-testid="lineup-stage"
        data-view={view}
        data-layout={layout}
        data-scale={scale > 0 ? scale.toFixed(6) : '0'}
        data-car-count={cars.length}
        data-visual={preferSilhouette ? 'silhouette' : 'auto'}
      >
        <div
          className="pointer-events-none absolute inset-0 opacity-60"
          style={{
            backgroundImage: `
              linear-gradient(to right, var(--color-grid) 1px, transparent 1px),
              linear-gradient(to bottom, var(--color-grid) 1px, transparent 1px)
            `,
            backgroundSize: '32px 32px',
          }}
          aria-hidden="true"
        />

        {layout === 'side-by-side' ? (
          <div
            className="relative"
            style={{
              width: Math.max(stageWidth, sideBySideWidth),
              minWidth: '100%',
              height: stageHeight,
              paddingLeft: paddingPx,
              paddingRight: paddingPx,
            }}
            data-testid="lineup-side-by-side"
          >
            {view !== 'top' ? (
              <div
                className="absolute right-6 left-6 border-t border-[var(--color-border)]"
                style={{ bottom: 36 }}
                aria-hidden="true"
              />
            ) : null}
            <div
              className="absolute flex items-end justify-start"
              style={{
                left: paddingPx,
                bottom: 36,
                height: maxHeightPx,
                gap: carGapPx,
              }}
            >
              {cars.map((car, index) => (
                <div
                  key={`sbs-${car.id}-${index}`}
                  className="relative flex flex-col items-center gap-1"
                  data-testid={`lineup-graphic-${index}`}
                  data-scale={scale.toFixed(6)}
                >
                  <CarGraphic
                    car={car}
                    view={view}
                    scale={scale}
                    color={lineupColorAt(index)}
                    preferSilhouette={preferSilhouette}
                    label={`Carro ${index + 1}: ${car.brand} ${car.model}`}
                  />
                  <span
                    className="pointer-events-none absolute -top-5 max-w-[9rem] truncate text-[10px] font-medium text-[var(--color-muted)]"
                    style={{ color: lineupColorAt(index) }}
                  >
                    {car.model}
                  </span>
                </div>
              ))}
            </div>
            {meterPx > 8 && (
              <div
                className="absolute bottom-3 left-1/2 flex -translate-x-1/2 items-end gap-2 text-[11px] text-[var(--color-muted)]"
                aria-hidden="true"
                data-testid="lineup-scale-bar"
              >
                <div
                  className="border-b-2 border-[var(--color-ink)]"
                  style={{ width: meterPx, height: 8 }}
                />
                <span className="font-medium tabular-nums">1 m</span>
              </div>
            )}
          </div>
        ) : (
          <div
            className="relative"
            style={{
              width: Math.max(stageWidth, maxWidthPx + paddingPx * 2),
              minWidth: '100%',
              height: stageHeight,
              paddingLeft: paddingPx,
              paddingRight: paddingPx,
            }}
            data-testid="lineup-stacked"
          >
            {cars.map((car, index) => {
              const size = sizes[index]!
              const rowTop = 16 + index * stackedRowHeight
              const rearOffset = maxWidthPx - size.widthPx
              return (
                <div
                  key={`stack-${car.id}-${index}`}
                  className="absolute"
                  style={{
                    top: rowTop,
                    left: paddingPx + rearOffset,
                    width: size.widthPx,
                    height: size.heightPx,
                  }}
                  data-testid={`lineup-graphic-${index}`}
                  data-scale={scale.toFixed(6)}
                  data-rear-aligned="true"
                >
                  <CarGraphic
                    car={car}
                    view={view}
                    scale={scale}
                    color={lineupColorAt(index)}
                    preferSilhouette={preferSilhouette}
                    label={`Carro ${index + 1}: ${car.brand} ${car.model}`}
                  />
                  <span
                    className="pointer-events-none absolute top-0 -left-1 -translate-x-full pr-2 text-[10px] font-medium whitespace-nowrap text-[var(--color-muted)]"
                    style={{ color: lineupColorAt(index) }}
                  >
                    {car.brand} {car.model}
                  </span>
                </div>
              )
            })}
            {meterPx > 8 && (
              <div
                className="absolute bottom-3 left-1/2 flex -translate-x-1/2 items-end gap-2 text-[11px] text-[var(--color-muted)]"
                aria-hidden="true"
                data-testid="lineup-scale-bar"
              >
                <div
                  className="border-b-2 border-[var(--color-ink)]"
                  style={{ width: meterPx, height: 8 }}
                />
                <span className="font-medium tabular-nums">1 m</span>
              </div>
            )}
          </div>
        )}
      </div>

      {hasAnyPhoto && !preferSilhouette ? (
        <div
          className="flex flex-col gap-1.5 text-[11px] text-[var(--color-muted)]"
          data-testid="lineup-photo-attribution"
        >
          {cars
            .filter((car) => hasPhotoForView(car, view))
            .map((car) => {
              const isLocal = hasLocalCustomPhotoOnCar(car, view)
              const attribution = car.visual.photoAttribution
              const sourceUrl = car.visual.photoSourceUrl
              return (
                <p
                  key={`attr-${car.id}`}
                  data-testid={`lineup-photo-credit-${car.id}`}
                  data-source={isLocal ? 'local-photo' : 'photo'}
                  className={
                    isLocal ? 'font-medium text-[var(--color-accent)]' : undefined
                  }
                >
                  <span className="font-medium text-[var(--color-ink)]">
                    {car.brand} {car.model}
                  </span>
                  <span aria-hidden="true"> · </span>
                  <span>
                    {isLocal ? 'Foto local em escala' : 'Foto real em escala'}
                  </span>
                  {!isLocal && attribution ? (
                    <>
                      <span aria-hidden="true"> · </span>
                      {sourceUrl ? (
                        <a
                          href={sourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="underline decoration-dotted underline-offset-2 hover:text-[var(--color-ink)]"
                        >
                          {attribution}
                        </a>
                      ) : (
                        <span>{attribution}</span>
                      )}
                    </>
                  ) : null}
                  {!isLocal && car.visual.photoLicense ? (
                    <span className="opacity-80">
                      {' '}
                      · {car.visual.photoLicense}
                    </span>
                  ) : null}
                </p>
              )
            })}
        </div>
      ) : null}

      <LineupSpecsMatrix cars={cars} />

      {pickerMode && (
        <CarPickerModal
          open
          title={
            pickerMode.type === 'add'
              ? 'Adicionar carro à linha'
              : `Trocar carro ${pickerMode.index + 1}`
          }
          selectedId={
            pickerMode.type === 'replace'
              ? carIds[pickerMode.index]
              : undefined
          }
          excludeIds={pickerExcludeIds}
          catalog={catalog}
          onPersistCustomCar={onPersistCustomCar}
          onDeleteCustomCar={onDeleteCustomCar}
          onClose={() => setPickerMode(null)}
          onSelect={(carId) => {
            if (pickerMode.type === 'add') addCar(carId)
            else replaceAt(pickerMode.index, carId)
            setPickerMode(null)
          }}
        />
      )}

      {calibrateCar && (
        <PhotoCalibrationModal
          key={`lineup-photo-${calibrateCar.id}-${toCustomPhotoView(view)}`}
          open
          car={calibrateCar}
          initialView={view}
          onClose={() => setCalibrateCarId(null)}
          onApplied={() => {
            setLocalPhotoTick((tick) => tick + 1)
            onCustomPhotosChange?.()
          }}
        />
      )}
    </section>
  )
}
