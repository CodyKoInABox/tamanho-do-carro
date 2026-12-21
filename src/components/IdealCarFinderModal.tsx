import { Sparkles, X } from 'lucide-react'
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { cars as defaultCars } from '../data/cars'
import { useCarReferencePhoto } from '../hooks/useCarReferencePhoto'
import {
  BODY_PREFERENCE_OPTIONS,
  DEFAULT_IDEAL_CAR_FINDER_INPUT,
  findIdealCars,
  GARAGE_SIZE_OPTIONS,
  PRIMARY_USE_OPTIONS,
  type IdealBodyPreference,
  type IdealCarFinderInput,
  type IdealCarMatch,
  type IdealGarageSize,
  type IdealPrimaryUse,
} from '../lib/idealCarFinder'
import { BODY_TYPE_LABELS, formatYearRange } from '../lib/labels'
import type { CarModel } from '../types/car'
import { CarGraphic } from './CarGraphic'

export interface IdealCarFinderModalProps {
  open: boolean
  onClose: () => void
  /** Place a match as Carro A. */
  onUseAsCar1: (carId: string) => void
  /** Place a match as Carro B. */
  onUseAsCar2: (carId: string) => void
  /** Open Comparar with a specific pair (used by “Comparar Top 2”). */
  onComparePair?: (car1Id: string, car2Id: string) => void
  /** Catalog to rank (custom + built-in). Defaults to built-in `cars`. */
  catalog?: readonly CarModel[]
}

/**
 * Live “Encontre o Carro Ideal” wizard: three pill groups update the top-6
 * recommendations instantly, with 1-click compare actions.
 */
export function IdealCarFinderModal({
  open,
  onClose,
  onUseAsCar1,
  onUseAsCar2,
  onComparePair,
  catalog = defaultCars,
}: IdealCarFinderModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)
  const titleId = useId()
  const descId = useId()

  const [answers, setAnswers] = useState<IdealCarFinderInput>(
    DEFAULT_IDEAL_CAR_FINDER_INPUT,
  )

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return

    if (open) {
      if (!dialog.open) dialog.showModal()
      requestAnimationFrame(() => closeRef.current?.focus())
    } else if (dialog.open) {
      dialog.close()
    }
  }, [open])

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return

    const handleClose = () => {
      onClose()
    }

    dialog.addEventListener('close', handleClose)
    return () => dialog.removeEventListener('close', handleClose)
  }, [onClose])

  // Light-dismiss fallback when `closedby` is unsupported.
  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog || !open) return
    if ('closedBy' in HTMLDialogElement.prototype) return

    let pressedOutside = false
    const outside = (event: PointerEvent) => {
      const rect = dialog.getBoundingClientRect()
      return (
        event.clientX < rect.left ||
        event.clientX > rect.right ||
        event.clientY < rect.top ||
        event.clientY > rect.bottom
      )
    }

    const onPointerDown = (event: PointerEvent) => {
      pressedOutside = outside(event)
    }
    const onPointerUp = (event: PointerEvent) => {
      if (pressedOutside && outside(event)) dialog.close()
    }

    dialog.addEventListener('pointerdown', onPointerDown)
    dialog.addEventListener('pointerup', onPointerUp)
    return () => {
      dialog.removeEventListener('pointerdown', onPointerDown)
      dialog.removeEventListener('pointerup', onPointerUp)
    }
  }, [open])

  const matches = useMemo(
    () => findIdealCars(catalog, answers, { limit: 6 }),
    [catalog, answers],
  )

  const topTwo = matches.slice(0, 2)

  function patchAnswers(patch: Partial<IdealCarFinderInput>) {
    setAnswers((prev) => ({ ...prev, ...patch }))
  }

  function handleCompareTop2() {
    if (topTwo.length < 2) return
    const [a, b] = topTwo
    if (onComparePair) {
      onComparePair(a!.car.id, b!.car.id)
    } else {
      onUseAsCar1(a!.car.id)
      onUseAsCar2(b!.car.id)
    }
    dialogRef.current?.close()
  }

  function handlePlaceA(carId: string) {
    onUseAsCar1(carId)
    dialogRef.current?.close()
  }

  function handlePlaceB(carId: string) {
    onUseAsCar2(carId)
    dialogRef.current?.close()
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-describedby={descId}
      aria-modal="true"
      closedby="any"
      className="car-picker-dialog m-0 max-h-[min(94vh,52rem)] w-[min(100vw-1.5rem,42rem)] max-w-[calc(100vw-1.5rem)] overflow-hidden rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-0 text-[var(--color-ink)] shadow-2xl open:flex open:flex-col"
      data-testid="ideal-car-finder-modal"
    >
      <header className="flex items-start justify-between gap-3 border-b border-[var(--color-border)] px-4 py-3 sm:px-5">
        <div className="flex min-w-0 items-start gap-2.5">
          <span
            className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl bg-[var(--color-accent-soft)] text-[var(--color-accent)]"
            aria-hidden="true"
          >
            <Sparkles className="size-4" strokeWidth={2.25} />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-semibold tracking-wide text-[var(--color-muted)] uppercase">
              Recomendação rápida
            </p>
            <h1
              id={titleId}
              className="font-display text-lg font-bold tracking-tight sm:text-xl"
            >
              Encontre o Carro Ideal
            </h1>
            <p
              id={descId}
              className="mt-0.5 text-sm text-[var(--color-muted)]"
            >
              3 respostas — ranking ao vivo no catálogo brasileiro.
            </p>
          </div>
        </div>
        <button
          ref={closeRef}
          type="button"
          onClick={() => dialogRef.current?.close()}
          className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl border border-[var(--color-border)] text-[var(--color-muted)] transition hover:bg-[var(--color-accent-soft)] hover:text-[var(--color-accent)]"
          aria-label="Fechar recomendação de carro ideal"
          data-testid="ideal-car-finder-close"
        >
          <X className="size-4" aria-hidden="true" strokeWidth={2.25} />
        </button>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <div className="flex flex-col gap-4 px-4 py-4 sm:px-5">
          <PillGroup
            legend="Sua vaga / garagem"
            testId="ideal-finder-garage"
          >
            {GARAGE_SIZE_OPTIONS.map((option) => (
              <PillButton
                key={option.id}
                active={answers.garageSize === option.id}
                onClick={() =>
                  patchAnswers({ garageSize: option.id as IdealGarageSize })
                }
                testId={`ideal-finder-garage-${option.id}`}
                label={option.label}
                hint={option.hint}
              />
            ))}
          </PillGroup>

          <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-[var(--color-ink)]">
            <input
              type="checkbox"
              checked={Boolean(answers.narrowSpot)}
              onChange={(event) =>
                patchAnswers({ narrowSpot: event.target.checked })
              }
              className="size-4 accent-[var(--color-accent)]"
              data-testid="ideal-finder-narrow-spot"
            />
            Vaga estreita (prefiro largura ≤ 182 cm)
          </label>

          <PillGroup legend="Uso principal" testId="ideal-finder-use">
            {PRIMARY_USE_OPTIONS.map((option) => (
              <PillButton
                key={option.id}
                active={answers.primaryUse === option.id}
                onClick={() =>
                  patchAnswers({ primaryUse: option.id as IdealPrimaryUse })
                }
                testId={`ideal-finder-use-${option.id}`}
                label={option.label}
                hint={option.hint}
              />
            ))}
          </PillGroup>

          <PillGroup
            legend="Tipo preferido"
            testId="ideal-finder-body"
          >
            {BODY_PREFERENCE_OPTIONS.map((option) => (
              <PillButton
                key={option.id}
                active={answers.bodyPreference === option.id}
                onClick={() =>
                  patchAnswers({
                    bodyPreference: option.id as IdealBodyPreference,
                  })
                }
                testId={`ideal-finder-body-${option.id}`}
                label={option.label}
              />
            ))}
          </PillGroup>
        </div>

        <section
          className="border-t border-[var(--color-border)] px-4 py-4 sm:px-5"
          aria-labelledby="ideal-finder-results-title"
          data-testid="ideal-finder-results"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2
                id="ideal-finder-results-title"
                className="font-display text-base font-semibold text-[var(--color-ink)]"
              >
                Top 6 para você
              </h2>
              <p
                className="mt-0.5 text-xs text-[var(--color-muted)]"
                aria-live="polite"
                data-testid="ideal-finder-result-count"
              >
                {matches.length}{' '}
                {matches.length === 1
                  ? 'recomendação atualizada'
                  : 'recomendações atualizadas'}
              </p>
            </div>

            <button
              type="button"
              disabled={topTwo.length < 2}
              onClick={handleCompareTop2}
              className="inline-flex items-center justify-center rounded-xl bg-[var(--color-accent)] px-3 py-2 text-xs font-semibold text-[var(--color-on-accent)] transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
              data-testid="ideal-finder-compare-top2"
            >
              Comparar Top 2
            </button>
          </div>

          {matches.length === 0 ? (
            <p className="mt-3 rounded-xl border border-dashed border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-6 text-center text-sm text-[var(--color-muted)]">
              Nenhum modelo combina com essas respostas.
            </p>
          ) : (
            <ul className="mt-3 flex flex-col gap-2.5">
              {matches.map((match, index) => (
                <li key={match.car.id}>
                  <MatchCard
                    match={match}
                    rank={index + 1}
                    onPlaceA={() => handlePlaceA(match.car.id)}
                    onPlaceB={() => handlePlaceB(match.car.id)}
                  />
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </dialog>
  )
}

function PillGroup({
  legend,
  testId,
  children,
}: {
  legend: string
  testId: string
  children: ReactNode
}) {
  return (
    <fieldset data-testid={testId}>
      <legend className="mb-2 text-xs font-semibold tracking-wide text-[var(--color-muted)] uppercase">
        {legend}
      </legend>
      <div className="flex flex-wrap gap-2" role="group" aria-label={legend}>
        {children}
      </div>
    </fieldset>
  )
}

function PillButton({
  active,
  onClick,
  testId,
  label,
  hint,
}: {
  active: boolean
  onClick: () => void
  testId: string
  label: string
  hint?: string
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      data-testid={testId}
      className={
        active
          ? 'rounded-full bg-[var(--color-accent)] px-3 py-1.5 text-left text-xs font-semibold text-[var(--color-on-accent)]'
          : 'rounded-full border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-1.5 text-left text-xs font-medium text-[var(--color-muted)] transition hover:border-[var(--color-accent)] hover:text-[var(--color-ink)]'
      }
    >
      <span className="block">{label}</span>
      {hint ? (
        <span
          className={
            active
              ? 'mt-0.5 block text-[10px] font-medium text-[color-mix(in_oklab,var(--color-on-accent)_85%,transparent)]'
              : 'mt-0.5 block text-[10px] font-medium text-[var(--color-muted)]'
          }
        >
          {hint}
        </span>
      ) : null}
    </button>
  )
}

function MatchCard({
  match,
  rank,
  onPlaceA,
  onPlaceB,
}: {
  match: IdealCarMatch
  rank: number
  onPlaceA: () => void
  onPlaceB: () => void
}) {
  const { car, score, reasons } = match

  return (
    <article
      className="flex gap-3 overflow-hidden rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-2.5 sm:p-3"
      data-testid={`ideal-finder-match-${car.id}`}
      data-rank={rank}
    >
      <MatchThumb car={car} />

      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate font-display text-sm font-semibold text-[var(--color-ink)]">
              <span className="mr-1.5 text-[var(--color-muted)] tabular-nums">
                #{rank}
              </span>
              {car.brand} {car.model}
            </p>
            <p className="text-xs text-[var(--color-muted)]">
              {formatYearRange(car.yearStart, car.yearEnd)} ·{' '}
              {BODY_TYPE_LABELS[car.bodyType]}
            </p>
          </div>
          <span
            className="shrink-0 rounded-full bg-[var(--color-accent-soft)] px-2.5 py-1 text-xs font-semibold tabular-nums text-[var(--color-accent)]"
            data-testid={`ideal-finder-score-${car.id}`}
          >
            {score}% match
          </span>
        </div>

        <ul
          className="flex flex-wrap gap-1.5"
          aria-label="Motivos da recomendação"
        >
          {reasons.map((reason) => (
            <li
              key={reason}
              className="rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-0.5 text-[11px] font-medium text-[var(--color-ink)]"
            >
              {reason}
            </li>
          ))}
        </ul>

        <div className="mt-auto flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={onPlaceA}
            className="rounded-lg bg-[var(--color-accent)] px-2.5 py-1.5 text-xs font-semibold text-[var(--color-on-accent)] transition hover:opacity-90"
            data-testid={`ideal-finder-place-a-${car.id}`}
          >
            Colocar em A
          </button>
          <button
            type="button"
            onClick={onPlaceB}
            className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1.5 text-xs font-semibold text-[var(--color-ink)] transition hover:border-[var(--color-accent)]"
            data-testid={`ideal-finder-place-b-${car.id}`}
          >
            Colocar em B
          </button>
        </div>
      </div>
    </article>
  )
}

function MatchThumb({ car }: { car: CarModel }) {
  const { photo, loading } = useCarReferencePhoto(car.id, { enabled: true })
  const [imgFailed, setImgFailed] = useState(false)
  const showPhoto = Boolean(photo?.imageUrl) && !imgFailed
  const silhouetteScale = 140 / Math.max(car.dimensions.lengthMm, 1)

  return (
    <div
      className="relative h-[4.75rem] w-[6.5rem] shrink-0 overflow-hidden rounded-lg bg-[color-mix(in_oklab,var(--color-grid)_70%,transparent)] sm:h-[5.25rem] sm:w-[7.5rem]"
      data-testid={`ideal-finder-thumb-${car.id}`}
    >
      {loading && !showPhoto ? (
        <div
          className="absolute inset-0 animate-pulse bg-[color-mix(in_oklab,var(--color-border)_50%,transparent)]"
          aria-hidden="true"
        />
      ) : null}

      {showPhoto ? (
        <img
          src={photo!.imageUrl}
          alt=""
          className="absolute inset-0 h-full w-full object-cover"
          loading="lazy"
          decoding="async"
          onError={() => setImgFailed(true)}
          data-testid={`ideal-finder-thumb-img-${car.id}`}
        />
      ) : (
        <div
          className="absolute inset-0 flex items-end justify-center px-2 pb-2 pt-3"
          data-testid={`ideal-finder-thumb-silhouette-${car.id}`}
        >
          <CarGraphic
            car={car}
            view="side"
            scale={silhouetteScale}
            color={car.visual.defaultColor}
            opacity={0.95}
            preferSilhouette
            label={`Silhueta de ${car.brand} ${car.model}`}
          />
        </div>
      )}
    </div>
  )
}
