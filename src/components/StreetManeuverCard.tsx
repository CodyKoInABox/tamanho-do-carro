import { useMemo, useState } from 'react'
import {
  DEFAULT_GATE_WIDTH_MM,
  GATE_PASS_LABELS,
  GATE_PRESETS,
  GATE_WIDTH_MAX_MM,
  GATE_WIDTH_MIN_MM,
  TURNING_AGILITY_LABELS,
  TURNING_CIRCLE_WHEELBASE_FACTOR,
  URBAN_LANE_WIDTHS_MM,
  carSpecFromModel,
  clampGateWidthMm,
  evaluateGatePass,
  evaluateLaneFit,
  evaluateTurningCircle,
  type GatePassResult,
  type GatePassVerdict,
  type GatePresetId,
  type TurningAgility,
  type TurningCircleResult,
} from '../lib/streetManeuver'
import type { CarModel } from '../types/car'
import { CAR1_COLOR, CAR2_COLOR } from './ComparisonCanvas'

export interface StreetManeuverCardProps {
  car1: CarModel
  car2: CarModel
  className?: string
}

const VERDICT_STYLES: Record<GatePassVerdict, string> = {
  folgado:
    'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 ring-1 ring-emerald-500/30',
  atencao:
    'bg-amber-500/15 text-amber-800 dark:text-amber-200 ring-1 ring-amber-500/30',
  apertado:
    'bg-orange-500/15 text-orange-800 dark:text-orange-200 ring-1 ring-orange-500/30',
  'nao-passa':
    'bg-red-500/15 text-red-700 dark:text-red-300 ring-1 ring-red-500/30',
}

const AGILITY_STYLES: Record<TurningAgility, string> = {
  excelente:
    'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 ring-1 ring-emerald-500/30',
  boa: 'bg-sky-500/15 text-sky-800 dark:text-sky-200 ring-1 ring-sky-500/30',
  media:
    'bg-amber-500/15 text-amber-800 dark:text-amber-200 ring-1 ring-amber-500/30',
  ampla:
    'bg-red-500/15 text-red-700 dark:text-red-300 ring-1 ring-red-500/30',
}

function formatMetersFromMm(mm: number): string {
  return (mm / 1000).toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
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

function formatDiameterM(meters: number): string {
  return `${meters.toLocaleString('pt-BR', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })} m`
}

function VerdictBadge({
  verdict,
  testId,
}: {
  verdict: GatePassVerdict
  testId: string
}) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${VERDICT_STYLES[verdict]}`}
      data-testid={testId}
    >
      {GATE_PASS_LABELS[verdict]}
    </span>
  )
}

function AgilityBadge({
  agility,
  testId,
}: {
  agility: TurningAgility
  testId: string
}) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${AGILITY_STYLES[agility]}`}
      data-testid={testId}
    >
      {TURNING_AGILITY_LABELS[agility]}
    </span>
  )
}

function GatePassSummary({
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
  result: GatePassResult
}) {
  return (
    <article
      className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-3.5 sm:p-4"
      data-testid={`gate-pass-card-${slot}`}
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
        <VerdictBadge verdict={result.verdict} testId={`gate-verdict-${slot}`} />
      </div>

      <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-[var(--color-muted)]">Largura efetiva</dt>
          <dd
            className="tabular-nums font-medium text-[var(--color-ink)]"
            data-testid={`gate-width-${slot}`}
          >
            {formatMetersFromMm(result.effectiveWidthMm)} m
            <span className="ml-1 text-xs font-normal text-[var(--color-muted)]">
              {result.mirrorWidthExact ? 'exata' : 'estimada'}
            </span>
          </dd>
        </div>
        <div>
          <dt className="text-[var(--color-muted)]">Folga por lado</dt>
          <dd
            className="tabular-nums font-medium text-[var(--color-ink)]"
            data-testid={`gate-side-clearance-${slot}`}
          >
            {formatClearanceCm(result.perSideClearanceMm)}
          </dd>
        </div>
      </dl>
    </article>
  )
}

function GateFrontDiagram({
  gateWidthMm,
  car1,
  car2,
  result1,
  result2,
}: {
  gateWidthMm: number
  car1: CarModel
  car2: CarModel
  result1: GatePassResult
  result2: GatePassResult
}) {
  const viewW = 520
  const viewH = 260
  const padX = 36
  const padY = 28
  const usableW = viewW - padX * 2
  const pillarW = 18
  const maxCarVisual = Math.max(
    result1.effectiveWidthMm,
    result2.effectiveWidthMm,
    gateWidthMm * 0.55,
  )
  const scale = usableW / Math.max(gateWidthMm, maxCarVisual * 1.15)

  const gateInnerW = gateWidthMm * scale
  const gateX = (viewW - gateInnerW) / 2
  const groundY = viewH - padY
  const pillarH = 150
  const pillarTop = groundY - pillarH

  const cars = [
    {
      id: 'a' as const,
      car: car1,
      color: CAR1_COLOR,
      result: result1,
      laneY: pillarTop + 28,
    },
    {
      id: 'b' as const,
      car: car2,
      color: CAR2_COLOR,
      result: result2,
      laneY: pillarTop + 88,
    },
  ]

  return (
    <svg
      viewBox={`0 0 ${viewW} ${viewH}`}
      role="img"
      aria-label="Vista frontal do portão com Carro A e Carro B em escala"
      data-testid="gate-front-diagram"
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

      {/* Ground */}
      <line
        x1={padX - 8}
        y1={groundY}
        x2={viewW - padX + 8}
        y2={groundY}
        stroke="var(--color-border)"
        strokeWidth={2}
      />

      {/* Left pillar */}
      <rect
        x={gateX - pillarW}
        y={pillarTop}
        width={pillarW}
        height={pillarH}
        fill="color-mix(in oklab, var(--color-ink) 55%, transparent)"
        rx={3}
        data-testid="gate-pillar-left"
      />
      {/* Right pillar */}
      <rect
        x={gateX + gateInnerW}
        y={pillarTop}
        width={pillarW}
        height={pillarH}
        fill="color-mix(in oklab, var(--color-ink) 55%, transparent)"
        rx={3}
        data-testid="gate-pillar-right"
      />

      {/* Gate opening measure */}
      <line
        x1={gateX}
        y1={pillarTop - 12}
        x2={gateX + gateInnerW}
        y2={pillarTop - 12}
        stroke="var(--color-accent)"
        strokeWidth={1.5}
      />
      <text
        x={viewW / 2}
        y={pillarTop - 18}
        textAnchor="middle"
        fill="var(--color-muted)"
        fontSize={11}
        fontFamily="var(--font-body)"
      >
        Abertura {formatMetersFromMm(gateWidthMm)} m
      </text>

      {cars.map(({ id, car, color, result, laneY }) => {
        const carW = result.effectiveWidthMm * scale
        const carH = 42
        const carX = gateX + (gateInnerW - carW) / 2
        const sideClear = result.perSideClearanceMm
        const sidePx = Math.max(0, sideClear) * scale
        const overflow = Math.max(0, carW - gateInnerW)

        return (
          <g key={id} data-testid={`gate-diagram-car-${id}`}>
            {/* Per-side clearance guides */}
            {sideClear > 0 && (
              <>
                <line
                  x1={gateX}
                  y1={laneY + carH / 2}
                  x2={carX}
                  y2={laneY + carH / 2}
                  stroke={color}
                  strokeWidth={1.25}
                  strokeDasharray="3 3"
                  opacity={0.7}
                />
                <line
                  x1={carX + carW}
                  y1={laneY + carH / 2}
                  x2={gateX + gateInnerW}
                  y2={laneY + carH / 2}
                  stroke={color}
                  strokeWidth={1.25}
                  strokeDasharray="3 3"
                  opacity={0.7}
                />
                <text
                  x={gateX + sidePx / 2}
                  y={laneY + carH / 2 - 6}
                  textAnchor="middle"
                  fill={color}
                  fontSize={10}
                  fontWeight={600}
                  fontFamily="var(--font-body)"
                  data-testid={`gate-diagram-clearance-${id}-left`}
                >
                  {formatClearanceCm(sideClear)}
                </text>
                <text
                  x={gateX + gateInnerW - sidePx / 2}
                  y={laneY + carH / 2 - 6}
                  textAnchor="middle"
                  fill={color}
                  fontSize={10}
                  fontWeight={600}
                  fontFamily="var(--font-body)"
                  data-testid={`gate-diagram-clearance-${id}-right`}
                >
                  {formatClearanceCm(sideClear)}
                </text>
              </>
            )}

            {/* Front body + mirror stubs */}
            <rect
              x={carX - overflow / 2}
              y={laneY}
              width={carW}
              height={carH}
              fill={color}
              fillOpacity={0.72}
              stroke={color}
              strokeWidth={1.5}
              rx={6}
            />
            {/* Roof bubble */}
            <rect
              x={carX - overflow / 2 + carW * 0.22}
              y={laneY - 10}
              width={carW * 0.56}
              height={14}
              fill={color}
              fillOpacity={0.55}
              rx={4}
            />
            <text
              x={carX + carW / 2}
              y={laneY + carH / 2 + 4}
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

function TurningSide({
  label,
  slot,
  car,
  color,
  turning,
  maxDiameterM,
  laneNarrow,
  laneStandard,
}: {
  label: string
  slot: 'a' | 'b'
  car: CarModel
  color: string
  turning: TurningCircleResult
  maxDiameterM: number
  laneNarrow: ReturnType<typeof evaluateLaneFit>
  laneStandard: ReturnType<typeof evaluateLaneFit>
}) {
  const barPct =
    maxDiameterM > 0
      ? Math.max(8, Math.min(100, (turning.diameterM / maxDiameterM) * 100))
      : 0

  return (
    <article
      className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-3.5 sm:p-4"
      data-testid={`turning-card-${slot}`}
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
        <AgilityBadge
          agility={turning.agility}
          testId={`turning-agility-${slot}`}
        />
      </div>

      <div className="mt-3">
        <div className="flex items-baseline justify-between gap-2">
          <p className="text-sm text-[var(--color-muted)]">Diâmetro de giro</p>
          <p
            className="tabular-nums text-lg font-semibold text-[var(--color-ink)]"
            data-testid={`turning-diameter-${slot}`}
          >
            {formatDiameterM(turning.diameterM)}
            <span className="ml-1 text-xs font-normal text-[var(--color-muted)]">
              {turning.exact ? 'oficial' : 'estimado'}
            </span>
          </p>
        </div>
        <div
          className="mt-2 h-3 overflow-hidden rounded-full bg-[var(--color-grid)]"
          data-testid={`turning-bar-${slot}`}
          role="meter"
          aria-valuemin={0}
          aria-valuemax={Math.round(maxDiameterM * 10)}
          aria-valuenow={Math.round(turning.diameterM * 10)}
          aria-label={`Diâmetro de giro do ${label}`}
        >
          <div
            className="h-full rounded-full transition-[width] duration-500 ease-out"
            style={{ width: `${barPct}%`, backgroundColor: color }}
          />
        </div>
      </div>

      <dl className="mt-3 grid gap-2 border-t border-[var(--color-border)] pt-3 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-[var(--color-muted)]">Faixa 2,75 m</dt>
          <dd className="flex flex-wrap items-center gap-2">
            <span
              className="tabular-nums font-medium text-[var(--color-ink)]"
              data-testid={`lane-275-clearance-${slot}`}
            >
              {formatClearanceCm(laneNarrow.perSideClearanceMm)}
            </span>
            <VerdictBadge
              verdict={laneNarrow.verdict}
              testId={`lane-275-verdict-${slot}`}
            />
          </dd>
        </div>
        <div>
          <dt className="text-[var(--color-muted)]">Faixa 3,00 m</dt>
          <dd className="flex flex-wrap items-center gap-2">
            <span
              className="tabular-nums font-medium text-[var(--color-ink)]"
              data-testid={`lane-300-clearance-${slot}`}
            >
              {formatClearanceCm(laneStandard.perSideClearanceMm)}
            </span>
            <VerdictBadge
              verdict={laneStandard.verdict}
              testId={`lane-300-verdict-${slot}`}
            />
          </dd>
        </div>
      </dl>
    </article>
  )
}

/**
 * Narrow-gate / mirror clearance + urban turning-circle comparison for Garagem.
 */
export function StreetManeuverCard({
  car1,
  car2,
  className,
}: StreetManeuverCardProps) {
  const [presetId, setPresetId] = useState<GatePresetId | 'custom'>(
    'corredor-padrao',
  )
  const [gateWidthMm, setGateWidthMm] = useState(DEFAULT_GATE_WIDTH_MM)
  const [mirrorsFolded, setMirrorsFolded] = useState(false)

  const spec1 = useMemo(() => carSpecFromModel(car1), [car1])
  const spec2 = useMemo(() => carSpecFromModel(car2), [car2])

  const gate1 = useMemo(
    () => evaluateGatePass(spec1, gateWidthMm, mirrorsFolded),
    [spec1, gateWidthMm, mirrorsFolded],
  )
  const gate2 = useMemo(
    () => evaluateGatePass(spec2, gateWidthMm, mirrorsFolded),
    [spec2, gateWidthMm, mirrorsFolded],
  )

  const turning1 = useMemo(() => evaluateTurningCircle(spec1), [spec1])
  const turning2 = useMemo(() => evaluateTurningCircle(spec2), [spec2])
  const maxDiameterM = Math.max(turning1.diameterM, turning2.diameterM, 1)

  const laneNarrow1 = useMemo(
    () => evaluateLaneFit(spec1, URBAN_LANE_WIDTHS_MM.estreita),
    [spec1],
  )
  const laneNarrow2 = useMemo(
    () => evaluateLaneFit(spec2, URBAN_LANE_WIDTHS_MM.estreita),
    [spec2],
  )
  const laneStandard1 = useMemo(
    () => evaluateLaneFit(spec1, URBAN_LANE_WIDTHS_MM.padrao),
    [spec1],
  )
  const laneStandard2 = useMemo(
    () => evaluateLaneFit(spec2, URBAN_LANE_WIDTHS_MM.padrao),
    [spec2],
  )

  function applyPreset(id: GatePresetId) {
    const preset = GATE_PRESETS.find((p) => p.id === id)!
    setPresetId(id)
    setGateWidthMm(preset.widthMm)
  }

  function onSliderChange(raw: number) {
    const next = clampGateWidthMm(raw)
    setGateWidthMm(next)
    const match = GATE_PRESETS.find((p) => p.widthMm === next)
    setPresetId(match?.id ?? 'custom')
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
      data-testid="street-maneuver-card"
      aria-labelledby="street-maneuver-title"
    >
      <div>
        <h2
          id="street-maneuver-title"
          className="font-display text-xl font-bold tracking-tight text-[var(--color-ink)] sm:text-2xl"
        >
          Portão estreito & retorno
        </h2>
        <p className="mt-1 max-w-2xl text-sm text-[var(--color-muted)]">
          Confira se passa no portão ou corredor com os espelhos abertos ou
          rebatidos, e compare o diâmetro de giro e a folga em faixas urbanas
          brasileiras.
        </p>
      </div>

      {/* ── Passa no portão ───────────────────────────────────────── */}
      <div className="mt-5">
        <h3 className="font-display text-base font-semibold text-[var(--color-ink)]">
          Passa no portão / corredor estreito?
        </h3>
        <p className="mt-0.5 text-sm text-[var(--color-muted)]">
          Largura espelho a espelho (ou carroceria + 6 cm com espelhos
          rebatidos) contra a abertura livre.
        </p>

        <div
          className="mt-3 flex flex-wrap gap-2"
          role="group"
          aria-label="Presets de portão"
          data-testid="gate-preset-pills"
        >
          {GATE_PRESETS.map((preset) => {
            const active = presetId === preset.id
            return (
              <button
                key={preset.id}
                type="button"
                aria-pressed={active}
                data-testid={`gate-preset-${preset.id}`}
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

        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <label className="flex min-w-0 flex-1 flex-col gap-1.5 text-sm">
            <span className="flex items-center justify-between gap-2 font-medium text-[var(--color-muted)]">
              Largura do portão
              <span
                className="tabular-nums text-[var(--color-ink)]"
                data-testid="gate-width-value"
              >
                {formatMetersFromMm(gateWidthMm)} m
              </span>
            </span>
            <input
              type="range"
              min={GATE_WIDTH_MIN_MM}
              max={GATE_WIDTH_MAX_MM}
              step={10}
              value={gateWidthMm}
              data-testid="gate-width-slider"
              aria-valuemin={GATE_WIDTH_MIN_MM}
              aria-valuemax={GATE_WIDTH_MAX_MM}
              aria-valuenow={gateWidthMm}
              aria-label="Largura do portão em milímetros"
              onChange={(event) => onSliderChange(Number(event.target.value))}
              className="w-full accent-[var(--color-accent)]"
            />
            <span className="flex justify-between text-xs text-[var(--color-muted)]">
              <span>1,90 m</span>
              <span>3,20 m</span>
            </span>
          </label>

          <label
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-2.5 text-sm font-medium text-[var(--color-ink)]"
            data-testid="mirrors-folded-toggle"
          >
            <input
              type="checkbox"
              checked={mirrorsFolded}
              data-testid="mirrors-folded-checkbox"
              onChange={(event) => setMirrorsFolded(event.target.checked)}
              className="size-4 accent-[var(--color-accent)]"
            />
            Espelhos rebatidos
          </label>
        </div>

        <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
          <div className="grid gap-3">
            <GatePassSummary
              label="Carro A"
              slot="a"
              car={car1}
              color={CAR1_COLOR}
              result={gate1}
            />
            <GatePassSummary
              label="Carro B"
              slot="b"
              car={car2}
              color={CAR2_COLOR}
              result={gate2}
            />
          </div>

          <div className="flex flex-col gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-3 sm:p-4">
            <p className="text-sm font-medium text-[var(--color-muted)]">
              Vista frontal (escala real)
            </p>
            <GateFrontDiagram
              gateWidthMm={gateWidthMm}
              car1={car1}
              car2={car2}
              result1={gate1}
              result2={gate2}
            />
          </div>
        </div>
      </div>

      {/* ── Faixa urbana & retorno ────────────────────────────────── */}
      <div className="mt-8 border-t border-[var(--color-border)] pt-6">
        <h3 className="font-display text-base font-semibold text-[var(--color-ink)]">
          Faixa urbana & retorno em U
        </h3>
        <p className="mt-0.5 text-sm text-[var(--color-muted)]">
          Diâmetro de giro (oficial ou estimado pelo entre-eixos) e folga
          lateral em faixas de 2,75 m e 3,00 m.
        </p>

        <div className="mt-4 grid gap-3 lg:grid-cols-2">
          <TurningSide
            label="Carro A"
            slot="a"
            car={car1}
            color={CAR1_COLOR}
            turning={turning1}
            maxDiameterM={maxDiameterM}
            laneNarrow={laneNarrow1}
            laneStandard={laneStandard1}
          />
          <TurningSide
            label="Carro B"
            slot="b"
            car={car2}
            color={CAR2_COLOR}
            turning={turning2}
            maxDiameterM={maxDiameterM}
            laneNarrow={laneNarrow2}
            laneStandard={laneStandard2}
          />
        </div>

        {(!turning1.exact || !turning2.exact) && (
          <p
            className="mt-3 text-xs text-[var(--color-muted)]"
            data-testid="turning-estimate-disclaimer"
          >
            Valores marcados como estimado usam ≈{' '}
            {TURNING_CIRCLE_WHEELBASE_FACTOR} × entre-eixos — não substituem o
            diâmetro de giro oficial do fabricante.
          </p>
        )}
      </div>
    </section>
  )
}
