import { useMemo, useState, type ReactNode } from 'react'
import {
  CEILING_MAX_MM,
  CEILING_MIN_MM,
  CEILING_PRESETS,
  DEFAULT_CEILING_MM,
  ROOF_ACCESSORIES,
  ROOF_CLEARANCE_STATUS_LABELS,
  carSpecFromModel,
  clampCeilingMm,
  evaluateRoofClearance,
  type CeilingPresetId,
  type RoofAccessoryId,
  type RoofClearanceResult,
  type RoofClearanceStatus,
} from '../lib/roofClearance'
import type { CarModel } from '../types/car'
import { CAR1_COLOR, CAR2_COLOR } from './ComparisonCanvas'

export interface RoofClearanceCardProps {
  car1: CarModel
  car2: CarModel
  className?: string
}

const STATUS_STYLES: Record<RoofClearanceStatus, string> = {
  comfortable:
    'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 ring-1 ring-emerald-500/30',
  tight:
    'bg-amber-500/15 text-amber-800 dark:text-amber-200 ring-1 ring-amber-500/30',
  danger:
    'bg-orange-500/15 text-orange-800 dark:text-orange-200 ring-1 ring-orange-500/30',
  hit: 'bg-red-500/15 text-red-700 dark:text-red-300 ring-1 ring-red-500/30',
}

function formatMetersFromMm(mm: number): string {
  return (mm / 1000).toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
}

function formatHeightM(mm: number): string {
  return `${formatMetersFromMm(mm)} m`
}

function StatusBadge({
  status,
  testId,
}: {
  status: RoofClearanceStatus
  testId: string
}) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${STATUS_STYLES[status]}`}
      data-testid={testId}
    >
      {ROOF_CLEARANCE_STATUS_LABELS[status]}
    </span>
  )
}

function RoofSummary({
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
  result: RoofClearanceResult
}) {
  return (
    <article
      className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-3.5 sm:p-4"
      data-testid={`roof-clearance-card-${slot}`}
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
        <StatusBadge status={result.status} testId={`roof-status-${slot}`} />
      </div>

      <p
        className="mt-3 font-display text-lg font-semibold tabular-nums text-[var(--color-ink)]"
        data-testid={`roof-verdict-${slot}`}
      >
        {result.verdictLabel}
      </p>
      <p
        className="mt-1 text-sm text-[var(--color-muted)]"
        data-testid={`roof-tip-${slot}`}
      >
        {result.tip}
      </p>

      <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-[var(--color-muted)]">Altura total</dt>
          <dd
            className="tabular-nums font-medium text-[var(--color-ink)]"
            data-testid={`roof-total-height-${slot}`}
          >
            {formatHeightM(result.totalHeightMm)}
          </dd>
        </div>
        <div>
          <dt className="text-[var(--color-muted)]">Folga no teto</dt>
          <dd
            className={`tabular-nums font-medium ${
              result.status === 'hit'
                ? 'text-red-600 dark:text-red-400'
                : 'text-[var(--color-ink)]'
            }`}
            data-testid={`roof-clearance-${slot}`}
          >
            {result.clearanceMm >= 0
              ? `+${formatMetersFromMm(result.clearanceMm)} m`
              : `−${formatMetersFromMm(Math.abs(result.clearanceMm))} m`}
          </dd>
        </div>
      </dl>
    </article>
  )
}

function HazardStripeBar({
  x,
  y,
  width,
  height,
}: {
  x: number
  y: number
  width: number
  height: number
}) {
  const stripeStep = 16
  const stripes: ReactNode[] = []
  for (let i = -height * 2; i < width + height * 2; i += stripeStep) {
    stripes.push(
      <polygon
        key={i}
        points={[
          `${x + i},${y}`,
          `${x + i + stripeStep * 0.45},${y}`,
          `${x + i + stripeStep * 0.45 - height},${y + height}`,
          `${x + i - height},${y + height}`,
        ].join(' ')}
        fill="#1a1a1a"
      />,
    )
  }

  const clipId = 'roof-hazard-clip'

  return (
    <g data-testid="roof-hazard-bar">
      <defs>
        <clipPath id={clipId}>
          <rect x={x} y={y} width={width} height={height} rx={2} />
        </clipPath>
      </defs>
      <rect
        x={x}
        y={y}
        width={width}
        height={height}
        fill="#f5c518"
        rx={2}
      />
      <g clipPath={`url(#${clipId})`}>{stripes}</g>
      <rect
        x={x}
        y={y}
        width={width}
        height={height}
        fill="none"
        stroke="var(--color-ink)"
        strokeOpacity={0.35}
        strokeWidth={1}
        rx={2}
      />
    </g>
  )
}

function RoofAccessorySilhouette({
  accessoryId,
  roofY,
  carX,
  carW,
  scale,
  color,
}: {
  accessoryId: RoofAccessoryId
  roofY: number
  carX: number
  carW: number
  scale: number
  color: string
}) {
  if (accessoryId === 'none') return null

  const mid = carX + carW / 2

  if (accessoryId === 'bars') {
    const barH = 120 * scale
    return (
      <g data-testid="roof-accessory-bars" opacity={0.9}>
        <rect
          x={carX + carW * 0.22}
          y={roofY - barH}
          width={carW * 0.12}
          height={barH}
          rx={1.5}
          fill={color}
        />
        <rect
          x={carX + carW * 0.66}
          y={roofY - barH}
          width={carW * 0.12}
          height={barH}
          rx={1.5}
          fill={color}
        />
      </g>
    )
  }

  if (accessoryId === 'box') {
    const boxH = 400 * scale
    const boxW = carW * 0.62
    return (
      <g data-testid="roof-accessory-box">
        <rect
          x={mid - boxW / 2}
          y={roofY - boxH}
          width={boxW}
          height={boxH}
          rx={6}
          fill={color}
          fillOpacity={0.85}
          stroke={color}
          strokeWidth={1.25}
        />
        <ellipse
          cx={mid}
          cy={roofY - boxH * 0.55}
          rx={boxW * 0.28}
          ry={boxH * 0.18}
          fill="var(--color-bg)"
          opacity={0.25}
        />
      </g>
    )
  }

  // bike
  const bikeH = 950 * scale
  const wheelR = Math.max(4, 18 * scale * 8)
  return (
    <g data-testid="roof-accessory-bike" opacity={0.92}>
      <line
        x1={mid - carW * 0.18}
        y1={roofY - bikeH * 0.15}
        x2={mid + carW * 0.2}
        y2={roofY - bikeH * 0.85}
        stroke={color}
        strokeWidth={2.5}
        strokeLinecap="round"
      />
      <circle
        cx={mid - carW * 0.16}
        cy={roofY - bikeH * 0.22}
        r={wheelR}
        fill="none"
        stroke={color}
        strokeWidth={2}
      />
      <circle
        cx={mid + carW * 0.18}
        cy={roofY - bikeH * 0.78}
        r={wheelR}
        fill="none"
        stroke={color}
        strokeWidth={2}
      />
      <line
        x1={mid - carW * 0.05}
        y1={roofY - bikeH * 0.4}
        x2={mid + carW * 0.05}
        y2={roofY - bikeH * 0.55}
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
      />
    </g>
  )
}

function FrontCarSilhouette({
  x,
  groundY,
  widthMm,
  heightMm,
  scale,
  color,
  label,
  accessoryId,
  hits,
}: {
  x: number
  groundY: number
  widthMm: number
  heightMm: number
  scale: number
  color: string
  label: string
  accessoryId: RoofAccessoryId
  hits: boolean
}) {
  const carW = widthMm * scale
  const carH = heightMm * scale
  const carY = groundY - carH
  const bodyH = carH * 0.55
  const cabinH = carH * 0.45
  const wheelR = Math.max(5, Math.min(14, carW * 0.12))

  return (
    <g>
      {/* Body */}
      <path
        d={[
          `M ${x + carW * 0.06} ${groundY - wheelR * 0.3}`,
          `L ${x + carW * 0.08} ${carY + cabinH}`,
          `L ${x + carW * 0.22} ${carY + cabinH * 0.15}`,
          `L ${x + carW * 0.78} ${carY + cabinH * 0.15}`,
          `L ${x + carW * 0.92} ${carY + cabinH}`,
          `L ${x + carW * 0.94} ${groundY - wheelR * 0.3}`,
          `Z`,
        ].join(' ')}
        fill={color}
        fillOpacity={hits ? 0.45 : 0.72}
        stroke={hits ? '#dc2626' : color}
        strokeWidth={hits ? 2.25 : 1.5}
      />
      {/* Cabin glass hint */}
      <path
        d={[
          `M ${x + carW * 0.28} ${carY + cabinH * 0.28}`,
          `L ${x + carW * 0.72} ${carY + cabinH * 0.28}`,
          `L ${x + carW * 0.78} ${carY + cabinH * 0.95}`,
          `L ${x + carW * 0.22} ${carY + cabinH * 0.95}`,
          `Z`,
        ].join(' ')}
        fill="var(--color-bg)"
        opacity={0.35}
      />
      {/* Wheels */}
      <circle
        cx={x + carW * 0.28}
        cy={groundY - wheelR}
        r={wheelR}
        fill="var(--color-bg)"
        stroke={color}
        strokeWidth={2}
      />
      <circle
        cx={x + carW * 0.72}
        cy={groundY - wheelR}
        r={wheelR}
        fill="var(--color-bg)"
        stroke={color}
        strokeWidth={2}
      />
      <RoofAccessorySilhouette
        accessoryId={accessoryId}
        roofY={carY + cabinH * 0.12}
        carX={x}
        carW={carW}
        scale={scale}
        color={color}
      />
      <text
        x={x + carW / 2}
        y={carY + bodyH * 0.55 + cabinH * 0.35}
        textAnchor="middle"
        fill="#fff"
        fontSize={11}
        fontWeight={600}
        fontFamily="var(--font-display)"
      >
        {label}
      </text>
    </g>
  )
}

function RoofPortalDiagram({
  ceilingMm,
  car1,
  car2,
  result1,
  result2,
  accessoryId,
}: {
  ceilingMm: number
  car1: CarModel
  car2: CarModel
  result1: RoofClearanceResult
  result2: RoofClearanceResult
  accessoryId: RoofAccessoryId
}) {
  const viewW = 520
  const viewH = 300
  const padX = 40
  const padY = 28
  const groundY = viewH - padY
  const barrierH = 18
  const maxVisualHeight = Math.max(
    ceilingMm,
    result1.totalHeightMm,
    result2.totalHeightMm,
  )
  const usableH = groundY - padY - barrierH - 8
  const scale = usableH / maxVisualHeight

  const ceilingY = groundY - ceilingMm * scale
  const portalLeft = padX
  const portalRight = viewW - padX
  const portalW = portalRight - portalLeft

  const carGap = 28
  const width1 =
    car1.dimensions.widthWithMirrorsMm ?? car1.dimensions.widthMm
  const width2 =
    car2.dimensions.widthWithMirrorsMm ?? car2.dimensions.widthMm
  const carScale = Math.min(
    scale,
    ((portalW - carGap) * 0.42) / Math.max(width1, width2),
  )

  const car1W = width1 * carScale
  const car2W = width2 * carScale
  const pairW = car1W + carGap + car2W
  const car1X = (viewW - pairW) / 2
  const car2X = car1X + car1W + carGap

  const maxLabel = `MÁX ${formatMetersFromMm(ceilingMm)} m`
  const anyHit = result1.status === 'hit' || result2.status === 'hit'

  return (
    <svg
      viewBox={`0 0 ${viewW} ${viewH}`}
      role="img"
      aria-label="Vista frontal do portal de altura com Carro A e Carro B em escala"
      data-testid="roof-portal-diagram"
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

      {/* Concrete header above the barrier */}
      <rect
        x={portalLeft - 10}
        y={padY - 6}
        width={portalW + 20}
        height={Math.max(8, ceilingY - padY + 4)}
        fill="color-mix(in oklab, var(--color-muted) 18%, transparent)"
      />

      <HazardStripeBar
        x={portalLeft - 10}
        y={ceilingY - barrierH / 2}
        width={portalW + 20}
        height={barrierH}
      />

      <text
        x={viewW / 2}
        y={ceilingY - barrierH / 2 + 13}
        textAnchor="middle"
        fill="#111"
        fontSize={11}
        fontWeight={800}
        fontFamily="var(--font-display)"
        letterSpacing={0.6}
        data-testid="roof-max-label"
      >
        {maxLabel}
      </text>

      {/* Side pillars */}
      <rect
        x={portalLeft - 16}
        y={ceilingY}
        width={14}
        height={groundY - ceilingY}
        fill="color-mix(in oklab, var(--color-muted) 35%, transparent)"
        rx={2}
      />
      <rect
        x={portalRight + 2}
        y={ceilingY}
        width={14}
        height={groundY - ceilingY}
        fill="color-mix(in oklab, var(--color-muted) 35%, transparent)"
        rx={2}
      />

      {/* Ground */}
      <line
        x1={padX - 12}
        y1={groundY}
        x2={viewW - padX + 12}
        y2={groundY}
        stroke="var(--color-border)"
        strokeWidth={2}
      />

      {/* Collision wash when either car hits */}
      {anyHit && (
        <rect
          x={portalLeft}
          y={ceilingY}
          width={portalW}
          height={Math.max(0, groundY - ceilingY)}
          fill="#dc2626"
          opacity={0.06}
          data-testid="roof-collision-wash"
        />
      )}

      <g data-testid="roof-diagram-car-a">
        <FrontCarSilhouette
          x={car1X}
          groundY={groundY}
          widthMm={width1}
          heightMm={result1.carHeightMm}
          scale={carScale}
          color={CAR1_COLOR}
          label="A"
          accessoryId={accessoryId}
          hits={result1.status === 'hit'}
        />
      </g>
      <g data-testid="roof-diagram-car-b">
        <FrontCarSilhouette
          x={car2X}
          groundY={groundY}
          widthMm={width2}
          heightMm={result2.carHeightMm}
          scale={carScale}
          color={CAR2_COLOR}
          label="B"
          accessoryId={accessoryId}
          hits={result2.status === 'hit'}
        />
      </g>

      {/* Height callout for the taller total */}
      {(() => {
        const taller =
          result1.totalHeightMm >= result2.totalHeightMm ? result1 : result2
        const tallerX =
          result1.totalHeightMm >= result2.totalHeightMm
            ? car1X + car1W + 8
            : car2X + car2W + 8
        const topY = groundY - taller.totalHeightMm * carScale
        const clearanceColor =
          taller.status === 'hit'
            ? '#dc2626'
            : taller.status === 'danger'
              ? '#ea580c'
              : taller.status === 'tight'
                ? '#d97706'
                : '#059669'

        return (
          <g data-testid="roof-dimension-callouts">
            <line
              x1={tallerX}
              y1={groundY}
              x2={tallerX}
              y2={topY}
              stroke={clearanceColor}
              strokeWidth={1.5}
              strokeDasharray="3 3"
            />
            <text
              x={tallerX + 6}
              y={(groundY + topY) / 2}
              fill="var(--color-ink)"
              fontSize={10}
              fontFamily="var(--font-body)"
            >
              {formatHeightM(taller.totalHeightMm)}
            </text>
            {taller.clearanceMm >= 0 ? (
              <>
                <line
                  x1={tallerX + 2}
                  y1={topY}
                  x2={tallerX + 2}
                  y2={ceilingY}
                  stroke={clearanceColor}
                  strokeWidth={2}
                />
                <text
                  x={tallerX + 8}
                  y={(topY + ceilingY) / 2 + 3}
                  fill={clearanceColor}
                  fontSize={10}
                  fontWeight={600}
                  fontFamily="var(--font-body)"
                >
                  folga {formatHeightM(taller.clearanceMm)}
                </text>
              </>
            ) : (
              <text
                x={Math.min(tallerX + 8, viewW - padX - 70)}
                y={ceilingY - barrierH - 6}
                fill="#dc2626"
                fontSize={10}
                fontWeight={700}
                fontFamily="var(--font-body)"
                data-testid="roof-collision-label"
              >
                colisão {formatHeightM(Math.abs(taller.clearanceMm))}
              </text>
            )}
          </g>
        )
      })()}
    </svg>
  )
}

/**
 * Underground garage / shopping-mall height limit + roof-box checker for Garagem.
 */
export function RoofClearanceCard({
  car1,
  car2,
  className,
}: RoofClearanceCardProps) {
  const [presetId, setPresetId] = useState<CeilingPresetId | 'custom'>(
    'shopping-padrao',
  )
  const [ceilingMm, setCeilingMm] = useState(DEFAULT_CEILING_MM)
  const [accessoryId, setAccessoryId] = useState<RoofAccessoryId>('none')

  const spec1 = useMemo(() => carSpecFromModel(car1), [car1])
  const spec2 = useMemo(() => carSpecFromModel(car2), [car2])

  const result1 = useMemo(
    () => evaluateRoofClearance(spec1, ceilingMm, accessoryId),
    [spec1, ceilingMm, accessoryId],
  )
  const result2 = useMemo(
    () => evaluateRoofClearance(spec2, ceilingMm, accessoryId),
    [spec2, ceilingMm, accessoryId],
  )

  function applyPreset(id: CeilingPresetId) {
    const preset = CEILING_PRESETS.find((p) => p.id === id)!
    setPresetId(id)
    setCeilingMm(preset.heightMm)
  }

  function onSliderChange(raw: number) {
    const next = clampCeilingMm(raw)
    setCeilingMm(next)
    const match = CEILING_PRESETS.find((p) => p.heightMm === next)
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
      data-testid="roof-clearance-card"
      aria-labelledby="roof-clearance-title"
    >
      <div>
        <h2
          id="roof-clearance-title"
          className="font-display text-xl font-bold tracking-tight text-[var(--color-ink)] sm:text-2xl"
        >
          Passa no teto do shopping / prédio?
        </h2>
        <p className="mt-1 max-w-2xl text-sm text-[var(--color-muted)]">
          Simule o limite de altura de subsolo, shopping e condomínio — com rack,
          maleiro ou bike no teto — e veja a folga real de cada carro.
        </p>
      </div>

      <div
        className="mt-5 flex flex-wrap gap-2"
        role="group"
        aria-label="Presets de altura do teto"
        data-testid="roof-ceiling-presets"
      >
        {CEILING_PRESETS.map((preset) => {
          const active = presetId === preset.id
          return (
            <button
              key={preset.id}
              type="button"
              aria-pressed={active}
              title={preset.label}
              data-testid={`roof-ceiling-${preset.id}`}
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

      <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <label className="flex min-w-0 flex-1 flex-col gap-1.5 text-sm">
          <span className="flex items-center justify-between gap-2 font-medium text-[var(--color-muted)]">
            Limite de altura
            <span
              className="tabular-nums text-[var(--color-ink)]"
              data-testid="roof-ceiling-value"
            >
              {formatHeightM(ceilingMm)}
            </span>
          </span>
          <input
            type="range"
            min={CEILING_MIN_MM}
            max={CEILING_MAX_MM}
            step={10}
            value={ceilingMm}
            data-testid="roof-ceiling-slider"
            aria-valuemin={CEILING_MIN_MM}
            aria-valuemax={CEILING_MAX_MM}
            aria-valuenow={ceilingMm}
            aria-label="Limite de altura do teto em milímetros"
            onChange={(event) => onSliderChange(Number(event.target.value))}
            className="w-full accent-[var(--color-accent)]"
          />
          <span className="flex justify-between text-xs text-[var(--color-muted)]">
            <span>1,60 m</span>
            <span>2,60 m</span>
          </span>
        </label>
      </div>

      <div
        className="mt-4 flex flex-wrap gap-2"
        role="group"
        aria-label="Acessório de teto"
        data-testid="roof-accessory-presets"
      >
        {ROOF_ACCESSORIES.map((accessory) => {
          const active = accessoryId === accessory.id
          return (
            <button
              key={accessory.id}
              type="button"
              aria-pressed={active}
              title={accessory.label}
              data-testid={`roof-accessory-${accessory.id}`}
              onClick={() => setAccessoryId(accessory.id)}
              className={
                active
                  ? 'rounded-full bg-[var(--color-accent)] px-3.5 py-1.5 text-sm font-semibold text-[var(--color-on-accent)]'
                  : 'rounded-full border border-[var(--color-border)] bg-[var(--color-bg)] px-3.5 py-1.5 text-sm font-medium text-[var(--color-muted)] transition hover:border-[var(--color-accent)] hover:text-[var(--color-ink)]'
              }
            >
              {accessory.chipLabel}
            </button>
          )
        })}
      </div>

      <div className="mt-5 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <div className="grid gap-3">
          <RoofSummary
            label="Carro A"
            slot="a"
            car={car1}
            color={CAR1_COLOR}
            result={result1}
          />
          <RoofSummary
            label="Carro B"
            slot="b"
            car={car2}
            color={CAR2_COLOR}
            result={result2}
          />
        </div>

        <div className="flex flex-col gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-3 sm:p-4">
          <p className="text-sm font-medium text-[var(--color-muted)]">
            Vista do portal (escala real)
          </p>
          <RoofPortalDiagram
            ceilingMm={ceilingMm}
            car1={car1}
            car2={car2}
            result1={result1}
            result2={result2}
            accessoryId={accessoryId}
          />
        </div>
      </div>
    </section>
  )
}
