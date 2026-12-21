import { useMemo, useState, type ReactNode } from 'react'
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
import {
  GARAGE_GRADE_MAX,
  GARAGE_GRADE_MIN,
  GARAGE_RAMP_PRESETS,
  GARAGE_VALETA_VERDICT_LABELS,
  STREET_VALETA_PRESETS,
  compareGarageValeta,
  garageRampFromPreset,
  scrapePointLabel,
  streetValetaFromPreset,
  type GarageRampPresetId,
  type GarageValetaKind,
  type GarageValetaObstacle,
  type GarageValetaSideSummary,
  type GarageValetaVerdict,
  type ScrapePoint,
  type StreetValetaPresetId,
} from '../lib/garageRampValeta'
import type { CarModel } from '../types/car'
import { CAR1_COLOR, CAR2_COLOR } from './ComparisonCanvas'

export interface ClearanceSimulatorCardProps {
  car1: CarModel
  car2: CarModel
  className?: string
}

type SimulatorMode = 'lombada' | 'rampa-valeta'
type PresetOrCustom = ObstaclePresetId | 'custom'
type GarageSelection = GarageRampPresetId | 'custom-grade'
type ValetaSelection = StreetValetaPresetId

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

const GARAGE_VERDICT_STYLES: Record<GarageValetaVerdict, string> = {
  safe: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 ring-1 ring-emerald-500/30',
  caution:
    'bg-amber-500/15 text-amber-800 dark:text-amber-200 ring-1 ring-amber-500/30',
  risk: 'bg-red-500/15 text-red-700 dark:text-red-300 ring-1 ring-red-500/30',
}

const SCRAPE_COLORS: Record<Exclude<ScrapePoint, 'none'>, string> = {
  approach: '#d97706',
  breakover: '#dc2626',
  departure: '#d97706',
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

  const clearanceScale =
    maxClearanceVisual /
    Math.max(a.effectiveClearanceMm, b.effectiveClearanceMm, 1)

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
        <line
          x1={frontX - 28}
          y1={underY}
          x2={rearX + 28}
          y2={underY}
          stroke={color}
          strokeWidth="3"
          strokeLinecap="round"
        />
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
        <line
          x1="24"
          y1={groundY}
          x2={width - 24}
          y2={groundY}
          stroke="var(--color-border)"
          strokeWidth="2"
        />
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

function scrapeMarker(
  cx: number,
  cy: number,
  color: string,
  label: string,
  testId: string,
) {
  return (
    <g data-testid={testId}>
      <circle
        cx={cx}
        cy={cy}
        r="14"
        fill={color}
        fillOpacity="0.2"
        stroke={color}
        strokeWidth="2"
      />
      <circle cx={cx} cy={cy} r="6" fill={color} fillOpacity="0.95" />
      <text
        x={cx}
        y={cy - 18}
        textAnchor="middle"
        fill={color}
        style={{ fontSize: 11, fontWeight: 700 }}
      >
        {label}
      </text>
      <title>{label}</title>
    </g>
  )
}

/**
 * True-scale side-profile diagram for garage ramp / street valeta.
 * Cars are stacked on two lanes so full length stays inside the viewBox.
 */
function GarageValetaDiagram({
  a,
  b,
  obstacle,
  kind,
}: {
  a: GarageValetaSideSummary
  b: GarageValetaSideSummary
  obstacle: GarageValetaObstacle
  kind: GarageValetaKind
}) {
  const padX = 56
  const padTop = 28
  const laneGap = 118
  const maxLength = Math.max(a.lengthMm, b.lengthMm, 1)
  const scale = 560 / maxLength
  const width = padX * 2 + maxLength * scale
  const height = padTop + laneGap * 2 + 36

  const midX = width / 2
  const obstacleH = Math.max(
    kind === 'garage-ramp'
      ? Math.max(a.obstacleHeightMm, b.obstacleHeightMm, 1)
      : obstacle.kind === 'street-valeta'
        ? obstacle.depthMm
        : 1,
    1,
  ) * scale

  const scrapeStroke = (point: ScrapePoint): string | null => {
    if (point === 'none') return null
    return SCRAPE_COLORS[point]
  }

  function carProfile(
    side: GarageValetaSideSummary,
    color: string,
    groundY: number,
    testId: string,
  ) {
    const wb = side.wheelbaseMm * scale
    const frontOh = side.frontOverhangMm * scale
    const rearOh = side.rearOverhangMm * scale
    const clearance = side.effectiveClearanceMm * scale
    const wheelR = Math.max(7, Math.min(16, clearance * 0.55))
    const cx = midX
    const frontAxle = cx - wb / 2
    const rearAxle = cx + wb / 2
    const nose = frontAxle - frontOh
    const tail = rearAxle + rearOh
    const underY = groundY - clearance
    const bodyTop = underY - Math.max(26, clearance * 1.35)
    const highlight = scrapeStroke(side.scrapePoint)

    const crestY =
      kind === 'street-valeta'
        ? groundY + obstacleH * 0.85
        : groundY - obstacleH

    return (
      <g data-testid={testId}>
        <text
          x={padX}
          y={groundY - Math.max(52, clearance + 34)}
          fill={color}
          style={{ fontSize: 11, fontWeight: 600 }}
        >
          {side.brand} {side.model}
        </text>
        <path
          d={[
            `M ${nose} ${underY}`,
            `L ${nose + frontOh * 0.35} ${bodyTop + 12}`,
            `L ${frontAxle + wb * 0.08} ${bodyTop}`,
            `L ${rearAxle - wb * 0.08} ${bodyTop}`,
            `L ${tail - rearOh * 0.25} ${bodyTop + 10}`,
            `L ${tail} ${underY}`,
          ].join(' ')}
          fill={`${color}22`}
          stroke={color}
          strokeWidth="1.75"
        />
        <line
          x1={nose}
          y1={underY}
          x2={tail}
          y2={underY}
          stroke={color}
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        <circle
          cx={frontAxle}
          cy={groundY - wheelR}
          r={wheelR}
          fill="var(--color-bg)"
          stroke={color}
          strokeWidth="2.25"
        />
        <circle
          cx={rearAxle}
          cy={groundY - wheelR}
          r={wheelR}
          fill="var(--color-bg)"
          stroke={color}
          strokeWidth="2.25"
        />

        {highlight && side.scrapePoint === 'approach' &&
          scrapeMarker(
            nose + 6,
            underY,
            highlight,
            'Ataque',
            `${testId}-scrape`,
          )}
        {highlight && side.scrapePoint === 'breakover' && (
          <g data-testid={`${testId}-scrape`}>
            <line
              x1={cx}
              y1={underY}
              x2={cx}
              y2={crestY}
              stroke={highlight}
              strokeWidth="2.5"
              strokeDasharray="5 3"
            />
            {scrapeMarker(cx, underY, highlight, 'Barriga', `${testId}-scrape-dot`)}
          </g>
        )}
        {highlight && side.scrapePoint === 'departure' &&
          scrapeMarker(
            tail - 6,
            underY,
            highlight,
            'Saída',
            `${testId}-scrape`,
          )}
        {side.scrapePoint === 'none' && (
          <line
            x1={cx}
            y1={underY}
            x2={cx}
            y2={
              kind === 'street-valeta'
                ? groundY + obstacleH * 0.35
                : groundY - obstacleH * 0.7
            }
            stroke="#059669"
            strokeWidth="2"
            strokeDasharray="4 3"
          />
        )}
        <title>
          {side.brand} {side.model}: {side.verdictLabel} (
          {formatSignedMm(side.marginMm)})
        </title>
      </g>
    )
  }

  const groundA = padTop + laneGap - 18
  const groundB = padTop + laneGap * 2 - 10
  const rampHalf = Math.max(100, Math.min(180, maxLength * scale * 0.24))
  const dipHalf = Math.max(80, Math.min(160, maxLength * scale * 0.2))

  function groundPathAt(groundY: number): string {
    if (kind === 'garage-ramp') {
      return [
        `M ${padX} ${groundY}`,
        `L ${midX - rampHalf} ${groundY}`,
        `L ${midX} ${groundY - obstacleH}`,
        `L ${midX + rampHalf} ${groundY - obstacleH}`,
        `L ${width - padX} ${groundY - obstacleH}`,
      ].join(' ')
    }
    return [
      `M ${padX} ${groundY}`,
      `L ${midX - dipHalf} ${groundY}`,
      `Q ${midX} ${groundY + obstacleH} ${midX + dipHalf} ${groundY}`,
      `L ${width - padX} ${groundY}`,
    ].join(' ')
  }

  function groundFill(groundY: number): ReactNode {
    const path = groundPathAt(groundY)
    if (kind === 'garage-ramp') {
      return (
        <path
          d={`${path} L ${width - padX} ${groundY} Z`}
          fill="color-mix(in oklab, var(--color-muted) 16%, transparent)"
          stroke="none"
        />
      )
    }
    return (
      <path
        d={[
          `M ${midX - dipHalf} ${groundY}`,
          `Q ${midX} ${groundY + obstacleH} ${midX + dipHalf} ${groundY}`,
          `L ${midX + dipHalf} ${groundY + 22}`,
          `L ${midX - dipHalf} ${groundY + 22}`,
          'Z',
        ].join(' ')}
        fill="color-mix(in oklab, var(--color-muted) 22%, transparent)"
        stroke="none"
      />
    )
  }

  return (
    <div
      className="overflow-hidden rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)]"
      data-testid="garage-valeta-diagram"
    >
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-auto w-full"
        role="img"
        aria-label="Diagrama em escala real da rampa de garagem ou valeta com pontos de raspar"
      >
        <text
          x={padX}
          y={18}
          className="fill-[var(--color-muted)]"
          style={{ fontSize: 12 }}
        >
          Perfil lateral em escala real · mm
        </text>

        {groundFill(groundA)}
        <path
          d={groundPathAt(groundA)}
          fill="none"
          stroke="var(--color-ink)"
          strokeWidth="2.25"
          strokeLinejoin="round"
          opacity="0.65"
        />
        {carProfile(a, CAR1_COLOR, groundA, 'garage-diagram-car-a')}

        {groundFill(groundB)}
        <path
          d={groundPathAt(groundB)}
          fill="none"
          stroke="var(--color-ink)"
          strokeWidth="2.25"
          strokeLinejoin="round"
          opacity="0.65"
        />
        {carProfile(b, CAR2_COLOR, groundB, 'garage-diagram-car-b')}
      </svg>
    </div>
  )
}

function GarageValetaSidePanel({
  side,
  slot,
  color,
}: {
  side: GarageValetaSideSummary
  slot: 'a' | 'b'
  color: string
}) {
  return (
    <article
      className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-3.5 sm:p-4"
      data-testid={`garage-side-${slot}`}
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
          className={`inline-flex max-w-[16rem] items-center rounded-full px-2.5 py-1 text-xs font-semibold ${GARAGE_VERDICT_STYLES[side.verdict]}`}
          data-testid={`garage-verdict-${slot}`}
        >
          {GARAGE_VALETA_VERDICT_LABELS[side.verdict]}
        </span>
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-3">
        <div>
          <dt className="text-xs text-[var(--color-muted)]">Vão livre efetivo</dt>
          <dd
            className="mt-0.5 tabular-nums text-lg font-semibold text-[var(--color-ink)]"
            data-testid={`garage-effective-${slot}`}
          >
            {formatMm(side.effectiveClearanceMm)}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-[var(--color-muted)]">Folga crítica</dt>
          <dd
            className="mt-0.5 tabular-nums text-lg font-semibold text-[var(--color-ink)]"
            data-testid={`garage-margin-${slot}`}
          >
            {formatSignedMm(side.marginMm)}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-[var(--color-muted)]">Ângulo de ataque</dt>
          <dd
            className={`mt-0.5 tabular-nums text-sm font-semibold ${
              side.approach.isCritical
                ? 'text-amber-700 dark:text-amber-300'
                : 'text-[var(--color-ink)]'
            }`}
            data-testid={`garage-approach-${slot}`}
          >
            {formatDeg(side.approachAngleDeg)}
            <span className="ml-1 text-xs font-medium text-[var(--color-muted)]">
              ({formatSignedMm(side.approach.marginMm)})
            </span>
          </dd>
        </div>
        <div>
          <dt className="text-xs text-[var(--color-muted)]">Rompimento (barriga)</dt>
          <dd
            className={`mt-0.5 tabular-nums text-sm font-semibold ${
              side.breakover.isCritical
                ? 'text-red-700 dark:text-red-300'
                : 'text-[var(--color-ink)]'
            }`}
            data-testid={`garage-breakover-${slot}`}
          >
            {formatDeg(side.breakoverAngleDeg)}
            <span className="ml-1 text-xs font-medium text-[var(--color-muted)]">
              ({formatSignedMm(side.breakover.marginMm)})
            </span>
          </dd>
        </div>
        <div>
          <dt className="text-xs text-[var(--color-muted)]">Ângulo de saída</dt>
          <dd
            className={`mt-0.5 tabular-nums text-sm font-semibold ${
              side.departure.isCritical
                ? 'text-amber-700 dark:text-amber-300'
                : 'text-[var(--color-ink)]'
            }`}
            data-testid={`garage-departure-${slot}`}
          >
            {formatDeg(side.departureAngleDeg)}
            <span className="ml-1 text-xs font-medium text-[var(--color-muted)]">
              ({formatSignedMm(side.departure.marginMm)})
            </span>
          </dd>
        </div>
        <div>
          <dt className="text-xs text-[var(--color-muted)]">Ponto crítico</dt>
          <dd
            className="mt-0.5 text-sm font-semibold text-[var(--color-ink)]"
            data-testid={`garage-scrape-${slot}`}
          >
            {scrapePointLabel(side.scrapePoint)}
          </dd>
        </div>
      </dl>
    </article>
  )
}

/**
 * Interactive lombada / rampa / valeta clearance comparison for the Comparar tab.
 * Mode "Lombada" keeps the original bump/ramp/dip presets; "Rampa & Valeta"
 * adds the garage-ramp + street-drainage simulator.
 */
export function ClearanceSimulatorCard({
  car1,
  car2,
  className,
}: ClearanceSimulatorCardProps) {
  const [mode, setMode] = useState<SimulatorMode>('lombada')
  const [selection, setSelection] = useState<PresetOrCustom>('lombada-contran')
  const [load, setLoad] = useState<LoadCondition>('empty')
  const [customKind, setCustomKind] = useState<ObstacleKind>('bump')
  const [customHeightCm, setCustomHeightCm] = useState(8)
  const [customGrade, setCustomGrade] = useState(12)
  const [showCustom, setShowCustom] = useState(false)

  const [garageKind, setGarageKind] = useState<GarageValetaKind>('garage-ramp')
  const [garageSelection, setGarageSelection] =
    useState<GarageSelection>('condominio-novo-18')
  const [garageGrade, setGarageGrade] = useState(18)
  const [valetaSelection, setValetaSelection] =
    useState<ValetaSelection>('valeta-padrao-sp-12')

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

  const garageObstacle: GarageValetaObstacle = useMemo(() => {
    if (garageKind === 'street-valeta') {
      return streetValetaFromPreset(valetaSelection)
    }
    if (garageSelection === 'custom-grade') {
      return { kind: 'garage-ramp', gradePercent: garageGrade }
    }
    return garageRampFromPreset(garageSelection)
  }, [garageKind, garageSelection, garageGrade, valetaSelection])

  const garageComparison = useMemo(
    () =>
      compareGarageValeta(
        carSpecFromModel(car1),
        carSpecFromModel(car2),
        garageObstacle,
        load,
      ),
    [car1, car2, garageObstacle, load],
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

      <div
        role="tablist"
        aria-label="Modo do simulador"
        className="mt-5 flex gap-1 overflow-x-auto rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-1"
        data-testid="clearance-mode-tabs"
      >
        {(
          [
            { id: 'lombada' as const, label: 'Lombada' },
            {
              id: 'rampa-valeta' as const,
              label: 'Rampa de Garagem & Valeta',
            },
          ] as const
        ).map((tab) => {
          const selected = mode === tab.id
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              id={`clearance-mode-${tab.id}`}
              aria-selected={selected}
              data-testid={`clearance-mode-${tab.id}`}
              onClick={() => setMode(tab.id)}
              className={
                selected
                  ? 'relative shrink-0 rounded-lg bg-[var(--color-accent)] px-3 py-2 text-sm font-semibold text-[var(--color-on-accent)] after:absolute after:inset-x-2 after:bottom-0.5 after:border-b-2 after:border-[var(--color-on-accent)]'
                  : 'shrink-0 rounded-lg px-3 py-2 text-sm font-medium text-[var(--color-muted)] transition hover:bg-[var(--color-accent-soft)] hover:text-[var(--color-ink)]'
              }
            >
              {tab.label}
            </button>
          )
        })}
      </div>

      {mode === 'lombada' ? (
        <div
          role="tabpanel"
          id="clearance-panel-lombada"
          aria-labelledby="clearance-mode-lombada"
          data-testid="clearance-panel-lombada"
        >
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
        </div>
      ) : (
        <div
          role="tabpanel"
          id="clearance-panel-rampa-valeta"
          aria-labelledby="clearance-mode-rampa-valeta"
          data-testid="clearance-panel-rampa-valeta"
        >
          <fieldset className="mt-5" data-testid="garage-kind-toggle">
            <legend className="sr-only">Tipo de cenário</legend>
            <div className="inline-flex flex-wrap gap-1 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-1">
              {(
                [
                  { id: 'garage-ramp' as const, label: 'Rampa de Garagem' },
                  { id: 'street-valeta' as const, label: 'Valeta de Rua' },
                ] as const
              ).map((option) => {
                const active = garageKind === option.id
                return (
                  <button
                    key={option.id}
                    type="button"
                    aria-pressed={active}
                    data-testid={`garage-kind-${option.id}`}
                    onClick={() => setGarageKind(option.id)}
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

          {garageKind === 'garage-ramp' ? (
            <fieldset className="mt-4" data-testid="garage-ramp-presets">
              <legend className="sr-only">Inclinação da rampa de garagem</legend>
              <div className="flex flex-wrap gap-2">
                {GARAGE_RAMP_PRESETS.map((preset) => {
                  const active = garageSelection === preset.id
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      aria-pressed={active}
                      data-testid={`garage-preset-${preset.id}`}
                      title={preset.description}
                      onClick={() => {
                        setGarageSelection(preset.id)
                        setGarageGrade(preset.gradePercent)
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
                  aria-pressed={garageSelection === 'custom-grade'}
                  data-testid="garage-preset-custom-grade"
                  onClick={() => setGarageSelection('custom-grade')}
                  className={
                    garageSelection === 'custom-grade'
                      ? 'rounded-lg bg-[var(--color-accent)] px-3 py-1.5 text-sm font-semibold text-[var(--color-on-accent)]'
                      : 'rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-1.5 text-sm font-medium text-[var(--color-muted)] transition hover:border-[var(--color-accent)] hover:text-[var(--color-ink)]'
                  }
                >
                  Personalizado
                </button>
              </div>

              <label className="mt-4 block" data-testid="garage-grade-slider">
                <span className="flex items-center justify-between text-sm text-[var(--color-muted)]">
                  Inclinação da rampa
                  <span className="tabular-nums font-semibold text-[var(--color-ink)]">
                    {garageGrade}%
                  </span>
                </span>
                <input
                  type="range"
                  min={GARAGE_GRADE_MIN}
                  max={GARAGE_GRADE_MAX}
                  step={1}
                  value={garageGrade}
                  onChange={(event) => {
                    setGarageGrade(Number(event.target.value))
                    setGarageSelection('custom-grade')
                  }}
                  className="mt-2 w-full accent-[var(--color-accent)]"
                />
                <span className="mt-1 flex justify-between text-xs text-[var(--color-muted)]">
                  <span>{GARAGE_GRADE_MIN}%</span>
                  <span>{GARAGE_GRADE_MAX}%</span>
                </span>
              </label>
            </fieldset>
          ) : (
            <fieldset className="mt-4" data-testid="street-valeta-presets">
              <legend className="sr-only">Profundidade da valeta</legend>
              <div className="flex flex-wrap gap-2">
                {STREET_VALETA_PRESETS.map((preset) => {
                  const active = valetaSelection === preset.id
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      aria-pressed={active}
                      data-testid={`valeta-preset-${preset.id}`}
                      title={preset.description}
                      onClick={() => setValetaSelection(preset.id)}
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
              </div>
            </fieldset>
          )}

          <div className="mt-5">
            <GarageValetaDiagram
              a={garageComparison.a}
              b={garageComparison.b}
              obstacle={garageObstacle}
              kind={garageKind}
            />
          </div>

          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            <GarageValetaSidePanel
              side={garageComparison.a}
              slot="a"
              color={CAR1_COLOR}
            />
            <GarageValetaSidePanel
              side={garageComparison.b}
              slot="b"
              color={CAR2_COLOR}
            />
          </div>

          {garageComparison.practicalTip && (
            <p
              className="mt-4 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-2.5 text-sm text-[var(--color-ink)]"
              data-testid="garage-practical-tip"
            >
              {garageComparison.practicalTip}
            </p>
          )}

          <p className="mt-3 text-xs text-[var(--color-muted)]">
            Simula ângulo de ataque, rompimento ventral (“raspar a barriga”) e
            saída em rampas de subsolo e valetas de rua. Estimativa geométrica —
            passe sempre devagar e, se o veredito for amarelo, na diagonal.
          </p>
        </div>
      )}
    </section>
  )
}
