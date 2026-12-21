import { ExternalLink, FileText, GitCompareArrows, Star, X } from 'lucide-react'
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { cars } from '../data/cars'
import { useCarReferencePhoto } from '../hooks/useCarReferencePhoto'
import { footprintAreaM2 } from '../lib/carProfiles'
import {
  buildCarSnapshot,
  type CatalogRank,
  type GarageFitBadge,
} from '../lib/carSnapshot'
import {
  formatAreaM2,
  formatLinearMm,
  formatOptionalNumber,
} from '../lib/format'
import type { GarageFitStatus } from '../lib/garageFit'
import {
  BODY_TYPE_LABELS,
  formatYearRange,
  POWERTRAIN_LABELS,
} from '../lib/labels'
import { findSimilarCars } from '../lib/similarity'
import type { CarModel } from '../types/car'
import { CarGraphic } from './CarGraphic'

const SNAPSHOT_STATUS_STYLES: Record<GarageFitStatus, string> = {
  folga:
    'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 ring-1 ring-emerald-500/30',
  apertado:
    'bg-amber-500/15 text-amber-800 dark:text-amber-200 ring-1 ring-amber-500/30',
  'nao-cabe':
    'bg-red-500/15 text-red-700 dark:text-red-300 ring-1 ring-red-500/30',
}

export interface CarDetailModalProps {
  open: boolean
  car: CarModel | null
  onClose: () => void
  onUseAsCar1: (carId: string) => void
  onUseAsCar2: (carId: string) => void
  /** Optional: add the car to the multi-car lineup tab. */
  onAddToLineup?: (carId: string) => void
  savedCarIds?: string[]
  onToggleSaved?: (carId: string) => void
  /** Catalog used for similar-car matches. Defaults to built-in `cars`. */
  catalog?: readonly CarModel[]
}

function cargoLabel(car: CarModel): string {
  return car.bodyType === 'pickup' ? 'Caçamba' : 'Porta-malas'
}

function buildNotes(car: CarModel): string {
  const parts: string[] = []
  if (car.generation.trim()) parts.push(car.generation)
  if (car.popularInBrazil) parts.push('Popular no mercado brasileiro')
  if (car.missingOnCarsized) {
    parts.push('Ausente ou raro no CarSized')
  }
  parts.push(`Motorização: ${POWERTRAIN_LABELS[car.powertrain]}`)
  return parts.join(' · ')
}

/**
 * Full-sheet detail dialog for a catalog car: Wikipedia photo (with SVG
 * silhouette fallback), dimensional breakdown, similar cars, and quick actions.
 */
export function CarDetailModal({
  open,
  car,
  onClose,
  onUseAsCar1,
  onUseAsCar2,
  onAddToLineup,
  savedCarIds = [],
  onToggleSaved,
  catalog = cars,
}: CarDetailModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)
  const titleId = useId()
  const descId = useId()

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return

    if (open && car) {
      if (!dialog.open) dialog.showModal()
      requestAnimationFrame(() => closeRef.current?.focus())
    } else if (dialog.open) {
      dialog.close()
    }
  }, [open, car])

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
    if (!dialog || !open || !car) return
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
  }, [open, car])

  const similar = useMemo(() => {
    if (!car) return []
    return findSimilarCars(car, catalog, { limit: 3 })
  }, [car, catalog])

  const snapshot = useMemo(() => {
    if (!car) return null
    return buildCarSnapshot(car, catalog)
  }, [car, catalog])

  const carLabel = car ? `${car.brand} ${car.model}` : 'Carro'
  const footprint = car ? footprintAreaM2(car) : 0
  const cargo = car ? cargoLabel(car) : 'Porta-malas'
  const notes = car ? buildNotes(car) : ''
  const saved = car ? savedCarIds.includes(car.id) : false

  function handleUseAsCar1() {
    if (!car) return
    onUseAsCar1(car.id)
    dialogRef.current?.close()
  }

  function handleUseAsCar2() {
    if (!car) return
    onUseAsCar2(car.id)
    dialogRef.current?.close()
  }

  function handleAddToLineup() {
    if (!car) return
    onAddToLineup?.(car.id)
    dialogRef.current?.close()
  }

  function handleCompareSimilar(similarId: string) {
    if (!car) return
    onUseAsCar1(car.id)
    onUseAsCar2(similarId)
    dialogRef.current?.close()
  }

  function handleCompareClosestRival() {
    if (!car || !snapshot?.closestRival) return
    onUseAsCar1(car.id)
    onUseAsCar2(snapshot.closestRival.id)
    dialogRef.current?.close()
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-describedby={descId}
      aria-modal="true"
      closedby="any"
      className="car-picker-dialog car-detail-dialog m-0 max-h-[min(94vh,56rem)] w-[min(100vw-1.5rem,44rem)] max-w-[calc(100vw-1.5rem)] overflow-hidden rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-0 text-[var(--color-ink)] shadow-2xl open:flex open:flex-col"
      data-testid="car-detail-modal"
    >
      {car ? (
        <>
          <header className="flex items-start justify-between gap-3 border-b border-[var(--color-border)] px-4 py-3 sm:px-5">
            <div className="flex min-w-0 items-start gap-2.5">
              <span
                className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl bg-[var(--color-accent-soft)] text-[var(--color-accent)]"
                aria-hidden="true"
              >
                <FileText className="size-4" strokeWidth={2.25} />
              </span>
              <div className="min-w-0">
                <p className="text-xs font-semibold tracking-wide text-[var(--color-muted)] uppercase">
                  Ficha completa
                </p>
                <h1
                  id={titleId}
                  className="font-display text-lg font-bold tracking-tight sm:text-xl"
                >
                  {carLabel}
                </h1>
                <p
                  id={descId}
                  className="mt-0.5 text-sm text-[var(--color-muted)]"
                >
                  {formatYearRange(car.yearStart, car.yearEnd)} ·{' '}
                  {car.generation}
                </p>
              </div>
            </div>
            <button
              ref={closeRef}
              type="button"
              onClick={() => dialogRef.current?.close()}
              className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl border border-[var(--color-border)] text-[var(--color-muted)] transition hover:bg-[var(--color-accent-soft)] hover:text-[var(--color-accent)]"
              aria-label={`Fechar ficha de ${carLabel}`}
              data-testid="car-detail-close"
            >
              <X className="size-4" aria-hidden="true" strokeWidth={2.25} />
            </button>
          </header>

          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
            <DetailHero car={car} />

            <section
              className="px-4 py-4 sm:px-5"
              aria-labelledby="car-detail-specs-title"
            >
              <h2
                id="car-detail-specs-title"
                className="font-display text-base font-semibold text-[var(--color-ink)]"
              >
                Dimensões e dados
              </h2>
              <dl
                className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3"
                data-testid="car-detail-specs"
              >
                <SpecCard
                  label="Comprimento"
                  value={formatLinearMm(car.dimensions.lengthMm, 'mm')}
                  testId="detail-spec-length"
                />
                <SpecCard
                  label="Largura (sem espelhos)"
                  value={formatLinearMm(car.dimensions.widthMm, 'mm')}
                  testId="detail-spec-width"
                />
                <SpecCard
                  label="Largura (com espelhos)"
                  value={
                    car.dimensions.widthWithMirrorsMm !== undefined
                      ? formatLinearMm(car.dimensions.widthWithMirrorsMm, 'mm')
                      : '—'
                  }
                  testId="detail-spec-width-mirrors"
                />
                <SpecCard
                  label="Altura"
                  value={formatLinearMm(car.dimensions.heightMm, 'mm')}
                  testId="detail-spec-height"
                />
                <SpecCard
                  label="Entre-eixos"
                  value={formatLinearMm(car.dimensions.wheelbaseMm, 'mm')}
                  testId="detail-spec-wheelbase"
                />
                <SpecCard
                  label="Vão livre"
                  value={
                    car.dimensions.groundClearanceMm !== undefined
                      ? formatLinearMm(car.dimensions.groundClearanceMm, 'mm')
                      : '—'
                  }
                  testId="detail-spec-clearance"
                />
                <SpecCard
                  label={cargo}
                  value={formatOptionalNumber(car.dimensions.trunkLiters, 'L')}
                  testId="detail-spec-trunk"
                />
                <SpecCard
                  label="Peso"
                  value={formatOptionalNumber(
                    car.dimensions.curbWeightKg,
                    'kg',
                  )}
                  testId="detail-spec-weight"
                />
                <SpecCard
                  label="Área ocupada"
                  value={formatAreaM2(footprint)}
                  testId="detail-spec-area"
                />
                <SpecCard
                  label="Categoria"
                  value={BODY_TYPE_LABELS[car.bodyType]}
                  testId="detail-spec-category"
                />
                <SpecCard
                  label="Segmento"
                  value={car.segment}
                  testId="detail-spec-segment"
                />
                <SpecCard
                  label="Origem"
                  value="Mercado brasileiro"
                  testId="detail-spec-origin"
                />
                <SpecCard
                  label="Anos no Brasil"
                  value={formatYearRange(car.yearStart, car.yearEnd)}
                  testId="detail-spec-years"
                />
                <SpecCard
                  label="Notas"
                  value={notes}
                  testId="detail-spec-notes"
                  wide
                />
              </dl>
            </section>

            {snapshot ? (
              <RaioXSnapshotCard
                badges={snapshot.garageBadges}
                ranks={snapshot.ranks}
                closestRival={snapshot.closestRival}
                onCompareRival={handleCompareClosestRival}
              />
            ) : null}

            <section
              className="border-t border-[var(--color-border)] px-4 py-4 sm:px-5"
              aria-labelledby="car-detail-similar-title"
              data-testid="car-detail-similar"
            >
              <h2
                id="car-detail-similar-title"
                className="font-display text-base font-semibold text-[var(--color-ink)]"
              >
                Carros de tamanho parecido
              </h2>
              <p className="mt-1 text-sm text-[var(--color-muted)]">
                Os 3 modelos mais próximos em comprimento, largura, altura e
                entre-eixos.
              </p>

              {similar.length === 0 ? (
                <p className="mt-3 rounded-xl border border-dashed border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-6 text-center text-sm text-[var(--color-muted)]">
                  Nenhum modelo parecido encontrado.
                </p>
              ) : (
                <ul className="mt-3 flex flex-col gap-2">
                  {similar.map((match) => (
                    <li
                      key={match.car.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-2.5"
                      data-testid={`car-detail-similar-${match.car.id}`}
                    >
                      <div className="min-w-0">
                        <p className="font-display text-sm font-semibold text-[var(--color-ink)]">
                          {match.car.brand} {match.car.model}
                        </p>
                        <p className="text-xs text-[var(--color-muted)]">
                          {BODY_TYPE_LABELS[match.car.bodyType]} ·{' '}
                          <span className="font-semibold text-[var(--color-accent)]">
                            {match.similarityPct}% parecido
                          </span>
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleCompareSimilar(match.car.id)}
                        className="rounded-lg bg-[var(--color-accent)] px-2.5 py-1.5 text-xs font-semibold text-[var(--color-on-accent)] transition hover:opacity-90"
                        data-testid={`car-detail-compare-${match.car.id}`}
                      >
                        Comparar
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          <footer
            className="flex flex-col gap-2 border-t border-[var(--color-border)] bg-[color-mix(in_oklab,var(--color-bg)_55%,transparent)] px-4 py-3 sm:flex-row sm:flex-wrap sm:items-center sm:px-5"
            data-testid="car-detail-actions"
          >
            <button
              type="button"
              onClick={handleUseAsCar1}
              className="rounded-xl bg-[var(--color-accent)] px-3 py-2 text-sm font-semibold text-[var(--color-on-accent)] transition hover:opacity-90"
              data-testid="car-detail-use-a"
            >
              Usar como Carro A
            </button>
            <button
              type="button"
              onClick={handleUseAsCar2}
              className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm font-semibold text-[var(--color-ink)] transition hover:border-[var(--color-accent)]"
              data-testid="car-detail-use-b"
            >
              Usar como Carro B
            </button>
            {onAddToLineup ? (
              <button
                type="button"
                onClick={handleAddToLineup}
                className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm font-semibold text-[var(--color-ink)] transition hover:border-[var(--color-accent)]"
                data-testid="car-detail-add-lineup"
              >
                Adicionar à Linha
              </button>
            ) : null}
            {onToggleSaved ? (
              <button
                type="button"
                onClick={() => onToggleSaved(car.id)}
                aria-pressed={saved}
                className={
                  saved
                    ? 'inline-flex items-center justify-center gap-1.5 rounded-xl bg-[var(--color-accent-soft)] px-3 py-2 text-sm font-semibold text-[var(--color-accent)] transition hover:opacity-90'
                    : 'inline-flex items-center justify-center gap-1.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm font-semibold text-[var(--color-muted)] transition hover:border-[var(--color-accent)] hover:text-[var(--color-accent)]'
                }
                data-testid="car-detail-save-garage"
                data-saved={saved ? 'true' : 'false'}
              >
                <Star
                  className="size-3.5"
                  aria-hidden="true"
                  strokeWidth={2.25}
                  fill={saved ? 'currentColor' : 'none'}
                />
                {saved ? 'Salvo na Minha Garagem' : 'Salvar na Minha Garagem'}
              </button>
            ) : null}
          </footer>
        </>
      ) : (
        <h1 id={titleId} className="sr-only">
          Ficha do carro
        </h1>
      )}
    </dialog>
  )
}

function SpecCard({
  label,
  value,
  testId,
  wide,
}: {
  label: string
  value: string
  testId: string
  wide?: boolean
}) {
  return (
    <div
      className={
        wide
          ? 'col-span-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-2.5 sm:col-span-3'
          : 'rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-2.5'
      }
      data-testid={testId}
    >
      <dt className="text-[11px] font-medium tracking-wide text-[var(--color-muted)] uppercase">
        {label}
      </dt>
      <dd className="mt-1 text-sm font-semibold text-[var(--color-ink)] tabular-nums">
        {value}
      </dd>
    </div>
  )
}

function formatRank(rank: CatalogRank): string {
  if (rank.rank === null) return '—'
  return `Nº ${rank.rank.toLocaleString('pt-BR')} de ${rank.outOf.toLocaleString('pt-BR')}`
}

function RaioXSnapshotCard({
  badges,
  ranks,
  closestRival,
  onCompareRival,
}: {
  badges: GarageFitBadge[]
  ranks: CatalogRank[]
  closestRival: CarModel | null
  onCompareRival: () => void
}) {
  const rivalName = closestRival
    ? `${closestRival.brand} ${closestRival.model}`
    : null

  return (
    <section
      className="border-t border-[var(--color-border)] px-4 py-4 sm:px-5"
      aria-labelledby="car-detail-raiox-title"
      data-testid="car-detail-raiox"
    >
      <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-3 sm:px-4">
        <h2
          id="car-detail-raiox-title"
          className="font-display text-base font-semibold text-[var(--color-ink)]"
        >
          Raio-X de Garagem & Ranking
        </h2>
        <p className="mt-1 text-sm text-[var(--color-muted)]">
          Veredito rápido nas vagas brasileiras e posição no catálogo.
        </p>

        <ul
          className="mt-3 flex flex-col gap-2"
          data-testid="car-detail-raiox-garage"
        >
          {badges.map((badge) => (
            <li
              key={badge.spot.id}
              className="flex flex-wrap items-center justify-between gap-2"
              data-testid={`car-detail-raiox-garage-${badge.spot.id}`}
            >
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[var(--color-ink)]">
                  {badge.spot.label}
                </p>
                <p className="text-xs text-[var(--color-muted)] tabular-nums">
                  {badge.spot.sizeLabel}
                </p>
              </div>
              <span
                className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${SNAPSHOT_STATUS_STYLES[badge.status]}`}
                data-testid={`car-detail-raiox-status-${badge.spot.id}`}
                data-status={badge.status}
              >
                {badge.label}
              </span>
            </li>
          ))}
        </ul>

        <dl
          className="mt-3 grid grid-cols-2 gap-2"
          data-testid="car-detail-raiox-ranks"
        >
          {ranks.map((rank) => (
            <div
              key={rank.metric}
              className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-2"
              data-testid={`car-detail-raiox-rank-${rank.metric}`}
            >
              <dt className="text-[11px] font-medium tracking-wide text-[var(--color-muted)] uppercase">
                {rank.label}
              </dt>
              <dd className="mt-0.5 text-sm font-semibold text-[var(--color-ink)] tabular-nums">
                {formatRank(rank)}
              </dd>
            </div>
          ))}
        </dl>

        {closestRival && rivalName ? (
          <button
            type="button"
            onClick={onCompareRival}
            className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[var(--color-accent)] px-3 py-2 text-sm font-semibold text-[var(--color-on-accent)] transition hover:opacity-90"
            data-testid="car-detail-raiox-compare-rival"
          >
            <GitCompareArrows
              className="size-3.5 shrink-0"
              aria-hidden="true"
              strokeWidth={2.25}
            />
            <span className="min-w-0 truncate">
              Comparar com rival mais próximo ({rivalName})
            </span>
          </button>
        ) : null}
      </div>
    </section>
  )
}

function DetailHero({ car }: { car: CarModel }) {
  const { photo, loading } = useCarReferencePhoto(car.id, { enabled: true })
  const [imgFailed, setImgFailed] = useState(false)
  const showPhoto = Boolean(photo?.imageUrl) && !imgFailed
  const silhouetteScale = 280 / Math.max(car.dimensions.lengthMm, 1)

  return (
    <div
      className="relative aspect-[16/9] overflow-hidden bg-[color-mix(in_oklab,var(--color-grid)_70%,transparent)]"
      data-testid="car-detail-hero"
    >
      {loading && !showPhoto ? (
        <div
          className="absolute inset-0 animate-pulse bg-[color-mix(in_oklab,var(--color-border)_50%,transparent)]"
          aria-hidden="true"
          data-testid="car-detail-hero-skeleton"
        />
      ) : null}

      {showPhoto ? (
        <img
          src={photo!.imageUrl}
          alt={`Foto de referência de ${car.brand} ${car.model}`}
          className="absolute inset-0 h-full w-full object-cover"
          decoding="async"
          onError={() => setImgFailed(true)}
          data-testid="car-detail-hero-photo"
        />
      ) : (
        <div
          className="absolute inset-0 flex items-end justify-center px-8 pb-6 pt-10"
          data-testid="car-detail-hero-silhouette"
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

      {showPhoto && photo?.pageUrl ? (
        <a
          href={photo.pageUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="absolute right-3 bottom-3 inline-flex items-center gap-1 rounded-lg bg-[color-mix(in_oklab,var(--color-surface)_88%,transparent)] px-2 py-1 text-[11px] font-semibold text-[var(--color-ink)] shadow-sm backdrop-blur-sm transition hover:bg-[var(--color-surface)]"
          data-testid="car-detail-wiki-link"
        >
          Wikipédia
          <ExternalLink className="size-3" aria-hidden="true" />
        </a>
      ) : null}
    </div>
  )
}
