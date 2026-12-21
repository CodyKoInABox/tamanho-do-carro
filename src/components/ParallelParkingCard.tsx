import { useMemo, useState } from 'react'
import {
  DEFAULT_GAP_LENGTH_MM,
  GAP_LENGTH_MAX_MM,
  GAP_LENGTH_MIN_MM,
  GAP_LENGTH_STEP_MM,
  PARALLEL_PARKING_PRESETS,
  carSpecFromModel,
  clampGapLengthMm,
  compareParallelParking,
  type ParallelParkingDifficulty,
  type ParallelParkingPresetId,
  type ParallelParkingResult,
} from '../lib/parallelParking'
import type { CarModel } from '../types/car'
import { CAR1_COLOR, CAR2_COLOR } from './ComparisonCanvas'

export interface ParallelParkingCardProps {
  car1: CarModel
  car2: CarModel
  className?: string
}

const DIFFICULTY_STYLES: Record<ParallelParkingDifficulty, string> = {
  easy: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 ring-1 ring-emerald-500/30',
  tight:
    'bg-amber-500/15 text-amber-800 dark:text-amber-200 ring-1 ring-amber-500/30',
  'very-tight':
    'bg-orange-500/15 text-orange-800 dark:text-orange-200 ring-1 ring-orange-500/30',
  impossible:
    'bg-red-500/15 text-red-700 dark:text-red-300 ring-1 ring-red-500/30',
}

function formatMetersFromMm(mm: number): string {
  return (mm / 1000).toLocaleString('pt-BR', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })
}

/** Signed clearance in whole centimeters (pt-BR), e.g. `+42 cm`, `−5 cm`. */
function formatClearanceCm(mm: number): string {
  const cm = Math.round(mm / 10)
  const abs = Math.abs(cm).toLocaleString('pt-BR')
  if (cm > 0) return `+${abs} cm`
  if (cm < 0) return `−${abs} cm`
  return `0 cm`
}

function formatAbsCm(mm: number): string {
  const cm = Math.round(Math.abs(mm) / 10)
  return `${cm.toLocaleString('pt-BR')} cm`
}

function DifficultyBadge({
  difficulty,
  label,
  testId,
}: {
  difficulty: ParallelParkingDifficulty
  label: string
  testId: string
}) {
  return (
    <span
      className={`inline-flex max-w-full items-center rounded-full px-2.5 py-1 text-xs font-semibold ${DIFFICULTY_STYLES[difficulty]}`}
      data-testid={testId}
    >
      {label}
    </span>
  )
}

function ParkingSummary({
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
  result: ParallelParkingResult
}) {
  return (
    <article
      className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-3.5 sm:p-4"
      data-testid={`parallel-parking-card-${slot}`}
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
        <DifficultyBadge
          difficulty={result.difficulty}
          label={result.label}
          testId={`parallel-difficulty-${slot}`}
        />
      </div>

      <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-[var(--color-muted)]">Comprimento</dt>
          <dd
            className="tabular-nums font-medium text-[var(--color-ink)]"
            data-testid={`parallel-length-${slot}`}
          >
            {formatMetersFromMm(result.carLengthMm)} m
          </dd>
        </div>
        <div>
          <dt className="text-[var(--color-muted)]">Folga total</dt>
          <dd
            className="tabular-nums font-medium text-[var(--color-ink)]"
            data-testid={`parallel-spare-${slot}`}
          >
            {formatClearanceCm(result.spareLengthMm)}
          </dd>
        </div>
        <div>
          <dt className="text-[var(--color-muted)]">Por para-choque</dt>
          <dd
            className="tabular-nums font-medium text-[var(--color-ink)]"
            data-testid={`parallel-bumper-${slot}`}
          >
            {formatClearanceCm(result.perBumperMarginMm)}
          </dd>
        </div>
        <div>
          <dt className="text-[var(--color-muted)]">Folga recomendada</dt>
          <dd
            className="tabular-nums font-medium text-[var(--color-ink)]"
            data-testid={`parallel-recommended-${slot}`}
          >
            {formatAbsCm(result.recommendedMinSpareMm)}
          </dd>
        </div>
      </dl>

      <p
        className="mt-3 text-xs text-[var(--color-muted)]"
        data-testid={`parallel-tip-${slot}`}
      >
        {result.tip}
      </p>
    </article>
  )
}

function ReferenceCar({
  x,
  y,
  width,
  height,
  label,
}: {
  x: number
  y: number
  width: number
  height: number
  label: string
}) {
  return (
    <g>
      <rect
        x={x}
        y={y}
        width={width}
        height={height}
        rx={Math.min(5, height * 0.2)}
        fill="color-mix(in oklab, var(--color-muted) 38%, transparent)"
        stroke="color-mix(in oklab, var(--color-muted) 65%, transparent)"
        strokeWidth={1.25}
      />
      <text
        x={x + width / 2}
        y={y + height / 2 + 3.5}
        textAnchor="middle"
        fill="var(--color-muted)"
        fontSize={9}
        fontFamily="var(--font-body)"
      >
        {label}
      </text>
    </g>
  )
}

function StreetGapDiagram({
  gapLengthMm,
  car1,
  car2,
  result1,
  result2,
}: {
  gapLengthMm: number
  car1: CarModel
  car2: CarModel
  result1: ParallelParkingResult
  result2: ParallelParkingResult
}) {
  const viewW = 560
  const viewH = 300
  const padX = 18
  const padTop = 22
  const curbH = 18
  const curbY = viewH - curbH - 8
  const laneGap = 14
  const laneH = 52
  const lanesTop = padTop + 18
  const refCarW = 72

  const maxShowMm = Math.max(gapLengthMm, 7500)
  const streetInner = viewW - padX * 2 - refCarW * 2 - 16
  const scale = streetInner / maxShowMm

  const gapW = gapLengthMm * scale
  const gapX = padX + refCarW + 8

  const lanes = [
    {
      id: 'a' as const,
      car: car1,
      result: result1,
      color: CAR1_COLOR,
      y: lanesTop,
      label: 'A',
    },
    {
      id: 'b' as const,
      car: car2,
      result: result2,
      color: CAR2_COLOR,
      y: lanesTop + laneH + laneGap,
      label: 'B',
    },
  ]

  return (
    <svg
      viewBox={`0 0 ${viewW} ${viewH}`}
      role="img"
      aria-label="Vista em planta da baliza na rua com Carro A e Carro B na mesma vaga"
      data-testid="parallel-parking-diagram"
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

      {/* Street asphalt band */}
      <rect
        x={padX - 4}
        y={lanesTop - 10}
        width={viewW - padX * 2 + 8}
        height={laneH * 2 + laneGap + 20}
        fill="color-mix(in oklab, var(--color-muted) 8%, transparent)"
        rx={6}
      />

      <text
        x={viewW / 2}
        y={padTop + 2}
        textAnchor="middle"
        fill="var(--color-muted)"
        fontSize={11}
        fontFamily="var(--font-body)"
      >
        Vaga {formatMetersFromMm(gapLengthMm)} m (mesma folga para A e B)
      </text>

      {lanes.map(({ id, car, result, color, y, label }) => {
        const carLength = Math.max(result.carLengthMm, 1) * scale
        const overflow = Math.max(0, carLength - gapW)
        const carX = gapX + (gapW - carLength) / 2
        const carH = laneH * 0.72
        const carY = y + (laneH - carH) / 2
        const bumperMm = result.perBumperMarginMm
        const frontClearOk = bumperMm > 0
        const rearClearOk = bumperMm > 0

        return (
          <g key={id} data-testid={`parallel-diagram-lane-${id}`}>
            <ReferenceCar
              x={padX}
              y={y + 4}
              width={refCarW}
              height={laneH - 8}
              label="Ré"
            />
            <ReferenceCar
              x={viewW - padX - refCarW}
              y={y + 4}
              width={refCarW}
              height={laneH - 8}
              label="Frente"
            />

            {/* Gap bay outline */}
            <rect
              x={gapX}
              y={y}
              width={gapW}
              height={laneH}
              fill="color-mix(in oklab, var(--color-accent) 7%, transparent)"
              stroke="var(--color-accent)"
              strokeWidth={1.5}
              strokeDasharray="5 3"
              rx={4}
            />

            {/* Rear clearance guide */}
            {rearClearOk && (
              <line
                x1={gapX}
                y1={carY + carH / 2}
                x2={carX}
                y2={carY + carH / 2}
                stroke={color}
                strokeWidth={1.25}
                strokeDasharray="3 3"
                opacity={0.75}
              />
            )}
            {/* Front clearance guide */}
            {frontClearOk && (
              <line
                x1={carX + carLength}
                y1={carY + carH / 2}
                x2={gapX + gapW}
                y2={carY + carH / 2}
                stroke={color}
                strokeWidth={1.25}
                strokeDasharray="3 3"
                opacity={0.75}
              />
            )}

            <rect
              x={carX - overflow / 2}
              y={carY}
              width={carLength}
              height={carH}
              fill={color}
              fillOpacity={0.72}
              stroke={color}
              strokeWidth={1.5}
              rx={Math.min(6, carH * 0.2)}
              data-testid={`parallel-diagram-car-${id}`}
            />
            <text
              x={carX + carLength / 2 - overflow / 2}
              y={carY + carH / 2 + 3.5}
              textAnchor="middle"
              fill="#fff"
              fontSize={10}
              fontWeight={600}
              fontFamily="var(--font-display)"
            >
              {label} · {car.model}
            </text>

            {/* Clearance callouts in cm */}
            <text
              x={gapX + Math.max((carX - gapX) / 2, 4)}
              y={y - 2}
              textAnchor="middle"
              fill={color}
              fontSize={9}
              fontWeight={600}
              fontFamily="var(--font-body)"
              data-testid={`parallel-diagram-rear-cm-${id}`}
            >
              {formatClearanceCm(bumperMm)}
            </text>
            <text
              x={carX + carLength + Math.max((gapX + gapW - carX - carLength) / 2, 4)}
              y={y - 2}
              textAnchor="middle"
              fill={color}
              fontSize={9}
              fontWeight={600}
              fontFamily="var(--font-body)"
              data-testid={`parallel-diagram-front-cm-${id}`}
            >
              {formatClearanceCm(bumperMm)}
            </text>
          </g>
        )
      })}

      {/* Curb */}
      <rect
        x={padX - 4}
        y={curbY}
        width={viewW - padX * 2 + 8}
        height={curbH}
        fill="color-mix(in oklab, var(--color-muted) 28%, transparent)"
        stroke="var(--color-border)"
        strokeWidth={1}
        rx={3}
        data-testid="parallel-curb"
      />
      <text
        x={viewW / 2}
        y={curbY + curbH / 2 + 3.5}
        textAnchor="middle"
        fill="var(--color-ink)"
        fontSize={11}
        fontWeight={600}
        fontFamily="var(--font-display)"
      >
        Meio-fio
      </text>
    </svg>
  )
}

/**
 * Interactive Brazilian parallel street parking (“baliza na rua”) comparison
 * for the Garagem tab — presets + slider + top-down SVG with both cars.
 */
export function ParallelParkingCard({
  car1,
  car2,
  className,
}: ParallelParkingCardProps) {
  const [presetId, setPresetId] = useState<ParallelParkingPresetId | 'custom'>(
    'zona-azul-sp',
  )
  const [gapLengthMm, setGapLengthMm] = useState(DEFAULT_GAP_LENGTH_MM)

  const spec1 = useMemo(() => carSpecFromModel(car1), [car1])
  const spec2 = useMemo(() => carSpecFromModel(car2), [car2])

  const comparison = useMemo(
    () => compareParallelParking(spec1, spec2, gapLengthMm),
    [spec1, spec2, gapLengthMm],
  )

  function applyPreset(id: ParallelParkingPresetId) {
    const preset = PARALLEL_PARKING_PRESETS.find((p) => p.id === id)!
    setPresetId(id)
    setGapLengthMm(preset.gapLengthMm)
  }

  function onSliderChange(raw: number) {
    const next = clampGapLengthMm(raw)
    setGapLengthMm(next)
    const match = PARALLEL_PARKING_PRESETS.find((p) => p.gapLengthMm === next)
    setPresetId(match?.id ?? 'custom')
  }

  const verdictText = (() => {
    const delta = comparison.spareDeltaMm
    if (comparison.advantage === 'tie') {
      return 'Empate — mesma folga de manobra na vaga.'
    }
    const winner = comparison.advantage === 'a' ? 'Carro A' : 'Carro B'
    return `${winner} tem ${formatAbsCm(delta)} a mais para manobrar.`
  })()

  const rootClass = [
    'rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 sm:p-5',
    className,
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <section
      className={rootClass}
      data-testid="parallel-parking-card"
      aria-labelledby="parallel-parking-title"
    >
      <div>
        <h2
          id="parallel-parking-title"
          className="font-display text-xl font-bold tracking-tight text-[var(--color-ink)] sm:text-2xl"
        >
          Simulador de Baliza na Rua
        </h2>
        <p className="mt-1 max-w-2xl text-sm text-[var(--color-muted)]">
          Compare Carro A e Carro B na mesma vaga entre dois carros estacionados
          — presets brasileiros reais e folga dianteira/traseira em centímetros.
        </p>
      </div>

      <div
        className="mt-4 flex flex-wrap gap-2"
        role="group"
        aria-label="Presets de vaga na rua"
        data-testid="parallel-preset-pills"
      >
        {PARALLEL_PARKING_PRESETS.map((preset) => {
          const active = presetId === preset.id
          return (
            <button
              key={preset.id}
              type="button"
              aria-pressed={active}
              data-testid={`parallel-preset-${preset.id}`}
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

      <div className="mt-4">
        <label className="flex min-w-0 flex-col gap-1.5 text-sm">
          <span className="flex items-center justify-between gap-2 font-medium text-[var(--color-muted)]">
            Comprimento da vaga na rua
            <span
              className="tabular-nums text-[var(--color-ink)]"
              data-testid="parallel-gap-value"
            >
              {formatMetersFromMm(gapLengthMm)} m
            </span>
          </span>
          <input
            type="range"
            min={GAP_LENGTH_MIN_MM}
            max={GAP_LENGTH_MAX_MM}
            step={GAP_LENGTH_STEP_MM}
            value={gapLengthMm}
            data-testid="parallel-gap-slider"
            aria-valuemin={GAP_LENGTH_MIN_MM}
            aria-valuemax={GAP_LENGTH_MAX_MM}
            aria-valuenow={gapLengthMm}
            aria-valuetext={`${formatMetersFromMm(gapLengthMm)} metros`}
            aria-label="Comprimento da vaga na rua em milímetros"
            onChange={(event) => onSliderChange(Number(event.target.value))}
            className="w-full accent-[var(--color-accent)]"
          />
          <span className="flex justify-between text-xs text-[var(--color-muted)]">
            <span>4,5 m</span>
            <span>7,5 m</span>
          </span>
        </label>
      </div>

      <p
        className="mt-4 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3.5 py-2.5 text-sm font-medium text-[var(--color-ink)]"
        data-testid="parallel-verdict"
      >
        {verdictText}
      </p>

      <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
        <div className="grid gap-3">
          <ParkingSummary
            label="Carro A"
            slot="a"
            car={car1}
            color={CAR1_COLOR}
            result={comparison.a}
          />
          <ParkingSummary
            label="Carro B"
            slot="b"
            car={car2}
            color={CAR2_COLOR}
            result={comparison.b}
          />
        </div>

        <div className="flex flex-col gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-3 sm:p-4">
          <p className="text-sm font-medium text-[var(--color-muted)]">
            Vista em planta (meio-fio + vaga)
          </p>
          <StreetGapDiagram
            gapLengthMm={gapLengthMm}
            car1={car1}
            car2={car2}
            result1={comparison.a}
            result2={comparison.b}
          />
        </div>
      </div>
    </section>
  )
}
