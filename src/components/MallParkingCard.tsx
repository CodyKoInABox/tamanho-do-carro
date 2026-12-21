import { useMemo, useState } from 'react'
import {
  DEFAULT_MALL_AISLE_MM,
  DEFAULT_MALL_DEPTH_MM,
  DEFAULT_MALL_WIDTH_MM,
  DOOR_COMFORT_LABELS,
  MALL_AISLE_MAX_MM,
  MALL_AISLE_MIN_MM,
  MALL_DEPTH_MAX_MM,
  MALL_DEPTH_MIN_MM,
  MALL_DIM_STEP_MM,
  MALL_PARKING_PRESETS,
  MALL_PARKING_STATUS_LABELS,
  MALL_WIDTH_MAX_MM,
  MALL_WIDTH_MIN_MM,
  carSpecFromModel,
  clampMallAisleMm,
  clampMallDepthMm,
  clampMallWidthMm,
  compareMallParking,
  matchMallParkingPreset,
  type DoorComfortRating,
  type MallParkingPresetId,
  type MallParkingResult,
  type MallParkingStatus,
} from '../lib/mallParking'
import type { CarModel } from '../types/car'
import { CAR1_COLOR, CAR2_COLOR } from './ComparisonCanvas'

export interface MallParkingCardProps {
  car1: CarModel
  car2: CarModel
  className?: string
}

const STATUS_STYLES: Record<MallParkingStatus, string> = {
  folgada:
    'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 ring-1 ring-emerald-500/30',
  justa:
    'bg-amber-500/15 text-amber-800 dark:text-amber-200 ring-1 ring-amber-500/30',
  apertada:
    'bg-orange-500/15 text-orange-800 dark:text-orange-200 ring-1 ring-orange-500/30',
  'nao-cabe':
    'bg-red-500/15 text-red-700 dark:text-red-300 ring-1 ring-red-500/30',
}

const DOOR_STYLES: Record<DoorComfortRating, string> = {
  folgada:
    'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 ring-1 ring-emerald-500/30',
  justa:
    'bg-sky-500/15 text-sky-800 dark:text-sky-200 ring-1 ring-sky-500/30',
  apertada:
    'bg-amber-500/15 text-amber-800 dark:text-amber-200 ring-1 ring-amber-500/30',
  'nao-cabe':
    'bg-red-500/15 text-red-700 dark:text-red-300 ring-1 ring-red-500/30',
}

function formatMetersFromMm(mm: number, digits = 2): string {
  return (mm / 1000).toLocaleString('pt-BR', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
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
  label,
  testId,
}: {
  status: MallParkingStatus
  label: string
  testId: string
}) {
  return (
    <span
      className={`inline-flex max-w-full items-center rounded-full px-2.5 py-1 text-xs font-semibold ${STATUS_STYLES[status]}`}
      data-testid={testId}
    >
      {label}
    </span>
  )
}

function DoorBadge({
  rating,
  testId,
}: {
  rating: DoorComfortRating
  testId: string
}) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${DOOR_STYLES[rating]}`}
      data-testid={testId}
    >
      {DOOR_COMFORT_LABELS[rating]}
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
  result: MallParkingResult
}) {
  return (
    <article
      className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-3.5 sm:p-4"
      data-testid={`mall-parking-card-${slot}`}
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
        <StatusBadge
          status={result.status}
          label={result.statusLabel}
          testId={`mall-status-${slot}`}
        />
      </div>

      <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-[var(--color-muted)]">Folga lateral (por lado)</dt>
          <dd
            className="tabular-nums font-medium text-[var(--color-ink)]"
            data-testid={`mall-side-clearance-${slot}`}
          >
            {formatClearanceCm(result.sideClearanceMm)}
          </dd>
        </div>
        <div>
          <dt className="text-[var(--color-muted)]">Abrir a porta</dt>
          <dd className="mt-0.5">
            <DoorBadge
              rating={result.doorComfort}
              testId={`mall-door-${slot}`}
            />
          </dd>
        </div>
        <div>
          <dt className="text-[var(--color-muted)]">Espelhos abertos</dt>
          <dd
            className="tabular-nums font-medium text-[var(--color-ink)]"
            data-testid={`mall-side-open-${slot}`}
          >
            {formatClearanceCm(result.sideClearanceOpenMm)}
          </dd>
        </div>
        <div>
          <dt className="text-[var(--color-muted)]">Espelhos rebatidos</dt>
          <dd
            className="tabular-nums font-medium text-[var(--color-ink)]"
            data-testid={`mall-side-folded-${slot}`}
          >
            {formatClearanceCm(result.sideClearanceFoldedMm)}
          </dd>
        </div>
        <div>
          <dt className="text-[var(--color-muted)]">Para-choque no corredor</dt>
          <dd
            className="tabular-nums font-medium text-[var(--color-ink)]"
            data-testid={`mall-overhang-${slot}`}
          >
            {result.overhangIntoAisleMm > 0
              ? `+${formatAbsCm(result.overhangIntoAisleMm)}`
              : 'Não sobra'}
          </dd>
        </div>
        <div>
          <dt className="text-[var(--color-muted)]">Manobra 90°</dt>
          <dd
            className="font-medium text-[var(--color-ink)]"
            data-testid={`mall-maneuver-${slot}`}
          >
            {result.maneuverLabel}
          </dd>
        </div>
      </dl>

      <p
        className="mt-3 text-xs text-[var(--color-muted)]"
        data-testid={`mall-verdict-${slot}`}
      >
        {result.verdict}
      </p>
    </article>
  )
}

function NeighborBay({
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
        fill="color-mix(in oklab, var(--color-muted) 10%, transparent)"
        stroke="color-mix(in oklab, var(--color-muted) 45%, transparent)"
        strokeWidth={1}
        strokeDasharray="4 3"
        rx={3}
      />
      <rect
        x={x + width * 0.18}
        y={y + height * 0.12}
        width={width * 0.64}
        height={height * 0.76}
        rx={Math.min(5, width * 0.12)}
        fill="color-mix(in oklab, var(--color-muted) 32%, transparent)"
        stroke="color-mix(in oklab, var(--color-muted) 55%, transparent)"
        strokeWidth={1}
      />
      <text
        x={x + width / 2}
        y={y + height / 2 + 3}
        textAnchor="middle"
        fill="var(--color-muted)"
        fontSize={8}
        fontFamily="var(--font-body)"
      >
        {label}
      </text>
    </g>
  )
}

function Pillar({
  x,
  y,
  size,
  testId,
}: {
  x: number
  y: number
  size: number
  testId: string
}) {
  return (
    <g data-testid={testId}>
      <rect
        x={x}
        y={y}
        width={size}
        height={size}
        rx={2}
        fill="color-mix(in oklab, var(--color-ink) 55%, transparent)"
        stroke="color-mix(in oklab, var(--color-ink) 75%, transparent)"
        strokeWidth={1}
      />
      <line
        x1={x + 3}
        y1={y + 3}
        x2={x + size - 3}
        y2={y + size - 3}
        stroke="color-mix(in oklab, var(--color-bg) 55%, transparent)"
        strokeWidth={1}
      />
      <line
        x1={x + size - 3}
        y1={y + 3}
        x2={x + 3}
        y2={y + size - 3}
        stroke="color-mix(in oklab, var(--color-bg) 55%, transparent)"
        strokeWidth={1}
      />
    </g>
  )
}

function MallBayDiagram({
  widthMm,
  depthMm,
  aisleWidthMm,
  car1,
  car2,
  result1,
  result2,
}: {
  widthMm: number
  depthMm: number
  aisleWidthMm: number
  car1: CarModel
  car2: CarModel
  result1: MallParkingResult
  result2: MallParkingResult
}) {
  const viewW = 560
  const viewH = 340
  const padX = 16
  const padTop = 28
  const padBottom = 18
  const pillarSize = 16
  const neighborW = 42
  const gapPillar = 8

  const aisleLabelH = 16
  const usableH = viewH - padTop - padBottom - aisleLabelH
  const maxDepthShow = Math.max(depthMm, aisleWidthMm * 0.55, 5500)
  const bayBlockH = usableH * 0.58
  const aisleBlockH = usableH - bayBlockH
  const depthScale = bayBlockH / maxDepthShow
  const aisleScale = aisleBlockH / Math.max(aisleWidthMm, 4500)

  const bayDepthPx = depthMm * depthScale
  const aisleH = aisleWidthMm * aisleScale

  const centerBayW = Math.min(
    150,
    viewW - padX * 2 - neighborW * 2 - pillarSize * 2 - gapPillar * 4 - 24,
  )
  const scaleW = centerBayW / Math.max(widthMm, 2000)
  const bayW = widthMm * scaleW

  const totalBayRowW =
    neighborW * 2 + pillarSize * 2 + gapPillar * 4 + bayW + 8
  const bayRowX = (viewW - totalBayRowW) / 2

  const leftNeighborX = bayRowX
  const leftPillarX = leftNeighborX + neighborW + gapPillar
  const bayX = leftPillarX + pillarSize + gapPillar
  const rightPillarX = bayX + bayW + gapPillar
  const rightNeighborX = rightPillarX + pillarSize + gapPillar

  const bayY = padTop + 8
  const aisleY = bayY + bayDepthPx + 6
  const pillarY = bayY + bayDepthPx * 0.35

  const lanes = [
    {
      id: 'a' as const,
      car: car1,
      result: result1,
      color: CAR1_COLOR,
      label: 'A',
      offsetX: -bayW * 0.08,
    },
    {
      id: 'b' as const,
      car: car2,
      result: result2,
      color: CAR2_COLOR,
      label: 'B',
      offsetX: bayW * 0.08,
    },
  ]

  return (
    <svg
      viewBox={`0 0 ${viewW} ${viewH}`}
      role="img"
      aria-label="Vista em planta da vaga 90° com pilares, corredor e Carro A e Carro B"
      data-testid="mall-parking-diagram"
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

      <text
        x={viewW / 2}
        y={padTop - 6}
        textAnchor="middle"
        fill="var(--color-muted)"
        fontSize={11}
        fontFamily="var(--font-body)"
      >
        Vaga {formatMetersFromMm(widthMm)} × {formatMetersFromMm(depthMm)} m ·
        corredor {formatMetersFromMm(aisleWidthMm, 1)} m
      </text>

      {/* Neighbor bays */}
      <NeighborBay
        x={leftNeighborX}
        y={bayY}
        width={neighborW}
        height={bayDepthPx}
        label="Viz."
      />
      <NeighborBay
        x={rightNeighborX}
        y={bayY}
        width={neighborW}
        height={bayDepthPx}
        label="Viz."
      />

      <Pillar
        x={leftPillarX}
        y={pillarY}
        size={pillarSize}
        testId="mall-pillar-left"
      />
      <Pillar
        x={rightPillarX}
        y={pillarY}
        size={pillarSize}
        testId="mall-pillar-right"
      />

      {/* Center bay outline */}
      <rect
        x={bayX}
        y={bayY}
        width={bayW}
        height={bayDepthPx}
        fill="color-mix(in oklab, var(--color-accent) 8%, transparent)"
        stroke="var(--color-accent)"
        strokeWidth={1.75}
        strokeDasharray="5 3"
        rx={4}
        data-testid="mall-bay-outline"
      />

      {/* Aisle / corridor band */}
      <rect
        x={padX}
        y={aisleY}
        width={viewW - padX * 2}
        height={aisleH}
        fill="color-mix(in oklab, var(--color-muted) 10%, transparent)"
        stroke="var(--color-border)"
        strokeWidth={1}
        rx={4}
        data-testid="mall-aisle-band"
      />
      <text
        x={viewW / 2}
        y={aisleY + aisleH / 2 + 4}
        textAnchor="middle"
        fill="var(--color-muted)"
        fontSize={11}
        fontWeight={600}
        fontFamily="var(--font-display)"
      >
        Corredor {formatMetersFromMm(aisleWidthMm, 1)} m
      </text>

      {lanes.map(({ id, car, result, color, label, offsetX }) => {
        const carW = Math.max(result.effectiveWidthMm, 1) * scaleW
        const carBodyLen = Math.max(result.carLengthMm, 1) * depthScale
        const overflowW = Math.max(0, carW - bayW)
        const insideLen = Math.min(carBodyLen, bayDepthPx)
        const overhangPx = Math.max(0, carBodyLen - bayDepthPx)
        const carX = bayX + (bayW - carW) / 2 + offsetX
        const carY = bayY + Math.max(0, bayDepthPx - insideLen)

        const sideClear = result.sideClearanceMm
        const sidePx = Math.max(0, sideClear) * scaleW

        return (
          <g key={id} data-testid={`mall-diagram-car-${id}`}>
            {/* Side clearance guides */}
            {sideClear > 0 && (
              <>
                <line
                  x1={bayX}
                  y1={carY + insideLen * 0.45}
                  x2={carX}
                  y2={carY + insideLen * 0.45}
                  stroke={color}
                  strokeWidth={1.2}
                  strokeDasharray="3 3"
                  opacity={0.75}
                />
                <line
                  x1={carX + carW}
                  y1={carY + insideLen * 0.45}
                  x2={bayX + bayW}
                  y2={carY + insideLen * 0.45}
                  stroke={color}
                  strokeWidth={1.2}
                  strokeDasharray="3 3"
                  opacity={0.75}
                />
                <text
                  x={bayX + Math.max(sidePx / 2, 6)}
                  y={carY + insideLen * 0.45 - 4}
                  textAnchor="middle"
                  fill={color}
                  fontSize={9}
                  fontWeight={600}
                  fontFamily="var(--font-body)"
                  data-testid={`mall-diagram-clearance-${id}-left`}
                >
                  {formatClearanceCm(sideClear)}
                </text>
                <text
                  x={bayX + bayW - Math.max(sidePx / 2, 6)}
                  y={carY + insideLen * 0.45 - 4}
                  textAnchor="middle"
                  fill={color}
                  fontSize={9}
                  fontWeight={600}
                  fontFamily="var(--font-body)"
                  data-testid={`mall-diagram-clearance-${id}-right`}
                >
                  {formatClearanceCm(sideClear)}
                </text>
              </>
            )}

            {/* Car body inside bay */}
            <rect
              x={carX - overflowW / 2}
              y={carY}
              width={carW}
              height={insideLen}
              fill={color}
              fillOpacity={0.72}
              stroke={color}
              strokeWidth={1.5}
              rx={Math.min(6, carW * 0.18)}
            />

            {/* Bumper overhang into aisle */}
            {overhangPx > 0 && (
              <g data-testid={`mall-diagram-overhang-${id}`}>
                <rect
                  x={carX - overflowW / 2}
                  y={bayY + bayDepthPx}
                  width={carW}
                  height={Math.min(overhangPx, aisleH * 0.85)}
                  fill={color}
                  fillOpacity={0.35}
                  stroke="#ef4444"
                  strokeWidth={1.5}
                  strokeDasharray="4 3"
                  rx={3}
                />
                <text
                  x={carX + carW / 2}
                  y={bayY + bayDepthPx + Math.min(overhangPx, aisleH * 0.85) / 2 + 3}
                  textAnchor="middle"
                  fill="#ef4444"
                  fontSize={9}
                  fontWeight={700}
                  fontFamily="var(--font-body)"
                >
                  +{formatAbsCm(result.overhangIntoAisleMm)}
                </text>
              </g>
            )}

            <text
              x={carX + carW / 2}
              y={carY + insideLen / 2 + 3.5}
              textAnchor="middle"
              fill="#fff"
              fontSize={10}
              fontWeight={600}
              fontFamily="var(--font-display)"
            >
              {label} · {car.model}
            </text>
          </g>
        )
      })}
    </svg>
  )
}

/**
 * Interactive Brazilian 90° shopping-mall / condo parking comparison
 * (“Vaga de Shopping & Pilares”) for the Garagem tab.
 */
export function MallParkingCard({
  car1,
  car2,
  className,
}: MallParkingCardProps) {
  const [presetId, setPresetId] = useState<MallParkingPresetId | 'custom'>(
    'padrao-abnt',
  )
  const [widthMm, setWidthMm] = useState(DEFAULT_MALL_WIDTH_MM)
  const [depthMm, setDepthMm] = useState(DEFAULT_MALL_DEPTH_MM)
  const [aisleWidthMm, setAisleWidthMm] = useState(DEFAULT_MALL_AISLE_MM)
  const [mirrorsFolded, setMirrorsFolded] = useState(false)

  const spec1 = useMemo(() => carSpecFromModel(car1), [car1])
  const spec2 = useMemo(() => carSpecFromModel(car2), [car2])

  const spot = useMemo(
    () => ({ widthMm, depthMm, aisleWidthMm }),
    [widthMm, depthMm, aisleWidthMm],
  )

  const comparison = useMemo(
    () => compareMallParking(spec1, spec2, spot, mirrorsFolded),
    [spec1, spec2, spot, mirrorsFolded],
  )

  function syncPresetFromSpot(
    nextWidth: number,
    nextDepth: number,
    nextAisle: number,
  ) {
    setPresetId(
      matchMallParkingPreset({
        widthMm: nextWidth,
        depthMm: nextDepth,
        aisleWidthMm: nextAisle,
      }),
    )
  }

  function applyPreset(id: MallParkingPresetId) {
    const preset = MALL_PARKING_PRESETS.find((p) => p.id === id)!
    setPresetId(id)
    setWidthMm(preset.widthMm)
    setDepthMm(preset.depthMm)
    setAisleWidthMm(preset.aisleWidthMm)
  }

  function onWidthChange(raw: number) {
    const next = clampMallWidthMm(raw)
    setWidthMm(next)
    syncPresetFromSpot(next, depthMm, aisleWidthMm)
  }

  function onDepthChange(raw: number) {
    const next = clampMallDepthMm(raw)
    setDepthMm(next)
    syncPresetFromSpot(widthMm, next, aisleWidthMm)
  }

  function onAisleChange(raw: number) {
    const next = clampMallAisleMm(raw)
    setAisleWidthMm(next)
    syncPresetFromSpot(widthMm, depthMm, next)
  }

  const verdictText = (() => {
    if (comparison.advantage === 'tie') {
      return 'Empate — mesma folga e manobra na vaga 90°.'
    }
    const winner = comparison.advantage === 'a' ? 'Carro A' : 'Carro B'
    const delta = formatAbsCm(comparison.sideClearanceDeltaMm)
    const status =
      comparison.advantage === 'a'
        ? MALL_PARKING_STATUS_LABELS[comparison.a.status]
        : MALL_PARKING_STATUS_LABELS[comparison.b.status]
    return `${winner} se sai melhor (${status.toLowerCase()}) — ${delta} a mais de folga lateral.`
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
      data-testid="mall-parking-card"
      aria-labelledby="mall-parking-title"
    >
      <div>
        <h2
          id="mall-parking-title"
          className="font-display text-xl font-bold tracking-tight text-[var(--color-ink)] sm:text-2xl"
        >
          Vaga de Shopping & Pilares (Manobra 90°)
        </h2>
        <p className="mt-1 max-w-2xl text-sm text-[var(--color-muted)]">
          Compare Carro A e Carro B na mesma vaga perpendicular de shopping ou
          condomínio — folga entre pilares, sobra do para-choque no corredor e
          se entra de primeira ou precisa de ré.
        </p>
      </div>

      <div
        className="mt-4 flex flex-wrap gap-2"
        role="group"
        aria-label="Presets de vaga de shopping"
        data-testid="mall-preset-pills"
      >
        {MALL_PARKING_PRESETS.map((preset) => {
          const active = presetId === preset.id
          return (
            <button
              key={preset.id}
              type="button"
              aria-pressed={active}
              data-testid={`mall-preset-${preset.id}`}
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

      <div className="mt-4 grid gap-4 sm:grid-cols-3">
        <label className="flex min-w-0 flex-col gap-1.5 text-sm">
          <span className="flex items-center justify-between gap-2 font-medium text-[var(--color-muted)]">
            Largura da vaga
            <span
              className="tabular-nums text-[var(--color-ink)]"
              data-testid="mall-width-value"
            >
              {formatMetersFromMm(widthMm)} m
            </span>
          </span>
          <input
            type="range"
            min={MALL_WIDTH_MIN_MM}
            max={MALL_WIDTH_MAX_MM}
            step={MALL_DIM_STEP_MM}
            value={widthMm}
            data-testid="mall-width-slider"
            aria-valuemin={MALL_WIDTH_MIN_MM}
            aria-valuemax={MALL_WIDTH_MAX_MM}
            aria-valuenow={widthMm}
            aria-valuetext={`${formatMetersFromMm(widthMm)} metros`}
            aria-label="Largura da vaga em milímetros"
            onChange={(event) => onWidthChange(Number(event.target.value))}
            className="w-full accent-[var(--color-accent)]"
          />
          <span className="flex justify-between text-xs text-[var(--color-muted)]">
            <span>2,00 m</span>
            <span>2,80 m</span>
          </span>
        </label>

        <label className="flex min-w-0 flex-col gap-1.5 text-sm">
          <span className="flex items-center justify-between gap-2 font-medium text-[var(--color-muted)]">
            Profundidade
            <span
              className="tabular-nums text-[var(--color-ink)]"
              data-testid="mall-depth-value"
            >
              {formatMetersFromMm(depthMm)} m
            </span>
          </span>
          <input
            type="range"
            min={MALL_DEPTH_MIN_MM}
            max={MALL_DEPTH_MAX_MM}
            step={MALL_DIM_STEP_MM}
            value={depthMm}
            data-testid="mall-depth-slider"
            aria-valuemin={MALL_DEPTH_MIN_MM}
            aria-valuemax={MALL_DEPTH_MAX_MM}
            aria-valuenow={depthMm}
            aria-valuetext={`${formatMetersFromMm(depthMm)} metros`}
            aria-label="Profundidade da vaga em milímetros"
            onChange={(event) => onDepthChange(Number(event.target.value))}
            className="w-full accent-[var(--color-accent)]"
          />
          <span className="flex justify-between text-xs text-[var(--color-muted)]">
            <span>4,20 m</span>
            <span>5,50 m</span>
          </span>
        </label>

        <label className="flex min-w-0 flex-col gap-1.5 text-sm">
          <span className="flex items-center justify-between gap-2 font-medium text-[var(--color-muted)]">
            Largura do corredor
            <span
              className="tabular-nums text-[var(--color-ink)]"
              data-testid="mall-aisle-value"
            >
              {formatMetersFromMm(aisleWidthMm, 1)} m
            </span>
          </span>
          <input
            type="range"
            min={MALL_AISLE_MIN_MM}
            max={MALL_AISLE_MAX_MM}
            step={MALL_DIM_STEP_MM}
            value={aisleWidthMm}
            data-testid="mall-aisle-slider"
            aria-valuemin={MALL_AISLE_MIN_MM}
            aria-valuemax={MALL_AISLE_MAX_MM}
            aria-valuenow={aisleWidthMm}
            aria-valuetext={`${formatMetersFromMm(aisleWidthMm, 1)} metros`}
            aria-label="Largura do corredor em milímetros"
            onChange={(event) => onAisleChange(Number(event.target.value))}
            className="w-full accent-[var(--color-accent)]"
          />
          <span className="flex justify-between text-xs text-[var(--color-muted)]">
            <span>4,5 m</span>
            <span>7,0 m</span>
          </span>
        </label>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-3">
        <label
          className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-2.5 text-sm font-medium text-[var(--color-ink)]"
          data-testid="mall-mirrors-folded-toggle"
        >
          <input
            type="checkbox"
            checked={mirrorsFolded}
            data-testid="mall-mirrors-folded-checkbox"
            onChange={(event) => setMirrorsFolded(event.target.checked)}
            className="size-4 accent-[var(--color-accent)]"
          />
          Espelhos rebatidos
        </label>
      </div>

      <p
        className="mt-4 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3.5 py-2.5 text-sm font-medium text-[var(--color-ink)]"
        data-testid="mall-compare-verdict"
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
            Vista em planta (pilares + corredor 90°)
          </p>
          <MallBayDiagram
            widthMm={widthMm}
            depthMm={depthMm}
            aisleWidthMm={aisleWidthMm}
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
