import { Download, Upload, X } from 'lucide-react'
import {
  useEffect,
  useId,
  useRef,
  useState,
  type ChangeEvent,
} from 'react'
import {
  UserDataBackupError,
  backupDownloadFilename,
  downloadUserDataBackup,
  getStoredUserDataCounts,
  importUserDataFromJson,
  type UserDataImportMode,
  type UserDataCounts,
} from '../lib/userDataBackup'

export interface DataBackupModalProps {
  open: boolean
  onClose: () => void
  /** Called after a successful import so the parent can refresh UI state. */
  onImported?: () => void
}

type Feedback =
  | { tone: 'success' | 'error' | 'info'; text: string }
  | null

function formatCounts(counts: UserDataCounts): string[] {
  const lines: string[] = [
    `${counts.customCars} carro${counts.customCars === 1 ? '' : 's'} customizado${counts.customCars === 1 ? '' : 's'}`,
    `${counts.favorites} favorito${counts.favorites === 1 ? '' : 's'}`,
    `${counts.history} no histórico`,
  ]
  lines.push(
    counts.hasGarageBounds
      ? 'Garagem salva neste dispositivo'
      : 'Nenhuma dimensão de garagem salva',
  )
  if (counts.quizBestStreak != null) {
    lines.push(`Recorde do quiz: ${counts.quizBestStreak}`)
  }
  return lines
}

/**
 * Accessible modal to export / import user-saved localStorage data as JSON.
 */
export function DataBackupModal({
  open,
  onClose,
  onImported,
}: DataBackupModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const titleId = useId()
  const descId = useId()
  const feedbackId = useId()

  const [mode, setMode] = useState<UserDataImportMode>('merge')
  const [feedback, setFeedback] = useState<Feedback>(null)
  const [busy, setBusy] = useState(false)
  // Bumped after import/export so the live counts re-read localStorage.
  const [storageEpoch, setStorageEpoch] = useState(0)

  const counts: UserDataCounts = getStoredUserDataCounts()
  // Keep epoch in the render path so the state update is meaningful to readers.
  const countsKey = `epoch-${storageEpoch}-${counts.customCars}-${counts.favorites}-${counts.history}`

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
      setBusy(false)
      if (fileInputRef.current) fileInputRef.current.value = ''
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

  const handleExport = () => {
    try {
      const backup = downloadUserDataBackup()
      setStorageEpoch((value) => value + 1)
      setFeedback({
        tone: 'success',
        text: `Backup baixado: ${backupDownloadFilename(new Date(backup.exportedAt))}`,
      })
    } catch {
      setFeedback({
        tone: 'error',
        text: 'Não foi possível gerar o arquivo de backup.',
      })
    }
  }

  const handlePickFile = () => {
    fileInputRef.current?.click()
  }

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return

    setBusy(true)
    setFeedback({ tone: 'info', text: 'Lendo backup…' })

    try {
      const raw = await file.text()
      const summary = importUserDataFromJson(raw, mode)
      setStorageEpoch((value) => value + 1)
      setFeedback({ tone: 'success', text: summary.message })
      if (onImported) {
        onImported()
      } else {
        // Parent did not supply a refresh handler — reload so React state
        // re-reads localStorage (favorites, history, custom cars, etc.).
        window.setTimeout(() => {
          window.location.reload()
        }, 650)
      }
    } catch (error) {
      const message =
        error instanceof UserDataBackupError
          ? error.message
          : 'Falha ao importar o backup. Verifique o arquivo e tente de novo.'
      setFeedback({ tone: 'error', text: message })
    } finally {
      setBusy(false)
    }
  }

  const countLines = formatCounts(counts)

  return (
    <dialog
      ref={dialogRef}
      closedby="any"
      className="car-picker-dialog m-auto w-[min(100%,28rem)] max-w-[calc(100vw-2rem)] rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-0 text-[var(--color-ink)] shadow-xl"
      aria-labelledby={titleId}
      aria-describedby={descId}
      data-testid="data-backup-modal"
    >
      <div className="flex items-start justify-between gap-3 border-b border-[var(--color-border)] px-5 py-4">
        <div className="min-w-0">
          <h2
            id={titleId}
            className="font-display text-lg font-bold tracking-tight"
          >
            Backup / Exportar & Importar Dados
          </h2>
          <p id={descId} className="mt-0.5 text-sm text-[var(--color-muted)]">
            Salve ou restaure seus dados deste dispositivo (JSON)
          </p>
        </div>
        <button
          type="button"
          onClick={() => dialogRef.current?.close()}
          className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl border border-[var(--color-border)] text-[var(--color-muted)] transition hover:bg-[var(--color-accent-soft)] hover:text-[var(--color-accent)]"
          aria-label="Fechar backup"
          data-testid="data-backup-close"
        >
          <X className="size-4" aria-hidden="true" strokeWidth={2.25} />
        </button>
      </div>

      <div className="flex flex-col gap-4 px-5 py-4">
        <section
          aria-labelledby="data-backup-counts-title"
          className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3.5 py-3"
          data-testid="data-backup-counts"
        >
          <h3
            id="data-backup-counts-title"
            className="text-xs font-semibold tracking-wide text-[var(--color-muted)] uppercase"
          >
            Neste dispositivo
          </h3>
          <ul
            key={countsKey}
            className="mt-2 flex flex-col gap-1 text-sm text-[var(--color-ink)]"
          >
            {countLines.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </section>

        <div className="flex flex-col gap-2">
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--color-accent)] px-4 py-2.5 text-sm font-semibold text-[var(--color-on-accent)] transition hover:opacity-90"
            data-testid="data-backup-export"
          >
            <Download className="size-4" aria-hidden="true" strokeWidth={2.25} />
            Exportar backup (.json)
          </button>
        </div>

        <fieldset className="flex flex-col gap-2 border-0 p-0">
          <legend className="text-xs font-semibold tracking-wide text-[var(--color-muted)] uppercase">
            Importar backup
          </legend>

          <div
            className="flex flex-col gap-2"
            role="radiogroup"
            aria-label="Modo de importação"
          >
            <label className="flex cursor-pointer items-start gap-2.5 rounded-lg px-1 py-1 text-sm text-[var(--color-ink)]">
              <input
                type="radio"
                name="data-backup-mode"
                value="merge"
                checked={mode === 'merge'}
                onChange={() => setMode('merge')}
                className="mt-0.5"
                data-testid="data-backup-mode-merge"
              />
              <span>
                <span className="font-semibold">Mesclar com dados atuais</span>
                <span className="mt-0.5 block text-xs text-[var(--color-muted)]">
                  Une listas e evita duplicatas por id
                </span>
              </span>
            </label>
            <label className="flex cursor-pointer items-start gap-2.5 rounded-lg px-1 py-1 text-sm text-[var(--color-ink)]">
              <input
                type="radio"
                name="data-backup-mode"
                value="replace"
                checked={mode === 'replace'}
                onChange={() => setMode('replace')}
                className="mt-0.5"
                data-testid="data-backup-mode-replace"
              />
              <span>
                <span className="font-semibold">Substituir tudo</span>
                <span className="mt-0.5 block text-xs text-[var(--color-muted)]">
                  Apaga o que está salvo e restaura só o arquivo
                </span>
              </span>
            </label>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            className="sr-only"
            onChange={handleFileChange}
            data-testid="data-backup-file-input"
          />

          <button
            type="button"
            onClick={handlePickFile}
            disabled={busy}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-4 py-2.5 text-sm font-semibold text-[var(--color-ink)] transition hover:border-[var(--color-accent)] disabled:cursor-not-allowed disabled:opacity-60"
            data-testid="data-backup-import"
          >
            <Upload className="size-4" aria-hidden="true" strokeWidth={2.25} />
            Importar backup (.json)
          </button>
        </fieldset>

        {feedback ? (
          <p
            id={feedbackId}
            role="status"
            aria-live="polite"
            data-testid="data-backup-feedback"
            data-tone={feedback.tone}
            className={
              feedback.tone === 'error'
                ? 'rounded-xl border border-[#c2410c]/35 bg-[color-mix(in_oklab,#c2410c_10%,transparent)] px-3 py-2 text-sm text-[#c2410c]'
                : feedback.tone === 'success'
                  ? 'rounded-xl border border-[color-mix(in_oklab,#15803d_35%,var(--color-border))] bg-[color-mix(in_oklab,#15803d_10%,transparent)] px-3 py-2 text-sm text-[#15803d]'
                  : 'rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-2 text-sm text-[var(--color-muted)]'
            }
          >
            {feedback.text}
          </p>
        ) : null}
      </div>
    </dialog>
  )
}
