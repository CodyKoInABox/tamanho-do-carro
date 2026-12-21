import { useMemo, useState } from 'react'
import {
  DEFAULT_PARKING_LIFT_HEIGHT_MM,
  DEFAULT_PARKING_LIFT_LENGTH_MM,
  DEFAULT_PARKING_LIFT_MAX_WEIGHT_KG,
  DEFAULT_PARKING_LIFT_PRESET_ID,
  DEFAULT_PARKING_LIFT_WIDTH_MM,
  PARKING_LIFT_DIM_STEP_MM,
  PARKING_LIFT_HEIGHT_MAX_MM,
  PARKING_LIFT_HEIGHT_MIN_MM,
  PARKING_LIFT_LENGTH_MAX_MM,
  PARKING_LIFT_LENGTH_MIN_MM,
  PARKING_LIFT_PRESETS,
  PARKING_LIFT_STATUS_LABELS,
  PARKING_LIFT_WEIGHT_MAX_KG,
  PARKING_LIFT_WEIGHT_MIN_KG,
  PARKING_LIFT_WEIGHT_STEP_KG,
  PARKING_LIFT_WIDTH_MAX_MM,
  PARKING_LIFT_WIDTH_MIN_MM,
  carSpecFromModel,
  clampParkingLiftHeightMm,
  clampParkingLiftLengthMm,
  clampParkingLiftWeightKg,
  clampParkingLiftWidthMm,
  compareParkingLiftFit,
  type ParkingLiftFitResult,
  type ParkingLiftPresetId,
  type ParkingLiftStatus,
} from '../lib/parkingLiftFit'
import type { CarModel } from '../types/car'
import { CAR1_COLOR, CAR2_COLOR } from './ComparisonCanvas'

export interface ParkingLiftCardProps {
  car1: CarModel
  car2: CarModel
  className?: string
}

const STATUS_STYLES: Record<ParkingLiftStatus, string> = {
  folga:
    'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 ring-1 ring-emerald-500/30',
  atencao:
    'bg-amber-500/15 text-amber-800 dark:text-amber-200 ring-1 ring-amber-500/30',
  excede:
    'bg-red-500/15 text-red-700 dark:text-red-300 ring-1 ring-red-500/30',
}

function formatMetersFromMm(mm: number): string {
  return (mm / 1000).toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
}

function formatClearanceCm(mm: number): string {
  const cm = Math.round(mm / 10)
  const abs = Math.abs(cm).toLocaleString('pt-BR')
  if (cm > 0) return `+${abs} cm`
  if (cm < 0) return `−${abs} cm`
  return `0 cm`
}

function formatWeightKg(kg: number): string {
  return `${Math.round(kg).toLocaleString('pt-BR')} kg`
}

function formatWeightClearance(kg: number | null): string {
  if (kg === null) return '—'
  const rounded = Math.round(kg)
  const abs = Math.abs(rounded).toLocaleString('pt-BR')
  if (rounded > 0) return `+${abs} kg`
  if (rounded < 0) return `−${abs} kg`
  return '0 kg'
}

function mirrorFoldGainMm(car: CarModel): number {
  const open = car.dimensions.widthWithMirrorsMm
  if (open === undefined) return 0
  return Math.max(0, open - car.dimensions.widthMm - 60)
}

function StatusBadge({
  status,
  testId,
}: {
  status: ParkingLiftStatus
  testId: string
}) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${STATUS_STYLES[status]}`}
      data-testid={testId}
    >
      {PARKING_LIFT_STATUS_LABELS[status]}
    </span>
  )
}

function FitSummary({
  label,
  slot,
  car,
  color,
  result,
}: {
  label: string
  slot: 'a' | 'b'
  car: CarModel
  color: string
  result: ParkingLiftFitResult
}) {
  return (
    <article
      className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-3.5 sm:p-4"
      data-testid={`parking-lift-card-${slot}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-[var(--color-muted)]">
            {label}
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
        <StatusBadge status={result.status} testId={`parking-lift-status-${slot}`} />
      </div>

      <p
        className="mt-3 text-sm font-medium text-[var(--color-ink)]"
        data-testid={`parking-lift-verdict-${slot}`}
      >
        {result.verdict}
      </p>

      {result.failureMessages.length > 0 && result.status === 'excede' && (
        <ul
          className="mt-2 space-y-1 text-sm text-red-700 dark:text-red-300"
          data-testid={`parking-lift-failures-${slot}`}
        >
          {result.failureMessages.map((message) => (
            <li key={message}>• {message}</li>
          ))}
        </ul>
      )}

      {result.mirrorWarning && (
        <p
          className="mt-2 text-sm text-amber-800 dark:text-amber-200"
          data-testid={`parking-lift-mirror-warning-${slot}`}
        >
          {result.mirrorWarning}
        </p>
      )}

      <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-[var(--color-muted)]">Comprimento</dt>
          <dd
            className="tabular-nums font-medium text-[var(--color-ink)]"
            data-testid={`parking-lift-length-${slot}`}
          >
            {formatClearanceCm(result.lengthClearanceMm)}
          </dd>
        </div>
        <div>
          <dt className="text-[var(--color-muted)]">Largura (por lado)</dt>
          <dd
            className="tabular-nums font-medium text-[var(--color-ink)]"
            data-testid={`parking-lift-width-${slot}`}
          >
            {formatClearanceCm(result.widthClearancePerSideMm)}
          </dd>
        </div>
        <div>
          <dt className="text-[var(--color-muted)]">Altura</dt>
          <dd
            className="tabular-nums font-medium text-[var(--color-ink)]"
            data-testid={`parking-lift-height-${slot}`}
          >
            {formatClearanceCm(result.heightClearanceMm)}
          </dd>
        </div>
        <div>
          <dt className="text-[var(--color-muted)]">Peso (tara)</dt>
          <dd
            className="tabular-nums font-medium text-[var(--color-ink)]"
            data-testid={`parking-lift-weight-${slot}`}
          >
            {result.curbWeightKg === null
              ? 'não informado'
              : `${formatWeightKg(result.curbWeightKg)} · ${formatWeightClearance(result.weightClearanceKg)}`}
          </dd>
        </div>
      </dl>
    </article>
  )
}

function LiftPlatformDiagram({
  lengthMm,
  heightMm,
  maxWeightKg,
  car1,
  car2,
  result1,
  result2,
}: {
  lengthMm: number
  heightMm: number
  maxWeightKg: number
  car1: CarModel
  car2: CarModel
  result1: ParkingLiftFitResult
  result2: ParkingLiftFitResult
}) {
  const viewW = 560
  const viewH = 280
  const padX = 28
  const padTop = 28
  const groundY = viewH - 36
  const columnW = 18
  const deckH = 10

  const maxLen = Math.max(lengthMm, result1.carLengthMm, result2.carLengthMm, 1)
  const maxH = Math.max(heightMm, result1.carHeightMm, result2.carHeightMm, 1)
  const laneW = (viewW - padX * 2 - 40) / 2
  const scaleX = laneW / maxLen
  const usableH = groundY - padTop - 48
  const scaleY = usableH / maxH

  const deckY = groundY - deckH
  const ceilingY = deckY - heightMm * scaleY

  const lanes = [
    {
      id: 'a' as const,
      car: car1,
      result: result1,
      color: CAR1_COLOR,
      label: 'A',
      x0: padX + columnW + 8,
    },
    {
      id: 'b' as const,
      car: car2,
      result: result2,
      color: CAR2_COLOR,
      label: 'B',
      x0: padX + columnW + 8 + laneW + 24,
    },
  ]

  return (
    <svg
      viewBox={`0 0 ${viewW} ${viewH}`}
      role="img"
      aria-label="Diagrama lateral do duplicador / monta-autos com Carro A e Carro B"
      data-testid="parking-lift-diagram"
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

      {/* Structure columns */}
      <rect
        x={padX}
        y={ceilingY - 8}
        width={columnW}
        height={groundY - (ceilingY - 8)}
        fill="color-mix(in oklab, var(--color-muted) 35%, transparent)"
        rx={2}
      />
      <rect
        x={viewW - padX - columnW}
        y={ceilingY - 8}
        width={columnW}
        height={groundY - (ceilingY - 8)}
        fill="color-mix(in oklab, var(--color-muted) 35%, transparent)"
        rx={2}
      />

      {/* Height limit beam */}
      <rect
        x={padX}
        y={ceilingY - 6}
        width={viewW - padX * 2}
        height={6}
        fill="color-mix(in oklab, var(--color-accent) 55%, transparent)"
        data-testid="parking-lift-height-beam"
      />
      <text
        x={viewW / 2}
        y={ceilingY - 12}
        textAnchor="middle"
        fill="var(--color-muted)"
        fontSize={11}
        fontFamily="var(--font-body)"
        data-testid="parking-lift-height-label"
      >
        Altura máx. {formatMetersFromMm(heightMm)} m · {formatWeightKg(maxWeightKg)}
      </text>

      {/* Ground / pit */}
      <line
        x1={padX}
        y1={groundY}
        x2={viewW - padX}
        y2={groundY}
        stroke="var(--color-border)"
        strokeWidth={2}
      />

      {lanes.map(({ id, car, result, color, label, x0 }) => {
        const carLen = Math.max(result.carLengthMm, 1) * scaleX
        const carH = Math.max(result.carHeightMm, 1) * scaleY
        const platformW = lengthMm * scaleX
        const overflow = Math.max(0, carLen - platformW)
        const platformX = x0
        const carX = platformX + (platformW - carLen) / 2
        const carY = deckY - carH
        const hits =
          result.status === 'excede' &&
          (!result.fitsLength || !result.fitsHeight || !result.fitsWeight)

        return (
          <g key={id} data-testid={`parking-lift-diagram-${id}`}>
            {/* Platform deck */}
            <rect
              x={platformX}
              y={deckY}
              width={platformW}
              height={deckH}
              fill="color-mix(in oklab, var(--color-accent) 18%, transparent)"
              stroke="var(--color-accent)"
              strokeWidth={1.5}
              rx={2}
            />
            {/* Lift rails under deck */}
            <line
              x1={platformX + 8}
              y1={deckY + deckH}
              x2={platformX + 8}
              y2={groundY}
              stroke="var(--color-muted)"
              strokeWidth={2}
              opacity={0.5}
            />
            <line
              x1={platformX + platformW - 8}
              y1={deckY + deckH}
              x2={platformX + platformW - 8}
              y2={groundY}
              stroke="var(--color-muted)"
              strokeWidth={2}
              opacity={0.5}
            />

            <rect
              x={carX - overflow / 2}
              y={hits && !result.fitsHeight ? ceilingY - 4 : carY}
              width={carLen}
              height={carH}
              fill={color}
              fillOpacity={0.75}
              stroke={hits ? '#dc2626' : color}
              strokeWidth={hits ? 2 : 1.5}
              rx={Math.min(5, carH * 0.15)}
              data-testid={`parking-lift-diagram-car-${id}`}
            />
            <text
              x={carX + carLen / 2 - overflow / 2}
              y={
                (hits && !result.fitsHeight ? ceilingY - 4 : carY) +
                carH / 2 +
                3.5
              }
              textAnchor="middle"
              fill="#fff"
              fontSize={10}
              fontWeight={600}
              fontFamily="var(--font-display)"
            >
              {label} · {car.model}
            </text>

            <text
              x={platformX + platformW / 2}
              y={groundY + 16}
              textAnchor="middle"
              fill={color}
              fontSize={10}
              fontWeight={600}
              fontFamily="var(--font-body)"
              data-testid={`parking-lift-diagram-status-${id}`}
            >
              {PARKING_LIFT_STATUS_LABELS[result.status]}
            </text>
          </g>
        )
      })}
    </svg>
  )
}

/**
 * Interactive Brazilian duplicador / monta-autos checker for the Garagem tab —
 * presets + custom length/width/height/weight + mirrors toggle + side SVG.
 */
export function ParkingLiftCard({
  car1,
  car2,
  className,
}: ParkingLiftCardProps) {
  const defaultPreset =
    PARKING_LIFT_PRESETS.find((p) => p.id === DEFAULT_PARKING_LIFT_PRESET_ID)!

  const [presetId, setPresetId] = useState<ParkingLiftPresetId | 'custom'>(
    DEFAULT_PARKING_LIFT_PRESET_ID,
  )
  const [lengthMm, setLengthMm] = useState(
    defaultPreset.lengthMm ?? DEFAULT_PARKING_LIFT_LENGTH_MM,
  )
  const [widthMm, setWidthMm] = useState(
    defaultPreset.widthMm ?? DEFAULT_PARKING_LIFT_WIDTH_MM,
  )
  const [heightMm, setHeightMm] = useState(
    defaultPreset.heightMm ?? DEFAULT_PARKING_LIFT_HEIGHT_MM,
  )
  const [maxWeightKg, setMaxWeightKg] = useState(
    defaultPreset.maxWeightKg ?? DEFAULT_PARKING_LIFT_MAX_WEIGHT_KG,
  )
  const [foldMirrors, setFoldMirrors] = useState(false)

  const limitLabel = useMemo(() => {
    if (presetId === 'custom') return 'plataforma'
    return (
      PARKING_LIFT_PRESETS.find((p) => p.id === presetId)?.limitLabel ??
      'plataforma'
    )
  }, [presetId])

  const platform = useMemo(
    () => ({
      lengthMm,
      widthMm,
      heightMm,
      maxWeightKg,
      limitLabel,
    }),
    [lengthMm, widthMm, heightMm, maxWeightKg, limitLabel],
  )

  const comparison = useMemo(
    () =>
      compareParkingLiftFit(
        carSpecFromModel(car1),
        carSpecFromModel(car2),
        platform,
        { foldMirrors },
      ),
    [car1, car2, platform, foldMirrors],
  )

  const foldGainMax = Math.max(mirrorFoldGainMm(car1), mirrorFoldGainMm(car2))

  function syncPreset(
    nextLength: number,
    nextWidth: number,
    nextHeight: number,
    nextWeight: number,
  ) {
    const match = PARKING_LIFT_PRESETS.find(
      (p) =>
        p.lengthMm === nextLength &&
        p.widthMm === nextWidth &&
        p.heightMm === nextHeight &&
        p.maxWeightKg === nextWeight,
    )
    setPresetId(match?.id ?? 'custom')
  }

  function applyPreset(id: ParkingLiftPresetId) {
    const preset = PARKING_LIFT_PRESETS.find((p) => p.id === id)!
    setPresetId(id)
    setLengthMm(preset.lengthMm)
    setWidthMm(preset.widthMm)
    setHeightMm(preset.heightMm)
    setMaxWeightKg(preset.maxWeightKg)
  }

  function onLengthChange(raw: number) {
    const next = clampParkingLiftLengthMm(raw)
    setLengthMm(next)
    syncPreset(next, widthMm, heightMm, maxWeightKg)
  }

  function onWidthChange(raw: number) {
    const next = clampParkingLiftWidthMm(raw)
    setWidthMm(next)
    syncPreset(lengthMm, next, heightMm, maxWeightKg)
  }

  function onHeightChange(raw: number) {
    const next = clampParkingLiftHeightMm(raw)
    setHeightMm(next)
    syncPreset(lengthMm, widthMm, next, maxWeightKg)
  }

  function onWeightChange(raw: number) {
    const next = clampParkingLiftWeightKg(raw)
    setMaxWeightKg(next)
    syncPreset(lengthMm, widthMm, heightMm, next)
  }

  const rootClass = [
    'rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 sm:p-5',
    className,
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <section
      className={rootClass}
      data-testid="parking-lift-card"
      aria-labelledby="parking-lift-title"
    >
      <div>
        <h2
          id="parking-lift-title"
          className="font-display text-xl font-bold tracking-tight text-[var(--color-ink)] sm:text-2xl"
        >
          Duplicador de Vaga & Elevador (Monta-Autos)
        </h2>
        <p className="mt-1 max-w-2xl text-sm text-[var(--color-muted)]">
          Confira se Carro A e Carro B cabem na plataforma — comprimento, largura,
          altura e peso em ordem de marcha. SUVs e elétricos/híbridos pesados
          costumam estourar o limite de carga dos duplicadores de condomínio.
        </p>
      </div>

      <div
        className="mt-5 flex flex-wrap gap-2"
        role="group"
        aria-label="Presets de duplicador e monta-autos"
        data-testid="parking-lift-presets"
      >
        {PARKING_LIFT_PRESETS.map((preset) => {
          const active = presetId === preset.id
          return (
            <button
              key={preset.id}
              type="button"
              aria-pressed={active}
              title={preset.label}
              data-testid={`parking-lift-preset-${preset.id}`}
              onClick={() => applyPreset(preset.id)}
              className={
                active
                  ? 'rounded-full bg-[var(--color-accent)] px-3.5 py-1.5 text-sm font-semibold text-[var(--color-on-accent)]'
                  : 'rounded-full border border-[var(--color-border)] bg-[var(--color-bg)] px-3.5 py-1.5 text-sm font-medium text-[var(--color-muted)] transition hover:border-[var(--color-accent)] hover:text-[var(--color-ink)]'
              }
            >
              {preset.chipLabel}
            </button>
          )
        })}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <fieldset data-testid="parking-lift-mirrors-toggle">
          <legend className="sr-only">Retrovisores rebatidos</legend>
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-2 text-sm">
            <input
              type="checkbox"
              data-testid="parking-lift-fold-mirrors"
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
                data-testid="parking-lift-fold-gain"
              >
                (+{formatClearanceCm(foldGainMax).replace('+', '')} de folga)
              </span>
            )}
          </label>
        </fieldset>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <label className="flex min-w-0 flex-col gap-1.5 text-sm">
          <span className="flex items-center justify-between gap-2 font-medium text-[var(--color-muted)]">
            Comprimento máx.
            <span
              className="tabular-nums text-[var(--color-ink)]"
              data-testid="parking-lift-length-value"
            >
              {formatMetersFromMm(lengthMm)} m
            </span>
          </span>
          <input
            type="range"
            min={PARKING_LIFT_LENGTH_MIN_MM}
            max={PARKING_LIFT_LENGTH_MAX_MM}
            step={PARKING_LIFT_DIM_STEP_MM}
            value={lengthMm}
            data-testid="parking-lift-length-slider"
            aria-valuemin={PARKING_LIFT_LENGTH_MIN_MM}
            aria-valuemax={PARKING_LIFT_LENGTH_MAX_MM}
            aria-valuenow={lengthMm}
            aria-label="Comprimento máximo da plataforma em milímetros"
            onChange={(event) => onLengthChange(Number(event.target.value))}
            className="w-full accent-[var(--color-accent)]"
          />
        </label>

        <label className="flex min-w-0 flex-col gap-1.5 text-sm">
          <span className="flex items-center justify-between gap-2 font-medium text-[var(--color-muted)]">
            Largura máx.
            <span
              className="tabular-nums text-[var(--color-ink)]"
              data-testid="parking-lift-width-value"
            >
              {formatMetersFromMm(widthMm)} m
            </span>
          </span>
          <input
            type="range"
            min={PARKING_LIFT_WIDTH_MIN_MM}
            max={PARKING_LIFT_WIDTH_MAX_MM}
            step={PARKING_LIFT_DIM_STEP_MM}
            value={widthMm}
            data-testid="parking-lift-width-slider"
            aria-valuemin={PARKING_LIFT_WIDTH_MIN_MM}
            aria-valuemax={PARKING_LIFT_WIDTH_MAX_MM}
            aria-valuenow={widthMm}
            aria-label="Largura máxima da plataforma em milímetros"
            onChange={(event) => onWidthChange(Number(event.target.value))}
            className="w-full accent-[var(--color-accent)]"
          />
        </label>

        <label className="flex min-w-0 flex-col gap-1.5 text-sm">
          <span className="flex items-center justify-between gap-2 font-medium text-[var(--color-muted)]">
            Altura máx.
            <span
              className="tabular-nums text-[var(--color-ink)]"
              data-testid="parking-lift-height-value"
            >
              {formatMetersFromMm(heightMm)} m
            </span>
          </span>
          <input
            type="range"
            min={PARKING_LIFT_HEIGHT_MIN_MM}
            max={PARKING_LIFT_HEIGHT_MAX_MM}
            step={PARKING_LIFT_DIM_STEP_MM}
            value={heightMm}
            data-testid="parking-lift-height-slider"
            aria-valuemin={PARKING_LIFT_HEIGHT_MIN_MM}
            aria-valuemax={PARKING_LIFT_HEIGHT_MAX_MM}
            aria-valuenow={heightMm}
            aria-label="Altura máxima da plataforma em milímetros"
            onChange={(event) => onHeightChange(Number(event.target.value))}
            className="w-full accent-[var(--color-accent)]"
          />
        </label>

        <label className="flex min-w-0 flex-col gap-1.5 text-sm">
          <span className="flex items-center justify-between gap-2 font-medium text-[var(--color-muted)]">
            Peso máx.
            <span
              className="tabular-nums text-[var(--color-ink)]"
              data-testid="parking-lift-weight-value"
            >
              {formatWeightKg(maxWeightKg)}
            </span>
          </span>
          <input
            type="range"
            min={PARKING_LIFT_WEIGHT_MIN_KG}
            max={PARKING_LIFT_WEIGHT_MAX_KG}
            step={PARKING_LIFT_WEIGHT_STEP_KG}
            value={maxWeightKg}
            data-testid="parking-lift-weight-slider"
            aria-valuemin={PARKING_LIFT_WEIGHT_MIN_KG}
            aria-valuemax={PARKING_LIFT_WEIGHT_MAX_KG}
            aria-valuenow={maxWeightKg}
            aria-label="Peso máximo da plataforma em quilogramas"
            onChange={(event) => onWeightChange(Number(event.target.value))}
            className="w-full accent-[var(--color-accent)]"
          />
        </label>
      </div>

      <div className="mt-5 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
        <div className="grid gap-3">
          <FitSummary
            label="Carro A"
            slot="a"
            car={car1}
            color={CAR1_COLOR}
            result={comparison.carA}
          />
          <FitSummary
            label="Carro B"
            slot="b"
            car={car2}
            color={CAR2_COLOR}
            result={comparison.carB}
          />
        </div>

        <div className="flex flex-col gap-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-3 sm:p-4">
          <p className="text-sm font-medium text-[var(--color-muted)]">
            Vista lateral da plataforma (escala relativa)
          </p>
          <LiftPlatformDiagram
            lengthMm={lengthMm}
            heightMm={heightMm}
            maxWeightKg={maxWeightKg}
            car1={car1}
            car2={car2}
            result1={comparison.carA}
            result2={comparison.carB}
          />
          <dl
            className="grid gap-2 text-sm sm:grid-cols-2"
            data-testid="parking-lift-deltas"
          >
            <div>
              <dt className="text-[var(--color-muted)]">Δ comprimento (A − B)</dt>
              <dd className="tabular-nums font-semibold text-[var(--color-ink)]">
                {formatClearanceCm(comparison.deltaLengthMm)}
              </dd>
            </div>
            <div>
              <dt className="text-[var(--color-muted)]">Δ lateral (A − B)</dt>
              <dd className="tabular-nums font-semibold text-[var(--color-ink)]">
                {formatClearanceCm(comparison.deltaWidthPerSideMm)}
              </dd>
            </div>
            <div>
              <dt className="text-[var(--color-muted)]">Δ altura (A − B)</dt>
              <dd className="tabular-nums font-semibold text-[var(--color-ink)]">
                {formatClearanceCm(comparison.deltaHeightMm)}
              </dd>
            </div>
            <div>
              <dt className="text-[var(--color-muted)]">Δ peso (A − B)</dt>
              <dd
                className="tabular-nums font-semibold text-[var(--color-ink)]"
                data-testid="parking-lift-delta-weight"
              >
                {formatWeightClearance(comparison.deltaWeightKg)}
              </dd>
            </div>
          </dl>
        </div>
      </div>
    </section>
  )
}
