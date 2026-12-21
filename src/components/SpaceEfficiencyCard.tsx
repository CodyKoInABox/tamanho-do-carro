import { useMemo } from 'react'
import { formatAreaM2 } from '../lib/format'
import {
  compareSpaceEfficiency,
  efficiencyBarRatios,
  type SpaceEfficiencySide,
  type SpaceEfficiencyWinner,
} from '../lib/spaceEfficiency'
import type { CarModel } from '../types/car'
import { CAR1_COLOR, CAR2_COLOR } from './ComparisonCanvas'

export interface SpaceEfficiencyCardProps {
  car1: CarModel
  car2: CarModel
  className?: string
  /** When true, renders inside a collapsible `<details>` (default). */
  collapsible?: boolean
}

type MetricKey = 'footprint' | 'trunk' | 'wheelbase' | 'weight' | 'index'

interface MetricRowDef {
  key: MetricKey
  label: string
  /** Higher bar = better packaging when true; footprint/weight invert tone only. */
  higherIsBetter: boolean
  format: (side: SpaceEfficiencySide) => string
  valueOf: (side: SpaceEfficiencySide) => number | null
}

const METRICS: MetricRowDef[] = [
  {
    key: 'footprint',
    label: 'Área ocupada no chão',
    higherIsBetter: false,
    format: (side) => formatAreaM2(side.footprintM2),
    valueOf: (side) => side.footprintM2,
  },
  {
    key: 'trunk',
    label: 'Aproveitamento de porta-malas',
    higherIsBetter: true,
    format: (side) =>
      side.trunkPerM2 === null
        ? '—'
        : `${side.trunkPerM2.toLocaleString('pt-BR', {
            maximumFractionDigits: 0,
          })} L/m²`,
    valueOf: (side) => side.trunkPerM2,
  },
  {
    key: 'wheelbase',
    label: 'Aproveitamento de cabine / entre-eixos',
    higherIsBetter: true,
    format: (side) =>
      `${side.wheelbasePct.toLocaleString('pt-BR', {
        minimumFractionDigits: 1,
        maximumFractionDigits: 1,
      })}%`,
    valueOf: (side) => side.wheelbasePct,
  },
  {
    key: 'weight',
    label: 'Peso por m²',
    higherIsBetter: false,
    format: (side) =>
      side.weightPerM2 === null
        ? '—'
        : `${side.weightPerM2.toLocaleString('pt-BR', {
            maximumFractionDigits: 0,
          })} kg/m²`,
    valueOf: (side) => side.weightPerM2,
  },
  {
    key: 'index',
    label: 'Índice geral de eficiência',
    higherIsBetter: true,
    format: (side) =>
      side.efficiencyIndex.toLocaleString('pt-BR', {
        maximumFractionDigits: 0,
      }),
    valueOf: (side) => side.efficiencyIndex,
  },
]

function WinnerBadge({
  winner,
  labelA,
  labelB,
}: {
  winner: SpaceEfficiencyWinner
  labelA: string
  labelB: string
}) {
  if (winner === 'tie') {
    return (
      <span
        className="inline-flex items-center rounded-full bg-[var(--color-accent-soft)] px-2.5 py-1 text-xs font-semibold text-[var(--color-accent)] ring-1 ring-[var(--color-accent)]/25"
        data-testid="space-efficiency-winner"
      >
        Empate técnico
      </span>
    )
  }

  const color = winner === 'a' ? CAR1_COLOR : CAR2_COLOR
  const label = winner === 'a' ? labelA : labelB

  return (
    <span
      className="inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ring-1"
      style={{
        color,
        backgroundColor: `${color}18`,
        boxShadow: `inset 0 0 0 1px ${color}40`,
      }}
      data-testid="space-efficiency-winner"
    >
      Melhor: {label}
    </span>
  )
}

function DualBar({
  metricKey,
  valueA,
  valueB,
  labelA,
  labelB,
}: {
  metricKey: MetricKey
  valueA: number | null
  valueB: number | null
  labelA: string
  labelB: string
}) {
  const { ratioA, ratioB } = efficiencyBarRatios(valueA, valueB)
  const bothMissing = valueA === null && valueB === null

  if (bothMissing) {
    return (
      <p
        className="text-xs text-[var(--color-muted)]"
        data-testid={`space-efficiency-bar-missing-${metricKey}`}
      >
        Sem dados para comparar
      </p>
    )
  }

  return (
    <div className="space-y-1.5" data-testid={`space-efficiency-bars-${metricKey}`}>
      <div className="flex items-center gap-2">
        <span
          className="w-8 shrink-0 text-[10px] font-semibold uppercase tracking-wide text-[var(--color-muted)]"
          title={labelA}
        >
          A
        </span>
        <div
          className="h-2.5 flex-1 overflow-hidden rounded-full bg-[var(--color-grid)]"
          role="meter"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(ratioA * 100)}
          aria-label={`${labelA} — ${METRICS.find((m) => m.key === metricKey)?.label ?? metricKey}`}
        >
          <div
            className="h-full rounded-full transition-[width] duration-500 ease-out"
            style={{
              width: `${Math.max(ratioA * 100, valueA !== null && valueA > 0 ? 2 : 0)}%`,
              backgroundColor: CAR1_COLOR,
            }}
          />
        </div>
      </div>
      <div className="flex items-center gap-2">
        <span
          className="w-8 shrink-0 text-[10px] font-semibold uppercase tracking-wide text-[var(--color-muted)]"
          title={labelB}
        >
          B
        </span>
        <div
          className="h-2.5 flex-1 overflow-hidden rounded-full bg-[var(--color-grid)]"
          role="meter"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(ratioB * 100)}
          aria-label={`${labelB} — ${METRICS.find((m) => m.key === metricKey)?.label ?? metricKey}`}
        >
          <div
            className="h-full rounded-full transition-[width] duration-500 ease-out"
            style={{
              width: `${Math.max(ratioB * 100, valueB !== null && valueB > 0 ? 2 : 0)}%`,
              backgroundColor: CAR2_COLOR,
            }}
          />
        </div>
      </div>
    </div>
  )
}

function MetricRow({
  metric,
  sideA,
  sideB,
}: {
  metric: MetricRowDef
  sideA: SpaceEfficiencySide
  sideB: SpaceEfficiencySide
}) {
  const valueA = metric.valueOf(sideA)
  const valueB = metric.valueOf(sideB)

  return (
    <div
      className="grid gap-2 border-t border-[var(--color-border)] py-3 first:border-t-0 first:pt-0 sm:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)_minmax(0,0.9fr)] sm:items-center sm:gap-3"
      data-testid={`space-efficiency-metric-${metric.key}`}
    >
      <div>
        <p className="text-sm font-medium text-[var(--color-ink)]">
          {metric.label}
        </p>
        <p className="mt-0.5 text-[11px] text-[var(--color-muted)]">
          {metric.higherIsBetter ? 'Maior é melhor' : 'Menor área / massa'}
        </p>
      </div>

      <DualBar
        metricKey={metric.key}
        valueA={valueA}
        valueB={valueB}
        labelA={sideA.label}
        labelB={sideB.label}
      />

      <div className="grid grid-cols-2 gap-2 text-right tabular-nums sm:gap-3">
        <p
          className="text-sm font-semibold text-[var(--color-ink)]"
          data-testid={`space-efficiency-value-a-${metric.key}`}
        >
          <span
            className="mr-1.5 inline-block size-2 rounded-full align-middle"
            style={{ backgroundColor: CAR1_COLOR }}
            aria-hidden="true"
          />
          {metric.format(sideA)}
        </p>
        <p
          className="text-sm font-semibold text-[var(--color-ink)]"
          data-testid={`space-efficiency-value-b-${metric.key}`}
        >
          <span
            className="mr-1.5 inline-block size-2 rounded-full align-middle"
            style={{ backgroundColor: CAR2_COLOR }}
            aria-hidden="true"
          />
          {metric.format(sideB)}
        </p>
      </div>
    </div>
  )
}

function SpaceEfficiencyBody({
  car1,
  car2,
  showHeader,
}: {
  car1: CarModel
  car2: CarModel
  /** When false, title lives on the `<summary>` (collapsible mode). */
  showHeader: boolean
}) {
  const comparison = useMemo(
    () => compareSpaceEfficiency(car1, car2),
    [car1, car2],
  )

  return (
    <div data-testid="space-efficiency-body">
      <div className="flex flex-wrap items-start justify-between gap-2">
        {showHeader ? (
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3
                id="space-efficiency-title"
                className="font-display text-base font-semibold text-[var(--color-ink)]"
              >
                Eficiência de Espaço
              </h3>
              <WinnerBadge
                winner={comparison.winner}
                labelA={comparison.a.label}
                labelB={comparison.b.label}
              />
            </div>
            <p className="mt-0.5 text-xs text-[var(--color-muted)]">
              Quem aproveita melhor cada m²?
            </p>
          </div>
        ) : (
          <WinnerBadge
            winner={comparison.winner}
            labelA={comparison.a.label}
            labelB={comparison.b.label}
          />
        )}
      </div>

      <p
        className={`${showHeader ? 'mt-3' : 'mt-2'} text-sm leading-snug text-[var(--color-ink)]`}
        data-testid="space-efficiency-insight"
      >
        {comparison.insight}
      </p>

      <div className="mt-4" data-testid="space-efficiency-metrics">
        {METRICS.map((metric) => (
          <MetricRow
            key={metric.key}
            metric={metric}
            sideA={comparison.a}
            sideB={comparison.b}
          />
        ))}
      </div>
    </div>
  )
}

/**
 * Compact side-by-side space-efficiency comparison: footprint, trunk L/m²,
 * wheelbase packaging %, weight density, and a 0–100 index with a pt-BR insight.
 */
export function SpaceEfficiencyCard({
  car1,
  car2,
  className,
  collapsible = true,
}: SpaceEfficiencyCardProps) {
  const rootClass = [
    'rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)]',
    className,
  ]
    .filter(Boolean)
    .join(' ')

  if (!collapsible) {
    return (
      <section
        className={`${rootClass} p-3.5 sm:p-4`}
        data-testid="space-efficiency-card"
        aria-labelledby="space-efficiency-title"
      >
        <SpaceEfficiencyBody car1={car1} car2={car2} showHeader />
      </section>
    )
  }

  return (
    <details
      className={`group ${rootClass}`}
      data-testid="space-efficiency-card"
      open
    >
      <summary
        className="cursor-pointer list-none px-3.5 py-3 transition hover:bg-[var(--color-accent-soft)] sm:px-4 [&::-webkit-details-marker]:hidden"
        aria-controls="space-efficiency-panel"
      >
        <span className="inline-flex w-full items-center justify-between gap-2">
          <span className="min-w-0">
            <span
              id="space-efficiency-title"
              className="block font-display text-base font-semibold text-[var(--color-ink)]"
            >
              Eficiência de Espaço
            </span>
            <span className="mt-0.5 block text-xs text-[var(--color-muted)]">
              Quem aproveita melhor cada m²?
            </span>
          </span>
          <span
            className="shrink-0 text-xs font-medium text-[var(--color-muted)] group-open:hidden"
            aria-hidden="true"
          >
            Mostrar
          </span>
          <span
            className="hidden shrink-0 text-xs font-medium text-[var(--color-muted)] group-open:inline"
            aria-hidden="true"
          >
            Ocultar
          </span>
        </span>
      </summary>
      <div
        id="space-efficiency-panel"
        className="border-t border-[var(--color-border)] px-3.5 py-3.5 sm:px-4 sm:py-4"
      >
        <SpaceEfficiencyBody car1={car1} car2={car2} showHeader={false} />
      </div>
    </details>
  )
}
