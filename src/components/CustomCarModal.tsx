import { ChevronDown, Trash2, X } from 'lucide-react'
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from 'react'
import {
  createCustomCar,
  CUSTOM_CAR_BOUNDS,
  validateCustomCarInput,
  type CustomCarField,
  type CustomCarInput,
} from '../lib/customCars'
import {
  BODY_TYPE_OPTIONS,
  POWERTRAIN_OPTIONS,
} from '../lib/labels'
import type { BodyType, CarModel, Powertrain } from '../types/car'
import { CarGraphic } from './CarGraphic'

export interface CustomCarModalProps {
  open: boolean
  /** When set, the form edits this car (id preserved on save). */
  car?: CarModel | null
  onClose: () => void
  /** Called after a successful create / update with the resulting car. */
  onSave: (car: CarModel) => void
  /** Called when the user confirms delete (edit mode only). */
  onDelete?: (carId: string) => void
}

type FormState = {
  brand: string
  model: string
  year: string
  bodyType: BodyType
  powertrain: Powertrain
  lengthMm: string
  widthMm: string
  heightMm: string
  wheelbaseMm: string
  widthWithMirrorsMm: string
  groundClearanceMm: string
  trunkLiters: string
}

type FieldErrors = Partial<Record<CustomCarField, string>>

const EMPTY_FORM: FormState = {
  brand: '',
  model: '',
  year: '',
  bodyType: 'hatch',
  powertrain: 'flex',
  lengthMm: '',
  widthMm: '',
  heightMm: '',
  wheelbaseMm: '',
  widthWithMirrorsMm: '',
  groundClearanceMm: '',
  trunkLiters: '',
}

function carToForm(car: CarModel): FormState {
  return {
    brand: car.brand,
    model: car.model,
    year: car.yearEnd != null ? String(car.yearStart) : '',
    bodyType: car.bodyType,
    powertrain: car.powertrain,
    lengthMm: String(car.dimensions.lengthMm),
    widthMm: String(car.dimensions.widthMm),
    heightMm: String(car.dimensions.heightMm),
    wheelbaseMm: String(car.dimensions.wheelbaseMm),
    widthWithMirrorsMm:
      car.dimensions.widthWithMirrorsMm != null
        ? String(car.dimensions.widthWithMirrorsMm)
        : '',
    groundClearanceMm:
      car.dimensions.groundClearanceMm != null
        ? String(car.dimensions.groundClearanceMm)
        : '',
    trunkLiters:
      car.dimensions.trunkLiters != null
        ? String(car.dimensions.trunkLiters)
        : '',
  }
}

function parseOptionalInt(raw: string): number | undefined {
  const trimmed = raw.trim()
  if (!trimmed) return undefined
  const value = Number(trimmed.replace(',', '.'))
  if (!Number.isFinite(value)) return Number.NaN
  return value
}

function formToInput(form: FormState, id?: string): CustomCarInput {
  return {
    ...(id ? { id } : {}),
    brand: form.brand,
    model: form.model,
    year: parseOptionalInt(form.year) ?? null,
    bodyType: form.bodyType,
    powertrain: form.powertrain,
    lengthMm: parseOptionalInt(form.lengthMm) ?? Number.NaN,
    widthMm: parseOptionalInt(form.widthMm) ?? Number.NaN,
    heightMm: parseOptionalInt(form.heightMm) ?? Number.NaN,
    wheelbaseMm: parseOptionalInt(form.wheelbaseMm),
    widthWithMirrorsMm: parseOptionalInt(form.widthWithMirrorsMm),
    groundClearanceMm: parseOptionalInt(form.groundClearanceMm),
    trunkLiters: parseOptionalInt(form.trunkLiters),
  }
}

function issuesToFieldErrors(
  issues: { field: CustomCarField; message: string }[],
): FieldErrors {
  const errors: FieldErrors = {}
  for (const issue of issues) {
    if (!errors[issue.field]) errors[issue.field] = issue.message
  }
  return errors
}

/**
 * Modal form to create or edit a user-defined car with a live side-view
 * SVG silhouette preview driven by the typed dimensions.
 */
export function CustomCarModal({
  open,
  car = null,
  onClose,
  onSave,
  onDelete,
}: CustomCarModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const editing = Boolean(car)
  const [form, setForm] = useState<FormState>(EMPTY_FORM)
  const [errors, setErrors] = useState<FieldErrors>({})
  const [optionalsOpen, setOptionalsOpen] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)

  useEffect(() => {
    if (!open) return
    setForm(car ? carToForm(car) : EMPTY_FORM)
    setErrors({})
    setOptionalsOpen(
      Boolean(
        car?.dimensions.widthWithMirrorsMm ||
          car?.dimensions.groundClearanceMm ||
          car?.dimensions.trunkLiters,
      ),
    )
    setConfirmDelete(false)
  }, [open, car])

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

  const draftCar = useMemo(() => {
    const lengthMm = parseOptionalInt(form.lengthMm)
    const widthMm = parseOptionalInt(form.widthMm)
    const heightMm = parseOptionalInt(form.heightMm)
    if (
      lengthMm == null ||
      widthMm == null ||
      heightMm == null ||
      !Number.isFinite(lengthMm) ||
      !Number.isFinite(widthMm) ||
      !Number.isFinite(heightMm)
    ) {
      return null
    }

    const previewInput: CustomCarInput = {
      brand: form.brand.trim() || 'Marca',
      model: form.model.trim() || 'Modelo',
      bodyType: form.bodyType,
      powertrain: form.powertrain,
      lengthMm,
      widthMm,
      heightMm,
      wheelbaseMm: parseOptionalInt(form.wheelbaseMm),
      id: 'custom-preview-draft',
    }

    const validation = validateCustomCarInput(previewInput)
    // Allow preview even when brand/model empty — only block on dim bounds.
    const dimBlocked = validation.issues.some((issue) =>
      ['lengthMm', 'widthMm', 'heightMm', 'wheelbaseMm', 'bodyType'].includes(
        issue.field,
      ),
    )
    if (dimBlocked) return null

    try {
      return createCustomCar(previewInput)
    } catch {
      return null
    }
  }, [form])

  const previewScale = draftCar
    ? 200 / Math.max(draftCar.dimensions.lengthMm, 1)
    : 0

  function setField<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((prev) => ({ ...prev, [key]: value }))
    setErrors((prev) => {
      const field = key as CustomCarField
      if (!prev[field]) return prev
      const next = { ...prev }
      delete next[field]
      return next
    })
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    const input = formToInput(form, car?.id)
    const validation = validateCustomCarInput(input)
    if (!validation.ok) {
      setErrors(issuesToFieldErrors(validation.issues))
      return
    }

    try {
      const saved = createCustomCar(input)
      onSave(saved)
      dialogRef.current?.close()
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Não foi possível salvar.'
      setErrors({ brand: message })
    }
  }

  function handleDelete() {
    if (!car || !onDelete) return
    if (!confirmDelete) {
      setConfirmDelete(true)
      return
    }
    onDelete(car.id)
    dialogRef.current?.close()
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      closedby="any"
      className="custom-car-dialog m-0 max-h-[min(94vh,40rem)] w-[min(100vw-1.5rem,36rem)] max-w-[calc(100vw-1.5rem)] overflow-hidden rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-0 text-[var(--color-ink)] shadow-2xl open:flex open:flex-col"
      data-testid="custom-car-modal"
    >
      <header className="flex items-start justify-between gap-3 border-b border-[var(--color-border)] px-4 py-3 sm:px-5">
        <div>
          <h1 id={titleId} className="font-display text-lg font-bold">
            {editing ? 'Editar carro personalizado' : 'Adicionar carro personalizado'}
          </h1>
          <p className="text-sm text-[var(--color-muted)]">
            Informe as medidas oficiais (mm) para comparar em escala real
          </p>
        </div>
        <button
          type="button"
          onClick={() => dialogRef.current?.close()}
          className="rounded-lg p-2 text-[var(--color-muted)] transition hover:bg-[var(--color-accent-soft)] hover:text-[var(--color-ink)]"
          aria-label="Fechar formulário de carro personalizado"
        >
          <X className="size-5" aria-hidden="true" />
        </button>
      </header>

      <form
        onSubmit={handleSubmit}
        className="flex min-h-0 flex-1 flex-col"
        data-testid="custom-car-form"
        noValidate
      >
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-4 py-4 sm:px-5">
          <div
            className="flex min-h-[7.5rem] items-end justify-center rounded-xl border border-[var(--color-border)] bg-[color-mix(in_oklab,var(--color-grid)_70%,transparent)] px-3 py-3"
            data-testid="custom-car-preview"
            aria-live="polite"
          >
            {draftCar ? (
              <CarGraphic
                car={draftCar}
                view="side"
                scale={previewScale}
                preferSilhouette
                label={`Prévia de ${draftCar.brand} ${draftCar.model}`}
              />
            ) : (
              <p className="py-6 text-center text-sm text-[var(--color-muted)]">
                Digite comprimento, largura e altura para ver a silhueta
              </p>
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <Field
              label="Marca"
              error={errors.brand}
              htmlFor="custom-car-brand"
            >
              <input
                id="custom-car-brand"
                value={form.brand}
                onChange={(event) => setField('brand', event.target.value)}
                autoComplete="organization"
                className={inputClass(Boolean(errors.brand))}
                data-testid="custom-car-brand"
              />
            </Field>

            <Field
              label="Modelo"
              error={errors.model}
              htmlFor="custom-car-model"
            >
              <input
                id="custom-car-model"
                value={form.model}
                onChange={(event) => setField('model', event.target.value)}
                className={inputClass(Boolean(errors.model))}
                data-testid="custom-car-model"
              />
            </Field>

            <Field
              label="Ano (opcional)"
              error={errors.year}
              htmlFor="custom-car-year"
            >
              <input
                id="custom-car-year"
                inputMode="numeric"
                value={form.year}
                onChange={(event) => setField('year', event.target.value)}
                placeholder="ex.: 2024"
                className={inputClass(Boolean(errors.year))}
                data-testid="custom-car-year"
              />
            </Field>

            <Field
              label="Carroceria"
              error={errors.bodyType}
              htmlFor="custom-car-body"
            >
              <select
                id="custom-car-body"
                value={form.bodyType}
                onChange={(event) =>
                  setField('bodyType', event.target.value as BodyType)
                }
                className={inputClass(Boolean(errors.bodyType))}
                data-testid="custom-car-body"
              >
                {BODY_TYPE_OPTIONS.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.label}
                  </option>
                ))}
              </select>
            </Field>

            <Field
              label="Motorização"
              error={errors.powertrain}
              htmlFor="custom-car-powertrain"
              className="sm:col-span-2"
            >
              <select
                id="custom-car-powertrain"
                value={form.powertrain}
                onChange={(event) =>
                  setField('powertrain', event.target.value as Powertrain)
                }
                className={inputClass(Boolean(errors.powertrain))}
                data-testid="custom-car-powertrain"
              >
                {POWERTRAIN_OPTIONS.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.label}
                  </option>
                ))}
              </select>
            </Field>
          </div>

          <fieldset className="grid gap-3 sm:grid-cols-3">
            <legend className="mb-1 text-xs font-semibold tracking-wide text-[var(--color-muted)] uppercase">
              Medidas principais (mm)
            </legend>
            <Field
              label={`Comprimento (${CUSTOM_CAR_BOUNDS.lengthMm.min}–${CUSTOM_CAR_BOUNDS.lengthMm.max})`}
              error={errors.lengthMm}
              htmlFor="custom-car-length"
            >
              <input
                id="custom-car-length"
                inputMode="numeric"
                value={form.lengthMm}
                onChange={(event) => setField('lengthMm', event.target.value)}
                className={inputClass(Boolean(errors.lengthMm))}
                data-testid="custom-car-length"
              />
            </Field>
            <Field
              label={`Largura (${CUSTOM_CAR_BOUNDS.widthMm.min}–${CUSTOM_CAR_BOUNDS.widthMm.max})`}
              error={errors.widthMm}
              htmlFor="custom-car-width"
            >
              <input
                id="custom-car-width"
                inputMode="numeric"
                value={form.widthMm}
                onChange={(event) => setField('widthMm', event.target.value)}
                className={inputClass(Boolean(errors.widthMm))}
                data-testid="custom-car-width"
              />
            </Field>
            <Field
              label={`Altura (${CUSTOM_CAR_BOUNDS.heightMm.min}–${CUSTOM_CAR_BOUNDS.heightMm.max})`}
              error={errors.heightMm}
              htmlFor="custom-car-height"
            >
              <input
                id="custom-car-height"
                inputMode="numeric"
                value={form.heightMm}
                onChange={(event) => setField('heightMm', event.target.value)}
                className={inputClass(Boolean(errors.heightMm))}
                data-testid="custom-car-height"
              />
            </Field>
          </fieldset>

          <div className="rounded-xl border border-[var(--color-border)]">
            <button
              type="button"
              onClick={() => setOptionalsOpen((value) => !value)}
              className="flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left text-sm font-semibold text-[var(--color-ink)]"
              aria-expanded={optionalsOpen}
              data-testid="custom-car-optionals-toggle"
            >
              Medidas opcionais
              <ChevronDown
                className={
                  optionalsOpen
                    ? 'size-4 rotate-180 text-[var(--color-muted)] transition'
                    : 'size-4 text-[var(--color-muted)] transition'
                }
                aria-hidden="true"
              />
            </button>
            {optionalsOpen ? (
              <div
                className="grid gap-3 border-t border-[var(--color-border)] px-3 py-3 sm:grid-cols-2"
                data-testid="custom-car-optionals"
              >
                <Field
                  label="Entre-eixos (mm)"
                  error={errors.wheelbaseMm}
                  htmlFor="custom-car-wheelbase"
                >
                  <input
                    id="custom-car-wheelbase"
                    inputMode="numeric"
                    value={form.wheelbaseMm}
                    onChange={(event) =>
                      setField('wheelbaseMm', event.target.value)
                    }
                    placeholder="≈ 60% do comprimento"
                    className={inputClass(Boolean(errors.wheelbaseMm))}
                    data-testid="custom-car-wheelbase"
                  />
                </Field>
                <Field
                  label="Largura c/ retrovisores (mm)"
                  error={errors.widthWithMirrorsMm}
                  htmlFor="custom-car-mirrors"
                >
                  <input
                    id="custom-car-mirrors"
                    inputMode="numeric"
                    value={form.widthWithMirrorsMm}
                    onChange={(event) =>
                      setField('widthWithMirrorsMm', event.target.value)
                    }
                    className={inputClass(Boolean(errors.widthWithMirrorsMm))}
                    data-testid="custom-car-mirrors"
                  />
                </Field>
                <Field
                  label="Vão livre (mm)"
                  error={errors.groundClearanceMm}
                  htmlFor="custom-car-clearance"
                >
                  <input
                    id="custom-car-clearance"
                    inputMode="numeric"
                    value={form.groundClearanceMm}
                    onChange={(event) =>
                      setField('groundClearanceMm', event.target.value)
                    }
                    className={inputClass(Boolean(errors.groundClearanceMm))}
                    data-testid="custom-car-clearance"
                  />
                </Field>
                <Field
                  label="Porta-malas (L)"
                  error={errors.trunkLiters}
                  htmlFor="custom-car-trunk"
                >
                  <input
                    id="custom-car-trunk"
                    inputMode="numeric"
                    value={form.trunkLiters}
                    onChange={(event) =>
                      setField('trunkLiters', event.target.value)
                    }
                    className={inputClass(Boolean(errors.trunkLiters))}
                    data-testid="custom-car-trunk"
                  />
                </Field>
              </div>
            ) : null}
          </div>
        </div>

        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--color-border)] px-4 py-3 sm:px-5">
          {editing && onDelete ? (
            <button
              type="button"
              onClick={handleDelete}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[color-mix(in_oklab,#b91c1c_35%,var(--color-border))] px-3 py-2 text-sm font-semibold text-[#b91c1c] transition hover:bg-[color-mix(in_oklab,#b91c1c_10%,transparent)]"
              data-testid="custom-car-delete"
            >
              <Trash2 className="size-3.5" aria-hidden="true" />
              {confirmDelete ? 'Confirmar exclusão' : 'Excluir'}
            </button>
          ) : (
            <span />
          )}

          <div className="flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => dialogRef.current?.close()}
              className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3.5 py-2 text-sm font-semibold text-[var(--color-muted)] transition hover:text-[var(--color-ink)]"
              data-testid="custom-car-cancel"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="rounded-xl bg-[var(--color-accent)] px-3.5 py-2 text-sm font-semibold text-[var(--color-on-accent)] transition hover:brightness-105"
              data-testid="custom-car-submit"
            >
              {editing ? 'Salvar alterações' : 'Adicionar carro'}
            </button>
          </div>
        </footer>
      </form>
    </dialog>
  )
}

function inputClass(invalid: boolean): string {
  return invalid
    ? 'w-full rounded-lg border border-[#b91c1c] bg-[var(--color-bg)] px-2.5 py-2 text-sm text-[var(--color-ink)] outline-none'
    : 'w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] px-2.5 py-2 text-sm text-[var(--color-ink)] outline-none transition focus:border-[var(--color-accent)]'
}

function Field({
  label,
  htmlFor,
  error,
  children,
  className = '',
}: {
  label: string
  htmlFor: string
  error?: string
  children: ReactNode
  className?: string
}) {
  return (
    <label
      className={`flex flex-col gap-1 text-xs font-medium text-[var(--color-muted)] ${className}`}
      htmlFor={htmlFor}
    >
      {label}
      {children}
      {error ? (
        <span
          className="text-[11px] font-medium text-[#b91c1c]"
          data-testid={`${htmlFor}-error`}
        >
          {error}
        </span>
      ) : null}
    </label>
  )
}
