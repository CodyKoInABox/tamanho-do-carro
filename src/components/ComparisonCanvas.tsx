import {
  ArrowLeftRight,
  BringToFront,
  Crosshair,
  Download,
  ParkingSquare,
  Palette,
  Ruler,
  Share2,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  computeOverlayOffsetMm,
  formatOverlayDeltaReadout,
  MANUAL_OFFSET_MAX_MM,
  MANUAL_OFFSET_MIN_MM,
  MANUAL_OFFSET_STEP_MM,
  overlayPlacementMm,
  type OverlayAlignMode,
} from '../lib/canvasAlignment'
import {
  getCarGraphicSizePx,
  hasPhotoForView,
  type CarView,
} from '../lib/carGraphic'
import { hasLocalCustomPhotoOnCar } from '../lib/customPhotoStorage'
import { footprintAreaM2 } from '../lib/carProfiles'
import {
  DEFAULT_BR_PARKING_SPOT,
  pixelsPerMm,
} from '../lib/dimensions'
import { downloadComparisonImage } from '../lib/exportComparisonImage'
import {
  formatAreaDelta,
  formatAreaM2,
  formatCmLabel,
  formatDeltaBadge,
  formatLinearMm,
} from '../lib/format'
import {
  CLASSIC_CAR1_COLOR,
  CLASSIC_CAR2_COLOR,
  getOverlayPalette,
  OVERLAY_PALETTE_IDS,
  OVERLAY_PALETTES,
  resolveOverlayPaletteId,
  setStoredOverlayPaletteId,
  type OverlayPaletteId,
} from '../lib/overlayPalettes'
import {
  DEFAULT_SCALE_REFERENCE_ID,
  getScaleReference,
  SCALE_REFERENCE_LABEL_RESERVE_PX,
  SCALE_REFERENCE_OPTIONS,
  scaleReferenceSizePx,
  scaleReferenceToExportHuman,
  type ScaleReferenceId,
} from '../lib/scaleReferences'
import {
  isScaleRulerView,
  pxPerCmFromScale,
  type ScaleRulerMeasurement,
} from '../lib/scaleRuler'
import type { CarModel } from '../types/car'
import { CarGraphic } from './CarGraphic'
import { DrivingPositionCard } from './DrivingPositionCard'
import { ScaleReferenceGraphic } from './ScaleReferenceGraphic'
import { ScaleRulerOverlay } from './ScaleRulerOverlay'
import { SocialShareModal } from './SocialShareModal'
import { WheelbaseClearanceOverlay } from './WheelbaseClearanceOverlay'

export type ComparisonMode = 'overlay' | 'side-by-side'
/** @deprecated Prefer `OverlayAlignMode` from `canvasAlignment`. */
export type OverlayAlignment = OverlayAlignMode
/** Auto uses cutout photos when available; Silhueta forces SVG profiles. */
export type VisualDisplayMode = 'auto' | 'silhouette'

const VISUAL_OPTIONS: { id: VisualDisplayMode; label: string }[] = [
  { id: 'auto', label: 'Auto' },
  { id: 'silhouette', label: 'Silhueta' },
]

/** Classic Car A / Car B colors — kept as stable exports for the rest of the app. */
export const CAR1_COLOR = CLASSIC_CAR1_COLOR
export const CAR2_COLOR = CLASSIC_CAR2_COLOR

const VIEW_OPTIONS: { id: CarView; label: string }[] = [
  { id: 'side', label: 'Lateral' },
  { id: 'front', label: 'Frontal' },
  { id: 'rear', label: 'Traseira' },
  { id: 'top', label: 'Superior' },
]

const MODE_OPTIONS: { id: ComparisonMode; label: string }[] = [
  { id: 'overlay', label: 'Sobrepor' },
  { id: 'side-by-side', label: 'Lado a lado' },
]

const ALIGN_OPTIONS: { id: OverlayAlignMode; label: string }[] = [
  { id: 'rear', label: 'Traseira' },
  { id: 'front', label: 'Frente' },
  { id: 'center', label: 'Centro' },
  { id: 'front-axle', label: 'Eixo diant.' },
]

export interface ComparisonCanvasProps {
  car1: CarModel
  car2: CarModel
  /** Optional controlled view; defaults to side. */
  view?: CarView
  onViewChange?: (view: CarView) => void
  /** Optional controlled mode; defaults to overlay. */
  mode?: ComparisonMode
  onModeChange?: (mode: ComparisonMode) => void
  className?: string
}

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

function DimensionCallouts({
  car1,
  car2,
  view,
  car1Color,
  car2Color,
}: {
  car1: CarModel
  car2: CarModel
  view: CarView
  car1Color: string
  car2Color: string
}) {
  if (view === 'top') {
    const aLength = car1.dimensions.lengthMm
    const bLength = car2.dimensions.lengthMm
    const aWidth = car1.dimensions.widthMm
    const bWidth = car2.dimensions.widthMm
    const aMirror = car1.dimensions.widthWithMirrorsMm
    const bMirror = car2.dimensions.widthWithMirrorsMm
    const aArea = footprintAreaM2(car1)
    const bArea = footprintAreaM2(car2)

    return (
      <div
        className="grid gap-3 sm:grid-cols-2"
        data-testid="dimension-callouts"
        data-view="top"
      >
        <CalloutCard
          title={`Carro 1 · ${car1.brand} ${car1.model}`}
          color={car1Color}
          rows={[
            { label: 'Comprimento', value: formatCmLabel(aLength) },
            { label: 'Largura (sem retrovisores)', value: formatCmLabel(aWidth) },
            ...(aMirror
              ? [
                  {
                    label: 'Largura (com retrovisores)',
                    value: formatCmLabel(aMirror),
                  },
                ]
              : []),
            { label: 'Área ocupada', value: formatAreaM2(aArea) },
          ]}
          deltas={[
            {
              label: 'Comprimento',
              value: formatDeltaBadge(aLength, bLength),
              positive: aLength >= bLength,
            },
            {
              label: 'Largura',
              value: formatDeltaBadge(aWidth, bWidth),
              positive: aWidth >= bWidth,
            },
            {
              label: 'Área',
              value: formatAreaDelta(aArea, bArea),
              positive: aArea >= bArea,
            },
          ]}
        />
        <CalloutCard
          title={`Carro 2 · ${car2.brand} ${car2.model}`}
          color={car2Color}
          rows={[
            { label: 'Comprimento', value: formatCmLabel(bLength) },
            { label: 'Largura (sem retrovisores)', value: formatCmLabel(bWidth) },
            ...(bMirror
              ? [
                  {
                    label: 'Largura (com retrovisores)',
                    value: formatCmLabel(bMirror),
                  },
                ]
              : []),
            { label: 'Área ocupada', value: formatAreaM2(bArea) },
          ]}
          deltas={[
            {
              label: 'Comprimento',
              value: formatDeltaBadge(bLength, aLength),
              positive: bLength >= aLength,
            },
            {
              label: 'Largura',
              value: formatDeltaBadge(bWidth, aWidth),
              positive: bWidth >= aWidth,
            },
            {
              label: 'Área',
              value: formatAreaDelta(bArea, aArea),
              positive: bArea >= aArea,
            },
          ]}
        />
      </div>
    )
  }

  const primaryKey = view === 'side' ? 'lengthMm' : 'widthMm'
  const primaryLabel = view === 'side' ? 'Comprimento' : 'Largura'
  const aPrimary = car1.dimensions[primaryKey]
  const bPrimary = car2.dimensions[primaryKey]
  const aHeight = car1.dimensions.heightMm
  const bHeight = car2.dimensions.heightMm

  const mirrorA = car1.dimensions.widthWithMirrorsMm
  const mirrorB = car2.dimensions.widthWithMirrorsMm

  return (
    <div
      className="grid gap-3 sm:grid-cols-2"
      data-testid="dimension-callouts"
    >
      <CalloutCard
        title={`Carro 1 · ${car1.brand} ${car1.model}`}
        color={car1Color}
        rows={[
          { label: primaryLabel, value: formatCmLabel(aPrimary) },
          ...(view !== 'side' && mirrorA
            ? [
                {
                  label: 'Com espelhos',
                  value: formatCmLabel(mirrorA),
                },
              ]
            : []),
          { label: 'Altura', value: formatCmLabel(aHeight) },
        ]}
        deltas={[
          {
            label: primaryLabel,
            value: formatDeltaBadge(aPrimary, bPrimary),
            positive: aPrimary >= bPrimary,
          },
          {
            label: 'Altura',
            value: formatDeltaBadge(aHeight, bHeight),
            positive: aHeight >= bHeight,
          },
        ]}
      />
      <CalloutCard
        title={`Carro 2 · ${car2.brand} ${car2.model}`}
        color={car2Color}
        rows={[
          { label: primaryLabel, value: formatCmLabel(bPrimary) },
          ...(view !== 'side' && mirrorB
            ? [
                {
                  label: 'Com espelhos',
                  value: formatCmLabel(mirrorB),
                },
              ]
            : []),
          { label: 'Altura', value: formatCmLabel(bHeight) },
        ]}
        deltas={[
          {
            label: primaryLabel,
            value: formatDeltaBadge(bPrimary, aPrimary),
            positive: bPrimary >= aPrimary,
          },
          {
            label: 'Altura',
            value: formatDeltaBadge(bHeight, aHeight),
            positive: bHeight >= aHeight,
          },
        ]}
      />
    </div>
  )
}

function PaletteSwatchDots({
  car1,
  car2,
  size = 'sm',
}: {
  car1: string
  car2: string
  size?: 'sm' | 'md'
}) {
  const dot = size === 'md' ? 'size-2.5' : 'size-2'
  return (
    <span className="inline-flex items-center" aria-hidden="true">
      <span
        className={`${dot} rounded-full ring-1 ring-[var(--color-border)]`}
        style={{ backgroundColor: car1 }}
      />
      <span
        className={`${dot} -ml-1 rounded-full ring-1 ring-[var(--color-surface)]`}
        style={{ backgroundColor: car2 }}
      />
    </span>
  )
}

function OverlayPaletteSwitcher({
  value,
  onChange,
}: {
  value: OverlayPaletteId
  onChange: (next: OverlayPaletteId) => void
}) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const active = OVERLAY_PALETTES[value]

  useEffect(() => {
    if (!open) return

    const onPointerDown = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false)
      }
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  return (
    <div className="relative" ref={rootRef} data-testid="overlay-palette-switcher">
      <button
        type="button"
        className={
          open
            ? 'inline-flex items-center gap-2 rounded-xl border border-[var(--color-accent)] bg-[var(--color-accent-soft)] px-3 py-2 text-sm font-semibold text-[var(--color-ink)] transition'
            : 'inline-flex items-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm font-medium text-[var(--color-ink)] transition hover:bg-[var(--color-accent-soft)]'
        }
        aria-label="Paleta de cores e modo daltonismo"
        aria-haspopup="listbox"
        aria-expanded={open}
        title="Paleta de cores & modo daltonismo"
        onClick={() => setOpen((current) => !current)}
        data-testid="overlay-palette-trigger"
      >
        <Palette className="size-4" aria-hidden="true" />
        <PaletteSwatchDots car1={active.car1} car2={active.car2} />
        <span className="hidden sm:inline">{active.label}</span>
      </button>
      {open ? (
        <div
          role="listbox"
          aria-label="Paletas de silhueta"
          className="absolute top-full left-0 z-30 mt-2 min-w-[16rem] rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-1 shadow-lg"
          data-testid="overlay-palette-menu"
        >
          {OVERLAY_PALETTE_IDS.map((id) => {
            const option = OVERLAY_PALETTES[id]
            const selected = option.id === value
            return (
              <button
                key={option.id}
                type="button"
                role="option"
                aria-selected={selected}
                title={option.description}
                className={
                  selected
                    ? 'flex w-full items-center gap-2 rounded-lg bg-[var(--color-accent-soft)] px-2.5 py-2 text-left text-sm font-semibold text-[var(--color-ink)]'
                    : 'flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm font-medium text-[var(--color-muted)] transition hover:bg-[var(--color-accent-soft)] hover:text-[var(--color-ink)]'
                }
                onClick={() => {
                  onChange(option.id)
                  setOpen(false)
                }}
                data-testid={`overlay-palette-option-${option.id}`}
              >
                <PaletteSwatchDots
                  car1={option.car1}
                  car2={option.car2}
                  size="md"
                />
                <span className="min-w-0 flex-1 leading-tight">
                  {option.label}
                </span>
              </button>
            )
          })}
        </div>
      ) : null}
    </div>
  )
}

function CalloutCard({
  title,
  color,
  rows,
  deltas,
}: {
  title: string
  color: string
  rows: { label: string; value: string }[]
  deltas: { label: string; value: string; positive: boolean }[]
}) {
  return (
    <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-3">
      <div className="mb-2 flex items-center gap-2">
        <span
          className="inline-block size-2.5 rounded-full"
          style={{ backgroundColor: color }}
          aria-hidden="true"
        />
        <p className="font-display text-sm font-semibold text-[var(--color-ink)]">
          {title}
        </p>
      </div>
      <dl className="space-y-1 text-sm">
        {rows.map((row) => (
          <div key={row.label} className="flex justify-between gap-3">
            <dt className="text-[var(--color-muted)]">{row.label}</dt>
            <dd className="font-medium tabular-nums text-[var(--color-ink)]">
              {row.value}
            </dd>
          </div>
        ))}
      </dl>
      <div className="mt-3 flex flex-wrap gap-2">
        {deltas.map((delta) => (
          <span
            key={delta.label}
            className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-bold tabular-nums text-white"
            style={{ backgroundColor: color }}
            title={`Diferença de ${delta.label.toLowerCase()}`}
          >
            {delta.label}: {delta.value}
          </span>
        ))}
      </div>
    </div>
  )
}

/** Width-only overlay for front/rear views (no length alignment). */
function frontRearOverlayOffsetPx(
  carWidthPx: number,
  maxWidthPx: number,
): number {
  return (maxWidthPx - carWidthPx) / 2
}

function ScaleSourceBadge({
  car,
  view,
  preferSilhouette,
}: {
  car: CarModel
  view: CarView
  preferSilhouette: boolean
}) {
  const showingPhoto = !preferSilhouette && hasPhotoForView(car, view)
  const isLocal = showingPhoto && hasLocalCustomPhotoOnCar(car, view)
  const attribution = car.visual.photoAttribution
  const sourceUrl = car.visual.photoSourceUrl

  if (!showingPhoto) {
    return (
      <p
        className="text-[11px] text-[var(--color-muted)]"
        data-testid="scale-source-badge"
        data-source="silhouette"
      >
        <span>Silhueta proporcional em escala</span>
      </p>
    )
  }

  if (isLocal) {
    return (
      <p
        className="text-[11px] font-medium text-[var(--color-accent)]"
        data-testid="scale-source-badge"
        data-source="local-photo"
      >
        <span>Foto local em escala</span>
      </p>
    )
  }

  return (
    <p
      className="text-[11px] text-[var(--color-muted)]"
      data-testid="scale-source-badge"
      data-source="photo"
    >
      <span>Foto real em escala</span>
      {attribution ? (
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
      {car.visual.photoLicense ? (
        <span className="opacity-80"> · {car.visual.photoLicense}</span>
      ) : null}
    </p>
  )
}

/**
 * Carsized-inspired true-to-scale comparison canvas with overlay / side-by-side
 * modes, view switcher, dimension callouts, and metric scale bar.
 */
export function ComparisonCanvas({
  car1,
  car2,
  view: controlledView,
  onViewChange,
  mode: controlledMode,
  onModeChange,
  className,
}: ComparisonCanvasProps) {
  const [internalView, setInternalView] = useState<CarView>('side')
  const view = controlledView ?? internalView
  const setView = (next: CarView) => {
    onViewChange?.(next)
    if (controlledView === undefined) setInternalView(next)
  }

  const [internalMode, setInternalMode] = useState<ComparisonMode>('overlay')
  const mode = controlledMode ?? internalMode
  const setMode = (next: ComparisonMode) => {
    onModeChange?.(next)
    if (controlledMode === undefined) setInternalMode(next)
  }

  const [alignment, setAlignment] = useState<OverlayAlignMode>('rear')
  const [manualOffsetMm, setManualOffsetMm] = useState(0)
  const [opacity, setOpacity] = useState(0.55)
  const [frontCar, setFrontCar] = useState<1 | 2>(2)
  const [scaleReferenceId, setScaleReferenceId] = useState<ScaleReferenceId>(
    DEFAULT_SCALE_REFERENCE_ID,
  )
  const [showWheelbaseClearance, setShowWheelbaseClearance] = useState(false)
  const [showParkingSpot, setShowParkingSpot] = useState(false)
  const [rulerActive, setRulerActive] = useState(false)
  const [rulerMeasurement, setRulerMeasurement] =
    useState<ScaleRulerMeasurement | null>(null)
  const [visualMode, setVisualMode] = useState<VisualDisplayMode>('auto')
  const [paletteId, setPaletteId] = useState<OverlayPaletteId>(() =>
    resolveOverlayPaletteId(),
  )
  const [exporting, setExporting] = useState(false)
  const [exportFormat, setExportFormat] = useState<'png' | 'svg' | null>(null)
  const [socialShareOpen, setSocialShareOpen] = useState(false)

  const palette = getOverlayPalette(paletteId)
  const car1Color = palette.car1
  const car2Color = palette.car2

  function handlePaletteChange(next: OverlayPaletteId) {
    setPaletteId(next)
    setStoredOverlayPaletteId(next)
  }

  const hasAnyPhoto =
    hasPhotoForView(car1, view) || hasPhotoForView(car2, view)
  const preferSilhouette = visualMode === 'silhouette'

  const stageRef = useRef<HTMLDivElement>(null)
  const [stageWidth, setStageWidth] = useState(720)

  useEffect(() => {
    const node = stageRef.current
    if (!node) return

    const update = () => {
      setStageWidth(node.clientWidth || 720)
    }
    update()

    const observer = new ResizeObserver(update)
    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  // Reset the free-scale caliper when the orthographic view changes (render-time adjust).
  const [rulerView, setRulerView] = useState(view)
  if (view !== rulerView) {
    setRulerView(view)
    setRulerMeasurement(null)
    if (!isScaleRulerView(view)) {
      setRulerActive(false)
    }
  }

  const paddingPx = 48
  const horizontalAlignApplies =
    mode === 'overlay' && (view === 'side' || view === 'top')

  const alignResult = useMemo(() => {
    if (!horizontalAlignApplies) return null
    return computeOverlayOffsetMm(car1, car2, alignment, manualOffsetMm)
  }, [horizontalAlignApplies, car1, car2, alignment, manualOffsetMm])

  const placement = useMemo(() => {
    if (!alignResult) return null
    return overlayPlacementMm(
      car1.dimensions.lengthMm,
      car2.dimensions.lengthMm,
      alignResult.offsetMm,
    )
  }, [alignResult, car1.dimensions.lengthMm, car2.dimensions.lengthMm])

  const showAlignDeltaReadout =
    horizontalAlignApplies &&
    alignResult !== null &&
    (alignment === 'center' ||
      alignment === 'front-axle' ||
      manualOffsetMm !== 0)

  const scale = useMemo(() => {
    const usable = Math.max(stageWidth - paddingPx * 2, 0)
    if (view === 'side') {
      if (horizontalAlignApplies && placement) {
        return placement.spanMm > 0 ? usable / placement.spanMm : 0
      }
      return pixelsPerMm([car1, car2], stageWidth, paddingPx)
    }
    if (view === 'top') {
      // Top-down: overlay span (or longest car) and parking bay set the scale.
      const maxLengthMm = Math.max(
        horizontalAlignApplies && placement
          ? placement.spanMm
          : Math.max(
              car1.dimensions.lengthMm,
              car2.dimensions.lengthMm,
            ),
        showParkingSpot ? DEFAULT_BR_PARKING_SPOT.lengthMm : 0,
      )
      return maxLengthMm > 0 ? usable / maxLengthMm : 0
    }
    // Front/rear: scale so the widest (with mirrors) fits.
    const maxWidthMm = Math.max(
      car1.dimensions.widthWithMirrorsMm ?? car1.dimensions.widthMm,
      car2.dimensions.widthWithMirrorsMm ?? car2.dimensions.widthMm,
    )
    return maxWidthMm > 0 ? usable / maxWidthMm : 0
  }, [
    car1,
    car2,
    stageWidth,
    view,
    showParkingSpot,
    horizontalAlignApplies,
    placement,
  ])

  const size1 = getCarGraphicSizePx(car1, view, scale)
  const size2 = getCarGraphicSizePx(car2, view, scale)
  const maxWidthPx = Math.max(size1.widthPx, size2.widthPx)
  const maxHeightPx = Math.max(size1.heightPx, size2.heightPx)
  const parkingWidthPx = DEFAULT_BR_PARKING_SPOT.lengthMm * scale
  const parkingHeightPx = DEFAULT_BR_PARKING_SPOT.widthMm * scale
  const meterPx = 1000 * scale
  const rulerPxPerCm = pxPerCmFromScale(scale)
  const rulerSupported = isScaleRulerView(view)
  const rulerInteractive = rulerActive && rulerSupported
  const scaleReference = getScaleReference(scaleReferenceId)
  const showScaleReference = scaleReferenceId !== 'none'
  const referenceSize = scaleReferenceSizePx(scaleReference, view, scale)
  const referenceGapPx = 16
  const referenceReservePx =
    showScaleReference && referenceSize.widthPx > 0
      ? referenceSize.widthPx + referenceGapPx
      : 0
  const sideGapPx = 40
  const sideBySideContentWidth =
    paddingPx * 2 +
    size1.widthPx +
    size2.widthPx +
    referenceReservePx +
    sideGapPx * (showScaleReference ? 2 : 1)
  const showParkingOverlay = view === 'top' && showParkingSpot
  const contentHeightPx = Math.max(
    maxHeightPx,
    showParkingOverlay ? parkingHeightPx : 0,
    showScaleReference
      ? referenceSize.heightPx + SCALE_REFERENCE_LABEL_RESERVE_PX
      : 0,
  )
  const exportHuman = scaleReferenceToExportHuman(scaleReferenceId)
  const showLateralOverlays = view === 'side' && showWheelbaseClearance
  const overlayStageWidthPx = Math.max(
    horizontalAlignApplies && placement
      ? placement.spanMm * scale
      : maxWidthPx,
    showParkingOverlay ? parkingWidthPx : 0,
  )

  const stageHeight = Math.max(contentHeightPx + 72, 220)

  const carsInPaintOrder: Array<{ car: CarModel; index: 1 | 2; color: string }> =
    frontCar === 1
      ? [
          { car: car2, index: 2, color: car2Color },
          { car: car1, index: 1, color: car1Color },
        ]
      : [
          { car: car1, index: 1, color: car1Color },
          { car: car2, index: 2, color: car2Color },
        ]

  async function handleDownload() {
    if (exporting) return
    setExporting(true)
    try {
      const format = await downloadComparisonImage({
        car1,
        car2,
        view,
        mode,
        car1Color,
        car2Color,
        showHuman: exportHuman.showHuman,
        humanHeightMm: exportHuman.humanHeightMm,
        showWheelbaseClearance: showLateralOverlays,
        showParkingSpot: showParkingOverlay,
      })
      setExportFormat(format)
    } finally {
      setExporting(false)
    }
  }

  return (
    <section
      className={className}
      aria-label="Canvas de comparação visual de carros"
      data-testid="comparison-canvas"
      data-overlay-palette={palette.id}
    >
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <SegmentedControl
            legend="Vista"
            name="view"
            options={VIEW_OPTIONS}
            value={view}
            onChange={setView}
          />
          <SegmentedControl
            legend="Modo"
            name="mode"
            options={MODE_OPTIONS}
            value={mode}
            onChange={setMode}
          />
          {hasAnyPhoto ? (
            <SegmentedControl
              legend="Visual"
              name="visual-display"
              options={VISUAL_OPTIONS}
              value={visualMode}
              onChange={setVisualMode}
            />
          ) : null}
          <OverlayPaletteSwitcher
            value={paletteId}
            onChange={handlePaletteChange}
          />
          <button
            type="button"
            className="inline-flex items-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm font-medium text-[var(--color-ink)] transition hover:bg-[var(--color-accent-soft)] disabled:opacity-60"
            onClick={() => {
              void handleDownload()
            }}
            disabled={exporting}
            data-testid="download-comparison"
            data-export-format={exportFormat ?? undefined}
            aria-label="Baixar imagem da comparação"
          >
            <Download className="size-4" aria-hidden="true" />
            {exporting ? 'Gerando…' : 'Baixar PNG'}
          </button>
          <button
            type="button"
            className="inline-flex items-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm font-medium text-[var(--color-ink)] transition hover:bg-[var(--color-accent-soft)]"
            onClick={() => setSocialShareOpen(true)}
            data-testid="open-social-share"
            aria-label="Abrir card WhatsApp ou Stories"
          >
            <Share2 className="size-4" aria-hidden="true" />
            Card WhatsApp
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div
            className="flex min-w-0 flex-wrap items-center gap-2"
            data-testid="scale-reference-toolbar"
          >
            <span className="text-sm font-medium text-[var(--color-muted)]">
              Referência
            </span>
            <SegmentedControl
              legend="Referência em escala"
              name="scale-reference"
              options={[...SCALE_REFERENCE_OPTIONS]}
              value={scaleReferenceId}
              onChange={setScaleReferenceId}
            />
          </div>
          <button
            type="button"
            className={
              showWheelbaseClearance && view === 'side'
                ? 'inline-flex items-center gap-2 rounded-xl border border-[var(--color-accent)] bg-[var(--color-accent-soft)] px-3 py-2 text-sm font-semibold text-[var(--color-ink)] transition disabled:opacity-50'
                : 'inline-flex items-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm font-medium text-[var(--color-ink)] transition hover:bg-[var(--color-accent-soft)] disabled:opacity-50'
            }
            aria-pressed={showLateralOverlays}
            aria-disabled={view !== 'side'}
            disabled={view !== 'side'}
            title={
              view === 'side'
                ? 'Mostrar entre-eixos e vão livre do solo'
                : 'Disponível apenas na vista Lateral'
            }
            onClick={() => setShowWheelbaseClearance((current) => !current)}
            data-testid="toggle-wheelbase-clearance"
          >
            <Ruler className="size-4" aria-hidden="true" />
            Entre-eixos e vão livre
          </button>
          <button
            type="button"
            className={
              showParkingOverlay
                ? 'inline-flex items-center gap-2 rounded-xl border border-[var(--color-accent)] bg-[var(--color-accent-soft)] px-3 py-2 text-sm font-semibold text-[var(--color-ink)] transition disabled:opacity-50'
                : 'inline-flex items-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm font-medium text-[var(--color-ink)] transition hover:bg-[var(--color-accent-soft)] disabled:opacity-50'
            }
            aria-pressed={showParkingOverlay}
            aria-disabled={view !== 'top'}
            disabled={view !== 'top'}
            title={
              view === 'top'
                ? 'Mostrar vaga padrão brasileira de 2,50 × 5,00 m'
                : 'Disponível apenas na vista Superior'
            }
            onClick={() => setShowParkingSpot((current) => !current)}
            data-testid="toggle-parking-spot"
          >
            <ParkingSquare className="size-4" aria-hidden="true" />
            Vaga padrão (2,50 × 5,00 m)
          </button>
          <button
            type="button"
            className={
              rulerInteractive
                ? 'inline-flex items-center gap-2 rounded-xl border border-[var(--color-accent)] bg-[var(--color-accent-soft)] px-3 py-2 text-sm font-semibold text-[var(--color-ink)] transition disabled:opacity-50'
                : 'inline-flex items-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm font-medium text-[var(--color-ink)] transition hover:bg-[var(--color-accent-soft)] disabled:opacity-50'
            }
            aria-pressed={rulerInteractive}
            aria-disabled={!rulerSupported}
            disabled={!rulerSupported}
            title={
              rulerSupported
                ? 'Medir distância livre em escala'
                : 'Disponível nas vistas Lateral, Frontal e Superior'
            }
            onClick={() => {
              setRulerActive((current) => {
                if (current) setRulerMeasurement(null)
                return !current
              })
            }}
            data-testid="toggle-scale-ruler"
          >
            <Crosshair className="size-4" aria-hidden="true" />
            Régua
          </button>
          {rulerInteractive && rulerMeasurement ? (
            <button
              type="button"
              className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm font-medium text-[var(--color-ink)] transition hover:bg-[var(--color-accent-soft)]"
              onClick={() => setRulerMeasurement(null)}
              data-testid="clear-scale-ruler"
              title="Limpar medição da régua"
            >
              Limpar
            </button>
          ) : null}
        </div>

        {mode === 'overlay' && (
          <div className="flex flex-col gap-3">
            {horizontalAlignApplies ? (
              <div
                className="flex flex-wrap items-center gap-3"
                data-testid="overlay-align-toolbar"
              >
                <SegmentedControl
                  legend="Alinhamento"
                  name="alignment"
                  options={ALIGN_OPTIONS}
                  value={alignment}
                  onChange={setAlignment}
                />
                <label className="flex min-w-[12rem] flex-1 items-center gap-2 text-sm text-[var(--color-muted)] sm:max-w-sm">
                  <span className="shrink-0">Deslizar Carro B</span>
                  <input
                    type="range"
                    min={MANUAL_OFFSET_MIN_MM}
                    max={MANUAL_OFFSET_MAX_MM}
                    step={MANUAL_OFFSET_STEP_MM}
                    value={manualOffsetMm}
                    onChange={(event) =>
                      setManualOffsetMm(Number(event.target.value))
                    }
                    aria-label="Deslizar Carro B horizontalmente"
                    aria-valuemin={MANUAL_OFFSET_MIN_MM}
                    aria-valuemax={MANUAL_OFFSET_MAX_MM}
                    aria-valuenow={manualOffsetMm}
                    aria-valuetext={`${manualOffsetMm >= 0 ? '+' : ''}${formatLinearMm(manualOffsetMm, 'mm')}`}
                    className="w-full accent-[var(--color-accent)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--color-accent)]"
                    data-testid="manual-offset-slider"
                  />
                  <span className="w-16 shrink-0 tabular-nums">
                    {manualOffsetMm > 0 ? '+' : ''}
                    {formatLinearMm(manualOffsetMm, 'mm')}
                  </span>
                </label>
                {manualOffsetMm !== 0 ? (
                  <button
                    type="button"
                    className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm font-medium text-[var(--color-ink)] transition hover:bg-[var(--color-accent-soft)]"
                    onClick={() => setManualOffsetMm(0)}
                    data-testid="reset-manual-offset"
                  >
                    Zerar
                  </button>
                ) : null}
                {showAlignDeltaReadout && alignResult ? (
                  <p
                    className="text-xs font-medium tabular-nums text-[var(--color-muted)] sm:ml-auto"
                    data-testid="overlay-delta-readout"
                    aria-live="polite"
                  >
                    {formatOverlayDeltaReadout(
                      alignResult.frontDeltaMm,
                      alignResult.rearDeltaMm,
                    )}
                  </p>
                ) : null}
              </div>
            ) : null}
            <div className="flex flex-wrap items-center gap-3">
              <label className="flex min-w-[10rem] flex-1 items-center gap-2 text-sm text-[var(--color-muted)] sm:max-w-xs">
                <span className="shrink-0">Opacidade</span>
                <input
                  type="range"
                  min={0.2}
                  max={1}
                  step={0.05}
                  value={opacity}
                  onChange={(event) => setOpacity(Number(event.target.value))}
                  aria-label="Opacidade do carro de fundo"
                  className="w-full accent-[var(--color-accent)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--color-accent)]"
                />
                <span className="w-10 tabular-nums">
                  {Math.round(opacity * 100)}%
                </span>
              </label>
              <button
                type="button"
                className="inline-flex items-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm font-medium text-[var(--color-ink)] transition hover:bg-[var(--color-accent-soft)]"
                onClick={() => setFrontCar((current) => (current === 1 ? 2 : 1))}
                aria-label={`Trazer Carro ${frontCar === 1 ? 2 : 1} para frente`}
              >
                <BringToFront className="size-4" aria-hidden="true" />
                Carro {frontCar === 1 ? 2 : 1} na frente
              </button>
            </div>
          </div>
        )}

        <div
          ref={stageRef}
          className="animate-grid relative overflow-x-auto overflow-y-hidden rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)]"
          data-testid="comparison-stage"
          data-mode={mode}
          data-view={view}
          data-alignment={horizontalAlignApplies ? alignment : undefined}
          data-manual-offset={
            horizontalAlignApplies ? String(manualOffsetMm) : undefined
          }
          data-visual={preferSilhouette ? 'silhouette' : 'auto'}
          data-parking={showParkingOverlay ? 'true' : 'false'}
          data-ruler={rulerInteractive ? 'true' : 'false'}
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

          <div
            className="relative mx-auto"
            style={{
              width:
                mode === 'side-by-side'
                  ? Math.max(stageWidth, sideBySideContentWidth)
                  : overlayStageWidthPx + paddingPx * 2 + referenceReservePx,
              minWidth: '100%',
              height: stageHeight,
              paddingLeft: paddingPx,
              paddingRight: paddingPx,
            }}
          >
            {/* Régua: pointer layer sits above graphics only while active so Deslizar stays free. */}
            <ScaleRulerOverlay
              active={rulerInteractive}
              pxPerCm={rulerPxPerCm}
              measurement={rulerMeasurement}
              onMeasurementChange={setRulerMeasurement}
            />

            {/* Ground baseline — omit in top-down (plan view has no ground line) */}
            {view !== 'top' ? (
              <div
                className="absolute right-6 left-6 border-t border-[var(--color-border)]"
                style={{ bottom: 36 }}
                aria-hidden="true"
              />
            ) : null}

            {mode === 'overlay' ? (
              <div
                className="absolute"
                style={{
                  left: paddingPx + referenceReservePx,
                  bottom: 36,
                  width: overlayStageWidthPx,
                  height: contentHeightPx,
                }}
                data-testid="overlay-layer"
              >
                {showParkingOverlay ? (
                  <div
                    className="pointer-events-none absolute"
                    style={{
                      left: (overlayStageWidthPx - parkingWidthPx) / 2,
                      bottom: (contentHeightPx - parkingHeightPx) / 2,
                      width: parkingWidthPx,
                      height: parkingHeightPx,
                      zIndex: 0,
                    }}
                    data-testid="parking-spot-overlay"
                    aria-hidden="true"
                  >
                    <div
                      className="h-full w-full rounded-md border-2 border-dashed border-[var(--color-accent)]"
                      style={{
                        background:
                          'color-mix(in oklab, var(--color-accent) 10%, transparent)',
                      }}
                    />
                    <span className="absolute -top-5 left-0 text-[10px] font-medium text-[var(--color-muted)]">
                      Vaga 2,50 × 5,00 m
                    </span>
                  </div>
                ) : null}
                {showScaleReference ? (
                  <div
                    className="absolute bottom-0 transition-[left] duration-300 ease-out"
                    style={{
                      left: -referenceReservePx,
                      zIndex: 3,
                    }}
                  >
                    <ScaleReferenceGraphic
                      referenceId={scaleReferenceId}
                      view={view}
                      scale={scale}
                    />
                  </div>
                ) : null}
                {carsInPaintOrder.map(({ car, index, color }) => {
                  const size = index === 1 ? size1 : size2
                  const offset =
                    horizontalAlignApplies && placement
                      ? (index === 1
                          ? placement.leftAMm
                          : placement.leftBMm) * scale
                      : frontRearOverlayOffsetPx(
                          size.widthPx,
                          overlayStageWidthPx,
                        )
                  const isFront = frontCar === index
                  const verticalOffset =
                    view === 'top'
                      ? (contentHeightPx - size.heightPx) / 2
                      : 0
                  return (
                    <div
                      key={car.id}
                      className="absolute bottom-0 transition-[left,opacity] duration-300 ease-out"
                      style={{
                        left: offset,
                        bottom: verticalOffset,
                        zIndex: isFront ? 2 : 1,
                        opacity: isFront ? 1 : opacity,
                      }}
                      data-testid={`overlay-car-${index}`}
                      data-front={isFront ? 'true' : 'false'}
                    >
                      <div className="relative">
                        <CarGraphic
                          car={car}
                          view={view}
                          scale={scale}
                          color={color}
                          opacity={1}
                          preferSilhouette={preferSilhouette}
                          dashedStroke={
                            index === 2 ? palette.car2Dashed : false
                          }
                          outlineFill={
                            index === 2 ? palette.car2Outline : false
                          }
                          label={`Carro ${index}: ${car.brand} ${car.model}`}
                        />
                        {showLateralOverlays ? (
                          <div className="pointer-events-none absolute inset-0">
                            <WheelbaseClearanceOverlay
                              car={car}
                              color={color}
                              scale={scale}
                              showSpeedBump={index === 1}
                              lane={index === 1 ? 0 : 1}
                            />
                          </div>
                        ) : null}
                      </div>
                    </div>
                  )
                })}
              </div>
            ) : (
              <div
                className="absolute flex items-end justify-start gap-6 sm:gap-10"
                style={{
                  left: paddingPx,
                  bottom: 36,
                  height: contentHeightPx,
                  width:
                    size1.widthPx +
                    size2.widthPx +
                    referenceReservePx +
                    sideGapPx * (showScaleReference ? 2 : 1),
                }}
                data-testid="side-by-side-layer"
              >
                {showScaleReference ? (
                  <ScaleReferenceGraphic
                    referenceId={scaleReferenceId}
                    view={view}
                    scale={scale}
                  />
                ) : null}
                <div className="relative flex flex-col items-center gap-2">
                  {showParkingOverlay ? (
                    <div
                      className="pointer-events-none absolute"
                      style={{
                        left: (size1.widthPx - parkingWidthPx) / 2,
                        bottom: (size1.heightPx - parkingHeightPx) / 2,
                        width: parkingWidthPx,
                        height: parkingHeightPx,
                        zIndex: 0,
                      }}
                      data-testid="parking-spot-overlay-1"
                      aria-hidden="true"
                    >
                      <div
                        className="h-full w-full rounded-md border-2 border-dashed border-[var(--color-accent)]"
                        style={{
                          background:
                            'color-mix(in oklab, var(--color-accent) 10%, transparent)',
                        }}
                      />
                    </div>
                  ) : null}
                  <CarGraphic
                    car={car1}
                    view={view}
                    scale={scale}
                    color={car1Color}
                    preferSilhouette={preferSilhouette}
                    label={`Carro 1: ${car1.brand} ${car1.model}`}
                  />
                  {showLateralOverlays ? (
                    <div className="pointer-events-none absolute inset-0 flex items-end justify-center">
                      <WheelbaseClearanceOverlay
                        car={car1}
                        color={car1Color}
                        scale={scale}
                        showSpeedBump
                        lane={0}
                      />
                    </div>
                  ) : null}
                </div>
                <div className="relative flex flex-col items-center gap-2">
                  {showParkingOverlay ? (
                    <div
                      className="pointer-events-none absolute"
                      style={{
                        left: (size2.widthPx - parkingWidthPx) / 2,
                        bottom: (size2.heightPx - parkingHeightPx) / 2,
                        width: parkingWidthPx,
                        height: parkingHeightPx,
                        zIndex: 0,
                      }}
                      data-testid="parking-spot-overlay-2"
                      aria-hidden="true"
                    >
                      <div
                        className="h-full w-full rounded-md border-2 border-dashed border-[var(--color-accent)]"
                        style={{
                          background:
                            'color-mix(in oklab, var(--color-accent) 10%, transparent)',
                        }}
                      />
                    </div>
                  ) : null}
                  <CarGraphic
                    car={car2}
                    view={view}
                    scale={scale}
                    color={car2Color}
                    preferSilhouette={preferSilhouette}
                    dashedStroke={palette.car2Dashed}
                    outlineFill={palette.car2Outline}
                    label={`Carro 2: ${car2.brand} ${car2.model}`}
                  />
                  {showLateralOverlays ? (
                    <div className="pointer-events-none absolute inset-0 flex items-end justify-center">
                      <WheelbaseClearanceOverlay
                        car={car2}
                        color={car2Color}
                        scale={scale}
                        showSpeedBump={false}
                        lane={1}
                      />
                    </div>
                  ) : null}
                </div>
              </div>
            )}

            {/* Metric scale bar */}
            {meterPx > 8 && (
              <div
                className="absolute bottom-3 left-1/2 flex -translate-x-1/2 items-end gap-2 text-[11px] text-[var(--color-muted)]"
                aria-hidden="true"
                data-testid="scale-bar"
              >
                <div
                  className="border-b-2 border-[var(--color-ink)]"
                  style={{ width: meterPx, height: 8 }}
                />
                <span className="font-medium tabular-nums">1 m</span>
              </div>
            )}
          </div>
        </div>

        <div
          className="grid gap-2 sm:grid-cols-2"
          data-testid="scale-source-row"
        >
          <div className="flex items-start gap-2">
            <span
              className="mt-1 size-2.5 shrink-0 rounded-full"
              style={{ backgroundColor: car1Color }}
              aria-hidden="true"
            />
            <ScaleSourceBadge
              car={car1}
              view={view}
              preferSilhouette={preferSilhouette}
            />
          </div>
          <div className="flex items-start gap-2">
            <span
              className="mt-1 size-2.5 shrink-0 rounded-full"
              style={{ backgroundColor: car2Color }}
              aria-hidden="true"
            />
            <ScaleSourceBadge
              car={car2}
              view={view}
              preferSilhouette={preferSilhouette}
            />
          </div>
        </div>

        <DimensionCallouts
          car1={car1}
          car2={car2}
          view={view}
          car1Color={car1Color}
          car2Color={car2Color}
        />

        <DrivingPositionCard car1={car1} car2={car2} />

        <div className="flex flex-wrap items-center gap-3 text-sm text-[var(--color-muted)]">
          <span className="inline-flex items-center gap-2">
            <span
              className="size-2.5 rounded-full"
              style={{ backgroundColor: car1Color }}
            />
            Carro 1
          </span>
          <ArrowLeftRight className="size-3.5 opacity-50" aria-hidden="true" />
          <span className="inline-flex items-center gap-2">
            <span
              className="size-2.5 rounded-full"
              style={{ backgroundColor: car2Color }}
            />
            Carro 2
          </span>
          <span className="text-xs sm:ml-auto">
            Escala verdadeira · {scale > 0 ? `${(scale * 1000).toFixed(1)} px/m` : '—'}
          </span>
        </div>
      </div>

      <SocialShareModal
        open={socialShareOpen}
        onClose={() => setSocialShareOpen(false)}
        carA={car1}
        carB={car2}
      />
    </section>
  )
}
