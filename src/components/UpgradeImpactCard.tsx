import { ArrowLeftRight } from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  computeUpgradeImpact,
  flipUpgradeDirection,
  type MetricTone,
  type TransitionKind,
  type UpgradeDirection,
} from '../lib/upgradeImpact'
import type { CarModel } from '../types/car'
import { CAR1_COLOR, CAR2_COLOR } from './ComparisonCanvas'

export interface UpgradeImpactCardProps {
  car1: CarModel
  car2: CarModel
  className?: string
}

const TRANSITION_STYLES: Record<TransitionKind, string> = {
  upgrade:
    'bg-amber-500/15 text-amber-800 dark:text-amber-200 ring-1 ring-amber-500/30',
  equivalent:
    'bg-[var(--color-accent-soft)] text-[var(--color-accent)] ring-1 ring-[var(--color-accent)]/25',
  downsize:
    'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 ring-1 ring-emerald-500/30',
}

const METRIC_TONE_STYLES: Record<MetricTone, string> = {
  positive:
    'border-emerald-500/30 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300',
  caution:
    'border-amber-500/30 bg-amber-500/10 text-amber-900 dark:text-amber-200',
  neutral:
    'border-[var(--color-border)] bg-[var(--color-bg)] text-[var(--color-muted)]',
}

const CALLOUT_TONE_STYLES: Record<MetricTone, string> = {
  positive: 'border-emerald-500/25 bg-emerald-500/8',
  caution: 'border-amber-500/25 bg-amber-500/8',
  neutral: 'border-[var(--color-border)] bg-[var(--color-bg)]',
}

/**
 * Interactive “Impacto da Troca de Carro” card: direction toggle, metric
 * pills, and practical Brazilian daily-driving callouts.
 */
export function UpgradeImpactCard({
  car1,
  car2,
  className,
}: UpgradeImpactCardProps) {
  const [direction, setDirection] = useState<UpgradeDirection>('a-to-b')

  const impact = useMemo(
    () => computeUpgradeImpact(car1, car2, direction),
    [car1, car2, direction],
  )

  const fromColor = direction === 'a-to-b' ? CAR1_COLOR : CAR2_COLOR
  const toColor = direction === 'a-to-b' ? CAR2_COLOR : CAR1_COLOR

  const rootClass = [
    'rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 sm:p-5',
    className,
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <section
      className={rootClass}
      data-testid="upgrade-impact-card"
      aria-labelledby="upgrade-impact-title"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2
              id="upgrade-impact-title"
              className="font-display text-xl font-bold tracking-tight text-[var(--color-ink)] sm:text-2xl"
            >
              Impacto da Troca de Carro
            </h2>
            <span
              className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${TRANSITION_STYLES[impact.transition]}`}
              data-testid="upgrade-impact-transition"
            >
              {impact.transitionLabel}
            </span>
          </div>
          <p className="mt-1 max-w-xl text-sm text-[var(--color-muted)]">
            Simule o upgrade ou o downsize no uso real: baliza, vaga, lombadas e
            porta-malas — com um clique para inverter a direção da troca.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setDirection((d) => flipUpgradeDirection(d))}
          className="no-print inline-flex shrink-0 items-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-2 text-sm font-semibold text-[var(--color-ink)] transition hover:bg-[var(--color-accent-soft)] hover:text-[var(--color-accent)]"
          data-testid="upgrade-impact-direction-toggle"
          aria-label={`Inverter direção: ${impact.directionToggleLabel}`}
        >
          <ArrowLeftRight className="size-4" aria-hidden="true" />
          {impact.directionToggleLabel}
        </button>
      </div>

      <p
        className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-[var(--color-ink)]"
        data-testid="upgrade-impact-direction-sentence"
      >
        <span className="inline-flex items-center gap-1.5 font-medium">
          <span
            className="size-2.5 rounded-full"
            style={{ backgroundColor: fromColor }}
            aria-hidden="true"
          />
          Saindo do {impact.currentLabel}
        </span>
        <span className="text-[var(--color-muted)]" aria-hidden="true">
          →
        </span>
        <span className="inline-flex items-center gap-1.5 font-medium">
          <span
            className="size-2.5 rounded-full"
            style={{ backgroundColor: toColor }}
            aria-hidden="true"
          />
          Indo para o {impact.nextLabel}
        </span>
      </p>

      <ul
        className="mt-4 flex list-none flex-wrap gap-2 p-0"
        data-testid="upgrade-impact-metrics"
        aria-label="Diferenças de medidas na troca"
      >
        {impact.metrics.map((metric) => (
          <li
            key={metric.id}
            className={`inline-flex max-w-full flex-col gap-0.5 rounded-lg border px-2.5 py-1.5 ${METRIC_TONE_STYLES[metric.tone]}`}
            data-testid={`upgrade-impact-metric-${metric.id}`}
            title={
              metric.estimated
                ? 'Valor estimado a partir do entre-eixos ou da largura com retrovisores típica.'
                : undefined
            }
          >
            <span className="text-[10px] font-semibold tracking-wide uppercase opacity-80">
              {metric.label}
              {metric.estimated ? ' · est.' : ''}
            </span>
            <span className="text-xs font-semibold tabular-nums sm:text-sm">
              {metric.display}
            </span>
          </li>
        ))}
      </ul>

      <ul
        className="mt-4 grid list-none gap-2 p-0 sm:grid-cols-2"
        data-testid="upgrade-impact-callouts"
        aria-label="Impactos práticos no dia a dia"
      >
        {impact.callouts.map((callout) => (
          <li
            key={callout.id}
            className={`rounded-xl border px-3 py-2.5 ${CALLOUT_TONE_STYLES[callout.tone]}`}
            data-testid={`upgrade-impact-callout-${callout.id}`}
          >
            <p className="text-xs font-semibold tracking-wide text-[var(--color-muted)] uppercase">
              {callout.title}
            </p>
            <p className="mt-1 text-sm leading-snug text-[var(--color-ink)]">
              {callout.text}
            </p>
          </li>
        ))}
      </ul>
    </section>
  )
}
