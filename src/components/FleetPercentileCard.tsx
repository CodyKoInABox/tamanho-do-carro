import { ChartNoAxesColumnIncreasing } from 'lucide-react'
import { useMemo } from 'react'
import {
  computeFleetPercentiles,
  type FleetCarPercentile,
  type FleetDimensionRow,
} from '../lib/fleetPercentiles'
import type { CarModel } from '../types/car'
import { CAR1_COLOR, CAR2_COLOR } from './ComparisonCanvas'

export interface FleetPercentileCardProps {
  car1: CarModel
  car2: CarModel
  /** Full Brazilian catalog used as the percentile baseline. */
  cars: readonly CarModel[]
  /** Optional controlled selects for Carro A / Carro B. */
  onChangeCar1?: (carId: string) => void
  onChangeCar2?: (carId: string) => void
  className?: string
}

function formatStat(value: number, formatValue: (v: number) => string): string {
  return formatValue(value)
}

function Pin({
  slot,
  color,
  trackPercent,
  percentile,
  label,
}: {
  slot: 'a' | 'b'
  color: string
  trackPercent: number
  percentile: number
  label: string
}) {
  const overlapNudge = slot === 'a' ? -10 : 10

  return (
    <div
      className="absolute top-1/2 z-10 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center"
      style={{ left: `calc(${trackPercent}% + ${overlapNudge}px)` }}
      data-testid={`fleet-percentile-pin-${slot}`}
      data-track-percent={trackPercent}
      data-percentile={percentile}
      title={`${label}: percentil ${percentile}`}
    >
      <span
        className="mb-1 rounded px-1 py-0.5 text-[10px] font-bold tabular-nums text-[var(--color-on-accent)] shadow-sm"
        style={{ backgroundColor: color }}
        aria-hidden="true"
      >
        {percentile}%
      </span>
      <span
        className="size-3 rounded-full ring-2 ring-[var(--color-surface)]"
        style={{ backgroundColor: color }}
        aria-hidden="true"
      />
      <span className="sr-only">
        {label}: percentil {percentile} na frota
      </span>
    </div>
  )
}

function DimensionTrack({ row }: { row: FleetDimensionRow }) {
  const { dimension, distribution, car1, car2 } = row
  const medianPercent = computeMedianTrackPercent(distribution)

  return (
    <li
      className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-3 sm:px-3.5"
      data-testid={`fleet-percentile-row-${dimension.id}`}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h3 className="font-display text-sm font-semibold text-[var(--color-ink)] sm:text-base">
          {dimension.label}
        </h3>
        <p className="text-xs tabular-nums text-[var(--color-muted)]">
          {formatStat(distribution.min, dimension.formatValue)} –{' '}
          {formatStat(distribution.max, dimension.formatValue)}
          <span className="mx-1.5 text-[var(--color-border)]">·</span>
          med.{' '}
          {formatStat(distribution.median, dimension.formatValue)}
        </p>
      </div>

      <div
        className="relative mt-5 mb-3 h-3"
        data-testid={`fleet-percentile-track-${dimension.id}`}
        role="img"
        aria-label={`Distribuição de ${dimension.label}: mínimo ${dimension.formatValue(distribution.min)}, mediana ${dimension.formatValue(distribution.median)}, máximo ${dimension.formatValue(distribution.max)}`}
      >
        <div className="absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 overflow-hidden rounded-full bg-[color-mix(in_oklab,var(--color-border)_70%,transparent)]">
          <div
            className="absolute top-0 bottom-0 w-0.5 bg-[var(--color-muted)]"
            style={{ left: `${medianPercent}%` }}
            data-testid={`fleet-percentile-median-${dimension.id}`}
            data-median-percent={medianPercent}
            aria-hidden="true"
          />
        </div>

        {car1.trackPercent !== undefined && car1.percentile !== undefined ? (
          <Pin
            slot="a"
            color={CAR1_COLOR}
            trackPercent={car1.trackPercent}
            percentile={car1.percentile}
            label="Carro A"
          />
        ) : null}
        {car2.trackPercent !== undefined && car2.percentile !== undefined ? (
          <Pin
            slot="b"
            color={CAR2_COLOR}
            trackPercent={car2.trackPercent}
            percentile={car2.percentile}
            label="Carro B"
          />
        ) : null}
      </div>

      <div className="flex flex-col gap-1.5 sm:flex-row sm:gap-4">
        <BadgeSide slot="a" color={CAR1_COLOR} entry={car1} />
        <BadgeSide slot="b" color={CAR2_COLOR} entry={car2} />
      </div>
    </li>
  )
}

function BadgeSide({
  slot,
  color,
  entry,
}: {
  slot: 'a' | 'b'
  color: string
  entry: FleetCarPercentile
}) {
  return (
    <div
      className="flex min-w-0 flex-1 items-start gap-2"
      data-testid={`fleet-percentile-badge-${slot}`}
    >
      <span
        className="mt-1 size-2.5 shrink-0 rounded-full"
        style={{ backgroundColor: color }}
        aria-hidden="true"
      />
      <div className="min-w-0">
        <p className="text-xs font-semibold tabular-nums text-[var(--color-ink)]">
          Carro {slot === 'a' ? 'A' : 'B'}
          <span className="ml-1.5 font-medium text-[var(--color-muted)]">
            {entry.formattedValue}
          </span>
        </p>
        <p className="text-xs text-[var(--color-muted)]">
          {entry.badge ?? 'Medida não registrada neste modelo'}
        </p>
      </div>
    </div>
  )
}

function computeMedianTrackPercent(distribution: {
  min: number
  median: number
  max: number
}): number {
  if (distribution.max <= distribution.min) return 50
  const raw =
    ((distribution.median - distribution.min) /
      (distribution.max - distribution.min)) *
    100
  return Math.max(0, Math.min(100, Math.round(raw)))
}

function CarSelect({
  label,
  color,
  value,
  cars,
  excludeId,
  onChange,
  testId,
}: {
  label: string
  color: string
  value: string
  cars: readonly CarModel[]
  excludeId?: string
  onChange: (carId: string) => void
  testId: string
}) {
  return (
    <label className="flex min-w-0 flex-1 flex-col gap-1">
      <span className="inline-flex items-center gap-2 text-xs font-semibold tracking-wide text-[var(--color-muted)] uppercase">
        <span
          className="size-2.5 rounded-full"
          style={{ backgroundColor: color }}
          aria-hidden="true"
        />
        {label}
      </span>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="w-full truncate rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-2 text-sm text-[var(--color-ink)] outline-none transition focus:border-[var(--color-accent)]"
        data-testid={testId}
      >
        {cars.map((car) => (
          <option key={car.id} value={car.id} disabled={car.id === excludeId}>
            {car.brand} {car.model}
          </option>
        ))}
      </select>
    </label>
  )
}

/**
 * “Percentil na Frota Brasileira” — horizontal min→median→max tracks with
 * color-coded Car A / Car B pins and exact percentile badges.
 */
export function FleetPercentileCard({
  car1,
  car2,
  cars,
  onChangeCar1,
  onChangeCar2,
  className,
}: FleetPercentileCardProps) {
  const result = useMemo(
    () => computeFleetPercentiles(car1, car2, cars),
    [car1, car2, cars],
  )

  const showSelectors = Boolean(onChangeCar1 && onChangeCar2)

  const rootClass = [
    'rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)]',
    className,
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <section
      className={rootClass}
      data-testid="fleet-percentile-card"
      aria-labelledby="fleet-percentile-title"
    >
      <div className="flex items-start gap-3 px-3.5 pt-3.5 sm:px-4 sm:pt-4">
        <ChartNoAxesColumnIncreasing
          className="mt-0.5 size-5 shrink-0 text-[var(--color-accent)]"
          aria-hidden="true"
        />
        <div className="min-w-0">
          <h3
            id="fleet-percentile-title"
            className="font-display text-base font-semibold text-[var(--color-ink)] sm:text-lg"
          >
            Percentil na Frota Brasileira
          </h3>
          <p className="mt-0.5 text-sm text-[var(--color-muted)]">
            Onde Carro A e Carro B ficam frente aos{' '}
            {result.catalogSize.toLocaleString('pt-BR')} modelos do catálogo —
            min, mediana e máx em cada medida.
          </p>
        </div>
      </div>

      {showSelectors ? (
        <div
          className="mt-3 flex flex-col gap-2.5 px-3.5 sm:flex-row sm:px-4"
          data-testid="fleet-percentile-selectors"
        >
          <CarSelect
            label="Carro A"
            color={CAR1_COLOR}
            value={car1.id}
            cars={cars}
            excludeId={car2.id}
            onChange={onChangeCar1!}
            testId="fleet-percentile-select-car1"
          />
          <CarSelect
            label="Carro B"
            color={CAR2_COLOR}
            value={car2.id}
            cars={cars}
            excludeId={car1.id}
            onChange={onChangeCar2!}
            testId="fleet-percentile-select-car2"
          />
        </div>
      ) : (
        <div
          className="mt-3 flex flex-wrap gap-3 px-3.5 text-sm sm:px-4"
          data-testid="fleet-percentile-pair-labels"
        >
          <span className="inline-flex items-center gap-2 font-semibold text-[var(--color-ink)]">
            <span
              className="size-2.5 rounded-full"
              style={{ backgroundColor: CAR1_COLOR }}
              aria-hidden="true"
            />
            {car1.brand} {car1.model}
          </span>
          <span className="inline-flex items-center gap-2 font-semibold text-[var(--color-ink)]">
            <span
              className="size-2.5 rounded-full"
              style={{ backgroundColor: CAR2_COLOR }}
              aria-hidden="true"
            />
            {car2.brand} {car2.model}
          </span>
        </div>
      )}

      <ol
        className="mt-3 flex flex-col gap-2.5 px-3.5 pb-3.5 sm:px-4 sm:pb-4"
        data-testid="fleet-percentile-list"
        aria-label="Percentis por dimensão na frota brasileira"
      >
        {result.rows.map((row) => (
          <DimensionTrack key={row.dimension.id} row={row} />
        ))}
      </ol>
    </section>
  )
}
