import { useEffect, useMemo, useRef, useState } from 'react'
import {
  BR_PARKING_PRESETS,
  type BrParkingPresetId,
  type ParkingSpot,
} from '../lib/dimensions'
import {
  assessDoorComfort,
  classifyGarageFit,
  compareGarageFit,
  DOOR_COMFORT_LABELS,
  doorComfortForCar,
  mirrorFoldGainMm,
  resolveGarageFitWidthMm,
  type DoorComfortTier,
  type GarageFitResult,
  type GarageFitStatus,
} from '../lib/garageFit'
import { formatCmLabel, mmToUnit, type LinearUnit } from '../lib/format'
import {
  buildGarageShareableUrl,
  type ComparisonUrlState,
  type GarageUrlState,
} from '../lib/urlState'
import type { CarModel } from '../types/car'
import { CAR1_COLOR, CAR2_COLOR } from './ComparisonCanvas'
import { CorridorTurnCard } from './CorridorTurnCard'
import { DoubleGarageCard } from './DoubleGarageCard'
import { EverydayLimitsCard } from './EverydayLimitsCard'
import { MallParkingCard } from './MallParkingCard'
import { ParallelParkingCard } from './ParallelParkingCard'
import { ParkingLiftCard } from './ParkingLiftCard'
import { RoofClearanceCard } from './RoofClearanceCard'
import { StreetManeuverCard } from './StreetManeuverCard'

export interface GarageFitCheckerProps {
  car1: CarModel
  car2: CarModel
  className?: string
  /** Hydrated from `?gl=&gw=&gh=&fold=` when present. */
  initialGarage?: GarageUrlState
  /** Car pair used when building the shareable garage URL. */
  comparisonUrl?: ComparisonUrlState
  /** Notify the shell when bay dimensions / fold state change (URL sync). */
  onGarageChange?: (garage: GarageUrlState) => void
}

const STATUS_LABELS: Record<GarageFitStatus, string> = {
  folga: 'Cabe com folga',
  apertado: 'Cabe apertado',
  'nao-cabe': 'Não cabe',
}

const STATUS_STYLES: Record<GarageFitStatus, string> = {
  folga:
    'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 ring-1 ring-emerald-500/30',
  apertado:
    'bg-amber-500/15 text-amber-800 dark:text-amber-200 ring-1 ring-amber-500/30',
  'nao-cabe':
    'bg-red-500/15 text-red-700 dark:text-red-300 ring-1 ring-red-500/30',
}

const DOOR_TIER_STYLES: Record<DoorComfortTier, string> = {
  confortavel:
    'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 ring-1 ring-emerald-500/30',
  apertado:
    'bg-amber-500/15 text-amber-800 dark:text-amber-200 ring-1 ring-amber-500/30',
  dificil:
    'bg-red-500/15 text-red-700 dark:text-red-300 ring-1 ring-red-500/30',
}

const DOOR_STRIP_COLORS: Record<DoorComfortTier, string> = {
  confortavel: 'color-mix(in oklab, #10b981 35%, transparent)',
  apertado: 'color-mix(in oklab, #f59e0b 40%, transparent)',
  dificil: 'color-mix(in oklab, #ef4444 40%, transparent)',
}

type InputUnit = Extract<LinearUnit, 'cm' | 'm'>
type InspectMode = 'compare' | 'car1' | 'car2'
type CompareLayout = 'side-by-side' | 'overlay'

function parseDimensionInput(raw: string, unit: InputUnit): number | null {
  const normalized = raw.trim().replace(',', '.')
  if (!normalized) return null
  const value = Number(normalized)
  if (!Number.isFinite(value) || value <= 0) return null
  return unit === 'm' ? Math.round(value * 1000) : Math.round(value * 10)
}

function mmToInputString(mm: number, unit: InputUnit): string {
  const value = mmToUnit(mm, unit)
  return value.toLocaleString('pt-BR', {
    minimumFractionDigits: unit === 'm' ? 2 : 0,
    maximumFractionDigits: unit === 'm' ? 2 : 0,
    useGrouping: false,
  })
}

function formatClearanceCm(mm: number): string {
  const cm = Math.round((mm / 10) * 10) / 10
  const abs = Math.abs(cm).toLocaleString('pt-BR', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })
  if (cm > 0) return `+${abs} cm`
  if (cm < 0) return `−${abs} cm`
  return `0,0 cm`
}

function formatGainCm(mm: number): string {
  const cm = Math.round((mm / 10) * 10) / 10
  return `${cm.toLocaleString('pt-BR', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })} cm`
}

function StatusBadge({ status }: { status: GarageFitStatus }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${STATUS_STYLES[status]}`}
      data-testid={`fit-status-${status}`}
    >
      {STATUS_LABELS[status]}
    </span>
  )
}

function DoorComfortBadge({
  tier,
  testId,
}: {
  tier: DoorComfortTier
  testId?: string
}) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${DOOR_TIER_STYLES[tier]}`}
      data-testid={testId ?? `door-comfort-${tier}`}
    >
      {DOOR_COMFORT_LABELS[tier]}
    </span>
  )
}

function FitSummary({
  label,
  car,
  color,
  result,
  status,
  doorCentered,
  doorOneSide,
}: {
  label: string
  car: CarModel
  color: string
  result: GarageFitResult
  status: GarageFitStatus
  doorCentered: DoorComfortTier
  doorOneSide: DoorComfortTier
}) {
  return (
    <article
      className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-4"
      data-testid={`fit-card-${label}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-[var(--color-muted)]">
            {label === 'carro-1' ? 'Carro A' : 'Carro B'}
          </p>
          <p className="mt-0.5 font-display text-base font-semibold text-[var(--color-ink)]">
            <span
              className="mr-2 inline-block size-2.5 rounded-full align-middle"
              style={{ backgroundColor: color }}
              aria-hidden="true"
            />
            {car.brand} {car.model}
          </p>
        </div>
        <StatusBadge status={status} />
      </div>

      <dl className="mt-4 grid gap-2 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-[var(--color-muted)]">Folga longitudinal</dt>
          <dd
            className="tabular-nums font-medium text-[var(--color-ink)]"
            data-testid={`${label}-length-clearance`}
          >
            {formatClearanceCm(result.lengthClearanceMm)}
          </dd>
        </div>
        <div>
          <dt className="text-[var(--color-muted)]">Folga lateral (por lado)</dt>
          <dd
            className="tabular-nums font-medium text-[var(--color-ink)]"
            data-testid={`${label}-side-clearance`}
          >
            {formatClearanceCm(result.widthClearancePerSideMm)}
          </dd>
        </div>
        {result.heightClearanceMm !== null && (
          <div className="sm:col-span-2">
            <dt className="text-[var(--color-muted)]">Folga do teto</dt>
            <dd
              className="tabular-nums font-medium text-[var(--color-ink)]"
              data-testid={`${label}-height-clearance`}
            >
              {formatClearanceCm(result.heightClearanceMm)}
            </dd>
          </div>
        )}
      </dl>

      <div
        className="mt-4 border-t border-[var(--color-border)] pt-3"
        data-testid={`${label}-door-verdict`}
      >
        <p className="text-xs font-medium uppercase tracking-wide text-[var(--color-muted)]">
          Abrir a porta do motorista
        </p>
        <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
          <span className="text-[var(--color-muted)]">Centralizado:</span>
          <DoorComfortBadge
            tier={doorCentered}
            testId={`${label}-door-centered`}
          />
        </div>
        <div className="mt-1.5 flex flex-wrap items-center gap-2 text-sm">
          <span className="text-[var(--color-muted)]">
            Encostado à direita:
          </span>
          <DoorComfortBadge
            tier={doorOneSide}
            testId={`${label}-door-oneside`}
          />
        </div>
      </div>
    </article>
  )
}

function SingleGarageDiagram({
  spot,
  car,
  color,
  foldMirrors,
  label,
  testId,
}: {
  spot: ParkingSpot
  car: CarModel
  color: string
  foldMirrors: boolean
  label: string
  testId: string
}) {
  const pad = 28
  const viewW = 420
  const viewH = 280
  const usableW = viewW - pad * 2
  const usableH = viewH - pad * 2
  const scale = Math.min(usableW / spot.lengthMm, usableH / spot.widthMm)

  const spotW = spot.lengthMm * scale
  const spotH = spot.widthMm * scale
  const spotX = (viewW - spotW) / 2
  const spotY = (viewH - spotH) / 2

  const carLength = car.dimensions.lengthMm * scale
  const carWidthMm = resolveGarageFitWidthMm(car, { foldMirrors })
  const carWidth = carWidthMm * scale
  const overflowX = Math.max(0, carLength - spotW)
  const overflowY = Math.max(0, carWidth - spotH)
  const carX = spotX + (spotW - carLength) / 2
  const carY = spotY + (spotH - carWidth) / 2

  const comfort = assessDoorComfort(spot.widthMm, carWidthMm)
  const sideClearPx = Math.max(0, (spotH - carWidth) / 2)
  const doorArcR = Math.min(carLength * 0.28, sideClearPx + carWidth * 0.35)

  return (
    <svg
      viewBox={`0 0 ${viewW} ${viewH}`}
      role="img"
      aria-label={`Diagrama em planta: ${label} na vaga`}
      data-testid={testId}
      className="h-auto w-full max-w-xl"
    >
      <rect
        x={0}
        y={0}
        width={viewW}
        height={viewH}
        fill="var(--color-bg)"
        rx={12}
      />

      <rect
        x={spotX}
        y={spotY}
        width={spotW}
        height={spotH}
        fill="color-mix(in oklab, var(--color-accent) 8%, transparent)"
        stroke="var(--color-accent)"
        strokeWidth={2}
        strokeDasharray="6 4"
        rx={4}
      />
      <text
        x={spotX + 8}
        y={spotY - 8}
        fill="var(--color-muted)"
        fontSize={11}
        fontFamily="var(--font-body)"
      >
        Vaga {formatCmLabel(spot.lengthMm)} × {formatCmLabel(spot.widthMm)}
      </text>

      {/* Door-opening comfort strips (left = passenger, right = driver in BR). */}
      {sideClearPx > 0 && (
        <g data-testid={`${testId}-door-zones`}>
          <rect
            x={carX}
            y={spotY}
            width={carLength}
            height={sideClearPx}
            fill={DOOR_STRIP_COLORS[comfort.centered]}
            data-testid={`${testId}-door-strip-left`}
          />
          <rect
            x={carX}
            y={carY + carWidth}
            width={carLength}
            height={sideClearPx}
            fill={DOOR_STRIP_COLORS[comfort.centered]}
            data-testid={`${testId}-door-strip-right`}
          />
          {/* Driver-side door arc cue (bottom edge ≈ right when nose-left). */}
          <path
            d={`M ${carX + carLength * 0.38} ${carY + carWidth} A ${doorArcR} ${doorArcR} 0 0 1 ${carX + carLength * 0.38 + doorArcR * 0.15} ${carY + carWidth + doorArcR * 0.85}`}
            fill="none"
            stroke={color}
            strokeWidth={1.5}
            strokeDasharray="4 3"
            opacity={0.85}
            data-testid={`${testId}-door-arc`}
          />
        </g>
      )}

      <rect
        x={carX - overflowX / 2}
        y={carY - overflowY / 2}
        width={carLength}
        height={carWidth}
        fill={color}
        fillOpacity={0.72}
        stroke={color}
        strokeWidth={1.5}
        rx={Math.min(6, carWidth * 0.18)}
      />
      <text
        x={carX + carLength / 2}
        y={carY + carWidth / 2 + 4}
        textAnchor="middle"
        fill="#fff"
        fontSize={10}
        fontWeight={600}
        fontFamily="var(--font-display)"
      >
        {car.model}
      </text>
    </svg>
  )
}

function OverlayGarageDiagram({
  spot,
  car1,
  car2,
  foldMirrors,
}: {
  spot: ParkingSpot
  car1: CarModel
  car2: CarModel
  foldMirrors: boolean
}) {
  const pad = 28
  const viewW = 420
  const viewH = 280
  const usableW = viewW - pad * 2
  const usableH = viewH - pad * 2
  const scale = Math.min(usableW / spot.lengthMm, usableH / spot.widthMm)

  const spotW = spot.lengthMm * scale
  const spotH = spot.widthMm * scale
  const spotX = (viewW - spotW) / 2
  const spotY = (viewH - spotH) / 2

  const cars = [
    { car: car1, color: CAR1_COLOR, id: 'car1' as const },
    { car: car2, color: CAR2_COLOR, id: 'car2' as const },
  ]

  return (
    <svg
      viewBox={`0 0 ${viewW} ${viewH}`}
      role="img"
      aria-label="Diagrama em planta com Carro A e Carro B sobrepostos na mesma vaga"
      data-testid="garage-diagram-overlay"
      className="h-auto w-full max-w-xl"
    >
      <rect
        x={0}
        y={0}
        width={viewW}
        height={viewH}
        fill="var(--color-bg)"
        rx={12}
      />
      <rect
        x={spotX}
        y={spotY}
        width={spotW}
        height={spotH}
        fill="color-mix(in oklab, var(--color-accent) 8%, transparent)"
        stroke="var(--color-accent)"
        strokeWidth={2}
        strokeDasharray="6 4"
        rx={4}
      />
      <text
        x={spotX + 8}
        y={spotY - 8}
        fill="var(--color-muted)"
        fontSize={11}
        fontFamily="var(--font-body)"
      >
        Vaga {formatCmLabel(spot.lengthMm)} × {formatCmLabel(spot.widthMm)}
      </text>

      {cars.map(({ car, color, id }, index) => {
        const carLength = car.dimensions.lengthMm * scale
        const carWidth =
          resolveGarageFitWidthMm(car, { foldMirrors }) * scale
        const overflowX = Math.max(0, carLength - spotW)
        const overflowY = Math.max(0, carWidth - spotH)
        const carX = spotX + (spotW - carLength) / 2
        const stackOffset =
          index === 0 ? -carWidth * 0.12 : carWidth * 0.12
        const carY = spotY + (spotH - carWidth) / 2 + stackOffset

        return (
          <g key={id} data-testid={`diagram-${id}`}>
            <rect
              x={carX - overflowX / 2}
              y={carY - overflowY / 2}
              width={carLength}
              height={carWidth}
              fill={color}
              fillOpacity={0.5}
              stroke={color}
              strokeWidth={1.5}
              rx={Math.min(6, carWidth * 0.18)}
            />
            <text
              x={carX + carLength / 2}
              y={carY + carWidth / 2 + 4}
              textAnchor="middle"
              fill="#fff"
              fontSize={10}
              fontWeight={600}
              fontFamily="var(--font-display)"
            >
              {car.model}
            </text>
          </g>
        )
      })}
    </svg>
  )
}

export function GarageFitChecker({
  car1,
  car2,
  className,
  initialGarage,
  comparisonUrl,
  onGarageChange,
}: GarageFitCheckerProps) {
  const defaultPreset = BR_PARKING_PRESETS.find((p) => p.id === 'vaga-padrao')!
  const hydrated = initialGarage

  const initialLengthMm = hydrated?.lengthMm ?? defaultPreset.lengthMm
  const initialWidthMm = hydrated?.widthMm ?? defaultPreset.widthMm
  const initialHeightMm = hydrated?.heightMm ?? defaultPreset.heightMm
  const initialHeightEnabled = hydrated ? hydrated.heightMm !== null : true

  const matchedPreset = BR_PARKING_PRESETS.find(
    (p) =>
      p.lengthMm === initialLengthMm &&
      p.widthMm === initialWidthMm &&
      (!initialHeightEnabled || p.heightMm === initialHeightMm),
  )

  const [presetId, setPresetId] = useState<BrParkingPresetId | 'custom'>(
    () => matchedPreset?.id ?? (hydrated ? 'custom' : 'vaga-padrao'),
  )
  const [inputUnit, setInputUnit] = useState<InputUnit>('m')
  const [foldMirrors, setFoldMirrors] = useState(
    () => hydrated?.foldMirrors ?? false,
  )
  const [inspectMode, setInspectMode] = useState<InspectMode>('compare')
  const [compareLayout, setCompareLayout] =
    useState<CompareLayout>('side-by-side')
  const [copied, setCopied] = useState(false)
  const copyTimer = useRef<number | null>(null)

  const [lengthInput, setLengthInput] = useState(() =>
    mmToInputString(initialLengthMm, 'm'),
  )
  const [widthInput, setWidthInput] = useState(() =>
    mmToInputString(initialWidthMm, 'm'),
  )
  const [heightInput, setHeightInput] = useState(() =>
    mmToInputString(
      initialHeightMm ?? defaultPreset.heightMm,
      'm',
    ),
  )
  const [heightEnabled, setHeightEnabled] = useState(initialHeightEnabled)

  function applyPreset(id: BrParkingPresetId) {
    const preset = BR_PARKING_PRESETS.find((p) => p.id === id)!
    setPresetId(id)
    setLengthInput(mmToInputString(preset.lengthMm, inputUnit))
    setWidthInput(mmToInputString(preset.widthMm, inputUnit))
    setHeightInput(mmToInputString(preset.heightMm, inputUnit))
    setHeightEnabled(true)
  }

  function switchInputUnit(next: InputUnit) {
    if (next === inputUnit) return
    const lengthMm = parseDimensionInput(lengthInput, inputUnit)
    const widthMm = parseDimensionInput(widthInput, inputUnit)
    const heightMm = parseDimensionInput(heightInput, inputUnit)
    setInputUnit(next)
    if (lengthMm !== null) setLengthInput(mmToInputString(lengthMm, next))
    if (widthMm !== null) setWidthInput(mmToInputString(widthMm, next))
    if (heightMm !== null) setHeightInput(mmToInputString(heightMm, next))
  }

  const spot: ParkingSpot = useMemo(() => {
    const lengthMm =
      parseDimensionInput(lengthInput, inputUnit) ?? defaultPreset.lengthMm
    const widthMm =
      parseDimensionInput(widthInput, inputUnit) ?? defaultPreset.widthMm
    const heightMm = heightEnabled
      ? (parseDimensionInput(heightInput, inputUnit) ?? undefined)
      : undefined
    return { lengthMm, widthMm, heightMm }
  }, [
    lengthInput,
    widthInput,
    heightInput,
    heightEnabled,
    inputUnit,
    defaultPreset.lengthMm,
    defaultPreset.widthMm,
  ])

  const garageUrl: GarageUrlState = useMemo(
    () => ({
      lengthMm: spot.lengthMm,
      widthMm: spot.widthMm,
      heightMm: heightEnabled ? (spot.heightMm ?? null) : null,
      foldMirrors,
    }),
    [spot.lengthMm, spot.widthMm, spot.heightMm, heightEnabled, foldMirrors],
  )

  useEffect(() => {
    onGarageChange?.(garageUrl)
  }, [garageUrl, onGarageChange])

  const fitOptions = useMemo(() => ({ foldMirrors }), [foldMirrors])

  const comparison = useMemo(
    () => compareGarageFit(car1, car2, spot, fitOptions),
    [car1, car2, spot, fitOptions],
  )
  const fit1 = comparison.carA
  const fit2 = comparison.carB
  const status1 = classifyGarageFit(fit1)
  const status2 = classifyGarageFit(fit2)

  const door1 = useMemo(
    () => doorComfortForCar(car1, spot, fitOptions),
    [car1, spot, fitOptions],
  )
  const door2 = useMemo(
    () => doorComfortForCar(car2, spot, fitOptions),
    [car2, spot, fitOptions],
  )

  const foldGain1 = mirrorFoldGainMm(car1)
  const foldGain2 = mirrorFoldGainMm(car2)
  const foldGainMax = Math.max(foldGain1, foldGain2)

  async function copyGarageLink() {
    const url = buildGarageShareableUrl(
      garageUrl,
      comparisonUrl ?? {
        car1Id: car1.id,
        car2Id: car2.id,
        view: 'side',
        mode: 'overlay',
      },
    )
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(url)
    } else {
      window.prompt('Copie o link desta vaga:', url)
    }
    setCopied(true)
    if (copyTimer.current !== null) window.clearTimeout(copyTimer.current)
    copyTimer.current = window.setTimeout(() => setCopied(false), 2000)
  }

  useEffect(() => {
    return () => {
      if (copyTimer.current !== null) window.clearTimeout(copyTimer.current)
    }
  }, [])

  const rootClass = [
    'rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 sm:p-5',
    className,
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <>
    <section
      className={rootClass}
      data-testid="garage-fit-checker"
      id="garage-fit-checker"
      aria-labelledby="garage-fit-title"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2
            id="garage-fit-title"
            className="font-display text-xl font-bold tracking-tight text-[var(--color-ink)] sm:text-2xl"
          >
            Cabe na Garagem?
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-[var(--color-muted)]">
            Compare Carro A e Carro B na mesma vaga, veja a folga para abrir as
            portas e compartilhe as medidas exatas da sua garagem.
          </p>
        </div>
        <button
          type="button"
          data-testid="copy-garage-link"
          onClick={() => void copyGarageLink()}
          className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3.5 py-2 text-sm font-semibold text-[var(--color-ink)] transition hover:border-[var(--color-accent)]"
        >
          {copied ? 'Link copiado!' : 'Copiar link desta vaga'}
        </button>
      </div>

      <div
        className="mt-5 flex flex-wrap gap-2"
        role="group"
        aria-label="Modo de inspeção"
        data-testid="inspect-mode-toggle"
      >
        {(
          [
            {
              id: 'compare' as const,
              label: 'Carro A vs Carro B na mesma vaga',
            },
            { id: 'car1' as const, label: 'Só Carro A' },
            { id: 'car2' as const, label: 'Só Carro B' },
          ] as const
        ).map((option) => {
          const active = inspectMode === option.id
          return (
            <button
              key={option.id}
              type="button"
              aria-pressed={active}
              data-testid={`inspect-mode-${option.id}`}
              onClick={() => setInspectMode(option.id)}
              className={
                active
                  ? 'rounded-full bg-[var(--color-accent)] px-3.5 py-1.5 text-sm font-semibold text-[var(--color-on-accent)]'
                  : 'rounded-full border border-[var(--color-border)] bg-[var(--color-bg)] px-3.5 py-1.5 text-sm font-medium text-[var(--color-muted)] transition hover:border-[var(--color-accent)] hover:text-[var(--color-ink)]'
              }
            >
              {option.label}
            </button>
          )
        })}
      </div>

      <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Presets de vaga">
        {BR_PARKING_PRESETS.map((preset) => {
          const active = presetId === preset.id
          return (
            <button
              key={preset.id}
              type="button"
              aria-pressed={active}
              data-testid={`preset-${preset.id}`}
              onClick={() => applyPreset(preset.id)}
              className={
                active
                  ? 'rounded-full bg-[var(--color-accent)] px-3.5 py-1.5 text-sm font-semibold text-[var(--color-on-accent)]'
                  : 'rounded-full border border-[var(--color-border)] bg-[var(--color-bg)] px-3.5 py-1.5 text-sm font-medium text-[var(--color-muted)] transition hover:border-[var(--color-accent)] hover:text-[var(--color-ink)]'
              }
            >
              {preset.label}
            </button>
          )
        })}
      </div>

      <div className="mt-5 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <fieldset data-testid="garage-unit-toggle">
              <legend className="sr-only">Unidade das medidas da vaga</legend>
              <div className="inline-flex gap-1 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-1">
                {(['m', 'cm'] as const).map((unit) => {
                  const active = inputUnit === unit
                  return (
                    <button
                      key={unit}
                      type="button"
                      aria-pressed={active}
                      onClick={() => switchInputUnit(unit)}
                      className={
                        active
                          ? 'rounded-lg bg-[var(--color-accent)] px-3 py-1.5 text-sm font-semibold text-[var(--color-on-accent)]'
                          : 'rounded-lg px-3 py-1.5 text-sm font-medium text-[var(--color-muted)] transition hover:bg-[var(--color-accent-soft)] hover:text-[var(--color-ink)]'
                      }
                    >
                      {unit}
                    </button>
                  )
                })}
              </div>
            </fieldset>

            <fieldset data-testid="mirrors-toggle">
              <legend className="sr-only">Retrovisores rebatidos</legend>
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-2 text-sm">
                <input
                  type="checkbox"
                  data-testid="fold-mirrors-checkbox"
                  checked={foldMirrors}
                  onChange={(event) => setFoldMirrors(event.target.checked)}
                  className="size-4 accent-[var(--color-accent)]"
                />
                <span className="font-medium text-[var(--color-ink)]">
                  Retrovisores rebatidos
                </span>
                {foldGainMax > 0 && (
                  <span
                    className="tabular-nums text-[var(--color-muted)]"
                    data-testid="fold-mirrors-gain"
                  >
                    (+{formatGainCm(foldGainMax)} de folga)
                  </span>
                )}
              </label>
            </fieldset>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <label className="flex flex-col gap-1 text-sm">
              <span className="font-medium text-[var(--color-muted)]">
                Comprimento ({inputUnit})
              </span>
              <input
                data-testid="garage-length-input"
                inputMode="decimal"
                value={lengthInput}
                onChange={(event) => {
                  setPresetId('custom')
                  setLengthInput(event.target.value)
                }}
                className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-2 text-[var(--color-ink)] outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)]"
              />
            </label>
            <label className="flex flex-col gap-1 text-sm">
              <span className="font-medium text-[var(--color-muted)]">
                Largura ({inputUnit})
              </span>
              <input
                data-testid="garage-width-input"
                inputMode="decimal"
                value={widthInput}
                onChange={(event) => {
                  setPresetId('custom')
                  setWidthInput(event.target.value)
                }}
                className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-2 text-[var(--color-ink)] outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)]"
              />
            </label>
            <label className="flex flex-col gap-1 text-sm">
              <span className="flex items-center justify-between gap-2 font-medium text-[var(--color-muted)]">
                Altura ({inputUnit})
                <input
                  type="checkbox"
                  data-testid="garage-height-enabled"
                  checked={heightEnabled}
                  onChange={(event) => {
                    setPresetId('custom')
                    setHeightEnabled(event.target.checked)
                  }}
                  className="size-4 accent-[var(--color-accent)]"
                  aria-label="Considerar altura do teto"
                />
              </span>
              <input
                data-testid="garage-height-input"
                inputMode="decimal"
                value={heightInput}
                disabled={!heightEnabled}
                onChange={(event) => {
                  setPresetId('custom')
                  setHeightInput(event.target.value)
                }}
                className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-2 text-[var(--color-ink)] outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)] disabled:opacity-50"
              />
            </label>
          </div>

          {inspectMode === 'compare' && (
            <div
              className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-3 text-sm"
              data-testid="compare-deltas"
            >
              <p className="font-medium text-[var(--color-ink)]">
                Diferença de folga (A − B)
              </p>
              <dl className="mt-2 grid gap-2 sm:grid-cols-3">
                <div>
                  <dt className="text-[var(--color-muted)]">Frente/trás</dt>
                  <dd
                    className="tabular-nums font-semibold text-[var(--color-ink)]"
                    data-testid="delta-front-back"
                  >
                    {formatClearanceCm(comparison.deltaFrontBackMm)}
                  </dd>
                </div>
                <div>
                  <dt className="text-[var(--color-muted)]">Lateral</dt>
                  <dd
                    className="tabular-nums font-semibold text-[var(--color-ink)]"
                    data-testid="delta-side"
                  >
                    {formatClearanceCm(comparison.deltaSideMm)}
                  </dd>
                </div>
                {comparison.deltaHeightMm !== null && (
                  <div>
                    <dt className="text-[var(--color-muted)]">Teto</dt>
                    <dd
                      className="tabular-nums font-semibold text-[var(--color-ink)]"
                      data-testid="delta-height"
                    >
                      {formatClearanceCm(comparison.deltaHeightMm)}
                    </dd>
                  </div>
                )}
              </dl>
            </div>
          )}

          <div className="grid gap-3">
            {(inspectMode === 'compare' || inspectMode === 'car1') && (
              <FitSummary
                label="carro-1"
                car={car1}
                color={CAR1_COLOR}
                result={fit1}
                status={status1}
                doorCentered={door1.centered}
                doorOneSide={door1.oneSide}
              />
            )}
            {(inspectMode === 'compare' || inspectMode === 'car2') && (
              <FitSummary
                label="carro-2"
                car={car2}
                color={CAR2_COLOR}
                result={fit2}
                status={status2}
                doorCentered={door2.centered}
                doorOneSide={door2.oneSide}
              />
            )}
          </div>
        </div>

        <div className="flex flex-col gap-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-3 sm:p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-medium text-[var(--color-muted)]">
              Vista em planta (escala real)
            </p>
            {inspectMode === 'compare' && (
              <fieldset data-testid="compare-layout-toggle">
                <legend className="sr-only">Layout da comparação</legend>
                <div className="inline-flex gap-1 rounded-lg border border-[var(--color-border)] p-0.5">
                  {(
                    [
                      { id: 'side-by-side' as const, label: 'Lado a lado' },
                      { id: 'overlay' as const, label: 'Sobrepostos' },
                    ] as const
                  ).map((option) => {
                    const active = compareLayout === option.id
                    return (
                      <button
                        key={option.id}
                        type="button"
                        aria-pressed={active}
                        data-testid={`compare-layout-${option.id}`}
                        onClick={() => setCompareLayout(option.id)}
                        className={
                          active
                            ? 'rounded-md bg-[var(--color-accent)] px-2.5 py-1 text-xs font-semibold text-[var(--color-on-accent)]'
                            : 'rounded-md px-2.5 py-1 text-xs font-medium text-[var(--color-muted)]'
                        }
                      >
                        {option.label}
                      </button>
                    )
                  })}
                </div>
              </fieldset>
            )}
          </div>

          {inspectMode === 'compare' && compareLayout === 'side-by-side' ? (
            <div
              className="grid gap-3 sm:grid-cols-2"
              data-testid="garage-diagram-side-by-side"
            >
              <div>
                <p className="mb-1 text-xs font-medium text-[var(--color-muted)]">
                  Carro A
                </p>
                <SingleGarageDiagram
                  spot={spot}
                  car={car1}
                  color={CAR1_COLOR}
                  foldMirrors={foldMirrors}
                  label="Carro A"
                  testId="garage-diagram-a"
                />
              </div>
              <div>
                <p className="mb-1 text-xs font-medium text-[var(--color-muted)]">
                  Carro B
                </p>
                <SingleGarageDiagram
                  spot={spot}
                  car={car2}
                  color={CAR2_COLOR}
                  foldMirrors={foldMirrors}
                  label="Carro B"
                  testId="garage-diagram-b"
                />
              </div>
            </div>
          ) : inspectMode === 'compare' ? (
            <OverlayGarageDiagram
              spot={spot}
              car1={car1}
              car2={car2}
              foldMirrors={foldMirrors}
            />
          ) : inspectMode === 'car1' ? (
            <SingleGarageDiagram
              spot={spot}
              car={car1}
              color={CAR1_COLOR}
              foldMirrors={foldMirrors}
              label="Carro A"
              testId="garage-diagram"
            />
          ) : (
            <SingleGarageDiagram
              spot={spot}
              car={car2}
              color={CAR2_COLOR}
              foldMirrors={foldMirrors}
              label="Carro B"
              testId="garage-diagram"
            />
          )}
        </div>
      </div>
    </section>
    <StreetManeuverCard car1={car1} car2={car2} className="mt-8" />
    <RoofClearanceCard car1={car1} car2={car2} className="mt-8" />
    <ParallelParkingCard car1={car1} car2={car2} className="mt-8" />
    <MallParkingCard car1={car1} car2={car2} className="mt-8" />
    <DoubleGarageCard car1={car1} car2={car2} className="mt-8" />
    <ParkingLiftCard car1={car1} car2={car2} className="mt-8" />
    <EverydayLimitsCard car1={car1} car2={car2} className="mt-8" />
    <CorridorTurnCard car1={car1} car2={car2} className="mt-8" />
    </>
  )
}
