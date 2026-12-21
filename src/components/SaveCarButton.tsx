import { Star } from 'lucide-react'

export interface SaveCarButtonProps {
  carId: string
  carLabel: string
  saved: boolean
  onToggle: (carId: string) => void
  /** Compact icon-only control for dense rows. */
  compact?: boolean
  testId?: string
  className?: string
}

/**
 * Subtle star toggle to save / remove a car from Minha Garagem.
 */
export function SaveCarButton({
  carId,
  carLabel,
  saved,
  onToggle,
  compact = false,
  testId,
  className,
}: SaveCarButtonProps) {
  const label = saved
    ? `Remover ${carLabel} da garagem`
    : `Salvar ${carLabel} na garagem`

  return (
    <button
      type="button"
      onClick={() => onToggle(carId)}
      aria-pressed={saved}
      aria-label={label}
      title={saved ? 'Salvo' : 'Salvar na garagem'}
      data-testid={testId ?? `save-car-${carId}`}
      data-saved={saved ? 'true' : 'false'}
      className={
        className ??
        (compact
          ? saved
            ? 'inline-flex size-8 shrink-0 items-center justify-center rounded-lg bg-[var(--color-accent-soft)] text-[var(--color-accent)] transition hover:opacity-90'
            : 'inline-flex size-8 shrink-0 items-center justify-center rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] text-[var(--color-muted)] transition hover:border-[var(--color-accent)] hover:text-[var(--color-accent)]'
          : saved
            ? 'inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[var(--color-accent-soft)] px-2.5 py-2 text-sm font-semibold text-[var(--color-accent)] transition hover:opacity-90'
            : 'inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-2.5 py-2 text-sm font-semibold text-[var(--color-muted)] transition hover:border-[var(--color-accent)] hover:text-[var(--color-accent)]')
      }
    >
      <Star
        className={compact ? 'size-3.5' : 'size-3.5'}
        aria-hidden="true"
        strokeWidth={2.25}
        fill={saved ? 'currentColor' : 'none'}
      />
      {compact ? null : saved ? 'Salvo' : 'Salvar'}
    </button>
  )
}
