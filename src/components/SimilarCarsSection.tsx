import { useMemo, useState } from 'react'
import { cars } from '../data/cars'
import { BODY_TYPE_LABELS } from '../lib/labels'
import {
  findSmartReplacements,
  SMART_GOAL_OPTIONS,
  type GoalChipTone,
  type SmartGoalId,
  type SmartReplacementMatch,
} from '../lib/similarity'
import type { CarModel } from '../types/car'
import { CarGraphic } from './CarGraphic'
import { CAR1_COLOR, CAR2_COLOR } from './ComparisonCanvas'

export interface SimilarCarsSectionProps {
  car1: CarModel
  car2: CarModel
  onCompareWithCar1: (carId: string) => void
  onCompareWithCar2: (carId: string) => void
  /** Combined catalog (custom + built-in) used for similarity search. */
  catalog?: readonly CarModel[]
  className?: string
}

type TargetSlot = 'a' | 'b'

const GOAL_CHIP_TONE_CLASS: Record<GoalChipTone, string> = {
  positive:
    'border-emerald-500/30 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300',
  caution:
    'border-amber-500/30 bg-amber-500/10 text-amber-900 dark:text-amber-200',
  neutral:
    'border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-muted)]',
}

function scrollToComparisonCanvas() {
  const canvas = document.querySelector('[data-testid="comparison-canvas"]')
  canvas?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

function goalHeadline(goalId: SmartGoalId): { title: string; blurb: string } {
  if (goalId === 'similar-size') {
    return {
      title: 'Carros de tamanho parecido',
      blurb:
        'Os 6 modelos mais próximos em comprimento, largura, altura e entre-eixos — prontos para trocar na comparação.',
    }
  }
  const option = SMART_GOAL_OPTIONS.find((goal) => goal.id === goalId)
  return {
    title: 'Substituto Inteligente',
    blurb:
      option?.description ??
      'Encontre carros brasileiros que melhoram o seu uso real com um clique.',
  }
}

function targetPhrase(goalId: SmartGoalId): string {
  switch (goalId) {
    case 'more-trunk':
      return 'Mais mala que'
    case 'smaller-garage':
      return 'Menores que'
    case 'higher-clearance':
      return 'Mais altos que'
    case 'narrower-spot':
      return 'Mais estreitos que'
    case 'city-agile':
      return 'Mais ágeis que'
    case 'similar-size':
    default:
      return 'Parecidos com'
  }
}

function emptyMessage(goalId: SmartGoalId): string {
  if (goalId === 'similar-size') {
    return 'Nenhum modelo parecido encontrado com esses filtros.'
  }
  return 'Nenhum substituto encontrado para esse objetivo com os filtros atuais.'
}

function MatchBadge({ match }: { match: SmartReplacementMatch }) {
  if (match.goalId === 'similar-size') {
    return (
      <span
        className="shrink-0 rounded-full bg-[var(--color-accent-soft)] px-2.5 py-1 text-xs font-semibold text-[var(--color-accent)]"
        data-testid={`similar-pct-${match.car.id}`}
      >
        {match.similarityPct}% parecido
      </span>
    )
  }

  const primary = match.goalChips[0]
  if (!primary) return null

  return (
    <span
      className={`shrink-0 rounded-full border px-2.5 py-1 text-xs font-semibold tabular-nums ${GOAL_CHIP_TONE_CLASS[primary.tone]}`}
      data-testid={`similar-goal-badge-${match.car.id}`}
    >
      {primary.label}
    </span>
  )
}

/**
 * Discover catalog cars with similar exterior dimensions to Carro A or B,
 * or smart goal-based replacements (Substituto Inteligente).
 * Quick actions swap the opposite comparison slot and scroll back to the canvas.
 */
export function SimilarCarsSection({
  car1,
  car2,
  onCompareWithCar1,
  onCompareWithCar2,
  catalog = cars,
  className,
}: SimilarCarsSectionProps) {
  const [targetSlot, setTargetSlot] = useState<TargetSlot>('a')
  const [sameBodyType, setSameBodyType] = useState(false)
  const [goal, setGoal] = useState<SmartGoalId>('similar-size')

  const target = targetSlot === 'a' ? car1 : car2
  const targetColor = targetSlot === 'a' ? CAR1_COLOR : CAR2_COLOR
  const { title, blurb } = goalHeadline(goal)

  const matches = useMemo(
    () =>
      findSmartReplacements(target, catalog, {
        limit: 6,
        excludeIds: [car1.id, car2.id],
        sameBodyType,
        goal,
      }),
    [target, car1.id, car2.id, sameBodyType, catalog, goal],
  )

  function handleCompareWithA(carId: string) {
    // Keep Carro A; put the discovered car in the other slot (B).
    onCompareWithCar2(carId)
    scrollToComparisonCanvas()
  }

  function handleCompareWithB(carId: string) {
    // Keep Carro B; put the discovered car in the other slot (A).
    onCompareWithCar1(carId)
    scrollToComparisonCanvas()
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
      data-testid="similar-cars-section"
      aria-labelledby="similar-cars-title"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p
            className="text-xs font-semibold tracking-[0.08em] text-[var(--color-muted)] uppercase"
            data-testid="similar-smart-eyebrow"
          >
            Substituto Inteligente
          </p>
          <h2
            id="similar-cars-title"
            className="mt-1 font-display text-xl font-bold tracking-tight text-[var(--color-ink)] sm:text-2xl"
          >
            {title}
          </h2>
          <p className="mt-1 max-w-xl text-sm text-[var(--color-muted)]">
            {blurb}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <fieldset data-testid="similar-target-toggle">
            <legend className="sr-only">Referência de tamanho</legend>
            <div className="inline-flex gap-1 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-1">
              {(
                [
                  { id: 'a' as const, label: 'Carro A', color: CAR1_COLOR },
                  { id: 'b' as const, label: 'Carro B', color: CAR2_COLOR },
                ] as const
              ).map((option) => {
                const active = option.id === targetSlot
                return (
                  <button
                    key={option.id}
                    type="button"
                    aria-pressed={active}
                    data-testid={`similar-target-${option.id}`}
                    onClick={() => setTargetSlot(option.id)}
                    className={
                      active
                        ? 'inline-flex items-center gap-1.5 rounded-lg bg-[var(--color-accent)] px-3 py-1.5 text-sm font-semibold text-[var(--color-on-accent)]'
                        : 'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium text-[var(--color-muted)] transition hover:bg-[var(--color-accent-soft)] hover:text-[var(--color-ink)]'
                    }
                  >
                    <span
                      className="size-2 rounded-full"
                      style={{ backgroundColor: option.color }}
                      aria-hidden="true"
                    />
                    {option.label}
                  </button>
                )
              })}
            </div>
          </fieldset>

          <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-[var(--color-ink)]">
            <input
              type="checkbox"
              checked={sameBodyType}
              onChange={(event) => setSameBodyType(event.target.checked)}
              className="size-4 accent-[var(--color-accent)]"
              data-testid="similar-same-body"
            />
            Mesma carroceria
          </label>
        </div>
      </div>

      <fieldset className="mt-4" data-testid="similar-goal-chips">
        <legend className="sr-only">Objetivo do substituto inteligente</legend>
        <div className="flex flex-wrap gap-2">
          {SMART_GOAL_OPTIONS.map((option) => {
            const active = option.id === goal
            return (
              <button
                key={option.id}
                type="button"
                aria-pressed={active}
                title={option.description}
                data-testid={`similar-goal-${option.id}`}
                onClick={() => setGoal(option.id)}
                className={
                  active
                    ? 'rounded-lg bg-[var(--color-accent)] px-3 py-1.5 text-xs font-semibold text-[var(--color-on-accent)] sm:text-sm'
                    : 'rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-1.5 text-xs font-medium text-[var(--color-muted)] transition hover:border-[var(--color-accent)] hover:text-[var(--color-ink)] sm:text-sm'
                }
              >
                {option.label}
              </button>
            )
          })}
        </div>
      </fieldset>

      <p
        className="mt-4 text-sm text-[var(--color-muted)]"
        data-testid="similar-target-label"
      >
        {targetPhrase(goal)}{' '}
        <span className="font-semibold text-[var(--color-ink)]">
          <span
            className="mr-1.5 inline-block size-2 rounded-full align-middle"
            style={{ backgroundColor: targetColor }}
            aria-hidden="true"
          />
          {target.brand} {target.model}
        </span>
      </p>

      {matches.length === 0 ? (
        <p
          className="mt-5 rounded-xl border border-dashed border-[var(--color-border)] bg-[var(--color-bg)] px-4 py-8 text-center text-sm text-[var(--color-muted)]"
          data-testid="similar-cars-empty"
        >
          {emptyMessage(goal)}
        </p>
      ) : (
        <ul
          className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-3"
          data-testid="similar-cars-grid"
          aria-label={title}
        >
          {matches.map((match) => {
            const scale =
              180 / Math.max(match.car.dimensions.lengthMm, 1)

            return (
              <li key={match.car.id}>
                <article
                  className="flex h-full flex-col gap-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-3.5"
                  data-testid={`similar-card-${match.car.id}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="font-display text-base font-semibold text-[var(--color-ink)]">
                        {match.car.brand} {match.car.model}
                      </h3>
                      <p className="mt-0.5 text-xs text-[var(--color-muted)]">
                        {BODY_TYPE_LABELS[match.car.bodyType]}
                      </p>
                    </div>
                    <MatchBadge match={match} />
                  </div>

                  <div
                    className="flex min-h-[4.5rem] items-end justify-center rounded-lg bg-[color-mix(in_oklab,var(--color-grid)_55%,transparent)] px-3 py-2"
                    data-testid={`similar-silhouette-${match.car.id}`}
                  >
                    <CarGraphic
                      car={match.car}
                      view="side"
                      scale={scale}
                      color={match.car.visual.defaultColor}
                      opacity={0.95}
                      preferSilhouette
                      label={`Silhueta de ${match.car.brand} ${match.car.model}`}
                    />
                  </div>

                  <ul
                    className="flex list-none flex-wrap gap-1.5 p-0"
                    data-testid={`similar-deltas-${match.car.id}`}
                  >
                    {match.goalChips.map((chip) => (
                      <li
                        key={chip.key}
                        className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-semibold tabular-nums ${GOAL_CHIP_TONE_CLASS[chip.tone]}`}
                        data-testid={`similar-chip-${match.car.id}-${chip.key}`}
                      >
                        {chip.label}
                      </li>
                    ))}
                  </ul>

                  <div className="mt-auto flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => handleCompareWithA(match.car.id)}
                      className="rounded-lg bg-[var(--color-accent)] px-2.5 py-1.5 text-xs font-semibold text-[var(--color-on-accent)] transition hover:opacity-90"
                      data-testid={`similar-compare-a-${match.car.id}`}
                    >
                      Comparar com A
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCompareWithB(match.car.id)}
                      className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1.5 text-xs font-semibold text-[var(--color-ink)] transition hover:border-[var(--color-accent)]"
                      data-testid={`similar-compare-b-${match.car.id}`}
                    >
                      Comparar com B
                    </button>
                  </div>
                </article>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
