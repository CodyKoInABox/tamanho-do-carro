import {
  FlipHorizontal2,
  ImagePlus,
  RotateCcw,
  Trash2,
  Upload,
  X,
} from 'lucide-react'
import {
  useEffect,
  useId,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react'
import { graphicSizeMm } from '../lib/carGraphic'
import {
  bakeCalibratedCrop,
  buildContributorVisualSnippet,
  downloadDataUrl,
  hasCustomPhoto,
  loadCustomPhoto,
  orthographicAspectForView,
  removeCustomPhoto,
  saveCustomPhoto,
  toCustomPhotoView,
  type CustomPhotoView,
} from '../lib/customPhotoStorage'
import type { CarModel } from '../types/car'
import { CarGraphic } from './CarGraphic'

const ACCEPTED_TYPES = new Set([
  'image/png',
  'image/webp',
  'image/jpeg',
  'image/jpg',
])

const VIEW_OPTIONS: { id: CustomPhotoView; label: string }[] = [
  { id: 'side', label: 'Lateral' },
  { id: 'front', label: 'Frontal' },
  { id: 'rear', label: 'Traseira' },
]

export interface PhotoCalibrationModalProps {
  open: boolean
  car: CarModel
  /** Comparison / lineup view to seed the calibrator (top → side). */
  initialView?: CustomPhotoView | 'top'
  onClose: () => void
  /** Called after apply / remove so the parent can refresh merged cars. */
  onApplied?: (carId: string, view: CustomPhotoView) => void
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result)
      else reject(new Error('Falha ao ler o arquivo'))
    }
    reader.onerror = () => reject(reader.error ?? new Error('Falha ao ler'))
    reader.readAsDataURL(file)
  })
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('Não foi possível carregar a imagem'))
    img.src = src
  })
}

/**
 * Estúdio de foto em escala: pick a local PNG/WebP/JPG, align it to the
 * car's orthographic mm bounding box with a silhouette guide, then save to
 * localStorage or export a contributor cutout + CarVisualMeta snippet.
 */
export function PhotoCalibrationModal({
  open,
  car,
  initialView = 'side',
  onClose,
  onApplied,
}: PhotoCalibrationModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const titleId = useId()

  // Parent should remount with a fresh `key` when opening for a new car/view.
  const seedView = toCustomPhotoView(initialView)
  const seedEntry = loadCustomPhoto(car.id, seedView)

  const [view, setView] = useState<CustomPhotoView>(seedView)
  const [sourceUrl, setSourceUrl] = useState<string | null>(
    seedEntry?.dataUrl ?? null,
  )
  const [fileName, setFileName] = useState<string | null>(
    seedEntry ? `${car.id}-${seedView}.png` : null,
  )
  const [zoom, setZoom] = useState(100)
  const [offsetX, setOffsetX] = useState(0)
  const [offsetY, setOffsetY] = useState(0)
  const [flipHorizontal, setFlipHorizontal] = useState(
    Boolean(seedEntry?.flipHorizontal),
  )
  const [showGuide, setShowGuide] = useState(true)
  const [dragOver, setDragOver] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [status, setStatus] = useState<string | null>(null)
  const [storageTick, setStorageTick] = useState(0)
  const [dragging, setDragging] = useState(false)
  const [stageWidthPx, setStageWidthPx] = useState(480)
  const dragOrigin = useRef<{
    x: number
    y: number
    offsetX: number
    offsetY: number
  } | null>(null)

  // `storageTick` forces a re-read of localStorage after apply/remove.
  void storageTick
  const savedLocally = hasCustomPhoto(car.id, view)

  const { widthMm, heightMm } = graphicSizeMm(car, view)
  const aspect = orthographicAspectForView(car, view)
  const guideScale = widthMm > 0 ? stageWidthPx / widthMm : 0.08
  const dimLabel =
    view === 'side'
      ? `Comprimento × Altura · ${widthMm} × ${heightMm} mm`
      : `Largura × Altura · ${widthMm} × ${heightMm} mm`

  function resetCalibration() {
    setZoom(100)
    setOffsetX(0)
    setOffsetY(0)
    setFlipHorizontal(false)
    setError(null)
    setStatus(null)
  }

  function clearSource() {
    setSourceUrl(null)
    setFileName(null)
    resetCalibration()
  }

  function loadView(nextView: CustomPhotoView) {
    setView(nextView)
    setStatus(null)
    setError(null)
    const existing = loadCustomPhoto(car.id, nextView)
    if (existing) {
      setSourceUrl(existing.dataUrl)
      setFileName(`${car.id}-${nextView}.png`)
      setZoom(100)
      setOffsetX(0)
      setOffsetY(0)
      setFlipHorizontal(Boolean(existing.flipHorizontal))
    } else {
      clearSource()
    }
  }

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
    const node = stageRef.current
    if (!node || !open) return
    const update = () => setStageWidthPx(node.clientWidth || 480)
    const frame = requestAnimationFrame(update)
    const observer = new ResizeObserver(update)
    observer.observe(node)
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
    }
  }, [open, aspect, sourceUrl])

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    const handleClose = () => onClose()
    dialog.addEventListener('close', handleClose)
    return () => dialog.removeEventListener('close', handleClose)
  }, [onClose])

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

  async function ingestFile(file: File | undefined | null) {
    if (!file) return
    if (!ACCEPTED_TYPES.has(file.type) && !/\.(png|webp|jpe?g)$/i.test(file.name)) {
      setError('Use um arquivo PNG, WebP ou JPG.')
      return
    }
    try {
      const dataUrl = await readFileAsDataUrl(file)
      setSourceUrl(dataUrl)
      setFileName(file.name)
      resetCalibration()
      setStatus(null)
    } catch {
      setError('Não foi possível ler o arquivo selecionado.')
    }
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    void ingestFile(file)
    event.target.value = ''
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault()
    setDragOver(false)
    void ingestFile(event.dataTransfer.files?.[0])
  }

  function handleStagePointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    if (!sourceUrl) return
    event.currentTarget.setPointerCapture(event.pointerId)
    dragOrigin.current = {
      x: event.clientX,
      y: event.clientY,
      offsetX,
      offsetY,
    }
    setDragging(true)
  }

  function handleStagePointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    if (!dragging || !dragOrigin.current || !stageRef.current) return
    const rect = stageRef.current.getBoundingClientRect()
    if (rect.width <= 0 || rect.height <= 0) return
    const dxPct =
      ((event.clientX - dragOrigin.current.x) / rect.width) * 100
    const dyPct =
      ((event.clientY - dragOrigin.current.y) / rect.height) * 100
    setOffsetX(
      Math.min(50, Math.max(-50, dragOrigin.current.offsetX + dxPct)),
    )
    setOffsetY(
      Math.min(50, Math.max(-50, dragOrigin.current.offsetY + dyPct)),
    )
  }

  function handleStagePointerUp(event: ReactPointerEvent<HTMLDivElement>) {
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }
    setDragging(false)
    dragOrigin.current = null
  }

  async function bakeCurrent(bakeFlip: boolean): Promise<string> {
    if (!sourceUrl) throw new Error('Nenhuma foto carregada')
    const image = await loadImage(sourceUrl)
    return bakeCalibratedCrop({
      image,
      sourceWidth: image.naturalWidth || image.width,
      sourceHeight: image.naturalHeight || image.height,
      targetAspect: aspect,
      zoom: zoom / 100,
      offsetX,
      offsetY,
      flipHorizontal,
      bakeFlip,
      mimeType: 'image/png',
      outputWidth: 1400,
    })
  }

  async function handleApply() {
    if (!sourceUrl) {
      setError('Escolha uma foto antes de aplicar.')
      return
    }
    try {
      setError(null)
      const dataUrl = await bakeCurrent(true)
      const ok = saveCustomPhoto(car.id, view, {
        dataUrl,
        // Flip already baked into the bitmap for live + export.
        flipHorizontal: false,
      })
      if (!ok) {
        setError(
          'Não foi possível salvar (armazenamento cheio ou bloqueado). Tente uma imagem menor.',
        )
        return
      }
      setSourceUrl(dataUrl)
      setZoom(100)
      setOffsetX(0)
      setOffsetY(0)
      setFlipHorizontal(false)
      setStorageTick((tick) => tick + 1)
      setStatus('Foto local aplicada no comparador.')
      onApplied?.(car.id, view)
    } catch {
      setError('Falha ao calibrar a foto. Tente outro arquivo.')
    }
  }

  function handleRemoveLocal() {
    removeCustomPhoto(car.id, view)
    clearSource()
    setStorageTick((tick) => tick + 1)
    setStatus('Foto local removida.')
    onApplied?.(car.id, view)
  }

  async function handleExport() {
    if (!sourceUrl) {
      setError('Escolha e calibre uma foto antes de exportar.')
      return
    }
    try {
      setError(null)
      const dataUrl = await bakeCurrent(true)
      downloadDataUrl(dataUrl, `${car.id}-${view}.png`)
      const snippet = buildContributorVisualSnippet(car.id, view, false)
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(snippet)
        setStatus(
          'Recorte baixado e snippet CarVisualMeta copiado (veja CONTRIBUTING.md).',
        )
      } else {
        window.prompt('Copie o snippet CarVisualMeta:', snippet)
        setStatus('Recorte baixado. Cole o snippet no catálogo.')
      }
    } catch {
      setError('Falha ao exportar o recorte.')
    }
  }

  const imageTransform = sourceUrl
    ? `translate(${offsetX}%, ${offsetY}%) scale(${flipHorizontal ? -zoom / 100 : zoom / 100}, ${zoom / 100})`
    : undefined

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      closedby="any"
      className="photo-calibration-dialog m-auto max-h-[min(94vh,56rem)] w-[min(100vw-1rem,52rem)] max-w-[calc(100vw-1rem)] overflow-hidden rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-0 text-[var(--color-ink)] shadow-2xl open:flex open:flex-col"
      data-testid="photo-calibration-modal"
    >
      <header className="flex items-start justify-between gap-3 border-b border-[var(--color-border)] px-4 py-3 sm:px-5">
        <div className="min-w-0">
          <h1 id={titleId} className="font-display text-lg font-bold">
            Estúdio de foto em escala
          </h1>
          <p className="text-sm text-[var(--color-muted)]">
            {car.brand} {car.model} — alinhe a foto ao bounding box ortográfico
          </p>
        </div>
        <button
          type="button"
          onClick={() => dialogRef.current?.close()}
          className="rounded-lg p-2 text-[var(--color-muted)] transition hover:bg-[var(--color-accent-soft)] hover:text-[var(--color-ink)]"
          aria-label="Fechar estúdio de foto"
        >
          <X className="size-5" aria-hidden="true" />
        </button>
      </header>

      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto overscroll-contain px-4 py-4 sm:px-5">
        <fieldset className="min-w-0">
          <legend className="mb-1.5 text-xs font-semibold tracking-wide text-[var(--color-muted)] uppercase">
            Vista
          </legend>
          <div
            className="inline-flex flex-wrap gap-1 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-1"
            role="group"
            aria-label="Vista da foto"
          >
            {VIEW_OPTIONS.map((option) => {
              const active = option.id === view
              return (
                <button
                  key={option.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => loadView(option.id)}
                  className={
                    active
                      ? 'rounded-lg bg-[var(--color-accent)] px-3 py-1.5 text-sm font-semibold text-[var(--color-on-accent)]'
                      : 'rounded-lg px-3 py-1.5 text-sm font-medium text-[var(--color-muted)] hover:bg-[var(--color-accent-soft)] hover:text-[var(--color-ink)]'
                  }
                >
                  {option.label}
                </button>
              )
            })}
          </div>
          <p className="mt-2 text-xs tabular-nums text-[var(--color-muted)]">
            {dimLabel}
          </p>
        </fieldset>

        <div
          className={
            dragOver
              ? 'rounded-2xl border-2 border-dashed border-[var(--color-accent)] bg-[var(--color-accent-soft)] p-3 transition'
              : 'rounded-2xl border-2 border-dashed border-[var(--color-border)] bg-[var(--color-bg)] p-3 transition'
          }
          onDragEnter={(event) => {
            event.preventDefault()
            setDragOver(true)
          }}
          onDragOver={(event) => {
            event.preventDefault()
            setDragOver(true)
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={handleDrop}
          data-testid="photo-dropzone"
        >
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm font-semibold text-[var(--color-ink)] transition hover:bg-[var(--color-accent-soft)]"
            >
              <Upload className="size-4" aria-hidden="true" />
              Escolher arquivo
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/webp,image/jpeg,.png,.webp,.jpg,.jpeg"
              className="sr-only"
              onChange={handleFileChange}
              data-testid="photo-file-input"
            />
            <span className="text-xs text-[var(--color-muted)]">
              PNG, WebP ou JPG — ou arraste para cá
              {fileName ? ` · ${fileName}` : ''}
            </span>
          </div>

          <div
            ref={stageRef}
            className="relative mx-auto w-full max-w-xl overflow-hidden rounded-xl border border-[var(--color-border)] bg-[color-mix(in_oklab,var(--color-ink)_06%,transparent)]"
            style={{ aspectRatio: `${aspect}` }}
            data-testid="photo-calibration-stage"
            data-aspect={aspect.toFixed(4)}
            onPointerDown={handleStagePointerDown}
            onPointerMove={handleStagePointerMove}
            onPointerUp={handleStagePointerUp}
            onPointerCancel={handleStagePointerUp}
          >
            {sourceUrl ? (
              <img
                src={sourceUrl}
                alt=""
                draggable={false}
                className="pointer-events-none absolute inset-0 h-full w-full max-w-none origin-center object-cover select-none"
                style={{ transform: imageTransform }}
                data-testid="photo-calibration-image"
              />
            ) : (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 px-4 text-center text-sm text-[var(--color-muted)]">
                <ImagePlus className="size-8 opacity-60" aria-hidden="true" />
                <p>Solte uma foto ortográfica do carro nesta área</p>
              </div>
            )}

            {/* Orthographic crop frame */}
            <div
              className="pointer-events-none absolute inset-0 box-border border-2 border-[var(--color-accent)]"
              aria-hidden="true"
            />

            {showGuide && (
              <div
                className="pointer-events-none absolute inset-0 opacity-40"
                data-testid="photo-silhouette-guide"
              >
                <CarGraphic
                  car={car}
                  view={view}
                  scale={guideScale}
                  preferSilhouette
                  opacity={0.9}
                  label={`Guia de silhueta ${car.brand} ${car.model}`}
                />
              </div>
            )}
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1 text-xs font-medium text-[var(--color-muted)]">
            Zoom ({zoom}%)
            <input
              type="range"
              min={50}
              max={200}
              step={1}
              value={zoom}
              disabled={!sourceUrl}
              onChange={(event) => setZoom(Number(event.target.value))}
              className="accent-[var(--color-accent)]"
              data-testid="photo-zoom"
            />
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium text-[var(--color-muted)]">
            Posição X ({offsetX.toFixed(0)}%)
            <input
              type="range"
              min={-50}
              max={50}
              step={1}
              value={offsetX}
              disabled={!sourceUrl}
              onChange={(event) => setOffsetX(Number(event.target.value))}
              className="accent-[var(--color-accent)]"
              data-testid="photo-offset-x"
            />
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium text-[var(--color-muted)]">
            Posição Y ({offsetY.toFixed(0)}%)
            <input
              type="range"
              min={-50}
              max={50}
              step={1}
              value={offsetY}
              disabled={!sourceUrl}
              onChange={(event) => setOffsetY(Number(event.target.value))}
              className="accent-[var(--color-accent)]"
              data-testid="photo-offset-y"
            />
          </label>
          <div className="flex flex-wrap items-end gap-2">
            <button
              type="button"
              aria-pressed={flipHorizontal}
              disabled={!sourceUrl}
              onClick={() => setFlipHorizontal((value) => !value)}
              className={
                flipHorizontal
                  ? 'inline-flex items-center gap-2 rounded-xl bg-[var(--color-accent)] px-3 py-2 text-sm font-semibold text-[var(--color-on-accent)]'
                  : 'inline-flex items-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-2 text-sm font-semibold text-[var(--color-ink)] hover:bg-[var(--color-accent-soft)] disabled:opacity-50'
              }
              data-testid="photo-flip"
            >
              <FlipHorizontal2 className="size-4" aria-hidden="true" />
              Espelhar horizontalmente
            </button>
            <button
              type="button"
              aria-pressed={showGuide}
              onClick={() => setShowGuide((value) => !value)}
              className={
                showGuide
                  ? 'inline-flex items-center gap-2 rounded-xl bg-[var(--color-accent-soft)] px-3 py-2 text-sm font-semibold text-[var(--color-accent)]'
                  : 'inline-flex items-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-2 text-sm font-semibold text-[var(--color-ink)] hover:bg-[var(--color-accent-soft)]'
              }
              data-testid="photo-guide-toggle"
            >
              Guia de silhueta
            </button>
          </div>
        </div>

        {(error || status) && (
          <p
            className={
              error
                ? 'text-sm font-medium text-[#c2410c]'
                : 'text-sm text-[var(--color-muted)]'
            }
            role="status"
            data-testid="photo-status"
          >
            {error ?? status}
          </p>
        )}
      </div>

      <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--color-border)] px-4 py-3 sm:px-5">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={resetCalibration}
            disabled={!sourceUrl}
            className="inline-flex items-center gap-2 rounded-xl border border-[var(--color-border)] px-3 py-2 text-sm font-semibold text-[var(--color-ink)] transition hover:bg-[var(--color-accent-soft)] disabled:opacity-50"
            data-testid="photo-reset"
          >
            <RotateCcw className="size-4" aria-hidden="true" />
            Resetar
          </button>
          <button
            type="button"
            onClick={handleRemoveLocal}
            disabled={!savedLocally}
            className="inline-flex items-center gap-2 rounded-xl border border-[var(--color-border)] px-3 py-2 text-sm font-semibold text-[#c2410c] transition hover:bg-[color-mix(in_oklab,#c2410c_12%,transparent)] disabled:opacity-50"
            data-testid="photo-remove-local"
          >
            <Trash2 className="size-4" aria-hidden="true" />
            Remover foto local
          </button>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void handleExport()}
            disabled={!sourceUrl}
            className="inline-flex items-center gap-2 rounded-xl border border-[var(--color-border)] px-3 py-2 text-sm font-semibold text-[var(--color-ink)] transition hover:bg-[var(--color-accent-soft)] disabled:opacity-50"
            data-testid="photo-export"
          >
            Exportar para contribuir
          </button>
          <button
            type="button"
            onClick={() => void handleApply()}
            disabled={!sourceUrl}
            className="inline-flex items-center gap-2 rounded-xl bg-[var(--color-accent)] px-3.5 py-2 text-sm font-semibold text-[var(--color-on-accent)] transition hover:opacity-90 disabled:opacity-50"
            data-testid="photo-apply"
          >
            Aplicar no comparador
          </button>
        </div>
      </footer>
    </dialog>
  )
}
