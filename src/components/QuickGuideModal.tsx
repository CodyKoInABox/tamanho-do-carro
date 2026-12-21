import {
  ArrowLeft,
  ArrowRight,
  CircleHelp,
  Layers,
  Luggage,
  ParkingSquare,
  Share2,
  X,
} from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import {
  QUICK_GUIDE_STEP_COUNT,
  clampQuickGuideStep,
  getQuickGuideStep,
  markQuickGuideSeen,
  type QuickGuideActionId,
} from '../lib/quickGuide'

const STEP_ICONS = [Layers, ParkingSquare, Luggage, Share2] as const

export interface QuickGuideModalProps {
  open: boolean
  onClose: () => void
  /** Optional: jump into the feature described by the current step. */
  onAction?: (actionId: QuickGuideActionId) => void
  /** Start on a specific 0-based step when opening. */
  initialStep?: number
}

/**
 * Compact 4-step feature tour ("Guia rápido") with Next/Prev, step dots,
 * "Pular", and optional "Testar agora" quick actions. Marks the guide as
 * seen on any close/skip so it never auto-pops again.
 */
export function QuickGuideModal({
  open,
  onClose,
  onAction,
  initialStep = 0,
}: QuickGuideModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)
  const titleId = useId()
  const descId = useId()
  const [stepIndex, setStepIndex] = useState(() =>
    clampQuickGuideStep(initialStep),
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
      markQuickGuideSeen()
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

  const step = getQuickGuideStep(stepIndex)
  const isFirst = stepIndex === 0
  const isLast = stepIndex === QUICK_GUIDE_STEP_COUNT - 1
  const StepIcon = STEP_ICONS[stepIndex] ?? CircleHelp

  function finishAndClose() {
    markQuickGuideSeen()
    dialogRef.current?.close()
  }

  function handleAction() {
    if (!step.actionId || !onAction) return
    markQuickGuideSeen()
    onAction(step.actionId)
    dialogRef.current?.close()
  }

  return (
    <dialog
      ref={dialogRef}
      closedby="any"
      className="car-picker-dialog m-auto w-[min(100%,28rem)] max-w-[calc(100vw-2rem)] rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-0 text-[var(--color-ink)] shadow-xl"
      aria-labelledby={titleId}
      aria-describedby={descId}
      data-testid="quick-guide-modal"
    >
      <div className="flex items-start justify-between gap-3 border-b border-[var(--color-border)] px-5 py-4">
        <div className="flex min-w-0 items-center gap-2.5">
          <span
            className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-[var(--color-accent-soft)] text-[var(--color-accent)]"
            aria-hidden="true"
          >
            <CircleHelp className="size-4" strokeWidth={2.25} />
          </span>
          <div className="min-w-0">
            <h2
              id={titleId}
              className="font-display text-lg font-bold tracking-tight"
            >
              Guia rápido
            </h2>
            <p className="text-sm text-[var(--color-muted)]">
              Dicas · passo {stepIndex + 1} de {QUICK_GUIDE_STEP_COUNT}
            </p>
          </div>
        </div>
        <button
          ref={closeRef}
          type="button"
          onClick={finishAndClose}
          className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl border border-[var(--color-border)] text-[var(--color-muted)] transition hover:bg-[var(--color-accent-soft)] hover:text-[var(--color-accent)]"
          aria-label="Fechar guia rápido"
          data-testid="quick-guide-close"
        >
          <X className="size-4" aria-hidden="true" strokeWidth={2.25} />
        </button>
      </div>

      <div className="flex flex-col gap-4 px-5 py-5">
        <div
          className="flex items-start gap-3"
          data-testid={`quick-guide-step-${step.id}`}
        >
          <span
            className="mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] text-[var(--color-accent)]"
            aria-hidden="true"
          >
            <StepIcon className="size-5" strokeWidth={2.25} />
          </span>
          <div className="min-w-0">
            <h3 className="font-display text-base font-bold tracking-tight text-[var(--color-ink)]">
              {step.title}
            </h3>
            <p
              id={descId}
              className="mt-1.5 text-sm leading-relaxed text-[var(--color-muted)]"
            >
              {step.body}
            </p>
          </div>
        </div>

        {step.actionLabel && step.actionId && onAction ? (
          <button
            type="button"
            onClick={handleAction}
            className="inline-flex w-full items-center justify-center rounded-xl bg-[var(--color-accent)] px-4 py-2.5 text-sm font-semibold text-[var(--color-on-accent)] transition hover:opacity-90"
            data-testid="quick-guide-action"
          >
            {step.actionLabel}
          </button>
        ) : null}

        <div
          className="flex items-center justify-center gap-2"
          role="tablist"
          aria-label="Passos do guia"
          data-testid="quick-guide-dots"
        >
          {Array.from({ length: QUICK_GUIDE_STEP_COUNT }, (_, index) => {
            const active = index === stepIndex
            return (
              <button
                key={index}
                type="button"
                role="tab"
                aria-selected={active}
                aria-label={`Ir para o passo ${index + 1}`}
                onClick={() => setStepIndex(index)}
                className={
                  active
                    ? 'size-2.5 rounded-full bg-[var(--color-accent)] transition'
                    : 'size-2.5 rounded-full bg-[var(--color-border)] transition hover:bg-[var(--color-muted)]'
                }
                data-testid={`quick-guide-dot-${index}`}
              />
            )
          })}
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 border-t border-[var(--color-border)] px-4 py-3">
        <button
          type="button"
          onClick={finishAndClose}
          className="rounded-xl px-3 py-2 text-sm font-medium text-[var(--color-muted)] transition hover:bg-[var(--color-accent-soft)] hover:text-[var(--color-accent)]"
          data-testid="quick-guide-skip"
        >
          Pular
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setStepIndex((current) => Math.max(0, current - 1))}
            disabled={isFirst}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm font-medium text-[var(--color-ink)] transition hover:bg-[var(--color-accent-soft)] hover:text-[var(--color-accent)] disabled:cursor-not-allowed disabled:opacity-40"
            data-testid="quick-guide-prev"
          >
            <ArrowLeft className="size-4" aria-hidden="true" strokeWidth={2.25} />
            Anterior
          </button>
          {isLast ? (
            <button
              type="button"
              onClick={finishAndClose}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--color-accent)] px-3 py-2 text-sm font-semibold text-[var(--color-on-accent)] transition hover:opacity-90"
              data-testid="quick-guide-finish"
            >
              Concluir
            </button>
          ) : (
            <button
              type="button"
              onClick={() =>
                setStepIndex((current) =>
                  Math.min(QUICK_GUIDE_STEP_COUNT - 1, current + 1),
                )
              }
              className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--color-accent)] px-3 py-2 text-sm font-semibold text-[var(--color-on-accent)] transition hover:opacity-90"
              data-testid="quick-guide-next"
            >
              Próximo
              <ArrowRight
                className="size-4"
                aria-hidden="true"
                strokeWidth={2.25}
              />
            </button>
          )}
        </div>
      </div>
    </dialog>
  )
}
