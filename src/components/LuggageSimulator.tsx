import { useMemo, useState } from 'react'
import {
  Baby,
  Backpack,
  Briefcase,
  Luggage,
  Minus,
  Plus,
  ShoppingCart,
  Snowflake,
  Umbrella,
  type LucideIcon,
} from 'lucide-react'
import {
  DEFAULT_PACKING_EFFICIENCY,
  LUGGAGE_ITEMS,
  LUGGAGE_PRESETS,
  MAX_LUGGAGE_COUNT,
  applyLuggagePreset,
  emptyLuggageCounts,
  evaluateLuggageFit,
  packingSegments,
  type LuggageCounts,
  type LuggageFitResult,
  type LuggageFitStatus,
  type LuggageItemId,
  type LuggagePresetId,
} from '../lib/luggageFit'
import type { CarModel } from '../types/car'
import { CAR1_COLOR, CAR2_COLOR } from './ComparisonCanvas'

export interface LuggageSimulatorProps {
  car1: CarModel
  car2: CarModel
  className?: string
}

const ITEM_ICONS: Record<LuggageItemId, LucideIcon> = {
  'mala-p': Briefcase,
  'mala-m': Luggage,
  'mala-g': Luggage,
  mochila: Backpack,
  'carrinho-bebe': Baby,
  cooler: Snowflake,
  praia: Umbrella,
  compras: ShoppingCart,
}

const ITEM_SEGMENT_COLORS: Record<LuggageItemId, string> = {
  'mala-p': '#0d9488',
  'mala-m': '#0891b2',
  'mala-g': '#2563eb',
  mochila: '#7c3aed',
  'carrinho-bebe': '#db2777',
  cooler: '#0284c7',
  praia: '#ea580c',
  compras: '#65a30d',
}

const STATUS_STYLES: Record<LuggageFitStatus, string> = {
  comfortable:
    'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 ring-1 ring-emerald-500/30',
  tight:
    'bg-amber-500/15 text-amber-800 dark:text-amber-200 ring-1 ring-amber-500/30',
  overflow:
    'bg-red-500/15 text-red-700 dark:text-red-300 ring-1 ring-red-500/30',
  unknown:
    'bg-[var(--color-grid)] text-[var(--color-muted)] ring-1 ring-[var(--color-border)]',
}

function formatLiters(value: number): string {
  return `${value.toLocaleString('pt-BR')} L`
}

function StatusBadge({
  result,
  slot,
}: {
  result: LuggageFitResult
  slot: 'a' | 'b'
}) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${STATUS_STYLES[result.status]}`}
      data-testid={`luggage-status-${slot}`}
    >
      {result.verdict}
    </span>
  )
}

function PackingBar({
  result,
  counts,
  slot,
}: {
  result: LuggageFitResult
  counts: LuggageCounts
  slot: 'a' | 'b'
}) {
  if (result.status === 'unknown') {
    return (
      <div
        className="flex h-8 items-center justify-center overflow-hidden rounded-lg border border-dashed border-[var(--color-border)] bg-[var(--color-grid)]/40 px-3 text-xs text-[var(--color-muted)]"
        data-testid={`luggage-pack-bar-${slot}`}
        role="meter"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={0}
        aria-label="Sem dado de porta-malas"
      >
        Sem dado de porta-malas
      </div>
    )
  }

  const segments = packingSegments(counts, result.usableLiters)
  const overflowPct = Math.max(0, (result.fillPercentRaw ?? 0) - 100)
  // Scale so total item width + overflow fits in the bar when overflowing.
  const scale =
    result.fillPercentRaw !== null && result.fillPercentRaw > 100
      ? 100 / result.fillPercentRaw
      : 1

  return (
    <div
      className="relative h-8 overflow-hidden rounded-lg bg-[var(--color-grid)]"
      data-testid={`luggage-pack-bar-${slot}`}
      role="meter"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(result.fillPercent ?? 0)}
      aria-label={`Ocupação do porta-malas: ${Math.round(result.fillPercentRaw ?? 0)}%`}
    >
      <div className="absolute inset-0 flex">
        {segments.map((segment) => (
          <div
            key={segment.id}
            className="h-full min-w-0 transition-[width] duration-300 ease-out"
            style={{
              width: `${segment.percentOfUsable * scale}%`,
              backgroundColor: ITEM_SEGMENT_COLORS[segment.id],
            }}
            title={`${segment.count}× ${segment.label} (${formatLiters(segment.liters)})`}
            data-testid={`luggage-segment-${slot}-${segment.id}`}
          />
        ))}
        {overflowPct > 0 && (
          <div
            className="h-full bg-red-500/70"
            style={{ width: `${overflowPct * scale}%` }}
            data-testid={`luggage-overflow-segment-${slot}`}
            title={result.verdict}
          />
        )}
      </div>
    </div>
  )
}

function TrunkPackPanel({
  label,
  car,
  color,
  result,
  counts,
  slot,
}: {
  label: string
  car: CarModel
  color: string
  result: LuggageFitResult
  counts: LuggageCounts
  slot: 'a' | 'b'
}) {
  const trunkLiters = car.dimensions.trunkLiters
  const isPickup = car.bodyType === 'pickup'

  return (
    <article
      className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-3.5 sm:p-4"
      data-testid={`luggage-side-${slot}`}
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
        <StatusBadge result={result} slot={slot} />
      </div>

      <div className="mt-3 flex flex-wrap items-baseline justify-between gap-2 text-sm">
        <p className="text-[var(--color-muted)]">
          {trunkLiters !== undefined
            ? `Porta-malas ${formatLiters(trunkLiters)}`
            : isPickup
              ? 'Caçamba sem volume em litros'
              : 'Porta-malas sem volume'}
        </p>
        {result.usableLiters !== null && (
          <p
            className="tabular-nums text-xs text-[var(--color-muted)]"
            data-testid={`luggage-usable-${slot}`}
          >
            ≈ {formatLiters(result.usableLiters)} úteis (~
            {Math.round(DEFAULT_PACKING_EFFICIENCY * 100)}% aproveitamento)
          </p>
        )}
      </div>

      <div className="mt-2">
        <PackingBar result={result} counts={counts} slot={slot} />
      </div>

      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs">
        <p
          className="tabular-nums text-[var(--color-muted)]"
          data-testid={`luggage-load-${slot}`}
        >
          Carga: {formatLiters(result.totalItemLiters)}
        </p>
        {result.remainingLiters !== null && (
          <p
            className={
              result.remainingLiters < 0
                ? 'tabular-nums font-medium text-red-600 dark:text-red-300'
                : 'tabular-nums font-medium text-[var(--color-ink)]'
            }
            data-testid={`luggage-remaining-${slot}`}
          >
            {result.remainingLiters < 0
              ? `Faltam ${formatLiters(Math.abs(result.remainingLiters))}`
              : `Sobram ${formatLiters(result.remainingLiters)}`}
          </p>
        )}
      </div>
    </article>
  )
}

/**
 * Interactive "Quantas malas cabem?" packing simulator for two cars.
 */
export function LuggageSimulator({
  car1,
  car2,
  className,
}: LuggageSimulatorProps) {
  const [counts, setCounts] = useState<LuggageCounts>(() => emptyLuggageCounts())
  const [activePreset, setActivePreset] = useState<LuggagePresetId | null>(null)

  const fitA = useMemo(
    () => evaluateLuggageFit(car1.dimensions.trunkLiters, counts),
    [car1.dimensions.trunkLiters, counts],
  )
  const fitB = useMemo(
    () => evaluateLuggageFit(car2.dimensions.trunkLiters, counts),
    [car2.dimensions.trunkLiters, counts],
  )

  const hasAnyItems = LUGGAGE_ITEMS.some((item) => counts[item.id] > 0)

  function setCount(id: LuggageItemId, next: number) {
    setActivePreset(null)
    setCounts((prev) => ({
      ...prev,
      [id]: Math.max(0, Math.min(MAX_LUGGAGE_COUNT, next)),
    }))
  }

  function applyPreset(presetId: LuggagePresetId) {
    setActivePreset(presetId)
    setCounts(applyLuggagePreset(presetId))
  }

  function reset() {
    setActivePreset(null)
    setCounts(emptyLuggageCounts())
  }

  const rootClass = [
    'rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-3.5 sm:p-4',
    className,
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <section
      className={rootClass}
      data-testid="luggage-simulator"
      aria-labelledby="luggage-simulator-title"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h3
            id="luggage-simulator-title"
            className="font-display text-base font-semibold text-[var(--color-ink)] sm:text-lg"
          >
            Simulador de Malas no Porta-malas
          </h3>
          <p className="mt-1 max-w-xl text-sm text-[var(--color-muted)]">
            Quantas malas cabem? Monte a bagagem e compare o aproveitamento real
            (~{Math.round(DEFAULT_PACKING_EFFICIENCY * 100)}%) nos dois carros.
          </p>
        </div>

        <button
          type="button"
          onClick={reset}
          disabled={!hasAnyItems && activePreset === null}
          data-testid="luggage-reset"
          className="self-start rounded-lg border border-[var(--color-border)] px-3 py-1.5 text-sm font-medium text-[var(--color-muted)] transition hover:bg-[var(--color-accent-soft)] hover:text-[var(--color-ink)] disabled:cursor-not-allowed disabled:opacity-40 sm:self-auto"
        >
          Zerar
        </button>
      </div>

      <div className="mt-4" data-testid="luggage-presets">
        <p className="text-xs font-medium uppercase tracking-wide text-[var(--color-muted)]">
          Roteiros rápidos
        </p>
        <div className="mt-2 flex flex-wrap gap-2">
          {LUGGAGE_PRESETS.map((preset) => {
            const active = activePreset === preset.id
            return (
              <button
                key={preset.id}
                type="button"
                title={preset.description}
                aria-pressed={active}
                data-testid={`luggage-preset-${preset.id}`}
                onClick={() => applyPreset(preset.id)}
                className={
                  active
                    ? 'rounded-full bg-[var(--color-accent)] px-3 py-1.5 text-sm font-semibold text-[var(--color-on-accent)]'
                    : 'rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1.5 text-sm font-medium text-[var(--color-ink)] transition hover:bg-[var(--color-accent-soft)]'
                }
              >
                {preset.label}
              </button>
            )
          })}
        </div>
      </div>

      <div
        className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-4"
        data-testid="luggage-steppers"
      >
        {LUGGAGE_ITEMS.map((item) => {
          const Icon = ITEM_ICONS[item.id]
          const count = counts[item.id]
          return (
            <div
              key={item.id}
              className="flex items-center justify-between gap-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-2"
              data-testid={`luggage-stepper-${item.id}`}
            >
              <div className="min-w-0">
                <p className="flex items-center gap-1.5 text-sm font-medium text-[var(--color-ink)]">
                  <Icon
                    className="size-3.5 shrink-0 text-[var(--color-muted)]"
                    aria-hidden="true"
                  />
                  <span className="truncate">{item.label}</span>
                </p>
                <p className="truncate text-[11px] text-[var(--color-muted)]">
                  {formatLiters(item.liters)} · {item.description}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  aria-label={`Diminuir ${item.description}`}
                  data-testid={`luggage-dec-${item.id}`}
                  disabled={count <= 0}
                  onClick={() => setCount(item.id, count - 1)}
                  className="inline-flex size-7 items-center justify-center rounded-md border border-[var(--color-border)] text-[var(--color-ink)] transition hover:bg-[var(--color-accent-soft)] disabled:cursor-not-allowed disabled:opacity-35"
                >
                  <Minus className="size-3.5" aria-hidden="true" />
                </button>
                <span
                  className="w-6 text-center text-sm font-semibold tabular-nums text-[var(--color-ink)]"
                  data-testid={`luggage-count-${item.id}`}
                >
                  {count}
                </span>
                <button
                  type="button"
                  aria-label={`Aumentar ${item.description}`}
                  data-testid={`luggage-inc-${item.id}`}
                  disabled={count >= MAX_LUGGAGE_COUNT}
                  onClick={() => setCount(item.id, count + 1)}
                  className="inline-flex size-7 items-center justify-center rounded-md border border-[var(--color-border)] text-[var(--color-ink)] transition hover:bg-[var(--color-accent-soft)] disabled:cursor-not-allowed disabled:opacity-35"
                >
                  <Plus className="size-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          )
        })}
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <TrunkPackPanel
          label="Carro A"
          car={car1}
          color={CAR1_COLOR}
          result={fitA}
          counts={counts}
          slot="a"
        />
        <TrunkPackPanel
          label="Carro B"
          car={car2}
          color={CAR2_COLOR}
          result={fitB}
          counts={counts}
          slot="b"
        />
      </div>
    </section>
  )
}
