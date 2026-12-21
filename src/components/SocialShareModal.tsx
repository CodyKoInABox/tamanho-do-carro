import { Download, Share2, X } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import {
  carDisplayName,
  downloadSocialShareCard,
  renderSocialShareCard,
  shareSocialShareCard,
  type CarSpec,
  type SocialShareFormat,
  type SocialShareTheme,
} from '../lib/socialShareCard'

export interface SocialShareModalProps {
  open: boolean
  onClose: () => void
  carA: CarSpec
  carB: CarSpec
}

const FORMAT_OPTIONS: { id: SocialShareFormat; label: string }[] = [
  { id: 'landscape', label: 'WhatsApp / Feed (16:9)' },
  { id: 'stories', label: 'Stories (9:16)' },
]

/**
 * Modal to preview, download, and natively share a comparison PNG card
 * for WhatsApp groups (16:9) or Instagram Stories / Status (9:16).
 */
export function SocialShareModal({
  open,
  onClose,
  carA,
  carB,
}: SocialShareModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const [format, setFormat] = useState<SocialShareFormat>('landscape')
  const [theme, setTheme] = useState<SocialShareTheme>('dark')
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [busy, setBusy] = useState<'download' | 'share' | null>(null)
  const [feedback, setFeedback] = useState<string | null>(null)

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
      setFeedback(null)
      setBusy(null)
      setPreviewUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev)
        return null
      })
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

  // Live canvas preview → object URL (updates only from async callbacks).
  useEffect(() => {
    if (!open) return

    let cancelled = false
    const frame = window.requestAnimationFrame(() => {
      try {
        const canvas = renderSocialShareCard({ format, theme, carA, carB })
        canvas.toBlob((blob) => {
          if (cancelled || !blob) return
          const objectUrl = URL.createObjectURL(blob)
          setPreviewUrl((prev) => {
            if (prev) URL.revokeObjectURL(prev)
            return objectUrl
          })
        }, 'image/png')
      } catch {
        if (!cancelled) {
          setFeedback('Não foi possível gerar a prévia do card.')
        }
      }
    })

    return () => {
      cancelled = true
      window.cancelAnimationFrame(frame)
    }
  }, [open, format, theme, carA, carB])

  async function handleDownload() {
    setBusy('download')
    setFeedback(null)
    try {
      const filename = await downloadSocialShareCard({ format, theme, carA, carB })
      setFeedback(`Baixado: ${filename}`)
    } catch {
      setFeedback('Falha ao baixar o PNG. Tente novamente.')
    } finally {
      setBusy(null)
    }
  }

  async function handleShare() {
    setBusy('share')
    setFeedback(null)
    try {
      const result = await shareSocialShareCard({ format, theme, carA, carB })
      if (result === 'shared') {
        setFeedback('Card compartilhado!')
      } else if (result === 'aborted') {
        setFeedback(null)
      } else if (result === 'unsupported') {
        setFeedback(
          'Compartilhamento nativo indisponível neste navegador. Use Baixar PNG.',
        )
      } else {
        setFeedback('Não foi possível compartilhar. Tente Baixar PNG.')
      }
    } finally {
      setBusy(null)
    }
  }

  const title = `${carDisplayName(carA)} vs ${carDisplayName(carB)}`

  return (
    <dialog
      ref={dialogRef}
      closedby="any"
      className="car-picker-dialog m-auto w-[min(100%,40rem)] max-w-[calc(100vw-2rem)] rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-0 text-[var(--color-ink)] shadow-xl"
      aria-labelledby={titleId}
      data-testid="social-share-modal"
    >
      <div className="flex items-start justify-between gap-3 border-b border-[var(--color-border)] px-5 py-4">
        <div className="min-w-0">
          <h2
            id={titleId}
            className="font-display text-lg font-bold tracking-tight"
          >
            Card WhatsApp / Stories
          </h2>
          <p className="mt-0.5 truncate text-sm text-[var(--color-muted)]">
            {title}
          </p>
        </div>
        <button
          type="button"
          onClick={() => dialogRef.current?.close()}
          className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl border border-[var(--color-border)] text-[var(--color-muted)] transition hover:bg-[var(--color-accent-soft)] hover:text-[var(--color-accent)]"
          aria-label="Fechar card social"
          data-testid="social-share-close"
        >
          <X className="size-4" aria-hidden="true" strokeWidth={2.25} />
        </button>
      </div>

      <div className="flex flex-col gap-4 px-5 py-4">
        <fieldset className="min-w-0">
          <legend className="mb-2 text-xs font-semibold uppercase tracking-wide text-[var(--color-muted)]">
            Formato
          </legend>
          <div
            className="inline-flex max-w-full flex-wrap gap-1 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-1"
            data-testid="social-share-format"
          >
            {FORMAT_OPTIONS.map((option) => {
              const active = option.id === format
              return (
                <button
                  key={option.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setFormat(option.id)}
                  className={
                    active
                      ? 'rounded-lg bg-[var(--color-accent)] px-3 py-1.5 text-sm font-semibold text-[var(--color-on-accent)] transition'
                      : 'rounded-lg px-3 py-1.5 text-sm font-medium text-[var(--color-muted)] transition hover:bg-[var(--color-accent-soft)] hover:text-[var(--color-ink)]'
                  }
                  data-testid={`social-share-format-${option.id}`}
                >
                  {option.label}
                </button>
              )
            })}
          </div>
        </fieldset>

        <fieldset className="min-w-0">
          <legend className="mb-2 text-xs font-semibold uppercase tracking-wide text-[var(--color-muted)]">
            Tema
          </legend>
          <div
            className="inline-flex max-w-full flex-wrap gap-1 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-1"
            data-testid="social-share-theme"
          >
            {(
              [
                { id: 'dark', label: 'Tema escuro' },
                { id: 'light', label: 'Tema claro' },
              ] as const
            ).map((option) => {
              const active = option.id === theme
              return (
                <button
                  key={option.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setTheme(option.id)}
                  className={
                    active
                      ? 'rounded-lg bg-[var(--color-accent)] px-3 py-1.5 text-sm font-semibold text-[var(--color-on-accent)] transition'
                      : 'rounded-lg px-3 py-1.5 text-sm font-medium text-[var(--color-muted)] transition hover:bg-[var(--color-accent-soft)] hover:text-[var(--color-ink)]'
                  }
                  data-testid={`social-share-theme-${option.id}`}
                >
                  {option.label}
                </button>
              )
            })}
          </div>
        </fieldset>

        <div
          className="overflow-hidden rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)]"
          data-testid="social-share-preview"
        >
          {previewUrl ? (
            <img
              src={previewUrl}
              alt={`Prévia do card: ${title}`}
              className="mx-auto max-h-[min(52vh,28rem)] w-full object-contain"
            />
          ) : (
            <div className="flex h-48 items-center justify-center text-sm text-[var(--color-muted)]">
              Gerando prévia…
            </div>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              void handleDownload()
            }}
            disabled={busy !== null}
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[var(--color-accent)] px-4 py-2.5 text-sm font-semibold text-[var(--color-on-accent)] transition hover:opacity-90 disabled:opacity-60 sm:flex-none"
            data-testid="social-share-download"
            aria-label="Baixar PNG do card"
          >
            <Download className="size-4" aria-hidden="true" />
            {busy === 'download' ? 'Baixando…' : 'Baixar PNG'}
          </button>
          <button
            type="button"
            onClick={() => {
              void handleShare()
            }}
            disabled={busy !== null}
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-2.5 text-sm font-semibold text-[var(--color-ink)] transition hover:bg-[var(--color-accent-soft)] disabled:opacity-60 sm:flex-none"
            data-testid="social-share-share"
            aria-label="Compartilhar card"
          >
            <Share2 className="size-4" aria-hidden="true" />
            {busy === 'share' ? 'Compartilhando…' : 'Compartilhar'}
          </button>
        </div>

        {feedback ? (
          <p
            className="text-sm text-[var(--color-muted)]"
            role="status"
            data-testid="social-share-feedback"
          >
            {feedback}
          </p>
        ) : null}
      </div>
    </dialog>
  )
}
