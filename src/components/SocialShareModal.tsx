import { Check, Copy, Download, ExternalLink, Share2, X } from 'lucide-react'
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
import { buildShareableUrl } from '../lib/urlState'
import {
  buildWhatsAppShareUrl,
  formatWhatsAppComparison,
} from '../lib/whatsappSummary'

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

const COPIED_FEEDBACK_MS = 2000

/** Prefer the live comparison URL; fall back to a canonical share link. */
function resolveShareUrl(carA: CarSpec, carB: CarSpec): string {
  if (typeof window !== 'undefined' && window.location?.href) {
    return window.location.href
  }
  return buildShareableUrl(
    {
      car1Id: carA.id,
      car2Id: carB.id,
      view: 'side',
      mode: 'side-by-side',
    },
    'https://codykoinabox.github.io',
    '/tamanho-do-carro/',
  )
}

/**
 * Modal to preview, download, and natively share a comparison PNG card
 * for WhatsApp groups (16:9) or Instagram Stories / Status (9:16),
 * plus a 1-click WhatsApp text summary.
 */
export function SocialShareModal({
  open,
  onClose,
  carA,
  carB,
}: SocialShareModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const whatsappPreviewId = useId()
  const [format, setFormat] = useState<SocialShareFormat>('landscape')
  const [theme, setTheme] = useState<SocialShareTheme>('dark')
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [busy, setBusy] = useState<'download' | 'share' | null>(null)
  const [feedback, setFeedback] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const copiedTimer = useRef<number | null>(null)

  const shareUrl = resolveShareUrl(carA, carB)
  const whatsappText = formatWhatsAppComparison(carA, carB, shareUrl)
  const whatsappHref = buildWhatsAppShareUrl(whatsappText)

  useEffect(() => {
    return () => {
      if (copiedTimer.current !== null) {
        window.clearTimeout(copiedTimer.current)
      }
    }
  }, [])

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
      setCopied(false)
      if (copiedTimer.current !== null) {
        window.clearTimeout(copiedTimer.current)
        copiedTimer.current = null
      }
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

  async function handleCopyWhatsApp() {
    try {
      await navigator.clipboard.writeText(whatsappText)
    } catch {
      window.prompt('Copie o resumo para o WhatsApp:', whatsappText)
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

        <div
          className="flex flex-col gap-3 border-t border-[var(--color-border)] pt-4"
          data-testid="social-share-whatsapp"
        >
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-[var(--color-muted)]">
              Resumo WhatsApp
            </p>
            <p className="mt-0.5 text-sm text-[var(--color-muted)]">
              Copie o texto ou abra direto no WhatsApp.
            </p>
          </div>

          <details
            className="group rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)]"
            data-testid="social-share-whatsapp-preview"
          >
            <summary
              className="cursor-pointer list-none px-3 py-2 text-sm font-semibold text-[var(--color-ink)] transition hover:bg-[var(--color-accent-soft)] [&::-webkit-details-marker]:hidden"
              aria-controls={whatsappPreviewId}
            >
              <span className="inline-flex w-full items-center justify-between gap-2">
                Prévia da mensagem
                <span
                  className="text-xs font-medium text-[var(--color-muted)] group-open:hidden"
                  aria-hidden="true"
                >
                  Mostrar
                </span>
                <span
                  className="hidden text-xs font-medium text-[var(--color-muted)] group-open:inline"
                  aria-hidden="true"
                >
                  Ocultar
                </span>
              </span>
            </summary>
            <pre
              id={whatsappPreviewId}
              className="max-h-48 overflow-auto border-t border-[var(--color-border)] px-3 py-2 whitespace-pre-wrap font-mono text-xs leading-relaxed text-[var(--color-ink)]"
              data-testid="social-share-whatsapp-text"
            >
              {whatsappText}
            </pre>
          </details>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                void handleCopyWhatsApp()
              }}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-2.5 text-sm font-semibold text-[var(--color-ink)] transition hover:bg-[var(--color-accent-soft)] sm:flex-none"
              data-testid="social-share-whatsapp-copy"
              aria-label="Copiar resumo para WhatsApp"
            >
              {copied ? (
                <Check className="size-4" aria-hidden="true" />
              ) : (
                <Copy className="size-4" aria-hidden="true" />
              )}
              {copied ? 'Copiado!' : 'Copiar resumo (WhatsApp)'}
            </button>
            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-2.5 text-sm font-semibold text-[var(--color-ink)] transition hover:bg-[var(--color-accent-soft)] sm:flex-none"
              data-testid="social-share-whatsapp-open"
              aria-label="Abrir resumo no WhatsApp"
            >
              <ExternalLink className="size-4" aria-hidden="true" />
              Abrir no WhatsApp
            </a>
          </div>
          <span className="sr-only" role="status" aria-live="polite">
            {copied ? 'Resumo copiado para a área de transferência.' : ''}
          </span>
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
