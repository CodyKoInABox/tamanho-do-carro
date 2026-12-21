import { useMemo, useState } from 'react'
import {
  CORRIDOR_PRESETS,
  CORRIDOR_TURN_STATUS_LABELS,
  CORRIDOR_WIDTH_MAX_MM,
  CORRIDOR_WIDTH_MIN_MM,
  CORRIDOR_WIDTH_STEP_MM,
  DEFAULT_CORRIDOR_A_MM,
  DEFAULT_CORRIDOR_B_MM,
  TURNING_CIRCLE_WHEELBASE_FACTOR,
  carSpecFromModel,
  clampCorridorWidthMm,
  compareCorridorTurn,
  formatCorridorPairLabel,
  matchCorridorPreset,
  type CorridorPresetId,
  type CorridorTurnResult,
  type CorridorTurnStatus,
} from '../lib/corridorTurn'
import type { CarModel } from '../types/car'
import { CAR1_COLOR, CAR2_COLOR } from './ComparisonCanvas'

export interface CorridorTurnCardProps {
  car1: CarModel
  car2: CarModel
  className?: string
}

const STATUS_STYLES: Record<CorridorTurnStatus, string> = {
  'passa-primeira':
    'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 ring-1 ring-emerald-500/30',
  'passa-manobra':
    'bg-amber-500/15 text-amber-800 dark:text-amber-200 ring-1 ring-amber-500/30',
  'risco-raspar':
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

function formatDiameterM(meters: number): string {
  return `${meters.toLocaleString('pt-BR', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })} m`
}

function StatusBadge({
  status,
  testId,
}: {
  status: CorridorTurnStatus
  testId: string
}) {
  return (
    <span
      className={`inline-flex max-w-full items-center rounded-full px-2.5 py-1 text-xs font-semibold ${STATUS_STYLES[status]}`}
      data-testid={testId}
    >
      {CORRIDOR_TURN_STATUS_LABELS[status]}
    </span>
  )
}

function TurnSummary({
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
  result: CorridorTurnResult
}) {
  return (
    <article
      className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-3.5 sm:p-4"
      data-testid={`corridor-turn-card-${slot}`}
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
        <StatusBadge status={result.status} testId={`corridor-status-${slot}`} />
      </div>

      <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-[var(--color-muted)]">Raio externo varrido</dt>
          <dd
            className="tabular-nums font-medium text-[var(--color-ink)]"
            data-testid={`corridor-outer-radius-${slot}`}
          >
            {formatMetersFromMm(result.geometry.outerSweptRadiusMm)} m
          </dd>
        </div>
        <div>
          <dt className="text-[var(--color-muted)]">Corredor mín. 1ª vez</dt>
          <dd
            className="tabular-nums font-medium text-[var(--color-ink)]"
            data-testid={`corridor-min-width-${slot}`}
          >
            {formatMetersFromMm(result.geometry.minCorridorOnePassMm)} m
          </dd>
        </div>
        <div>
          <dt className="text-[var(--color-muted)]">Folga canto interno</dt>
          <dd
            className={`tabular-nums font-medium ${
              result.innerClearanceMm < 0
                ? 'text-red-600 dark:text-red-400'
                : 'text-[var(--color-ink)]'
            }`}
            data-testid={`corridor-inner-clearance-${slot}`}
          >
            {formatClearanceCm(result.innerClearanceMm)}
          </dd>
        </div>
        <div>
          <dt className="text-[var(--color-muted)]">Folga parede externa</dt>
          <dd
            className={`tabular-nums font-medium ${
              result.outerClearanceMm < 0
                ? 'text-red-600 dark:text-red-400'
                : 'text-[var(--color-ink)]'
            }`}
            data-testid={`corridor-outer-clearance-${slot}`}
          >
            {formatClearanceCm(result.outerClearanceMm)}
          </dd>
        </div>
        <div>
          <dt className="text-[var(--color-muted)]">Diâmetro de giro</dt>
          <dd
            className="tabular-nums font-medium text-[var(--color-ink)]"
            data-testid={`corridor-turning-${slot}`}
          >
            {formatDiameterM(result.geometry.turningCircleM)}
            <span className="ml-1 text-xs font-normal text-[var(--color-muted)]">
              {result.geometry.turningCircleExact ? 'oficial' : 'estimado'}
            </span>
          </dd>
        </div>
        <div>
          <dt className="text-[var(--color-muted)]">Folga no gargalo</dt>
          <dd
            className="tabular-nums font-medium text-[var(--color-ink)]"
            data-testid={`corridor-bottleneck-spare-${slot}`}
          >
            {formatClearanceCm(result.bottleneckSpareMm)}
          </dd>
        </div>
      </dl>

      <p
        className="mt-3 text-xs text-[var(--color-muted)]"
        data-testid={`corridor-tip-${slot}`}
      >
        {result.tip}
      </p>
    </article>
  )
}

/**
 * Top-down L-shaped corridor with swept-path arcs for Carro A and Carro B.
 */
function CorridorLDiagram({
  corridorAMm,
  corridorBMm,
  result1,
  result2,
}: {
  corridorAMm: number
  corridorBMm: number
  result1: CorridorTurnResult
  result2: CorridorTurnResult
}) {
  const viewW = 520
  const viewH = 360
  const pad = 28
  const pillar = 14

  const maxLeg = Math.max(corridorAMm, corridorBMm, 1)
  const scale = Math.min(
    (viewW - pad * 2 - 40) / (maxLeg * 1.35),
    (viewH - pad * 2 - 40) / (maxLeg * 1.35),
  )

  const wa = corridorAMm * scale
  const wb = corridorBMm * scale

  // Inner corner near lower-left of the free L.
  const originX = pad + 36
  const originY = viewH - pad - 36

  // Approach corridor A: horizontal strip (rightward), width = wa (upward).
  // Exit corridor B: vertical strip (upward), width = wb (rightward).
  const approachLen = Math.max(wa * 1.55, 140)
  const exitLen = Math.max(wb * 1.55, 140)

  const outerA = [
    { id: 'a' as const, result: result1, color: CAR1_COLOR },
    { id: 'b' as const, result: result2, color: CAR2_COLOR },
  ]

  return (
    <svg
      viewBox={`0 0 ${viewW} ${viewH}`}
      role="img"
      aria-label={`Vista em planta da curva em L ${formatCorridorPairLabel(corridorAMm, corridorBMm)}`}
      data-testid="corridor-turn-diagram"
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

      {/* Structure / walls outside the L */}
      <path
        d={[
          `M ${originX - pillar} ${originY + pillar}`,
          `L ${originX + approachLen + pillar} ${originY + pillar}`,
          `L ${originX + approachLen + pillar} ${originY - wa}`,
          `L ${originX + wb} ${originY - wa}`,
          `L ${originX + wb} ${originY - exitLen - pillar}`,
          `L ${originX - pillar} ${originY - exitLen - pillar}`,
          'Z',
        ].join(' ')}
        fill="color-mix(in oklab, var(--color-muted) 10%, transparent)"
        stroke="none"
      />

      {/* Free L pavement */}
      <path
        d={[
          `M ${originX} ${originY}`,
          `L ${originX + approachLen} ${originY}`,
          `L ${originX + approachLen} ${originY - wa}`,
          `L ${originX + wb} ${originY - wa}`,
          `L ${originX + wb} ${originY - exitLen}`,
          `L ${originX} ${originY - exitLen}`,
          'Z',
        ].join(' ')}
        fill="color-mix(in oklab, var(--color-accent) 8%, transparent)"
        stroke="var(--color-accent)"
        strokeWidth={2}
        strokeDasharray="6 4"
        data-testid="corridor-l-pavement"
      />

      {/* Inner corner pillar */}
      <rect
        x={originX - pillar}
        y={originY - pillar * 0.15}
        width={pillar}
        height={pillar * 1.15}
        fill="color-mix(in oklab, var(--color-ink) 55%, transparent)"
        rx={2}
        data-testid="corridor-inner-pillar"
      />
      <rect
        x={originX - pillar}
        y={originY - pillar}
        width={pillar * 1.15}
        height={pillar}
        fill="color-mix(in oklab, var(--color-ink) 55%, transparent)"
        rx={2}
      />

      <text
        x={originX + approachLen / 2}
        y={originY + 18}
        textAnchor="middle"
        fill="var(--color-muted)"
        fontSize={11}
        fontFamily="var(--font-body)"
      >
        Corredor A {formatMetersFromMm(corridorAMm)} m
      </text>
      <text
        x={originX - 16}
        y={originY - exitLen / 2}
        textAnchor="middle"
        fill="var(--color-muted)"
        fontSize={11}
        fontFamily="var(--font-body)"
        transform={`rotate(-90 ${originX - 16} ${originY - exitLen / 2})`}
      >
        Corredor B {formatMetersFromMm(corridorBMm)} m
      </text>

      {/* Swept-path arcs (outer front corner) */}
      {outerA.map(({ id, result, color }, index) => {
        const r = Math.max(12, result.geometry.outerSweptRadiusMm * scale)
        const inset = index === 0 ? 0 : 3
        const startX = originX + r
        const startY = originY - inset
        const endX = originX + inset
        const endY = originY - r
        const largeArc = 0
        const sweep = 0

        return (
          <g key={id} data-testid={`corridor-swept-arc-${id}`}>
            <path
              d={`M ${startX} ${startY} A ${r} ${r} 0 ${largeArc} ${sweep} ${endX} ${endY}`}
              fill="none"
              stroke={color}
              strokeWidth={2.25}
              strokeLinecap="round"
              opacity={0.9}
            />
            {/* Soft fill wedge of the swept envelope */}
            <path
              d={`M ${originX + inset} ${originY - inset} L ${startX} ${startY} A ${r} ${r} 0 ${largeArc} ${sweep} ${endX} ${endY} Z`}
              fill={color}
              fillOpacity={0.12}
            />
            <circle
              cx={originX + inset}
              cy={originY - inset}
              r={3.5}
              fill={color}
            />
            <text
              x={originX + r * 0.72}
              y={originY - r * 0.72 - (index === 0 ? 6 : -10)}
              fill={color}
              fontSize={10}
              fontWeight={600}
              fontFamily="var(--font-display)"
            >
              {id.toUpperCase()} · {formatMetersFromMm(result.geometry.outerSweptRadiusMm)} m
            </text>
          </g>
        )
      })}
    </svg>
  )
}

/**
 * 90° apartment-garage L-corridor turn simulator (collapsible).
 */
export function CorridorTurnCard({
  car1,
  car2,
  className,
}: CorridorTurnCardProps) {
  const defaultPreset = CORRIDOR_PRESETS.find((p) => p.id === 'condominio-padrao')!

  const [presetId, setPresetId] = useState<CorridorPresetId | 'custom'>(
    defaultPreset.id,
  )
  const [corridorAMm, setCorridorAMm] = useState(
    DEFAULT_CORRIDOR_A_MM,
  )
  const [corridorBMm, setCorridorBMm] = useState(
    DEFAULT_CORRIDOR_B_MM,
  )

  const spec1 = useMemo(() => carSpecFromModel(car1), [car1])
  const spec2 = useMemo(() => carSpecFromModel(car2), [car2])

  const comparison = useMemo(
    () => compareCorridorTurn(spec1, spec2, corridorAMm, corridorBMm),
    [spec1, spec2, corridorAMm, corridorBMm],
  )

  function applyPreset(id: CorridorPresetId) {
    const preset = CORRIDOR_PRESETS.find((p) => p.id === id)!
    setPresetId(id)
    setCorridorAMm(preset.corridorAMm)
    setCorridorBMm(preset.corridorBMm)
  }

  function onCorridorAChange(raw: number) {
    const next = clampCorridorWidthMm(raw)
    setCorridorAMm(next)
    setPresetId(matchCorridorPreset(next, corridorBMm))
  }

  function onCorridorBChange(raw: number) {
    const next = clampCorridorWidthMm(raw)
    setCorridorBMm(next)
    setPresetId(matchCorridorPreset(corridorAMm, next))
  }

  const rootClass = [
    'group rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)]',
    className,
  ]
    .filter(Boolean)
    .join(' ')

  const estimated =
    !comparison.a.geometry.turningCircleExact ||
    !comparison.b.geometry.turningCircleExact

  return (
    <details
      className={rootClass}
      data-testid="corridor-turn-card"
      aria-labelledby="corridor-turn-title"
    >
      <summary
        className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3.5 marker:content-none sm:px-5 [&::-webkit-details-marker]:hidden"
        data-testid="corridor-turn-toggle"
      >
        <span className="min-w-0">
          <span
            id="corridor-turn-title"
            className="block font-display text-base font-bold tracking-tight text-[var(--color-ink)] sm:text-lg"
          >
            Curva em L (90°) em Corredor de Condomínio
          </span>
          <span className="mt-0.5 block text-xs text-[var(--color-muted)] sm:text-sm">
            Passa de primeira, precisa de ré, ou raspa o pilar? Compare Carro A
            e Carro B
          </span>
        </span>
        <span className="flex shrink-0 items-center gap-2">
          <span
            className="text-xs font-semibold text-[var(--color-muted)] group-open:hidden"
            aria-hidden="true"
          >
            Abrir
          </span>
          <span
            className="hidden text-xs font-semibold text-[var(--color-muted)] group-open:inline"
            aria-hidden="true"
          >
            Fechar
          </span>
        </span>
      </summary>

      <div className="border-t border-[var(--color-border)] px-4 pb-4 pt-3 sm:px-5 sm:pb-5">
        <div
          className="flex flex-wrap gap-2"
          role="group"
          aria-label="Presets de corredor em L"
          data-testid="corridor-preset-pills"
        >
          {CORRIDOR_PRESETS.map((preset) => {
            const active = presetId === preset.id
            return (
              <button
                key={preset.id}
                type="button"
                aria-pressed={active}
                data-testid={`corridor-preset-${preset.id}`}
                onClick={() => applyPreset(preset.id)}
                className={
                  active
                    ? 'rounded-full bg-[var(--color-accent)] px-3.5 py-1.5 text-sm font-semibold text-[var(--color-on-accent)]'
                    : 'rounded-full border border-[var(--color-border)] bg-[var(--color-bg)] px-3.5 py-1.5 text-sm font-medium text-[var(--color-muted)] transition hover:border-[var(--color-accent)] hover:text-[var(--color-ink)]'
                }
              >
                <span className="block">{preset.label}</span>
                <span className="block text-[11px] font-normal opacity-80">
                  {preset.chipLabel}
                </span>
              </button>
            )
          })}
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className="flex min-w-0 flex-col gap-1.5 text-sm">
            <span className="flex items-center justify-between gap-2 font-medium text-[var(--color-muted)]">
              Corredor A (entrada)
              <span
                className="tabular-nums text-[var(--color-ink)]"
                data-testid="corridor-a-width-value"
              >
                {formatMetersFromMm(corridorAMm)} m
              </span>
            </span>
            <input
              type="range"
              min={CORRIDOR_WIDTH_MIN_MM}
              max={CORRIDOR_WIDTH_MAX_MM}
              step={CORRIDOR_WIDTH_STEP_MM}
              value={corridorAMm}
              data-testid="corridor-a-width-slider"
              aria-valuemin={CORRIDOR_WIDTH_MIN_MM}
              aria-valuemax={CORRIDOR_WIDTH_MAX_MM}
              aria-valuenow={corridorAMm}
              aria-label="Largura do corredor A em milímetros"
              onChange={(event) =>
                onCorridorAChange(Number(event.target.value))
              }
              className="w-full accent-[var(--color-accent)]"
            />
            <span className="flex justify-between text-xs text-[var(--color-muted)]">
              <span>2,50 m</span>
              <span>6,00 m</span>
            </span>
          </label>

          <label className="flex min-w-0 flex-col gap-1.5 text-sm">
            <span className="flex items-center justify-between gap-2 font-medium text-[var(--color-muted)]">
              Corredor B (saída)
              <span
                className="tabular-nums text-[var(--color-ink)]"
                data-testid="corridor-b-width-value"
              >
                {formatMetersFromMm(corridorBMm)} m
              </span>
            </span>
            <input
              type="range"
              min={CORRIDOR_WIDTH_MIN_MM}
              max={CORRIDOR_WIDTH_MAX_MM}
              step={CORRIDOR_WIDTH_STEP_MM}
              value={corridorBMm}
              data-testid="corridor-b-width-slider"
              aria-valuemin={CORRIDOR_WIDTH_MIN_MM}
              aria-valuemax={CORRIDOR_WIDTH_MAX_MM}
              aria-valuenow={corridorBMm}
              aria-label="Largura do corredor B em milímetros"
              onChange={(event) =>
                onCorridorBChange(Number(event.target.value))
              }
              className="w-full accent-[var(--color-accent)]"
            />
            <span className="flex justify-between text-xs text-[var(--color-muted)]">
              <span>2,50 m</span>
              <span>6,00 m</span>
            </span>
          </label>
        </div>

        <div
          className="mt-4 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-3 text-sm"
          data-testid="corridor-comparative-verdict"
        >
          <p className="font-medium text-[var(--color-ink)]">
            {comparison.comparativeVerdict}
          </p>
          <p className="mt-1 text-xs text-[var(--color-muted)]">
            Gargalo {formatMetersFromMm(Math.min(corridorAMm, corridorBMm))} m
            · diferença de folga{' '}
            <span className="tabular-nums font-semibold text-[var(--color-ink)]">
              {formatClearanceCm(comparison.spareDeltaMm)}
            </span>
          </p>
        </div>

        <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
          <div className="grid gap-3">
            <TurnSummary
              label="Carro A"
              slot="a"
              car={car1}
              color={CAR1_COLOR}
              result={comparison.a}
            />
            <TurnSummary
              label="Carro B"
              slot="b"
              car={car2}
              color={CAR2_COLOR}
              result={comparison.b}
            />
          </div>

          <div className="flex flex-col gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-3 sm:p-4">
            <p className="text-sm font-medium text-[var(--color-muted)]">
              Vista em planta — curva em L (escala)
            </p>
            <CorridorLDiagram
              corridorAMm={corridorAMm}
              corridorBMm={corridorBMm}
              result1={comparison.a}
              result2={comparison.b}
            />
          </div>
        </div>

        {estimated && (
          <p
            className="mt-3 text-xs text-[var(--color-muted)]"
            data-testid="corridor-estimate-disclaimer"
          >
            Valores marcados como estimado usam ≈{' '}
            {TURNING_CIRCLE_WHEELBASE_FACTOR} × entre-eixos — não substituem o
            diâmetro de giro oficial do fabricante. Envelope de giro é uma
            aproximação de trajetória varrida para corredores com canto vivo.
          </p>
        )}
      </div>
    </details>
  )
}
