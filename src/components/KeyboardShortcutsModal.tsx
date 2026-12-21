import { Keyboard, X } from 'lucide-react'
import { useEffect, useId, useRef } from 'react'
import { KEYBOARD_SHORTCUTS } from '../lib/keyboardShortcuts'

export interface KeyboardShortcutsModalProps {
  open: boolean
  onClose: () => void
}

/**
 * Help overlay listing comparison keyboard shortcuts in Portuguese.
 */
export function KeyboardShortcutsModal({
  open,
  onClose,
}: KeyboardShortcutsModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const titleId = useId()

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return

    if (open) {
      if (!dialog.open) dialog.showModal()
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

  return (
    <dialog
      ref={dialogRef}
      closedby="any"
      className="car-picker-dialog m-auto w-[min(100%,28rem)] max-w-[calc(100vw-2rem)] rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-0 text-[var(--color-ink)] shadow-xl"
      aria-labelledby={titleId}
      data-testid="keyboard-shortcuts-modal"
    >
      <div className="flex items-start justify-between gap-3 border-b border-[var(--color-border)] px-5 py-4">
        <div className="flex min-w-0 items-center gap-2.5">
          <span
            className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-[var(--color-accent-soft)] text-[var(--color-accent)]"
            aria-hidden="true"
          >
            <Keyboard className="size-4" strokeWidth={2.25} />
          </span>
          <div className="min-w-0">
            <h2
              id={titleId}
              className="font-display text-lg font-bold tracking-tight"
            >
              Atalhos de teclado
            </h2>
            <p className="text-sm text-[var(--color-muted)]">
              Comparação visual — atalhos globais
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl border border-[var(--color-border)] text-[var(--color-muted)] transition hover:bg-[var(--color-accent-soft)] hover:text-[var(--color-accent)]"
          aria-label="Fechar atalhos de teclado"
          data-testid="keyboard-shortcuts-close"
        >
          <X className="size-4" aria-hidden="true" strokeWidth={2.25} />
        </button>
      </div>

      <ul
        className="flex max-h-[min(70vh,28rem)] flex-col gap-1 overflow-y-auto px-3 py-3"
        data-testid="keyboard-shortcuts-list"
      >
        {KEYBOARD_SHORTCUTS.map((row) => (
          <li
            key={row.keys.join('+') + row.description}
            className="flex items-center justify-between gap-3 rounded-xl px-2.5 py-2"
          >
            <span className="text-sm text-[var(--color-ink)]">
              {row.description}
            </span>
            <span className="flex shrink-0 items-center gap-1">
              {row.keys.map((key) => (
                <kbd
                  key={key}
                  className="inline-flex min-w-7 items-center justify-center rounded-md border border-[var(--color-border)] bg-[var(--color-bg)] px-2 py-1 font-mono text-xs font-semibold text-[var(--color-ink)] shadow-[inset_0_-1px_0_var(--color-border)]"
                >
                  {key}
                </kbd>
              ))}
            </span>
          </li>
        ))}
      </ul>
    </dialog>
  )
}
