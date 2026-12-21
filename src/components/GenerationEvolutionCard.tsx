import { GitCompareArrows } from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  GENERATION_LINEAGES,
  computeLineageGrowth,
  formatDeltaCm,
  formatDeltaPct,
  formatGrowthHeadline,
  resolveLineageCars,
  type CarsById,
  type GenerationLineage,
  type LineageGrowth,
} from '../lib/generationEvolution'
import { pixelsPerMm } from '../lib/dimensions'
import { formatYearRange } from '../lib/labels'
import { mmToUnit } from '../lib/format'
import type { CarModel } from '../types/car'
import { CarGraphic } from './CarGraphic'

export interface GenerationEvolutionCardProps {
  catalogById: CarsById
  /** Opens Comparar with the oldest and newest generation of the active lineage. */
  onSelectPair?: (oldestId: string, newestId: string) => void
  className?: string
  /** Start with a specific lineage id (defaults to the first). */
  initialLineageId?: string
}

function lengthLabel(mm: number): string {
  return `${mmToUnit(mm, 'm').toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} m`
}

function widthLabel(mm: number): string {
  return `${Math.round(mm / 10).toLocaleString('pt-BR')} cm larg.`
}

function GrowthStatPills({ growth }: { growth: LineageGrowth }) {
  return (
    <ul
      className="flex flex-wrap gap-2"
      data-testid="generation-evolution-stats"
      aria-label="Crescimento da 1ª à atual geração"
    >
      <li className="rounded-lg bg-[var(--color-accent-soft)] px-2.5 py-1.5 text-xs font-semibold text-[var(--color-accent)]">
        {formatDeltaCm(growth.lengthDeltaMm)} compr. (
        {formatDeltaPct(growth.lengthDeltaPct)})
      </li>
      <li className="rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] px-2.5 py-1.5 text-xs font-semibold text-[var(--color-ink)]">
        {formatDeltaCm(growth.widthDeltaMm)} largura
      </li>
      <li className="rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] px-2.5 py-1.5 text-xs font-semibold text-[var(--color-ink)]">
        {formatDeltaPct(growth.footprintDeltaPct)} área na vaga
      </li>
      {growth.trunkDeltaL !== null ? (
        <li className="rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] px-2.5 py-1.5 text-xs font-semibold text-[var(--color-ink)]">
          {growth.trunkDeltaL > 0 ? '+' : growth.trunkDeltaL < 0 ? '−' : ''}
          {Math.abs(growth.trunkDeltaL).toLocaleString('pt-BR')} L porta-malas
        </li>
      ) : null}
    </ul>
  )
}

function GenerationColumn({
  car,
  lengthRatio,
  scale,
  isOldest,
  isNewest,
}: {
  car: CarModel
  lengthRatio: number
  scale: number
  isOldest: boolean
  isNewest: boolean
}) {
  const badge = isOldest ? '1ª' : isNewest ? 'Atual' : null

  return (
    <li
      className="flex min-w-[7.5rem] flex-1 flex-col items-center gap-2 sm:min-w-[8.5rem]"
      data-testid={`generation-evolution-gen-${car.id}`}
    >
      <div className="flex w-full items-center justify-center gap-1.5">
        {badge ? (
          <span className="rounded-md bg-[var(--color-accent)] px-1.5 py-0.5 text-[10px] font-bold tracking-wide text-[var(--color-on-accent)] uppercase">
            {badge}
          </span>
        ) : null}
        <span className="truncate text-center text-[11px] font-semibold text-[var(--color-ink)]">
          {car.model}
        </span>
      </div>

      <div
        className="flex h-[4.75rem] w-full items-end justify-center overflow-hidden rounded-xl border border-[var(--color-border)] bg-[color-mix(in_oklab,var(--color-bg)_85%,var(--color-accent-soft))] px-1 pt-2 transition-[transform,opacity] duration-300 ease-out"
        style={{
          animation: 'fade-up 0.45s ease-out both',
        }}
      >
        {scale > 0 ? (
          <CarGraphic
            car={car}
            view="side"
            scale={scale}
            preferSilhouette
            opacity={0.92}
            label={`${car.brand} ${car.model} — vista lateral`}
            className="max-h-full"
          />
        ) : (
          <div
            className="mb-1 h-8 rounded-sm bg-[var(--color-accent)]/70"
            style={{ width: `${Math.max(lengthRatio * 100, 28)}%` }}
            aria-hidden
          />
        )}
      </div>

      {/* Proportional length bar */}
      <div
        className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--color-border)]"
        aria-hidden
      >
        <div
          className="h-full rounded-full bg-[var(--color-accent)] transition-[width] duration-500 ease-out"
          style={{ width: `${Math.max(lengthRatio * 100, 8)}%` }}
        />
      </div>

      <div className="flex flex-col items-center gap-0.5 text-center">
        <span className="text-[11px] tabular-nums text-[var(--color-muted)]">
          {formatYearRange(car.yearStart, car.yearEnd)}
        </span>
        <span className="text-xs font-semibold tabular-nums text-[var(--color-ink)]">
          {lengthLabel(car.dimensions.lengthMm)}
        </span>
        <span className="text-[10px] tabular-nums text-[var(--color-muted)]">
          {widthLabel(car.dimensions.widthMm)}
        </span>
      </div>
    </li>
  )
}

/**
 * Interactive “Evolução das Gerações no Brasil” showcase —
 * pick a classic lineage, see proportional silhouettes grow over time,
 * then jump into a 1ª × Atual overlay comparison.
 */
export function GenerationEvolutionCard({
  catalogById,
  onSelectPair,
  className,
  initialLineageId,
}: GenerationEvolutionCardProps) {
  const defaultId =
    initialLineageId &&
    GENERATION_LINEAGES.some((lineage) => lineage.id === initialLineageId)
      ? initialLineageId
      : GENERATION_LINEAGES[0]!.id

  const [activeId, setActiveId] = useState(defaultId)

  const lineage: GenerationLineage =
    GENERATION_LINEAGES.find((item) => item.id === activeId) ??
    GENERATION_LINEAGES[0]!

  const gens = useMemo(
    () => resolveLineageCars(lineage, catalogById),
    [lineage, catalogById],
  )

  const growth = useMemo(
    () => computeLineageGrowth(lineage, catalogById),
    [lineage, catalogById],
  )

  const scale = useMemo(() => {
    if (gens.length === 0) return 0
    // Fit the longest silhouette into a compact timeline cell.
    return pixelsPerMm(gens, 148, 10)
  }, [gens])

  const barsById = useMemo(() => {
    const map = new Map<string, number>()
    for (const bar of growth?.bars ?? []) {
      map.set(bar.carId, bar.lengthRatio)
    }
    return map
  }, [growth])

  const rootClass = [
    'flex flex-col gap-4 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 sm:p-5',
    className,
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <section
      className={rootClass}
      data-testid="generation-evolution"
      aria-labelledby="generation-evolution-title"
    >
      <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between sm:gap-4">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.14em] text-[var(--color-accent)] uppercase">
            Linhas do tempo
          </p>
          <h2
            id="generation-evolution-title"
            className="font-display text-xl font-bold tracking-tight text-[var(--color-ink)] sm:text-2xl"
          >
            Evolução das Gerações no Brasil
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-[var(--color-muted)]">
            Como os clássicos cresceram (ou encolheram) década a década — em
            milímetros reais do catálogo.
          </p>
        </div>
      </div>

      <div
        role="tablist"
        aria-label="Escolher linhagem"
        className="flex gap-2 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        data-testid="generation-evolution-pills"
      >
        {GENERATION_LINEAGES.map((item) => {
          const selected = item.id === lineage.id
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => setActiveId(item.id)}
              className={
                selected
                  ? 'relative shrink-0 rounded-xl bg-[var(--color-accent)] px-3 py-2 text-xs font-semibold text-[var(--color-on-accent)] transition after:absolute after:inset-x-2 after:bottom-1 after:border-b-2 after:border-[var(--color-on-accent)]'
                  : 'shrink-0 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-2 text-xs font-semibold text-[var(--color-ink)] transition hover:border-[var(--color-accent)]'
              }
              data-testid={`generation-evolution-pill-${item.id}`}
            >
              {item.title}
            </button>
          )
        })}
      </div>

      <div
        role="tabpanel"
        aria-label={lineage.title}
        className="flex flex-col gap-3"
        data-testid={`generation-evolution-panel-${lineage.id}`}
      >
        <div>
          <h3 className="font-display text-base font-semibold text-[var(--color-ink)]">
            {lineage.title}
          </h3>
          <p className="mt-0.5 text-xs text-[var(--color-muted)] sm:text-sm">
            {lineage.subtitle}
          </p>
        </div>

        {growth ? (
          <>
            <p
              className="text-sm font-medium leading-relaxed text-[var(--color-ink)]"
              data-testid="generation-evolution-headline"
            >
              {formatGrowthHeadline(growth)}
            </p>
            <GrowthStatPills growth={growth} />
          </>
        ) : null}

        <ol
          className="flex gap-3 overflow-x-auto pb-1 pt-1"
          aria-label={`Gerações de ${lineage.title}`}
          data-testid="generation-evolution-timeline"
        >
          {gens.map((car, index) => (
            <GenerationColumn
              key={car.id}
              car={car}
              lengthRatio={barsById.get(car.id) ?? 0.5}
              scale={scale}
              isOldest={index === 0}
              isNewest={index === gens.length - 1}
            />
          ))}
        </ol>

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button
            type="button"
            onClick={() => {
              if (!growth || !onSelectPair) return
              onSelectPair(growth.oldestId, growth.newestId)
            }}
            disabled={!growth || !onSelectPair}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--color-accent)] px-4 py-2.5 text-sm font-semibold text-[var(--color-on-accent)] transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
            data-testid="generation-evolution-compare"
          >
            <GitCompareArrows className="size-4" aria-hidden />
            Comparar 1ª × Atual
          </button>
          <p className="text-xs text-[var(--color-muted)]">
            Abre o clássico sobreposto ao modelo atual na aba Comparar.
          </p>
        </div>
      </div>
    </section>
  )
}
