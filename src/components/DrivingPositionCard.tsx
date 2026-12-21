import { ChevronDown, Eye } from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  DEFAULT_DRIVER_HEIGHT_CM,
  DRIVER_HEIGHT_CM_MAX,
  DRIVER_HEIGHT_CM_MIN,
  carSpecFromModel,
  compareDrivingPosition,
  formatBlindZoneM,
  type DrivingPositionComparison,
  type EntryEase,
} from '../lib/drivingPosition'
import type { CarModel } from '../types/car'
import { CAR1_COLOR, CAR2_COLOR } from './ComparisonCanvas'

export interface DrivingPositionCardProps {
  car1: CarModel
  car2: CarModel
  /** Start expanded (default true). */
  defaultOpen?: boolean
  className?: string
}

const ENTRY_STYLES: Record<EntryEase, string> = {
  'Entrada na altura do quadril (confortável)':
    'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 ring-1 ring-emerald-500/30',
  'Entrada mais baixa (esportiva/sedã)':
    'bg-sky-500/15 text-sky-800 dark:text-sky-200 ring-1 ring-sky-500/30',
  'Entrada alta (degrau/picape)':
    'bg-amber-500/15 text-amber-800 dark:text-amber-200 ring-1 ring-amber-500/30',
}

function formatHeightMFromCm(cm: number): string {
  return `${(cm / 100).toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} m`
}

function formatHeightCmFromMm(mm: number): string {
  const cm = Math.round(mm / 10)
  return `${cm.toLocaleString('pt-BR')} cm`
}

function formatSignedCm(cm: number): string {
  const abs = Math.abs(cm).toLocaleString('pt-BR')
  if (cm > 0) return `+${abs} cm`
  if (cm < 0) return `−${abs} cm`
  return '0 cm'
}

function EntryBadge({
  entryEase,
  testId,
}: {
  entryEase: EntryEase
  testId: string
}) {
  return (
    <span
      className={`inline-flex max-w-full items-center rounded-full px-2.5 py-1 text-xs font-semibold ${ENTRY_STYLES[entryEase]}`}
      data-testid={testId}
    >
      {entryEase}
    </span>
  )
}

function SideSummary({
  label,
  slot,
  brand,
  model,
  color,
  eyeHeightMm,
  hipPointMm,
  hoodHeightMm,
  frontBlindZoneM,
  entryEase,
}: {
  label: string
  slot: 'a' | 'b'
  brand: string
  model: string
  color: string
  eyeHeightMm: number
  hipPointMm: number
  hoodHeightMm: number
  frontBlindZoneM: number
  entryEase: EntryEase
}) {
  return (
    <article
      className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-3.5 sm:p-4"
      data-testid={`driving-position-card-${slot}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-xs font-medium tracking-wide text-[var(--color-muted)] uppercase">
            {label}
          </p>
          <p className="mt-0.5 font-display text-base font-semibold text-[var(--color-ink)]">
            <span
              className="mr-2 inline-block size-2.5 rounded-full align-middle"
              style={{ backgroundColor: color }}
              aria-hidden="true"
            />
            {brand} {model}
          </p>
        </div>
        <EntryBadge
          entryEase={entryEase}
          testId={`driving-entry-${slot}`}
        />
      </div>

      <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-[var(--color-muted)]">Altura dos olhos</dt>
          <dd
            className="tabular-nums font-semibold text-[var(--color-ink)]"
            data-testid={`driving-eye-${slot}`}
          >
            {formatHeightCmFromMm(eyeHeightMm)}
          </dd>
        </div>
        <div>
          <dt className="text-[var(--color-muted)]">H-point (assento)</dt>
          <dd
            className="tabular-nums font-medium text-[var(--color-ink)]"
            data-testid={`driving-hip-${slot}`}
          >
            {formatHeightCmFromMm(hipPointMm)}
          </dd>
        </div>
        <div>
          <dt className="text-[var(--color-muted)]">Altura do capô</dt>
          <dd
            className="tabular-nums font-medium text-[var(--color-ink)]"
            data-testid={`driving-hood-${slot}`}
          >
            {formatHeightCmFromMm(hoodHeightMm)}
          </dd>
        </div>
        <div>
          <dt className="text-[var(--color-muted)]">Zona cega frontal</dt>
          <dd
            className="tabular-nums font-medium text-[var(--color-ink)]"
            data-testid={`driving-blind-${slot}`}
          >
            {formatBlindZoneM(frontBlindZoneM)} m
          </dd>
        </div>
      </dl>
    </article>
  )
}

function DriverSilhouette({
  x,
  groundY,
  hipY,
  eyeY,
  scale,
  color,
  label,
}: {
  x: number
  groundY: number
  hipY: number
  eyeY: number
  scale: number
  color: string
  label: string
}) {
  const headR = Math.max(5, 85 * scale)
  const torsoTop = eyeY + headR * 0.35
  const seatW = Math.max(18, 220 * scale)
  const seatH = Math.max(6, 70 * scale)

  return (
    <g data-testid={`driving-silhouette-${label}`}>
      {/* Seat cushion hint */}
      <rect
        x={x - seatW * 0.15}
        y={hipY}
        width={seatW}
        height={seatH}
        rx={3}
        fill={color}
        fillOpacity={0.22}
        stroke={color}
        strokeWidth={1}
      />
      {/* Torso */}
      <path
        d={[
          `M ${x} ${hipY + 4}`,
          `L ${x - 10} ${torsoTop + 8}`,
          `L ${x + 2} ${torsoTop}`,
          `L ${x + 12} ${hipY + 6}`,
          `Z`,
        ].join(' ')}
        fill={color}
        fillOpacity={0.55}
        stroke={color}
        strokeWidth={1.25}
      />
      {/* Head */}
      <circle
        cx={x + 2}
        cy={eyeY}
        r={headR}
        fill={color}
        fillOpacity={0.85}
        stroke={color}
        strokeWidth={1.25}
      />
      {/* Eye marker */}
      <circle
        cx={x + 2 + headR * 0.35}
        cy={eyeY}
        r={Math.max(2, 3.2)}
        fill="var(--color-bg)"
      />
      {/* Leg hint to ground */}
      <line
        x1={x + 4}
        y1={hipY + seatH}
        x2={x + 10}
        y2={groundY}
        stroke={color}
        strokeWidth={2.5}
        strokeLinecap="round"
        opacity={0.7}
      />
      <line
        x1={x - 2}
        y1={hipY + seatH}
        x2={x - 8}
        y2={groundY}
        stroke={color}
        strokeWidth={2.5}
        strokeLinecap="round"
        opacity={0.55}
      />
    </g>
  )
}

function SideCarSketch({
  x,
  groundY,
  lengthMm,
  heightMm,
  hoodHeightMm,
  scale,
  color,
  hoodRatio,
}: {
  x: number
  groundY: number
  lengthMm: number
  heightMm: number
  hoodHeightMm: number
  scale: number
  color: string
  hoodRatio: number
}) {
  const carW = lengthMm * scale
  const carH = heightMm * scale
  const carY = groundY - carH
  const hoodX = x + carW * Math.min(0.4, Math.max(0.16, hoodRatio))
  const hoodY = groundY - hoodHeightMm * scale
  const wheelR = Math.max(5, Math.min(14, carW * 0.07))

  return (
    <g opacity={0.92}>
      <path
        d={[
          `M ${x + carW * 0.04} ${groundY - wheelR * 0.25}`,
          `L ${x + carW * 0.06} ${hoodY}`,
          `L ${hoodX} ${hoodY - carH * 0.02}`,
          `L ${x + carW * 0.38} ${carY + carH * 0.18}`,
          `L ${x + carW * 0.72} ${carY + carH * 0.12}`,
          `L ${x + carW * 0.92} ${carY + carH * 0.42}`,
          `L ${x + carW * 0.96} ${groundY - wheelR * 0.25}`,
          `Z`,
        ].join(' ')}
        fill={color}
        fillOpacity={0.18}
        stroke={color}
        strokeWidth={1.5}
      />
      {/* Cabin glass */}
      <path
        d={[
          `M ${x + carW * 0.4} ${carY + carH * 0.22}`,
          `L ${x + carW * 0.7} ${carY + carH * 0.18}`,
          `L ${x + carW * 0.78} ${carY + carH * 0.42}`,
          `L ${x + carW * 0.42} ${carY + carH * 0.46}`,
          `Z`,
        ].join(' ')}
        fill="var(--color-bg)"
        opacity={0.35}
      />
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
      {/* Hood tip marker */}
      <circle
        cx={hoodX}
        cy={hoodY}
        r={3}
        fill={color}
        data-testid="hood-tip-marker"
      />
    </g>
  )
}

function DrivingPositionDiagram({
  car1,
  car2,
  comparison,
}: {
  car1: CarModel
  car2: CarModel
  comparison: DrivingPositionComparison
}) {
  const viewW = 640
  const viewH = 280
  const padX = 28
  const padY = 22
  const groundY = viewH - padY
  const laneGap = 28

  const maxHeightMm = Math.max(
    car1.dimensions.heightMm,
    car2.dimensions.heightMm,
    comparison.a.eyeHeightMm,
    comparison.b.eyeHeightMm,
  )
  const usableH = groundY - padY - 18
  const scale = usableH / maxHeightMm

  const maxLen = Math.max(car1.dimensions.lengthMm, car2.dimensions.lengthMm)
  const laneW = (viewW - padX * 2 - laneGap) / 2
  const carScale = Math.min(scale, (laneW * 0.92) / maxLen)

  const car1W = car1.dimensions.lengthMm * carScale
  const car2W = car2.dimensions.lengthMm * carScale
  const car1X = padX + (laneW - car1W) / 2
  const car2X = padX + laneW + laneGap + (laneW - car2W) / 2

  const eye1Y = groundY - comparison.a.eyeHeightMm * carScale
  const eye2Y = groundY - comparison.b.eyeHeightMm * carScale
  const hip1Y = groundY - comparison.a.hipPointMm * carScale
  const hip2Y = groundY - comparison.b.hipPointMm * carScale
  const hood1Y = groundY - comparison.a.hoodHeightMm * carScale
  const hood2Y = groundY - comparison.b.hoodHeightMm * carScale

  const driver1X = car1X + car1W * Math.min(0.42, Math.max(0.3, car1.visual.hoodRatio + 0.12))
  const driver2X = car2X + car2W * Math.min(0.42, Math.max(0.3, car2.visual.hoodRatio + 0.12))
  const hood1X = car1X + car1W * Math.min(0.4, Math.max(0.16, car1.visual.hoodRatio))
  const hood2X = car2X + car2W * Math.min(0.4, Math.max(0.16, car2.visual.hoodRatio))

  // Sightline hits ground ahead of bumper
  const blind1Px = comparison.a.frontBlindZoneM * 1000 * carScale
  const blind2Px = comparison.b.frontBlindZoneM * 1000 * carScale

  return (
    <svg
      viewBox={`0 0 ${viewW} ${viewH}`}
      role="img"
      aria-label="Comparação proporcional da altura dos olhos e linha de visão sobre o capô"
      data-testid="driving-position-diagram"
      className="h-auto w-full"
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

      {/* Shared eye-level reference for Car A */}
      <line
        x1={padX}
        y1={eye1Y}
        x2={padX + laneW}
        y2={eye1Y}
        stroke={CAR1_COLOR}
        strokeWidth={1.25}
        strokeDasharray="5 4"
        opacity={0.75}
        data-testid="eye-line-a"
      />
      <text
        x={padX + 4}
        y={eye1Y - 5}
        fill={CAR1_COLOR}
        fontSize={10}
        fontWeight={600}
        fontFamily="var(--font-body)"
      >
        olhos {formatHeightCmFromMm(comparison.a.eyeHeightMm)}
      </text>

      <line
        x1={padX + laneW + laneGap}
        y1={eye2Y}
        x2={viewW - padX}
        y2={eye2Y}
        stroke={CAR2_COLOR}
        strokeWidth={1.25}
        strokeDasharray="5 4"
        opacity={0.75}
        data-testid="eye-line-b"
      />
      <text
        x={padX + laneW + laneGap + 4}
        y={eye2Y - 5}
        fill={CAR2_COLOR}
        fontSize={10}
        fontWeight={600}
        fontFamily="var(--font-body)"
      >
        olhos {formatHeightCmFromMm(comparison.b.eyeHeightMm)}
      </text>

      <g data-testid="driving-diagram-car-a">
        <SideCarSketch
          x={car1X}
          groundY={groundY}
          lengthMm={car1.dimensions.lengthMm}
          heightMm={car1.dimensions.heightMm}
          hoodHeightMm={comparison.a.hoodHeightMm}
          scale={carScale}
          color={CAR1_COLOR}
          hoodRatio={car1.visual.hoodRatio}
        />
        <DriverSilhouette
          x={driver1X}
          groundY={groundY}
          hipY={hip1Y}
          eyeY={eye1Y}
          scale={carScale}
          color={CAR1_COLOR}
          label="a"
        />
        {/* Sightline over hood */}
        <line
          x1={driver1X}
          y1={eye1Y}
          x2={hood1X}
          y2={hood1Y}
          stroke={CAR1_COLOR}
          strokeWidth={1.5}
          opacity={0.85}
        />
        <line
          x1={hood1X}
          y1={hood1Y}
          x2={car1X - blind1Px}
          y2={groundY}
          stroke={CAR1_COLOR}
          strokeWidth={1.5}
          strokeDasharray="3 3"
          opacity={0.7}
          data-testid="sightline-a"
        />
        {/* Blind zone hatch on ground */}
        <rect
          x={car1X - blind1Px}
          y={groundY - 6}
          width={blind1Px}
          height={6}
          fill={CAR1_COLOR}
          opacity={0.25}
          data-testid="blind-zone-a"
        />
      </g>

      <g data-testid="driving-diagram-car-b">
        <SideCarSketch
          x={car2X}
          groundY={groundY}
          lengthMm={car2.dimensions.lengthMm}
          heightMm={car2.dimensions.heightMm}
          hoodHeightMm={comparison.b.hoodHeightMm}
          scale={carScale}
          color={CAR2_COLOR}
          hoodRatio={car2.visual.hoodRatio}
        />
        <DriverSilhouette
          x={driver2X}
          groundY={groundY}
          hipY={hip2Y}
          eyeY={eye2Y}
          scale={carScale}
          color={CAR2_COLOR}
          label="b"
        />
        <line
          x1={driver2X}
          y1={eye2Y}
          x2={hood2X}
          y2={hood2Y}
          stroke={CAR2_COLOR}
          strokeWidth={1.5}
          opacity={0.85}
        />
        <line
          x1={hood2X}
          y1={hood2Y}
          x2={car2X - blind2Px}
          y2={groundY}
          stroke={CAR2_COLOR}
          strokeWidth={1.5}
          strokeDasharray="3 3"
          opacity={0.7}
          data-testid="sightline-b"
        />
        <rect
          x={car2X - blind2Px}
          y={groundY - 6}
          width={blind2Px}
          height={6}
          fill={CAR2_COLOR}
          opacity={0.25}
          data-testid="blind-zone-b"
        />
      </g>
    </svg>
  )
}

/**
 * Collapsible driver eye-height / H-point / front blind-zone comparison card
 * for the Comparar canvas.
 */
export function DrivingPositionCard({
  car1,
  car2,
  defaultOpen = true,
  className,
}: DrivingPositionCardProps) {
  const [open, setOpen] = useState(defaultOpen)
  const [driverHeightCm, setDriverHeightCm] = useState(DEFAULT_DRIVER_HEIGHT_CM)

  const comparison = useMemo(
    () =>
      compareDrivingPosition(
        carSpecFromModel(car1),
        carSpecFromModel(car2),
        driverHeightCm,
      ),
    [car1, car2, driverHeightCm],
  )

  const rootClass = [
    'rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)]',
    className,
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <section
      className={rootClass}
      data-testid="driving-position-card"
      aria-labelledby="driving-position-title"
    >
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-3 px-4 py-4 text-left sm:px-5"
        data-testid="driving-position-toggle"
      >
        <span className="inline-flex min-w-0 items-start gap-3">
          <Eye
            className="mt-0.5 size-5 shrink-0 text-[var(--color-accent)]"
            aria-hidden="true"
          />
          <span className="min-w-0">
            <h2
              id="driving-position-title"
              className="font-display text-lg font-bold tracking-tight text-[var(--color-ink)] sm:text-xl"
            >
              Posição de Dirigir & Altura dos Olhos
            </h2>
            <span className="mt-1 block text-sm text-[var(--color-muted)]">
              Compare H-point, visão por cima do capô e zona cega frontal — útil
              em garagens e com crianças/pets.
            </span>
          </span>
        </span>
        <ChevronDown
          className={`size-5 shrink-0 text-[var(--color-muted)] transition ${
            open ? 'rotate-180' : ''
          }`}
          aria-hidden="true"
        />
      </button>

      {open ? (
        <div
          className="flex flex-col gap-4 border-t border-[var(--color-border)] px-4 py-4 sm:px-5"
          data-testid="driving-position-panel"
        >
          <label className="flex min-w-0 flex-col gap-1.5 text-sm sm:max-w-md">
            <span className="flex items-center justify-between gap-2 font-medium text-[var(--color-muted)]">
              Sua altura
              <span
                className="tabular-nums text-[var(--color-ink)]"
                data-testid="driving-height-value"
              >
                {formatHeightMFromCm(driverHeightCm)}
              </span>
            </span>
            <input
              type="range"
              min={DRIVER_HEIGHT_CM_MIN}
              max={DRIVER_HEIGHT_CM_MAX}
              step={1}
              value={driverHeightCm}
              data-testid="driving-height-slider"
              aria-valuemin={DRIVER_HEIGHT_CM_MIN}
              aria-valuemax={DRIVER_HEIGHT_CM_MAX}
              aria-valuenow={driverHeightCm}
              aria-valuetext={formatHeightMFromCm(driverHeightCm)}
              aria-label="Altura do motorista"
              onChange={(event) =>
                setDriverHeightCm(Number(event.target.value))
              }
              className="w-full accent-[var(--color-accent)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--color-accent)]"
            />
            <span className="flex justify-between text-xs text-[var(--color-muted)]">
              <span>1,50 m</span>
              <span>2,00 m</span>
            </span>
          </label>

          <p
            className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3.5 py-3 text-sm leading-relaxed text-[var(--color-ink)]"
            data-testid="driving-position-summary"
            aria-live="polite"
          >
            {comparison.summary}
            <span className="mt-1 block text-xs text-[var(--color-muted)]">
              Δ olhos {formatSignedCm(comparison.eyeDeltaCm)}
              <span aria-hidden="true"> · </span>
              Δ assento {formatSignedCm(comparison.hipDeltaCm)}
              <span aria-hidden="true"> · </span>
              Δ zona cega{' '}
              {comparison.blindZoneDeltaM === 0
                ? '0,0 m'
                : `${comparison.blindZoneDeltaM > 0 ? '+' : '−'}${formatBlindZoneM(Math.abs(comparison.blindZoneDeltaM))} m`}
            </span>
          </p>

          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
            <div className="grid gap-3">
              <SideSummary
                label="Carro A"
                slot="a"
                brand={comparison.a.brand}
                model={comparison.a.model}
                color={CAR1_COLOR}
                eyeHeightMm={comparison.a.eyeHeightMm}
                hipPointMm={comparison.a.hipPointMm}
                hoodHeightMm={comparison.a.hoodHeightMm}
                frontBlindZoneM={comparison.a.frontBlindZoneM}
                entryEase={comparison.a.entryEase}
              />
              <SideSummary
                label="Carro B"
                slot="b"
                brand={comparison.b.brand}
                model={comparison.b.model}
                color={CAR2_COLOR}
                eyeHeightMm={comparison.b.eyeHeightMm}
                hipPointMm={comparison.b.hipPointMm}
                hoodHeightMm={comparison.b.hoodHeightMm}
                frontBlindZoneM={comparison.b.frontBlindZoneM}
                entryEase={comparison.b.entryEase}
              />
            </div>

            <div className="flex flex-col gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-3 sm:p-4">
              <p className="text-sm font-medium text-[var(--color-muted)]">
                Silhuetas e linha de visão (escala proporcional)
              </p>
              <DrivingPositionDiagram
                car1={car1}
                car2={car2}
                comparison={comparison}
              />
              <p className="text-[11px] text-[var(--color-muted)]">
                Estimativa a partir de altura, vão livre, carroceria e proporção
                do capô — não é medição SAE de laboratório.
              </p>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  )
}
