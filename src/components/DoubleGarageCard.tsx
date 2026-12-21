import { useMemo, useState } from 'react'
import {
  DEFAULT_DOUBLE_GARAGE_LENGTH_MM,
  DEFAULT_DOUBLE_GARAGE_WIDTH_MM,
  DOUBLE_GARAGE_DIM_STEP_MM,
  DOUBLE_GARAGE_LENGTH_MAX_MM,
  DOUBLE_GARAGE_LENGTH_MIN_MM,
  DOUBLE_GARAGE_PRESETS,
  DOUBLE_GARAGE_STATUS_LABELS,
  DOUBLE_GARAGE_WIDTH_MAX_MM,
  DOUBLE_GARAGE_WIDTH_MIN_MM,
  carSpecFromModel,
  clampDoubleGarageLengthMm,
  clampDoubleGarageWidthMm,
  evaluateDoubleGarageFit,
  type DoubleGarageFitResult,
  type DoubleGarageFitStatus,
  type DoubleGaragePresetId,
} from '../lib/doubleGarageFit'
import type { CarModel } from '../types/car'
import { CAR1_COLOR, CAR2_COLOR } from './ComparisonCanvas'

export interface DoubleGarageCardProps {
  car1: CarModel
  car2: CarModel
  className?: string
}

/** Millimeters gained by folding mirrors (0 when mirror span is unknown). */
function mirrorFoldGainMm(car: CarModel): number {
  const open = car.dimensions.widthWithMirrorsMm
  if (open === undefined) return 0
  return Math.max(0, open - car.dimensions.widthMm - 60)
}

const STATUS_STYLES: Record<DoubleGarageFitStatus, string> = {
  comfortable:
    'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 ring-1 ring-emerald-500/30',
  tight:
    'bg-amber-500/15 text-amber-800 dark:text-amber-200 ring-1 ring-amber-500/30',
  'no-fit':
    'bg-red-500/15 text-red-700 dark:text-red-300 ring-1 ring-red-500/30',
}

function formatMetersFromMm(mm: number): string {
  return (mm / 1000).toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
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

function StatusBadge({
  status,
  testId,
}: {
  status: DoubleGarageFitStatus
  testId: string
}) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${STATUS_STYLES[status]}`}
      data-testid={testId}
    >
      {DOUBLE_GARAGE_STATUS_LABELS[status]}
    </span>
  )
}

function FitSummary({
  label,
  slot,
  car,
  color,
  effectiveWidthMm,
  lengthClearanceMm,
  mirrorExact,
  mirrorsFolded,
}: {
  label: string
  slot: 'a' | 'b'
  car: CarModel
  color: string
  effectiveWidthMm: number
  lengthClearanceMm: number
  mirrorExact: boolean
  mirrorsFolded: boolean
}) {
  return (
    <article
      className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-3.5 sm:p-4"
      data-testid={`double-garage-card-${slot}`}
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
      </div>

      <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-[var(--color-muted)]">Largura efetiva</dt>
          <dd
            className="tabular-nums font-medium text-[var(--color-ink)]"
            data-testid={`double-garage-width-${slot}`}
          >
            {formatMetersFromMm(effectiveWidthMm)} m
            <span className="ml-1 text-xs font-normal text-[var(--color-muted)]">
              {mirrorsFolded || !mirrorExact ? 'estimada' : 'exata'}
            </span>
          </dd>
        </div>
        <div>
          <dt className="text-[var(--color-muted)]">Folga no comprimento</dt>
          <dd
            className="tabular-nums font-medium text-[var(--color-ink)]"
            data-testid={`double-garage-length-${slot}`}
          >
            {formatClearanceCm(lengthClearanceMm)}
          </dd>
        </div>
      </dl>
    </article>
  )
}

function DoubleGarageDiagram({
  car1,
  car2,
  result,
}: {
  car1: CarModel
  car2: CarModel
  result: DoubleGarageFitResult
}) {
  const viewW = 560
  const viewH = 340
  const padX = 48
  const padY = 36
  const usableW = viewW - padX * 2
  const usableH = viewH - padY * 2

  const garageW = result.garageWidthMm
  const garageL = result.garageLengthMm
  const scale = Math.min(usableW / garageW, usableH / garageL)

  const boxW = garageW * scale
  const boxH = garageL * scale
  const boxX = (viewW - boxW) / 2
  const boxY = (viewH - boxH) / 2

  const widthA = Math.max(result.effectiveWidthAMm, 1) * scale
  const widthB = Math.max(result.effectiveWidthBMm, 1) * scale
  const lengthA = Math.max(car1.dimensions.lengthMm, 1) * scale
  const lengthB = Math.max(car2.dimensions.lengthMm, 1) * scale

  const wallA = Math.max(0, result.wallGapAMm) * scale
  const center = Math.max(0, result.centerGapMm) * scale
  // When overflowing, pack cars from the left edge so overflow is visible.
  const carAX = result.fitsPhysically
    ? boxX + wallA
    : boxX
  const carBX = result.fitsPhysically
    ? carAX + widthA + center
    : boxX + widthA + 4

  const carAY = boxY + Math.max(0, (boxH - lengthA) / 2)
  const carBY = boxY + Math.max(0, (boxH - lengthB) / 2)

  const frontRearA = result.lengthClearanceAMm / 2
  const frontRearB = result.lengthClearanceBMm / 2

  const gapColor =
    result.status === 'comfortable'
      ? '#059669'
      : result.status === 'tight'
        ? '#d97706'
        : '#dc2626'

  return (
    <svg
      viewBox={`0 0 ${viewW} ${viewH}`}
      role="img"
      aria-label="Vista em planta da garagem dupla com Carro A e Carro B lado a lado"
      data-testid="double-garage-diagram"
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
        x={boxX}
        y={boxY}
        width={boxW}
        height={boxH}
        fill="color-mix(in oklab, var(--color-accent) 8%, transparent)"
        stroke="var(--color-accent)"
        strokeWidth={2}
        strokeDasharray="6 4"
        rx={4}
        data-testid="double-garage-box"
      />
      <text
        x={boxX + 8}
        y={boxY - 10}
        fill="var(--color-muted)"
        fontSize={11}
        fontFamily="var(--font-body)"
      >
        Garagem {formatMetersFromMm(garageW)} × {formatMetersFromMm(garageL)} m
      </text>

      {/* Wall → A gap callout */}
      <g data-testid="double-garage-callout-wall-a">
        <line
          x1={boxX}
          y1={boxY + boxH + 14}
          x2={carAX}
          y2={boxY + boxH + 14}
          stroke={gapColor}
          strokeWidth={1.5}
        />
        <text
          x={(boxX + carAX) / 2}
          y={boxY + boxH + 26}
          textAnchor="middle"
          fill={gapColor}
          fontSize={10}
          fontWeight={600}
          fontFamily="var(--font-body)"
        >
          {formatClearanceCm(result.wallGapAMm)}
        </text>
      </g>

      {/* Center door gap callout */}
      <g data-testid="double-garage-callout-center">
        <line
          x1={carAX + widthA}
          y1={boxY + boxH + 14}
          x2={carBX}
          y2={boxY + boxH + 14}
          stroke={gapColor}
          strokeWidth={1.5}
        />
        <text
          x={(carAX + widthA + carBX) / 2}
          y={boxY + boxH + 26}
          textAnchor="middle"
          fill={gapColor}
          fontSize={10}
          fontWeight={600}
          fontFamily="var(--font-body)"
        >
          portas {formatClearanceCm(result.centerGapMm)}
        </text>
      </g>

      {/* B → wall gap callout */}
      <g data-testid="double-garage-callout-wall-b">
        <line
          x1={carBX + widthB}
          y1={boxY + boxH + 14}
          x2={boxX + boxW}
          y2={boxY + boxH + 14}
          stroke={gapColor}
          strokeWidth={1.5}
        />
        <text
          x={(carBX + widthB + boxX + boxW) / 2}
          y={boxY + boxH + 26}
          textAnchor="middle"
          fill={gapColor}
          fontSize={10}
          fontWeight={600}
          fontFamily="var(--font-body)"
        >
          {formatClearanceCm(result.wallGapBMm)}
        </text>
      </g>

      {/* Car A */}
      <g data-testid="double-garage-diagram-car-a">
        <rect
          x={carAX}
          y={carAY}
          width={widthA}
          height={lengthA}
          fill={CAR1_COLOR}
          fillOpacity={0.72}
          stroke={CAR1_COLOR}
          strokeWidth={1.5}
          rx={Math.min(6, widthA * 0.18)}
        />
        <text
          x={carAX + widthA / 2}
          y={carAY + lengthA / 2 + 4}
          textAnchor="middle"
          fill="#fff"
          fontSize={10}
          fontWeight={600}
          fontFamily="var(--font-display)"
        >
          A · {car1.model}
        </text>
        {/* Front / rear clearance for A */}
        <text
          x={carAX + widthA / 2}
          y={Math.max(boxY - 4, carAY - 6)}
          textAnchor="middle"
          fill={CAR1_COLOR}
          fontSize={9}
          fontWeight={600}
          fontFamily="var(--font-body)"
          data-testid="double-garage-callout-front-a"
        >
          {formatClearanceCm(frontRearA)}
        </text>
        <text
          x={carAX + widthA / 2}
          y={Math.min(boxY + boxH + 12, carAY + lengthA + 14)}
          textAnchor="middle"
          fill={CAR1_COLOR}
          fontSize={9}
          fontWeight={600}
          fontFamily="var(--font-body)"
          data-testid="double-garage-callout-rear-a"
        >
          {formatClearanceCm(frontRearA)}
        </text>
      </g>

      {/* Car B */}
      <g data-testid="double-garage-diagram-car-b">
        <rect
          x={carBX}
          y={carBY}
          width={widthB}
          height={lengthB}
          fill={CAR2_COLOR}
          fillOpacity={0.72}
          stroke={CAR2_COLOR}
          strokeWidth={1.5}
          rx={Math.min(6, widthB * 0.18)}
        />
        <text
          x={carBX + widthB / 2}
          y={carBY + lengthB / 2 + 4}
          textAnchor="middle"
          fill="#fff"
          fontSize={10}
          fontWeight={600}
          fontFamily="var(--font-display)"
        >
          B · {car2.model}
        </text>
        <text
          x={carBX + widthB / 2}
          y={Math.max(boxY - 4, carBY - 6)}
          textAnchor="middle"
          fill={CAR2_COLOR}
          fontSize={9}
          fontWeight={600}
          fontFamily="var(--font-body)"
          data-testid="double-garage-callout-front-b"
        >
          {formatClearanceCm(frontRearB)}
        </text>
        <text
          x={carBX + widthB / 2}
          y={Math.min(boxY + boxH + 12, carBY + lengthB + 14)}
          textAnchor="middle"
          fill={CAR2_COLOR}
          fontSize={9}
          fontWeight={600}
          fontFamily="var(--font-body)"
          data-testid="double-garage-callout-rear-b"
        >
          {formatClearanceCm(frontRearB)}
        </text>
      </g>
    </svg>
  )
}

/**
 * Interactive Brazilian side-by-side double garage checker for the Garagem tab —
 * presets + width/length sliders + mirrors toggle + top-down SVG.
 */
export function DoubleGarageCard({
  car1,
  car2,
  className,
}: DoubleGarageCardProps) {
  const [presetId, setPresetId] = useState<DoubleGaragePresetId | 'custom'>(
    'casa-padrao',
  )
  const [widthMm, setWidthMm] = useState(DEFAULT_DOUBLE_GARAGE_WIDTH_MM)
  const [lengthMm, setLengthMm] = useState(DEFAULT_DOUBLE_GARAGE_LENGTH_MM)
  const [mirrorsFolded, setMirrorsFolded] = useState(false)

  const spec1 = useMemo(() => carSpecFromModel(car1), [car1])
  const spec2 = useMemo(() => carSpecFromModel(car2), [car2])

  const result = useMemo(
    () =>
      evaluateDoubleGarageFit(spec1, spec2, widthMm, lengthMm, mirrorsFolded),
    [spec1, spec2, widthMm, lengthMm, mirrorsFolded],
  )

  const foldGainMax = Math.max(mirrorFoldGainMm(car1), mirrorFoldGainMm(car2))

  function syncPreset(nextWidth: number, nextLength: number) {
    const match = DOUBLE_GARAGE_PRESETS.find(
      (p) => p.widthMm === nextWidth && p.lengthMm === nextLength,
    )
    setPresetId(match?.id ?? 'custom')
  }

  function applyPreset(id: DoubleGaragePresetId) {
    const preset = DOUBLE_GARAGE_PRESETS.find((p) => p.id === id)!
    setPresetId(id)
    setWidthMm(preset.widthMm)
    setLengthMm(preset.lengthMm)
  }

  function onWidthChange(raw: number) {
    const next = clampDoubleGarageWidthMm(raw)
    setWidthMm(next)
    syncPreset(next, lengthMm)
  }

  function onLengthChange(raw: number) {
    const next = clampDoubleGarageLengthMm(raw)
    setLengthMm(next)
    syncPreset(widthMm, next)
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
      data-testid="double-garage-card"
      aria-labelledby="double-garage-title"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2
            id="double-garage-title"
            className="font-display text-xl font-bold tracking-tight text-[var(--color-ink)] sm:text-2xl"
          >
            Garagem Dupla (Lado a Lado)
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-[var(--color-muted)]">
            Cabem os dois carros juntos? Simule a vaga dupla, o vão para abrir as
            portas e a folga nas paredes — com retrovisores abertos ou rebatidos.
          </p>
        </div>
        <StatusBadge status={result.status} testId="double-garage-status" />
      </div>

      <div
        className="mt-5 flex flex-wrap gap-2"
        role="group"
        aria-label="Presets de garagem dupla"
        data-testid="double-garage-presets"
      >
        {DOUBLE_GARAGE_PRESETS.map((preset) => {
          const active = presetId === preset.id
          return (
            <button
              key={preset.id}
              type="button"
              aria-pressed={active}
              data-testid={`double-garage-preset-${preset.id}`}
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

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <label className="flex min-w-0 flex-col gap-1.5 text-sm">
          <span className="flex items-center justify-between gap-2 font-medium text-[var(--color-muted)]">
            Largura da garagem
            <span
              className="tabular-nums text-[var(--color-ink)]"
              data-testid="double-garage-width-value"
            >
              {formatMetersFromMm(widthMm)} m
            </span>
          </span>
          <input
            type="range"
            min={DOUBLE_GARAGE_WIDTH_MIN_MM}
            max={DOUBLE_GARAGE_WIDTH_MAX_MM}
            step={DOUBLE_GARAGE_DIM_STEP_MM}
            value={widthMm}
            data-testid="double-garage-width-slider"
            aria-valuemin={DOUBLE_GARAGE_WIDTH_MIN_MM}
            aria-valuemax={DOUBLE_GARAGE_WIDTH_MAX_MM}
            aria-valuenow={widthMm}
            aria-valuetext={`${formatMetersFromMm(widthMm)} metros`}
            aria-label="Largura da garagem dupla em milímetros"
            onChange={(event) => onWidthChange(Number(event.target.value))}
            className="w-full accent-[var(--color-accent)]"
          />
          <span className="flex justify-between text-xs text-[var(--color-muted)]">
            <span>4,00 m</span>
            <span>7,00 m</span>
          </span>
        </label>

        <label className="flex min-w-0 flex-col gap-1.5 text-sm">
          <span className="flex items-center justify-between gap-2 font-medium text-[var(--color-muted)]">
            Comprimento da garagem
            <span
              className="tabular-nums text-[var(--color-ink)]"
              data-testid="double-garage-length-value"
            >
              {formatMetersFromMm(lengthMm)} m
            </span>
          </span>
          <input
            type="range"
            min={DOUBLE_GARAGE_LENGTH_MIN_MM}
            max={DOUBLE_GARAGE_LENGTH_MAX_MM}
            step={DOUBLE_GARAGE_DIM_STEP_MM}
            value={lengthMm}
            data-testid="double-garage-length-slider"
            aria-valuemin={DOUBLE_GARAGE_LENGTH_MIN_MM}
            aria-valuemax={DOUBLE_GARAGE_LENGTH_MAX_MM}
            aria-valuenow={lengthMm}
            aria-valuetext={`${formatMetersFromMm(lengthMm)} metros`}
            aria-label="Comprimento da garagem dupla em milímetros"
            onChange={(event) => onLengthChange(Number(event.target.value))}
            className="w-full accent-[var(--color-accent)]"
          />
          <span className="flex justify-between text-xs text-[var(--color-muted)]">
            <span>4,50 m</span>
            <span>7,00 m</span>
          </span>
        </label>
      </div>

      <div className="mt-4">
        <fieldset data-testid="double-garage-mirrors-toggle">
          <legend className="sr-only">Retrovisores rebatidos</legend>
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-2 text-sm">
            <input
              type="checkbox"
              data-testid="double-garage-mirrors-checkbox"
              checked={mirrorsFolded}
              onChange={(event) => setMirrorsFolded(event.target.checked)}
              className="size-4 accent-[var(--color-accent)]"
            />
            <span className="font-medium text-[var(--color-ink)]">
              Retrovisores rebatidos
            </span>
            {foldGainMax > 0 && (
              <span
                className="tabular-nums text-[var(--color-muted)]"
                data-testid="double-garage-fold-gain"
              >
                (+{formatAbsCm(foldGainMax)} de folga)
              </span>
            )}
          </label>
        </fieldset>
      </div>

      <p
        className="mt-4 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3.5 py-2.5 text-sm font-medium text-[var(--color-ink)]"
        data-testid="double-garage-verdict"
      >
        {result.verdict}
      </p>

      <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
        <div className="grid gap-3">
          <FitSummary
            label="Carro A"
            slot="a"
            car={car1}
            color={CAR1_COLOR}
            effectiveWidthMm={result.effectiveWidthAMm}
            lengthClearanceMm={result.lengthClearanceAMm}
            mirrorExact={result.mirrorWidthExactA}
            mirrorsFolded={mirrorsFolded}
          />
          <FitSummary
            label="Carro B"
            slot="b"
            car={car2}
            color={CAR2_COLOR}
            effectiveWidthMm={result.effectiveWidthBMm}
            lengthClearanceMm={result.lengthClearanceBMm}
            mirrorExact={result.mirrorWidthExactB}
            mirrorsFolded={mirrorsFolded}
          />

          <dl
            className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-3.5 text-sm sm:p-4"
            data-testid="double-garage-gap-stats"
          >
            <div className="grid gap-2 sm:grid-cols-3">
              <div>
                <dt className="text-[var(--color-muted)]">Parede → A</dt>
                <dd
                  className="tabular-nums font-semibold text-[var(--color-ink)]"
                  data-testid="double-garage-gap-wall-a"
                >
                  {formatClearanceCm(result.wallGapAMm)}
                </dd>
              </div>
              <div>
                <dt className="text-[var(--color-muted)]">Vão das portas</dt>
                <dd
                  className="tabular-nums font-semibold text-[var(--color-ink)]"
                  data-testid="double-garage-gap-center"
                >
                  {formatClearanceCm(result.centerGapMm)}
                </dd>
              </div>
              <div>
                <dt className="text-[var(--color-muted)]">B → parede</dt>
                <dd
                  className="tabular-nums font-semibold text-[var(--color-ink)]"
                  data-testid="double-garage-gap-wall-b"
                >
                  {formatClearanceCm(result.wallGapBMm)}
                </dd>
              </div>
            </div>
          </dl>
        </div>

        <div className="flex flex-col gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-3 sm:p-4">
          <p className="text-sm font-medium text-[var(--color-muted)]">
            Vista em planta (lado a lado)
          </p>
          <DoubleGarageDiagram car1={car1} car2={car2} result={result} />
        </div>
      </div>
    </section>
  )
}
