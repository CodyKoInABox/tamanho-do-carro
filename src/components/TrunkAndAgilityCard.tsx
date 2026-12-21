import { useMemo, useState } from 'react'
import { formatAreaDelta, formatAreaM2 } from '../lib/format'
import {
  URBAN_AGILITY_DISCLAIMER,
  compareTrunkAndAgility,
  formatTrunkAdvantageBadge,
  type LuggageKind,
  type TrunkSideSummary,
} from '../lib/trunkCompare'
import type { CarModel } from '../types/car'
import { CAR1_COLOR, CAR2_COLOR } from './ComparisonCanvas'
import { SpaceEfficiencyCard } from './SpaceEfficiencyCard'
import { LuggageSimulator } from './LuggageSimulator'
import { PickupBedCard } from './PickupBedCard'

export interface TrunkAndAgilityCardProps {
  car1: CarModel
  car2: CarModel
  className?: string
}

type LuggageToggle = LuggageKind

const LUGGAGE_OPTIONS: { id: LuggageToggle; label: string }[] = [
  { id: 'large', label: 'Malas grandes' },
  { id: 'carry-on', label: 'Malas de bordo' },
]

function bagCount(side: TrunkSideSummary, kind: LuggageToggle): number | null {
  return kind === 'large' ? side.largeBags : side.carryOnBags
}

function LuggageBagIcon({
  filled,
  label,
}: {
  filled: boolean
  label: string
}) {
  return (
    <svg
      viewBox="0 0 32 40"
      width="22"
      height="28"
      aria-hidden="true"
      className={
        filled
          ? 'text-[var(--color-ink)]'
          : 'text-[var(--color-muted)] opacity-35'
      }
      data-testid={filled ? 'luggage-icon-filled' : 'luggage-icon-empty'}
    >
      <title>{label}</title>
      {/* Handle */}
      <path
        d="M11 8 V5.5 A5 5 0 0 1 21 5.5 V8"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      {/* Body */}
      <rect
        x="6"
        y="8"
        width="20"
        height="28"
        rx="3.5"
        fill={filled ? 'currentColor' : 'none'}
        stroke="currentColor"
        strokeWidth="2"
        opacity={filled ? 0.85 : 1}
      />
      {/* Accent stripe on filled bags */}
      {filled && (
        <rect x="6" y="18" width="20" height="3" fill="var(--color-bg)" opacity="0.35" />
      )}
    </svg>
  )
}

function LuggageRow({
  count,
  kind,
  color,
  slot,
}: {
  count: number | null
  kind: LuggageToggle
  color: string
  slot: 'a' | 'b'
}) {
  if (count === null) {
    return (
      <p
        className="text-sm text-[var(--color-muted)]"
        data-testid={`trunk-luggage-fallback-${slot}`}
      >
        Volume não registrado
      </p>
    )
  }

  const kindLabel = kind === 'large' ? 'mala grande' : 'mala de bordo'
  const displayCount = Math.min(count, 12)
  const overflow = count > displayCount ? count - displayCount : 0

  return (
    <div data-testid={`trunk-luggage-${slot}`}>
      <div
        className="flex flex-wrap items-end gap-1"
        style={{ color }}
        aria-label={`${count} ${kindLabel}${count === 1 ? '' : 's'}`}
      >
        {Array.from({ length: displayCount }, (_, i) => (
          <LuggageBagIcon
            key={i}
            filled
            label={`${kindLabel} ${i + 1}`}
          />
        ))}
        {overflow > 0 && (
          <span
            className="mb-0.5 ml-1 text-sm font-semibold tabular-nums text-[var(--color-ink)]"
            data-testid={`trunk-luggage-overflow-${slot}`}
          >
            +{overflow}
          </span>
        )}
        {count === 0 && (
          <span className="text-sm text-[var(--color-muted)]">Nenhuma mala completa</span>
        )}
      </div>
      <p className="mt-1.5 text-xs text-[var(--color-muted)]">
        ≈ {count.toLocaleString('pt-BR')}{' '}
        {kind === 'large' ? 'malas grandes (~90 L)' : 'malas de bordo (~42 L)'}
      </p>
    </div>
  )
}

function TrunkSidePanel({
  side,
  slot,
  color,
  luggageKind,
  showAdvantage,
  advantageBadge,
}: {
  side: TrunkSideSummary
  slot: 'a' | 'b'
  color: string
  luggageKind: LuggageToggle
  showAdvantage: boolean
  advantageBadge: string | null
}) {
  const litersLabel =
    side.liters !== undefined
      ? `${side.liters.toLocaleString('pt-BR')} L`
      : '—'

  return (
    <article
      className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-3.5 sm:p-4"
      data-testid={`trunk-side-${slot}`}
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
        {showAdvantage && advantageBadge && (
          <span
            className="inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ring-1"
            style={{
              color,
              backgroundColor: `${color}18`,
              boxShadow: `inset 0 0 0 1px ${color}40`,
            }}
            data-testid={`trunk-advantage-${slot}`}
          >
            {advantageBadge}
          </span>
        )}
      </div>

      <div className="mt-4">
        <div className="flex items-baseline justify-between gap-2">
          <p className="text-sm font-medium text-[var(--color-ink)]">
            {side.volumeLabel}
          </p>
          <p
            className="tabular-nums text-lg font-semibold text-[var(--color-ink)]"
            data-testid={`trunk-liters-${slot}`}
          >
            {litersLabel}
          </p>
        </div>

        <div
          className="mt-2 h-3 overflow-hidden rounded-full bg-[var(--color-grid)]"
          data-testid={`trunk-bar-${slot}`}
          role="meter"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(side.ratio * 100)}
          aria-label={`Proporção do ${side.volumeLabel.toLowerCase()}`}
        >
          <div
            className="h-full rounded-full transition-[width] duration-500 ease-out"
            style={{
              width: `${Math.max(side.ratio * 100, side.hasLiters ? 2 : 0)}%`,
              backgroundColor: color,
            }}
          />
        </div>

        {side.hasLiters && side.groceryBags !== null && (
          <p
            className="mt-2 text-xs text-[var(--color-muted)]"
            data-testid={`trunk-grocery-${slot}`}
          >
            ≈ {side.groceryBags.toLocaleString('pt-BR')} sacolas grandes de
            supermercado (~25 L)
          </p>
        )}

        {!side.hasLiters && (
          <p
            className="mt-2 text-xs text-[var(--color-muted)]"
            data-testid={`trunk-missing-note-${slot}`}
          >
            {side.volumeLabel === 'Caçamba'
              ? 'Volume da caçamba não registrado em litros neste catálogo.'
              : 'Porta-malas sem volume registrado neste catálogo.'}
          </p>
        )}
      </div>

      <div className="mt-4 border-t border-[var(--color-border)] pt-3">
        <LuggageRow
          count={bagCount(side, luggageKind)}
          kind={luggageKind}
          color={color}
          slot={slot}
        />
      </div>
    </article>
  )
}

/**
 * Visual porta-malas / caçamba comparison with luggage equivalents and a
 * compact urban footprint + agility row for the Comparar tab.
 */
export function TrunkAndAgilityCard({
  car1,
  car2,
  className,
}: TrunkAndAgilityCardProps) {
  const [luggageKind, setLuggageKind] = useState<LuggageToggle>('large')

  const comparison = useMemo(
    () => compareTrunkAndAgility(car1, car2),
    [car1, car2],
  )

  const advantageBadge =
    comparison.deltaLiters !== null
      ? formatTrunkAdvantageBadge(
          Math.abs(comparison.deltaLiters),
          comparison.deltaPct === null
            ? null
            : Math.abs(comparison.deltaPct),
        )
      : null

  // Badge always shows the positive advantage for the winning side.
  // For ties, show 0 L on neither (or both) — we skip badges on tie.
  const showAdvantageA = comparison.advantage === 'a'
  const showAdvantageB = comparison.advantage === 'b'

  const rootClass = [
    'rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 sm:p-5',
    className,
  ]
    .filter(Boolean)
    .join(' ')

  const bothMissing = !comparison.a.hasLiters && !comparison.b.hasLiters

  return (
    <section
      className={rootClass}
      data-testid="trunk-and-agility-card"
      aria-labelledby="trunk-agility-title"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2
            id="trunk-agility-title"
            className="font-display text-xl font-bold tracking-tight text-[var(--color-ink)] sm:text-2xl"
          >
            Porta-malas visual & agilidade urbana
          </h2>
          <p className="mt-1 max-w-xl text-sm text-[var(--color-muted)]">
            Volume em litros traduzido em malas e sacolas, mais a área ocupada
            e uma estimativa de manobrabilidade na cidade.
          </p>
        </div>

        <fieldset data-testid="luggage-kind-toggle">
          <legend className="sr-only">Tipo de mala para a equivalência</legend>
          <div className="inline-flex gap-1 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-1">
            {LUGGAGE_OPTIONS.map((option) => {
              const active = option.id === luggageKind
              return (
                <button
                  key={option.id}
                  type="button"
                  aria-pressed={active}
                  data-testid={`luggage-kind-${option.id}`}
                  onClick={() => setLuggageKind(option.id)}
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

      {bothMissing && (
        <p
          className="mt-4 rounded-xl border border-dashed border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-2.5 text-sm text-[var(--color-muted)]"
          data-testid="trunk-both-missing-note"
        >
          Nenhum dos dois modelos tem volume de carga registrado em litros —
          comum em picapes (caçamba). A comparação de agilidade urbana abaixo
          continua válida.
        </p>
      )}

      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        <TrunkSidePanel
          side={comparison.a}
          slot="a"
          color={CAR1_COLOR}
          luggageKind={luggageKind}
          showAdvantage={showAdvantageA}
          advantageBadge={advantageBadge}
        />
        <TrunkSidePanel
          side={comparison.b}
          slot="b"
          color={CAR2_COLOR}
          luggageKind={luggageKind}
          showAdvantage={showAdvantageB}
          advantageBadge={advantageBadge}
        />
      </div>

      <div className="mt-5">
        <LuggageSimulator car1={car1} car2={car2} />
      </div>

      <div className="mt-5">
        <PickupBedCard car1={car1} car2={car2} />
      </div>

      <div
        className="mt-5 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-3.5 sm:p-4"
        data-testid="agility-footprint-row"
      >
        <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
          <h3 className="font-display text-base font-semibold text-[var(--color-ink)]">
            Área ocupada & agilidade na cidade
          </h3>
          <p className="text-xs text-[var(--color-muted)]">
            {URBAN_AGILITY_DISCLAIMER}
          </p>
        </div>

        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {(
            [
              { side: comparison.a, slot: 'a' as const, color: CAR1_COLOR },
              { side: comparison.b, slot: 'b' as const, color: CAR2_COLOR },
            ] as const
          ).map(({ side, slot, color }) => (
            <div
              key={slot}
              className="flex flex-col gap-1"
              data-testid={`agility-side-${slot}`}
            >
              <p className="text-xs font-medium text-[var(--color-muted)]">
                <span
                  className="mr-1.5 inline-block size-2 rounded-full align-middle"
                  style={{ backgroundColor: color }}
                  aria-hidden="true"
                />
                {side.brand} {side.model}
              </p>
              <p
                className="tabular-nums text-sm font-semibold text-[var(--color-ink)]"
                data-testid={`footprint-${slot}`}
              >
                {formatAreaM2(side.footprintM2)}
              </p>
              <p
                className="text-sm font-medium text-[var(--color-ink)]"
                data-testid={`agility-tier-${slot}`}
              >
                {side.agilityTier}
              </p>
            </div>
          ))}
        </div>

        <p
          className="mt-3 text-xs tabular-nums text-[var(--color-muted)]"
          data-testid="footprint-delta"
        >
          Δ área (A − B):{' '}
          {formatAreaDelta(comparison.a.footprintM2, comparison.b.footprintM2)}
        </p>
      </div>

      <div className="mt-5">
        <SpaceEfficiencyCard car1={car1} car2={car2} />
      </div>
    </section>
  )
}
