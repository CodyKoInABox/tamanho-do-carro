import { Camera, ExternalLink, Images } from 'lucide-react'
import { useState } from 'react'
import { useCarReferencePhoto } from '../hooks/useCarReferencePhoto'
import { isCustomCarId } from '../lib/customCars'
import { formatYearRange } from '../lib/labels'
import type { CarModel } from '../types/car'
import { CarGraphic } from './CarGraphic'
import { CAR1_COLOR, CAR2_COLOR } from './ComparisonCanvas'

export interface ReferencePhotoStripProps {
  car1: CarModel
  car2: CarModel
  /** Opens the Estúdio de foto em escala for the given car id. */
  onCalibratePhoto?: (carId: string) => void
  className?: string
}

/**
 * Side-by-side Wikimedia / Wikipedia reference photos for the compared pair.
 * Compact strip between the comparison canvas and the specs table.
 */
export function ReferencePhotoStrip({
  car1,
  car2,
  onCalibratePhoto,
  className = '',
}: ReferencePhotoStripProps) {
  const [collapsed, setCollapsed] = useState(false)

  return (
    <section
      className={`rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] ${className}`}
      aria-labelledby="reference-photos-title"
      data-testid="reference-photo-strip"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--color-border)] px-4 py-3 sm:px-5">
        <div className="flex min-w-0 items-center gap-2">
          <span
            className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-[var(--color-accent-soft)] text-[var(--color-accent)]"
            aria-hidden="true"
          >
            <Images className="size-4" strokeWidth={2.25} />
          </span>
          <div className="min-w-0">
            <h2
              id="reference-photos-title"
              className="font-display text-base font-semibold text-[var(--color-ink)]"
            >
              Fotos de referência
            </h2>
            <p className="text-xs text-[var(--color-muted)]">
              Imagens reais via Wikipédia / Wikimedia Commons
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setCollapsed((value) => !value)}
          className="rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] px-2.5 py-1.5 text-xs font-semibold text-[var(--color-muted)] transition hover:text-[var(--color-ink)]"
          aria-expanded={!collapsed}
          data-testid="reference-photo-strip-toggle"
        >
          {collapsed ? 'Mostrar' : 'Ocultar'}
        </button>
      </div>

      {!collapsed ? (
        <div className="grid gap-3 p-4 sm:grid-cols-2 sm:p-5">
          <ReferencePhotoCard
            car={car1}
            slot="A"
            accent={CAR1_COLOR}
            onCalibratePhoto={onCalibratePhoto}
          />
          <ReferencePhotoCard
            car={car2}
            slot="B"
            accent={CAR2_COLOR}
            onCalibratePhoto={onCalibratePhoto}
          />
        </div>
      ) : null}
    </section>
  )
}

function ReferencePhotoCard({
  car,
  slot,
  accent,
  onCalibratePhoto,
}: {
  car: CarModel
  slot: 'A' | 'B'
  accent: string
  onCalibratePhoto?: (carId: string) => void
}) {
  const custom = isCustomCarId(car.id)
  const { photo, loading } = useCarReferencePhoto(car.id, {
    enabled: !custom,
  })
  const silhouetteScale = 160 / Math.max(car.dimensions.lengthMm, 1)
  const [imgFailed, setImgFailed] = useState(false)
  const showPhoto = Boolean(photo?.imageUrl) && !imgFailed

  return (
    <article
      className="overflow-hidden rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)]"
      data-testid={`reference-photo-card-${slot.toLowerCase()}`}
      style={{ borderTopWidth: 3, borderTopColor: accent }}
    >
      <div
        className="relative aspect-[16/10] overflow-hidden bg-[color-mix(in_oklab,var(--color-grid)_80%,transparent)]"
        data-testid={`reference-photo-frame-${slot.toLowerCase()}`}
      >
        {loading && !showPhoto ? (
          <div
            className="absolute inset-0 animate-pulse bg-[color-mix(in_oklab,var(--color-border)_55%,transparent)]"
            data-testid={`reference-photo-skeleton-${slot.toLowerCase()}`}
            aria-hidden="true"
          />
        ) : null}

        {showPhoto ? (
          <img
            src={photo!.imageUrl}
            alt={`${car.brand} ${car.model} — foto de referência`}
            className="absolute inset-0 h-full w-full object-cover"
            loading="lazy"
            decoding="async"
            onError={() => setImgFailed(true)}
            data-testid={`reference-photo-img-${slot.toLowerCase()}`}
          />
        ) : (
          <div
            className="absolute inset-0 flex items-end justify-center px-4 pb-3 pt-6"
            data-testid={`reference-photo-fallback-${slot.toLowerCase()}`}
          >
            <CarGraphic
              car={car}
              view="side"
              scale={silhouetteScale}
              color={accent}
              opacity={0.92}
              label={`Silhueta de ${car.brand} ${car.model}`}
            />
          </div>
        )}
      </div>

      <div className="flex flex-col gap-2 px-3 py-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[10px] font-bold tracking-wide text-[var(--color-muted)] uppercase">
              Carro {slot}
            </p>
            <h3 className="truncate font-display text-sm font-semibold text-[var(--color-ink)]">
              {car.brand} {car.model}
            </h3>
            <p className="text-xs text-[var(--color-muted)]">
              {formatYearRange(car.yearStart, car.yearEnd)}
            </p>
            {custom ? (
              <span
                className="mt-1 inline-flex rounded-md bg-[color-mix(in_oklab,var(--color-accent)_18%,transparent)] px-1.5 py-0.5 text-[10px] font-bold tracking-wide text-[var(--color-accent)] uppercase"
                data-testid={`reference-photo-custom-badge-${slot.toLowerCase()}`}
              >
                Carro personalizado
              </span>
            ) : null}
          </div>
          {onCalibratePhoto ? (
            <button
              type="button"
              onClick={() => onCalibratePhoto(car.id)}
              className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-2 py-1.5 text-[11px] font-semibold text-[var(--color-ink)] transition hover:bg-[var(--color-accent-soft)] hover:text-[var(--color-accent)]"
              aria-label={`Abrir estúdio de foto em escala para ${car.brand} ${car.model}`}
              data-testid={`reference-photo-calibrate-${slot.toLowerCase()}`}
              title="Estúdio de foto em escala"
            >
              <Camera className="size-3.5" aria-hidden="true" />
              Calibrar
            </button>
          ) : null}
        </div>

        {custom ? (
          <p
            className="text-[11px] text-[var(--color-muted)]"
            data-testid={`reference-photo-custom-hint-${slot.toLowerCase()}`}
          >
            Sem foto na Wikipédia — use o Estúdio para calibrar uma foto real.
          </p>
        ) : photo?.pageUrl ? (
          <a
            href={photo.pageUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--color-accent)] hover:underline"
            data-testid={`reference-photo-attribution-${slot.toLowerCase()}`}
          >
            Foto: Wikimedia / Wikipédia
            <ExternalLink className="size-3" aria-hidden="true" />
          </a>
        ) : (
          <p className="text-[11px] text-[var(--color-muted)]">
            {loading
              ? 'Carregando foto…'
              : 'Foto de referência indisponível'}
          </p>
        )}
      </div>
    </article>
  )
}
