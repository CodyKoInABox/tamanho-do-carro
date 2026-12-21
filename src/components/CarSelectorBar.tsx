import { ArrowLeftRight, Camera, Dices, Link2, RefreshCw } from 'lucide-react'
import { useEffect, useState } from 'react'
import {
  BODY_TYPE_LABELS,
  formatDimsCompact,
  formatYearRange,
  POWERTRAIN_LABELS,
} from '../lib/labels'
import type { CarModel } from '../types/car'
import { CAR1_COLOR, CAR2_COLOR } from './ComparisonCanvas'
import { CarPickerModal } from './CarPickerModal'
import { SaveCarButton } from './SaveCarButton'

export interface CarSelectorBarProps {
  car1: CarModel
  car2: CarModel
  onChangeCar1: (carId: string) => void
  onChangeCar2: (carId: string) => void
  onSwap: () => void
  onRandom: () => void
  onCopyLink: () => void | Promise<void>
  savedCarIds?: string[]
  onToggleSaved?: (carId: string) => void
  /** Open the real-scale photo calibration studio for a car. */
  onCalibratePhoto?: (carId: string) => void
  /** Car IDs that currently have any local calibrated photo. */
  localPhotoCarIds?: readonly string[]
  /** Optional controlled picker slot (1 = Carro A, 2 = Carro B). */
  pickerSlot?: 1 | 2 | null
  onPickerSlotChange?: (slot: 1 | 2 | null) => void
  /** Combined catalog (custom + built-in) for the picker. */
  catalog?: readonly CarModel[]
  onPersistCustomCar?: (car: CarModel) => void
  onDeleteCustomCar?: (carId: string) => void
  className?: string
}

type PickerSlot = 1 | 2 | null

function SlotCard({
  label,
  car,
  color,
  onTrocar,
  saved,
  onToggleSaved,
  onCalibratePhoto,
  hasLocalPhoto,
}: {
  label: string
  car: CarModel
  color: string
  onTrocar: () => void
  saved?: boolean
  onToggleSaved?: (carId: string) => void
  onCalibratePhoto?: (carId: string) => void
  hasLocalPhoto?: boolean
}) {
  const slotKey = label.toLowerCase().replace(/\s+/g, '-')
  return (
    <article
      className="flex min-w-0 flex-1 flex-col gap-3 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4"
      style={{ boxShadow: `inset 4px 0 0 0 ${color}` }}
      data-testid={`selector-card-${slotKey}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="mb-1 flex items-center gap-2">
            <span
              className="inline-block size-2.5 shrink-0 rounded-full"
              style={{ backgroundColor: color }}
              aria-hidden="true"
            />
            <p className="text-xs font-semibold tracking-wide text-[var(--color-muted)] uppercase">
              {label}
            </p>
          </div>
          <h2 className="font-display text-lg font-bold tracking-tight text-[var(--color-ink)]">
            {car.brand} {car.model}
          </h2>
          <p className="mt-0.5 text-sm text-[var(--color-muted)]">
            {formatYearRange(car.yearStart, car.yearEnd)}
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center justify-end gap-1.5">
          {onToggleSaved ? (
            <SaveCarButton
              carId={car.id}
              carLabel={`${car.brand} ${car.model}`}
              saved={Boolean(saved)}
              onToggle={onToggleSaved}
              testId={`save-car-selector-${slotKey}`}
            />
          ) : null}
          {onCalibratePhoto ? (
            <button
              type="button"
              onClick={() => onCalibratePhoto(car.id)}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-2 text-sm font-semibold text-[var(--color-ink)] transition hover:bg-[var(--color-accent-soft)]"
              aria-label={`Foto real / calibrar foto de ${car.brand} ${car.model}`}
              data-testid={`foto-real-${slotKey}`}
            >
              <Camera className="size-3.5" aria-hidden="true" />
              Foto real
              {hasLocalPhoto ? (
                <span
                  className="ml-0.5 inline-block size-1.5 rounded-full bg-[var(--color-accent)]"
                  aria-hidden="true"
                  title="Foto local salva"
                />
              ) : null}
            </button>
          ) : null}
          <button
            type="button"
            onClick={onTrocar}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-2 text-sm font-semibold text-[var(--color-ink)] transition hover:bg-[var(--color-accent-soft)]"
            aria-label={`Trocar ${label}: ${car.brand} ${car.model}`}
          >
            <RefreshCw className="size-3.5" aria-hidden="true" />
            Trocar
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        <span className="rounded-md border border-[var(--color-border)] px-2 py-0.5 text-xs font-medium text-[var(--color-muted)]">
          {BODY_TYPE_LABELS[car.bodyType]}
        </span>
        <span className="rounded-md border border-[var(--color-border)] px-2 py-0.5 text-xs font-medium text-[var(--color-muted)]">
          {POWERTRAIN_LABELS[car.powertrain]}
        </span>
        {car.missingOnCarsized && (
          <span
            className="rounded-md px-2 py-0.5 text-xs font-bold tracking-wide text-[#c2410c] uppercase"
            style={{
              backgroundColor: 'color-mix(in oklab, #c2410c 16%, transparent)',
            }}
            data-testid="missing-carsized-badge"
          >
            Fora do CarSized
          </span>
        )}
      </div>

      <p className="text-sm font-medium tabular-nums text-[var(--color-ink)]">
        <span className="text-[var(--color-muted)]">C × L × A · </span>
        {formatDimsCompact(car.dimensions)}
      </p>
    </article>
  )
}

/**
 * Top comparison bar: Carro 1 / Carro 2 cards, swap / random / copy-link
 * actions, and the searchable catalog picker modal.
 */
export function CarSelectorBar({
  car1,
  car2,
  onChangeCar1,
  onChangeCar2,
  onSwap,
  onRandom,
  onCopyLink,
  savedCarIds = [],
  onToggleSaved,
  onCalibratePhoto,
  localPhotoCarIds = [],
  pickerSlot: controlledPickerSlot,
  onPickerSlotChange,
  catalog,
  onPersistCustomCar,
  onDeleteCustomCar,
  className,
}: CarSelectorBarProps) {
  const [internalPickerSlot, setInternalPickerSlot] =
    useState<PickerSlot>(null)
  const isPickerControlled = onPickerSlotChange !== undefined
  const pickerSlot = isPickerControlled
    ? (controlledPickerSlot ?? null)
    : internalPickerSlot

  function setPickerSlot(slot: PickerSlot) {
    if (isPickerControlled) onPickerSlotChange?.(slot)
    else setInternalPickerSlot(slot)
  }

  const [copied, setCopied] = useState(false)
  const localPhotoSet = new Set(localPhotoCarIds)

  useEffect(() => {
    if (!copied) return
    const timer = window.setTimeout(() => setCopied(false), 1800)
    return () => window.clearTimeout(timer)
  }, [copied])

  async function handleCopyLink() {
    await onCopyLink()
    setCopied(true)
  }

  const pickingCar1 = pickerSlot === 1

  return (
    <div className={className} data-testid="car-selector-bar">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-stretch">
        <SlotCard
          label="Carro 1"
          car={car1}
          color={CAR1_COLOR}
          onTrocar={() => setPickerSlot(1)}
          saved={savedCarIds.includes(car1.id)}
          onToggleSaved={onToggleSaved}
          onCalibratePhoto={onCalibratePhoto}
          hasLocalPhoto={localPhotoSet.has(car1.id)}
        />

        <div className="flex shrink-0 flex-row flex-wrap items-center justify-center gap-2 lg:w-36 lg:flex-col lg:justify-center">
          <button
            type="button"
            onClick={onSwap}
            className="inline-flex items-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-2.5 text-sm font-semibold text-[var(--color-ink)] transition hover:bg-[var(--color-accent-soft)]"
            aria-label="Inverter carros da comparação"
          >
            <ArrowLeftRight className="size-4" aria-hidden="true" />
            Inverter
          </button>
          <button
            type="button"
            onClick={onRandom}
            className="inline-flex items-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-2.5 text-sm font-semibold text-[var(--color-ink)] transition hover:bg-[var(--color-accent-soft)]"
            aria-label="Escolher dois carros aleatórios"
          >
            <Dices className="size-4" aria-hidden="true" />
            Aleatório
          </button>
          <button
            type="button"
            onClick={() => void handleCopyLink()}
            className="inline-flex items-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-2.5 text-sm font-semibold text-[var(--color-ink)] transition hover:bg-[var(--color-accent-soft)]"
            aria-label="Copiar link da comparação"
            data-testid="copy-link-button"
          >
            <Link2 className="size-4" aria-hidden="true" />
            {copied ? 'Link copiado!' : 'Copiar link'}
          </button>
        </div>

        <SlotCard
          label="Carro 2"
          car={car2}
          color={CAR2_COLOR}
          onTrocar={() => setPickerSlot(2)}
          saved={savedCarIds.includes(car2.id)}
          onToggleSaved={onToggleSaved}
          onCalibratePhoto={onCalibratePhoto}
          hasLocalPhoto={localPhotoSet.has(car2.id)}
        />
      </div>

      {pickerSlot !== null && (
        <CarPickerModal
          open
          title={pickingCar1 ? 'Escolher Carro 1' : 'Escolher Carro 2'}
          selectedId={pickingCar1 ? car1.id : car2.id}
          excludeId={pickingCar1 ? car2.id : car1.id}
          catalog={catalog}
          onPersistCustomCar={onPersistCustomCar}
          onDeleteCustomCar={onDeleteCustomCar}
          onClose={() => setPickerSlot(null)}
          onSelect={(carId) => {
            if (pickingCar1) onChangeCar1(carId)
            else onChangeCar2(carId)
            setPickerSlot(null)
          }}
        />
      )}
    </div>
  )
}
