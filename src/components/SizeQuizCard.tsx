import { Check, ChevronDown, Copy, HelpCircle, Sparkles } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { cars as defaultCars } from '../data/cars'
import { BODY_TYPE_LABELS, formatYearRange } from '../lib/labels'
import {
  formatQuizMetricValue,
  formatQuizShareText,
  generateQuizRound,
  loadBestStreak,
  saveBestStreak,
  type QuizCar,
  type QuizRound,
  type QuizWinner,
} from '../lib/sizeQuiz'
import type { CarModel } from '../types/car'

function initialRound(catalog: readonly CarModel[]): QuizRound | null {
  if (catalog.length < 2) return null
  return generateQuizRound(catalog)
}

export interface SizeQuizCardProps {
  /** Catalog to draw quiz rounds from (defaults to built-in cars). */
  catalog?: readonly CarModel[]
  /** Open Comparar with both cars from the current round. */
  onSelectPair?: (carAId: string, carBId: string) => void
  /** Start expanded (default true). */
  defaultOpen?: boolean
  className?: string
}

const COPIED_FEEDBACK_MS = 1800

function barPercent(value: number, other: number): number {
  const max = Math.max(value, other, 1)
  return Math.max(0, Math.min(100, Math.round((value / max) * 100)))
}

function OptionCard({
  slot,
  car,
  disabled,
  reveal,
  isWinner,
  selected,
  value,
  otherValue,
  metric,
  onPick,
}: {
  slot: QuizWinner
  car: QuizCar
  disabled: boolean
  reveal: boolean
  isWinner: boolean
  selected: boolean
  value: number
  otherValue: number
  metric: QuizRound['metric']
  onPick: () => void
}) {
  let stateClass =
    'border-[var(--color-border)] bg-[var(--color-bg)] hover:border-[var(--color-accent)]'
  if (reveal) {
    if (isWinner) {
      stateClass =
        'border-emerald-500/60 bg-emerald-500/10 ring-1 ring-emerald-500/30'
    } else if (selected) {
      stateClass = 'border-red-500/60 bg-red-500/10 ring-1 ring-red-500/30'
    } else {
      stateClass = 'border-[var(--color-border)] bg-[var(--color-bg)] opacity-80'
    }
  } else if (selected) {
    stateClass =
      'border-[var(--color-accent)] bg-[var(--color-accent-soft)] ring-1 ring-[var(--color-accent)]'
  }

  return (
    <button
      type="button"
      onClick={onPick}
      disabled={disabled}
      data-testid={`size-quiz-option-${slot}`}
      data-winner={reveal ? (isWinner ? 'true' : 'false') : undefined}
      aria-pressed={selected}
      className={`flex w-full flex-col gap-2 rounded-xl border px-3 py-3 text-left transition sm:px-3.5 ${stateClass} ${
        disabled && !reveal ? 'cursor-default' : ''
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate font-display text-sm font-semibold text-[var(--color-ink)] sm:text-base">
            {car.brand} {car.model}
          </p>
          <p className="text-xs text-[var(--color-muted)]">
            {formatYearRange(car.yearStart, car.yearEnd)} · {car.generation}
          </p>
        </div>
        <span
          className="shrink-0 rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-0.5 text-[10px] font-semibold tracking-wide text-[var(--color-muted)] uppercase"
          data-testid={`size-quiz-category-${slot}`}
        >
          {BODY_TYPE_LABELS[car.bodyType]}
        </span>
      </div>

      {reveal ? (
        <div className="mt-1" data-testid={`size-quiz-reveal-${slot}`}>
          <div className="mb-1 flex items-baseline justify-between gap-2">
            <span className="text-xs font-medium text-[var(--color-muted)]">
              {isWinner ? 'Maior' : 'Menor'}
            </span>
            <span
              className="text-sm font-semibold tabular-nums text-[var(--color-ink)]"
              data-testid={`size-quiz-value-${slot}`}
            >
              {formatQuizMetricValue(metric, value)}
            </span>
          </div>
          <div
            className="h-2 overflow-hidden rounded-full bg-[color-mix(in_oklab,var(--color-border)_70%,transparent)]"
            aria-hidden="true"
          >
            <div
              className={`h-full rounded-full transition-[width] duration-300 ease-out ${
                isWinner
                  ? 'bg-[var(--color-accent)]'
                  : 'bg-[color-mix(in_oklab,var(--color-muted)_55%,transparent)]'
              }`}
              style={{ width: `${barPercent(value, otherValue)}%` }}
              data-testid={`size-quiz-bar-${slot}`}
              data-bar-percent={barPercent(value, otherValue)}
            />
          </div>
        </div>
      ) : null}
    </button>
  )
}

/**
 * Compact “Quiz: Qual carro é maior?” card for the Rankings tab —
 * streak / record, two-option rounds, reveal bars, share + compare actions.
 */
export function SizeQuizCard({
  catalog = defaultCars,
  onSelectPair,
  defaultOpen = true,
  className,
}: SizeQuizCardProps) {
  const [open, setOpen] = useState(defaultOpen)
  const [streak, setStreak] = useState(0)
  const [bestStreak, setBestStreak] = useState(() => loadBestStreak())
  const [score, setScore] = useState(0)
  const [round, setRound] = useState<QuizRound | null>(() =>
    initialRound(catalog),
  )
  const [selection, setSelection] = useState<QuizWinner | null>(null)
  const [copied, setCopied] = useState(false)
  const copiedTimer = useRef<number | null>(null)

  useEffect(() => {
    return () => {
      if (copiedTimer.current !== null) {
        window.clearTimeout(copiedTimer.current)
      }
    }
  }, [])

  function handlePick(choice: QuizWinner) {
    if (!round || selection !== null) return
    setSelection(choice)

    if (choice === round.winner) {
      const nextStreak = streak + 1
      const nextScore = score + 1
      setStreak(nextStreak)
      setScore(nextScore)
      if (nextStreak > bestStreak) {
        setBestStreak(nextStreak)
        saveBestStreak(nextStreak)
      }
    } else {
      setStreak(0)
    }
  }

  function handleNextRound() {
    if (catalog.length < 2) return
    setRound(generateQuizRound(catalog))
    setSelection(null)
  }

  async function handleCopyScore() {
    const text = formatQuizShareText(score, streak, bestStreak)
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text)
      } else {
        window.prompt('Copie o placar:', text)
        return
      }
    } catch {
      window.prompt('Copie o placar:', text)
      return
    }

    setCopied(true)
    if (copiedTimer.current !== null) {
      window.clearTimeout(copiedTimer.current)
    }
    copiedTimer.current = window.setTimeout(() => {
      setCopied(false)
      copiedTimer.current = null
    }, COPIED_FEEDBACK_MS)
  }

  const revealed = selection !== null
  const correct = revealed && selection === round?.winner

  const rootClass = [
    'rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg)]',
    className,
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <section
      className={rootClass}
      data-testid="size-quiz-card"
      aria-labelledby="size-quiz-titulo"
    >
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-3 px-3 py-3 text-left sm:px-3.5"
        data-testid="size-quiz-toggle"
      >
        <span className="inline-flex min-w-0 items-start gap-2.5">
          <HelpCircle
            className="mt-0.5 size-5 shrink-0 text-[var(--color-accent)]"
            aria-hidden="true"
          />
          <span className="min-w-0">
            <h3
              id="size-quiz-titulo"
              className="font-display text-base font-semibold tracking-tight text-[var(--color-ink)] sm:text-lg"
            >
              Quiz: Qual carro é maior?
            </h3>
            <span className="mt-0.5 block text-xs text-[var(--color-muted)] sm:text-sm">
              Dois modelos, uma medida — chute sem olhar a ficha técnica.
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
          className="flex flex-col gap-3 border-t border-[var(--color-border)] px-3 py-3 sm:px-3.5"
          data-testid="size-quiz-panel"
        >
          <div
            className="flex flex-wrap items-center gap-2"
            data-testid="size-quiz-stats"
          >
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1 text-xs font-semibold text-[var(--color-ink)]">
              <Sparkles
                className="size-3.5 text-[var(--color-accent)]"
                aria-hidden="true"
              />
              Sequência{' '}
              <span
                className="tabular-nums"
                data-testid="size-quiz-streak"
              >
                {streak}
              </span>
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1 text-xs font-semibold text-[var(--color-ink)]">
              Recorde{' '}
              <span
                className="tabular-nums"
                data-testid="size-quiz-best"
              >
                {bestStreak}
              </span>
            </span>
            <span
              className="text-xs text-[var(--color-muted)]"
              data-testid="size-quiz-score"
            >
              Acertos: {score}
            </span>
          </div>

          {!round ? (
            <p
              className="rounded-xl border border-dashed border-[var(--color-border)] px-3 py-6 text-center text-sm text-[var(--color-muted)]"
              data-testid="size-quiz-empty"
            >
              Catálogo insuficiente para montar uma rodada.
            </p>
          ) : (
            <>
              <p
                className="font-display text-sm font-semibold text-[var(--color-ink)] sm:text-base"
                data-testid="size-quiz-question"
              >
                {round.question}
              </p>

              <div
                className="grid grid-cols-1 gap-2.5 sm:grid-cols-2"
                data-testid="size-quiz-options"
              >
                <OptionCard
                  slot="A"
                  car={round.carA}
                  disabled={revealed}
                  reveal={revealed}
                  isWinner={round.winner === 'A'}
                  selected={selection === 'A'}
                  value={round.valueA}
                  otherValue={round.valueB}
                  metric={round.metric}
                  onPick={() => handlePick('A')}
                />
                <OptionCard
                  slot="B"
                  car={round.carB}
                  disabled={revealed}
                  reveal={revealed}
                  isWinner={round.winner === 'B'}
                  selected={selection === 'B'}
                  value={round.valueB}
                  otherValue={round.valueA}
                  metric={round.metric}
                  onPick={() => handlePick('B')}
                />
              </div>

              {revealed ? (
                <div
                  className="flex flex-col gap-2.5"
                  data-testid="size-quiz-result"
                >
                  <p
                    className={`text-sm font-semibold ${
                      correct
                        ? 'text-emerald-700 dark:text-emerald-300'
                        : 'text-red-700 dark:text-red-300'
                    }`}
                    data-testid="size-quiz-feedback"
                  >
                    {correct
                      ? `Acertou! Diferença de ${round.diffFormatted}.`
                      : `Errou — diferença de ${round.diffFormatted}.`}
                  </p>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleNextRound}
                      className="rounded-lg bg-[var(--color-accent)] px-3 py-1.5 text-xs font-semibold text-[var(--color-on-accent)] transition hover:opacity-90"
                      data-testid="size-quiz-next"
                    >
                      Próxima rodada
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        void handleCopyScore()
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--color-ink)] transition hover:border-[var(--color-accent)]"
                      data-testid="size-quiz-copy"
                    >
                      {copied ? (
                        <Check className="size-3.5" aria-hidden="true" />
                      ) : (
                        <Copy className="size-3.5" aria-hidden="true" />
                      )}
                      {copied ? 'Copiado!' : 'Copiar placar'}
                    </button>
                    {onSelectPair ? (
                      <button
                        type="button"
                        onClick={() =>
                          onSelectPair(round.carA.id, round.carB.id)
                        }
                        className="rounded-lg border border-[var(--color-accent)] bg-[var(--color-accent-soft)] px-3 py-1.5 text-xs font-semibold text-[var(--color-accent)] transition hover:opacity-90"
                        data-testid="size-quiz-compare"
                      >
                        Comparar esses dois
                      </button>
                    ) : null}
                  </div>
                </div>
              ) : null}
            </>
          )}
        </div>
      ) : null}
    </section>
  )
}
