import { useMemo, useState } from 'react'
import {
  CLEARANCE_PRESETS,
  CUSTOM_GRADE_MAX,
  CUSTOM_GRADE_MIN,
  CUSTOM_HEIGHT_CM_MAX,
  CUSTOM_HEIGHT_CM_MIN,
  VERDICT_LABELS,
  carSpecFromModel,
  compareClearance,
  obstacleFromPreset,
  type ClearanceSideSummary,
  type ClearanceVerdict,
  type LoadCondition,
  type ObstacleInput,
  type ObstacleKind,
  type ObstaclePresetId,
} from '../lib/clearance'
import type { CarModel } from '../types/car'
import { CAR1_COLOR, CAR2_COLOR } from './ComparisonCanvas'

export interface ClearanceSimulatorCardProps {
  car1: CarModel
  car2: CarModel
  className?: string
}

type PresetOrCustom = ObstaclePresetId | 'custom'

const LOAD_OPTIONS: { id: LoadCondition; label: string }[] = [
  { id: 'empty', label: 'Só motorista' },
  { id: 'loaded', label: 'Carro cheio (−20 mm)' },
]

const VERDICT_STYLES: Record<ClearanceVerdict, string> = {
  safe: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 ring-1 ring-emerald-500/30',
  caution:
    'bg-amber-500/15 text-amber-800 dark:text-amber-200 ring-1 ring-amber-500/30',
  risk: 'bg-red-500/15 text-red-700 dark:text-red-300 ring-1 ring-red-500/30',
}

function formatMm(value: number): string {
  return `${Math.round(value).toLocaleString('pt-BR')} mm`
}

function formatDeg(value: number): string {
  return `${value.toLocaleString('pt-BR', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })}°`
}

function formatSignedMm(value: number): string {
  const rounded = Math.round(value)
  const abs = Math.abs(rounded).toLocaleString('pt-BR')
  if (rounded > 0) return `+${abs} mm`
  if (rounded < 0) return `−${abs} mm`
  return '0 mm'
}

function buildObstacle(
  selection: PresetOrCustom,
  customKind: ObstacleKind,
  customHeightCm: number,
  customGrade: number,
): ObstacleInput {
  if (selection !== 'custom') return obstacleFromPreset(selection)
  if (customKind === 'ramp') {
    return { kind: 'ramp', gradePercent: customGrade }
  }
  return {
    kind: customKind,
    heightMm: Math.round(customHeightCm * 10),
    baseMm: customKind === 'bump' ? 1200 : undefined,
  }
}

function ClearanceDiagram({
  a,
  b,
  obstacle,
  kind,
}: {
  a: ClearanceSideSummary
  b: ClearanceSideSummary
  obstacle: ObstacleInput
  kind: ObstacleKind
}) {
  const width = 640
  const height = 220
  const groundY = 170
  const maxObstacleVisual = 70
  const maxClearanceVisual = 90

  const crestMm = Math.max(
    a.obstacleHeightMm,
    b.obstacleHeightMm,
    obstacle.heightMm ?? 0,
    1,
  )
  const obstacleVisualH = Math.min(
    maxObstacleVisual,
    Math.max(18, (crestMm / 180) * maxObstacleVisual),
  )

  const clearanceScale = maxClearanceVisual / Math.max(a.effectiveClearanceMm, b.effectiveClearanceMm, 1)

  const midX = width / 2
  const bumpHalf = kind === 'ramp' ? 160 : 110

  let obstaclePath: string
  if (kind === 'ramp') {
    const rampStart = midX - 180
    const rampEnd = midX + 200
    obstaclePath = `M ${rampStart} ${groundY} L ${midX} ${groundY - obstacleVisualH} L ${rampEnd} ${groundY - obstacleVisualH}`
  } else if (kind === 'dip') {
    obstaclePath = [
      `M ${midX - bumpHalf} ${groundY}`,
      `Q ${midX} ${groundY + obstacleVisualH * 0.85} ${midX + bumpHalf} ${groundY}`,
    ].join(' ')
  } else {
    obstaclePath = [
      `M ${midX - bumpHalf} ${groundY}`,
      `Q ${midX} ${groundY - obstacleVisualH} ${midX + bumpHalf} ${groundY}`,
    ].join(' ')
  }

  const wheelR = 14
  const axleSpread = 150

  function carSketch(
    side: ClearanceSideSummary,
    color: string,
    laneOffset: number,
    testId: string,
  ) {
    const clearanceH = Math.max(10, side.effectiveClearanceMm * clearanceScale)
    const underY = groundY - clearanceH
    const cx = midX + laneOffset
    const frontX = cx - axleSpread / 2
    const rearX = cx + axleSpread / 2
    const bodyTop = underY - 36
    const margin = side.marginMm
    const marginColor =
      side.verdict === 'safe'
        ? '#059669'
        : side.verdict === 'caution'
          ? '#d97706'
          : '#dc2626'

    return (
      <g data-testid={testId}>
        {/* Underside / rocker line */}
        <line
          x1={frontX - 28}
          y1={underY}
          x2={rearX + 28}
          y2={underY}
          stroke={color}
          strokeWidth="3"
          strokeLinecap="round"
        />
        {/* Simple body silhouette */}
        <path
          d={[
            `M ${frontX - 34} ${underY}`,
            `L ${frontX - 20} ${bodyTop + 10}`,
            `L ${frontX + 10} ${bodyTop}`,
            `L ${rearX - 10} ${bodyTop}`,
            `L ${rearX + 24} ${bodyTop + 8}`,
            `L ${rearX + 34} ${underY}`,
          ].join(' ')}
          fill={`${color}22`}
          stroke={color}
          strokeWidth="1.5"
        />
        {/* Wheels */}
        <circle
          cx={frontX}
          cy={groundY - wheelR}
          r={wheelR}
          fill="var(--color-bg)"
          stroke={color}
          strokeWidth="2.5"
        />
        <circle
          cx={rearX}
          cy={groundY - wheelR}
          r={wheelR}
          fill="var(--color-bg)"
          stroke={color}
          strokeWidth="2.5"
        />
        {/* Clearance bracket at mid-wheelbase */}
        <line
          x1={cx}
          y1={underY}
          x2={cx}
          y2={
            kind === 'dip'
              ? groundY + obstacleVisualH * 0.35
              : groundY - obstacleVisualH * (kind === 'ramp' ? 0.55 : 0.85)
          }
          stroke={marginColor}
          strokeWidth="2"
          strokeDasharray="4 3"
        />
        <title>
          {side.brand} {side.model}: folga {formatSignedMm(margin)}
        </title>
      </g>
    )
  }

  return (
    <div
      className="overflow-hidden rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)]"
      data-testid="clearance-diagram"
    >
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-auto w-full"
        role="img"
        aria-label="Diagrama em corte da lombada ou rampa com a folga dos dois carros"
      >
        {/* Ground */}
        <line
          x1="24"
          y1={groundY}
          x2={width - 24}
          y2={groundY}
          stroke="var(--color-border)"
          strokeWidth="2"
        />
        {/* Obstacle fill */}
        {kind === 'dip' ? (
          <path
            d={`${obstaclePath} L ${midX + bumpHalf} ${groundY + 24} L ${midX - bumpHalf} ${groundY + 24} Z`}
            fill="color-mix(in oklab, var(--color-muted) 22%, transparent)"
            stroke="var(--color-muted)"
            strokeWidth="1.5"
          />
        ) : kind === 'ramp' ? (
          <path
            d={`${obstaclePath} L ${midX + 200} ${groundY} Z`}
            fill="color-mix(in oklab, var(--color-muted) 18%, transparent)"
            stroke="var(--color-muted)"
            strokeWidth="1.5"
          />
        ) : (
          <path
            d={`${obstaclePath} Z`}
            fill="color-mix(in oklab, var(--color-muted) 20%, transparent)"
            stroke="var(--color-muted)"
            strokeWidth="1.5"
          />
        )}
        <path
          d={obstaclePath}
          fill="none"
          stroke="var(--color-ink)"
          strokeWidth="2"
          strokeLinejoin="round"
          opacity="0.55"
        />

        {carSketch(a, CAR1_COLOR, -95, 'clearance-diagram-car-a')}
        {carSketch(b, CAR2_COLOR, 95, 'clearance-diagram-car-b')}

        <text
          x="32"
          y="28"
          className="fill-[var(--color-muted)]"
          style={{ fontSize: 12 }}
        >
          Corte esquemático (proporcional)
        </text>
      </svg>
    </div>
  )
}

function ClearanceSidePanel({
  side,
  slot,
  color,
}: {
  side: ClearanceSideSummary
  slot: 'a' | 'b'
  color: string
}) {
  return (
    <article
      className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-3.5 sm:p-4"
      data-testid={`clearance-side-${slot}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-[var(--color-muted)]">
            Carro {slot === 'a' ? 'A' : 'B'}
          </p>
          <p className="mt-0.5 font-display text-base font-semibold text-[var(--color-ink)]">
            <span
              className="mr-2 inline-block size-2.5 rounded-full align-middle"
              style={{ backgroundColor: color }}
              aria-hidden="true"
            />
            {side.brand} {side.model}
          </p>
        </div>
        <span
          className={`inline-flex max-w-[14rem] items-center rounded-full px-2.5 py-1 text-xs font-semibold ${VERDICT_STYLES[side.verdict]}`}
          data-testid={`clearance-verdict-${slot}`}
        >
          {VERDICT_LABELS[side.verdict]}
        </span>
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-3">
        <div>
          <dt className="text-xs text-[var(--color-muted)]">Vão livre efetivo</dt>
          <dd
            className="mt-0.5 tabular-nums text-lg font-semibold text-[var(--color-ink)]"
            data-testid={`clearance-effective-${slot}`}
          >
            {formatMm(side.effectiveClearanceMm)}
            {side.clearanceEstimated && (
              <span
                className="ml-1 text-xs font-medium text-[var(--color-muted)]"
                data-testid={`clearance-estimated-${slot}`}
              >
                (estim.)
              </span>
            )}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-[var(--color-muted)]">Ângulo de rompimento</dt>
          <dd
            className="mt-0.5 tabular-nums text-lg font-semibold text-[var(--color-ink)]"
            data-testid={`clearance-breakover-${slot}`}
          >
            {formatDeg(side.breakoverAngleDeg)}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-[var(--color-muted)]">Folga no obstáculo</dt>
          <dd
            className="mt-0.5 tabular-nums text-lg font-semibold text-[var(--color-ink)]"
            data-testid={`clearance-margin-${slot}`}
          >
            {formatSignedMm(side.marginMm)}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-[var(--color-muted)]">Balanço dianteiro est.</dt>
          <dd
            className="mt-0.5 tabular-nums text-sm font-semibold text-[var(--color-ink)]"
            data-testid={`clearance-overhang-${slot}`}
          >
            {formatMm(side.frontOverhangMm)}
          </dd>
        </div>
      </dl>
    </article>
  )
}

/**
 * Interactive lombada / rampa / valeta clearance comparison for the Comparar tab.
 */
export function ClearanceSimulatorCard({
  car1,
  car2,
  className,
}: ClearanceSimulatorCardProps) {
  const [selection, setSelection] = useState<PresetOrCustom>('lombada-contran')
  const [load, setLoad] = useState<LoadCondition>('empty')
  const [customKind, setCustomKind] = useState<ObstacleKind>('bump')
  const [customHeightCm, setCustomHeightCm] = useState(8)
  const [customGrade, setCustomGrade] = useState(12)
  const [showCustom, setShowCustom] = useState(false)

  const obstacle = useMemo(
    () => buildObstacle(selection, customKind, customHeightCm, customGrade),
    [selection, customKind, customHeightCm, customGrade],
  )

  const comparison = useMemo(
    () =>
      compareClearance(
        carSpecFromModel(car1),
        carSpecFromModel(car2),
        obstacle,
        load,
      ),
    [car1, car2, obstacle, load],
  )

  const rootClass = [
    'rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 sm:p-5',
    className,
  ]
    .filter(Boolean)
    .join(' ')

  const activeKind: ObstacleKind =
    selection === 'custom'
      ? customKind
      : (CLEARANCE_PRESETS.find((p) => p.id === selection)?.kind ?? 'bump')

  return (
    <section
      className={rootClass}
      data-testid="clearance-simulator-card"
      aria-labelledby="clearance-simulator-title"
    >
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h2
            id="clearance-simulator-title"
            className="font-display text-xl font-bold tracking-tight text-[var(--color-ink)] sm:text-2xl"
          >
            Passa na lombada / rampa?
          </h2>
          <p className="mt-1 max-w-xl text-sm text-[var(--color-muted)]">
            Estimativa de vão livre, ângulo de rompimento e folga em lombadas,
            rampas de garagem e valetas — útil ao trocar de SUV por sedan ou EV.
          </p>
        </div>

        <fieldset data-testid="clearance-load-toggle">
          <legend className="sr-only">Carga do veículo</legend>
          <div className="inline-flex gap-1 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-1">
            {LOAD_OPTIONS.map((option) => {
              const active = option.id === load
              return (
                <button
                  key={option.id}
                  type="button"
                  aria-pressed={active}
                  data-testid={`clearance-load-${option.id}`}
                  onClick={() => setLoad(option.id)}
                  className={
                    active
                      ? 'rounded-lg bg-[var(--color-accent)] px-3 py-1.5 text-sm font-semibold text-[var(--color-on-accent)]'
                      : 'rounded-lg px-3 py-1.5 text-sm font-medium text-[var(--color-muted)] transition hover:bg-[var(--color-accent-soft)] hover:text-[var(--color-ink)]'
                  }
                >
                  {option.label}
                </button>
              )
            })}
          </div>
        </fieldset>
      </div>

      <fieldset className="mt-5" data-testid="clearance-preset-pills">
        <legend className="sr-only">Cenário de obstáculo</legend>
        <div className="flex flex-wrap gap-2">
          {CLEARANCE_PRESETS.map((preset) => {
            const active = selection === preset.id
            return (
              <button
                key={preset.id}
                type="button"
                aria-pressed={active}
                data-testid={`clearance-preset-${preset.id}`}
                title={preset.description}
                onClick={() => {
                  setSelection(preset.id)
                  setShowCustom(false)
                }}
                className={
                  active
                    ? 'rounded-lg bg-[var(--color-accent)] px-3 py-1.5 text-sm font-semibold text-[var(--color-on-accent)]'
                    : 'rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-1.5 text-sm font-medium text-[var(--color-muted)] transition hover:border-[var(--color-accent)] hover:text-[var(--color-ink)]'
                }
              >
                {preset.label}
              </button>
            )
          })}
          <button
            type="button"
            aria-pressed={selection === 'custom' || showCustom}
            data-testid="clearance-preset-custom"
            onClick={() => {
              setSelection('custom')
              setShowCustom(true)
            }}
            className={
              selection === 'custom'
                ? 'rounded-lg bg-[var(--color-accent)] px-3 py-1.5 text-sm font-semibold text-[var(--color-on-accent)]'
                : 'rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-1.5 text-sm font-medium text-[var(--color-muted)] transition hover:border-[var(--color-accent)] hover:text-[var(--color-ink)]'
            }
          >
            Personalizado
          </button>
        </div>
      </fieldset>

      {(selection === 'custom' || showCustom) && (
        <div
          className="mt-4 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-3.5 sm:p-4"
          data-testid="clearance-custom-controls"
        >
          <div className="flex flex-wrap gap-2">
            {(
              [
                { id: 'bump' as const, label: 'Lombada' },
                { id: 'ramp' as const, label: 'Rampa' },
                { id: 'dip' as const, label: 'Valeta' },
              ] as const
            ).map((option) => {
              const active = customKind === option.id
              return (
                <button
                  key={option.id}
                  type="button"
                  aria-pressed={active}
                  data-testid={`clearance-custom-kind-${option.id}`}
                  onClick={() => {
                    setCustomKind(option.id)
                    setSelection('custom')
                  }}
                  className={
                    active
                      ? 'rounded-lg bg-[var(--color-accent-soft)] px-3 py-1.5 text-sm font-semibold text-[var(--color-ink)] ring-1 ring-[var(--color-accent)]'
                      : 'rounded-lg px-3 py-1.5 text-sm font-medium text-[var(--color-muted)] hover:bg-[var(--color-accent-soft)]'
                  }
                >
                  {option.label}
                </button>
              )
            })}
          </div>

          {customKind === 'ramp' ? (
            <label className="mt-4 block" data-testid="clearance-custom-grade">
              <span className="flex items-center justify-between text-sm text-[var(--color-muted)]">
                Inclinação
                <span className="tabular-nums font-semibold text-[var(--color-ink)]">
                  {customGrade}%
                </span>
              </span>
              <input
                type="range"
                min={CUSTOM_GRADE_MIN}
                max={CUSTOM_GRADE_MAX}
                step={1}
                value={customGrade}
                onChange={(event) => {
                  setCustomGrade(Number(event.target.value))
                  setSelection('custom')
                }}
                className="mt-2 w-full accent-[var(--color-accent)]"
              />
            </label>
          ) : (
            <label className="mt-4 block" data-testid="clearance-custom-height">
              <span className="flex items-center justify-between text-sm text-[var(--color-muted)]">
                Altura
                <span className="tabular-nums font-semibold text-[var(--color-ink)]">
                  {customHeightCm.toLocaleString('pt-BR')} cm
                </span>
              </span>
              <input
                type="range"
                min={CUSTOM_HEIGHT_CM_MIN}
                max={CUSTOM_HEIGHT_CM_MAX}
                step={1}
                value={customHeightCm}
                onChange={(event) => {
                  setCustomHeightCm(Number(event.target.value))
                  setSelection('custom')
                }}
                className="mt-2 w-full accent-[var(--color-accent)]"
              />
            </label>
          )}
        </div>
      )}

      <div className="mt-5">
        <ClearanceDiagram
          a={comparison.a}
          b={comparison.b}
          obstacle={obstacle}
          kind={activeKind}
        />
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        <ClearanceSidePanel
          side={comparison.a}
          slot="a"
          color={CAR1_COLOR}
        />
        <ClearanceSidePanel
          side={comparison.b}
          slot="b"
          color={CAR2_COLOR}
        />
      </div>

      {comparison.practicalTip && (
        <p
          className="mt-4 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-2.5 text-sm text-[var(--color-ink)]"
          data-testid="clearance-practical-tip"
        >
          {comparison.practicalTip}
        </p>
      )}

      <p className="mt-3 text-xs text-[var(--color-muted)]">
        Estimativa geométrica a partir do vão livre, entre-eixos e comprimento —
        não substitui os ângulos oficiais de ataque/saída do fabricante. Passe
        sempre devagar e, se possível, na diagonal.
      </p>
    </section>
  )
}
