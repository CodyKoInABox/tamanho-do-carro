import { useMemo, useState } from 'react'
import {
  BR_PARKING_PRESETS,
  checkGarageFit,
  classifyGarageFit,
  resolveGarageWidthMm,
  type BrParkingPresetId,
  type GarageFitResult,
  type GarageFitStatus,
  type ParkingSpot,
} from '../lib/dimensions'
import { formatCmLabel, mmToUnit, type LinearUnit } from '../lib/format'
import type { CarModel } from '../types/car'
import { CAR1_COLOR, CAR2_COLOR } from './ComparisonCanvas'

export interface GarageFitCheckerProps {
  car1: CarModel
  car2: CarModel
  className?: string
}

const STATUS_LABELS: Record<GarageFitStatus, string> = {
  folga: 'Cabe com folga',
  apertado: 'Cabe apertado',
  'nao-cabe': 'Não cabe',
}

const STATUS_STYLES: Record<GarageFitStatus, string> = {
  folga:
    'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 ring-1 ring-emerald-500/30',
  apertado:
    'bg-amber-500/15 text-amber-800 dark:text-amber-200 ring-1 ring-amber-500/30',
  'nao-cabe':
    'bg-red-500/15 text-red-700 dark:text-red-300 ring-1 ring-red-500/30',
}

type InputUnit = Extract<LinearUnit, 'cm' | 'm'>

function parseDimensionInput(raw: string, unit: InputUnit): number | null {
  const normalized = raw.trim().replace(',', '.')
  if (!normalized) return null
  const value = Number(normalized)
  if (!Number.isFinite(value) || value <= 0) return null
  return unit === 'm' ? Math.round(value * 1000) : Math.round(value * 10)
}

function mmToInputString(mm: number, unit: InputUnit): string {
  const value = mmToUnit(mm, unit)
  return value.toLocaleString('pt-BR', {
    minimumFractionDigits: unit === 'm' ? 2 : 0,
    maximumFractionDigits: unit === 'm' ? 2 : 0,
    useGrouping: false,
  })
}

function formatClearanceCm(mm: number): string {
  const cm = Math.round((mm / 10) * 10) / 10
  const abs = Math.abs(cm).toLocaleString('pt-BR', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })
  if (cm > 0) return `+${abs} cm`
  if (cm < 0) return `−${abs} cm`
  return `0,0 cm`
}

function StatusBadge({ status }: { status: GarageFitStatus }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${STATUS_STYLES[status]}`}
      data-testid={`fit-status-${status}`}
    >
      {STATUS_LABELS[status]}
    </span>
  )
}

function FitSummary({
  label,
  car,
  color,
  result,
  status,
}: {
  label: string
  car: CarModel
  color: string
  result: GarageFitResult
  status: GarageFitStatus
}) {
  return (
    <article
      className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-4"
      data-testid={`fit-card-${label}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-[var(--color-muted)]">
            {label}
          </p>
          <p className="mt-0.5 font-display text-base font-semibold text-[var(--color-ink)]">
            <span
              className="mr-2 inline-block size-2.5 rounded-full align-middle"
              style={{ backgroundColor: color }}
              aria-hidden="true"
            />
            {car.brand} {car.model}
          </p>
        </div>
        <StatusBadge status={status} />
      </div>

      <dl className="mt-4 grid gap-2 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-[var(--color-muted)]">Folga longitudinal</dt>
          <dd
            className="tabular-nums font-medium text-[var(--color-ink)]"
            data-testid={`${label}-length-clearance`}
          >
            {formatClearanceCm(result.lengthClearanceMm)}
          </dd>
        </div>
        <div>
          <dt className="text-[var(--color-muted)]">Folga lateral (por lado)</dt>
          <dd
            className="tabular-nums font-medium text-[var(--color-ink)]"
            data-testid={`${label}-side-clearance`}
          >
            {formatClearanceCm(result.widthClearancePerSideMm)}
          </dd>
        </div>
        {result.heightClearanceMm !== null && (
          <div className="sm:col-span-2">
            <dt className="text-[var(--color-muted)]">Folga do teto</dt>
            <dd
              className="tabular-nums font-medium text-[var(--color-ink)]"
              data-testid={`${label}-height-clearance`}
            >
              {formatClearanceCm(result.heightClearanceMm)}
            </dd>
          </div>
        )}
      </dl>
    </article>
  )
}

function GarageDiagram({
  spot,
  car1,
  car2,
  useMirrors,
  selected,
}: {
  spot: ParkingSpot
  car1: CarModel
  car2: CarModel
  useMirrors: boolean
  selected: 'both' | 'car1' | 'car2'
}) {
  const pad = 28
  const viewW = 420
  const viewH = 280
  const usableW = viewW - pad * 2
  const usableH = viewH - pad * 2
  const scale = Math.min(usableW / spot.lengthMm, usableH / spot.widthMm)

  const spotW = spot.lengthMm * scale
  const spotH = spot.widthMm * scale
  const spotX = (viewW - spotW) / 2
  const spotY = (viewH - spotH) / 2

  const cars =
    selected === 'both'
      ? [
          { car: car1, color: CAR1_COLOR, id: 'car1' as const },
          { car: car2, color: CAR2_COLOR, id: 'car2' as const },
        ]
      : selected === 'car1'
        ? [{ car: car1, color: CAR1_COLOR, id: 'car1' as const }]
        : [{ car: car2, color: CAR2_COLOR, id: 'car2' as const }]

  return (
    <svg
      viewBox={`0 0 ${viewW} ${viewH}`}
      role="img"
      aria-label="Diagrama em planta da vaga e dos carros em escala"
      data-testid="garage-diagram"
      className="h-auto w-full max-w-xl"
    >
      <rect
        x={0}
        y={0}
        width={viewW}
        height={viewH}
        fill="var(--color-bg)"
        rx={12}
      />

      {/* Parking bay outline */}
      <rect
        x={spotX}
        y={spotY}
        width={spotW}
        height={spotH}
        fill="color-mix(in oklab, var(--color-accent) 8%, transparent)"
        stroke="var(--color-accent)"
        strokeWidth={2}
        strokeDasharray="6 4"
        rx={4}
      />
      <text
        x={spotX + 8}
        y={spotY - 8}
        fill="var(--color-muted)"
        fontSize={11}
        fontFamily="var(--font-body)"
      >
        Vaga {formatCmLabel(spot.lengthMm)} × {formatCmLabel(spot.widthMm)}
      </text>

      {cars.map(({ car, color, id }, index) => {
        const carLength = car.dimensions.lengthMm * scale
        const carWidth = resolveGarageWidthMm(car, useMirrors) * scale
        const overflowX = Math.max(0, carLength - spotW)
        const overflowY = Math.max(0, carWidth - spotH)
        const carX = spotX + (spotW - carLength) / 2
        const stackOffset =
          cars.length === 2 ? (index === 0 ? -carWidth * 0.15 : carWidth * 0.15) : 0
        const carY = spotY + (spotH - carWidth) / 2 + stackOffset

        const lengthClear = spot.lengthMm - car.dimensions.lengthMm
        const widthClear =
          spot.widthMm - resolveGarageWidthMm(car, useMirrors)
        const sideClear = widthClear / 2

        return (
          <g key={id} data-testid={`diagram-${id}`}>
            {/* Longitudinal clearance guides */}
            {lengthClear > 0 && (
              <>
                <line
                  x1={spotX}
                  y1={carY + carWidth / 2}
                  x2={carX}
                  y2={carY + carWidth / 2}
                  stroke={color}
                  strokeWidth={1.25}
                  strokeDasharray="3 3"
                  opacity={0.7}
                />
                <line
                  x1={carX + carLength}
                  y1={carY + carWidth / 2}
                  x2={spotX + spotW}
                  y2={carY + carWidth / 2}
                  stroke={color}
                  strokeWidth={1.25}
                  strokeDasharray="3 3"
                  opacity={0.7}
                />
              </>
            )}

            {/* Lateral clearance guides */}
            {sideClear > 0 && (
              <>
                <line
                  x1={carX + carLength / 2}
                  y1={spotY}
                  x2={carX + carLength / 2}
                  y2={carY}
                  stroke={color}
                  strokeWidth={1.25}
                  strokeDasharray="3 3"
                  opacity={0.55}
                />
                <line
                  x1={carX + carLength / 2}
                  y1={carY + carWidth}
                  x2={carX + carLength / 2}
                  y2={spotY + spotH}
                  stroke={color}
                  strokeWidth={1.25}
                  strokeDasharray="3 3"
                  opacity={0.55}
                />
              </>
            )}

            <rect
              x={carX - overflowX / 2}
              y={carY - overflowY / 2}
              width={carLength}
              height={carWidth}
              fill={color}
              fillOpacity={cars.length === 2 ? 0.55 : 0.72}
              stroke={color}
              strokeWidth={1.5}
              rx={Math.min(6, carWidth * 0.18)}
            />
            <text
              x={carX + carLength / 2}
              y={carY + carWidth / 2 + 4}
              textAnchor="middle"
              fill="#fff"
              fontSize={10}
              fontWeight={600}
              fontFamily="var(--font-display)"
            >
              {car.model}
            </text>
          </g>
        )
      })}
    </svg>
  )
}

export function GarageFitChecker({
  car1,
  car2,
  className,
}: GarageFitCheckerProps) {
  const [presetId, setPresetId] = useState<BrParkingPresetId | 'custom'>(
    'vaga-padrao',
  )
  const [inputUnit, setInputUnit] = useState<InputUnit>('m')
  const [useMirrors, setUseMirrors] = useState(true)
  const [diagramSelection, setDiagramSelection] = useState<
    'both' | 'car1' | 'car2'
  >('both')

  const defaultPreset = BR_PARKING_PRESETS.find((p) => p.id === 'vaga-padrao')!
  const [lengthInput, setLengthInput] = useState(
    mmToInputString(defaultPreset.lengthMm, 'm'),
  )
  const [widthInput, setWidthInput] = useState(
    mmToInputString(defaultPreset.widthMm, 'm'),
  )
  const [heightInput, setHeightInput] = useState(
    mmToInputString(defaultPreset.heightMm, 'm'),
  )
  const [heightEnabled, setHeightEnabled] = useState(true)

  function applyPreset(id: BrParkingPresetId) {
    const preset = BR_PARKING_PRESETS.find((p) => p.id === id)!
    setPresetId(id)
    setLengthInput(mmToInputString(preset.lengthMm, inputUnit))
    setWidthInput(mmToInputString(preset.widthMm, inputUnit))
    setHeightInput(mmToInputString(preset.heightMm, inputUnit))
    setHeightEnabled(true)
  }

  function switchInputUnit(next: InputUnit) {
    if (next === inputUnit) return
    const lengthMm = parseDimensionInput(lengthInput, inputUnit)
    const widthMm = parseDimensionInput(widthInput, inputUnit)
    const heightMm = parseDimensionInput(heightInput, inputUnit)
    setInputUnit(next)
    if (lengthMm !== null) setLengthInput(mmToInputString(lengthMm, next))
    if (widthMm !== null) setWidthInput(mmToInputString(widthMm, next))
    if (heightMm !== null) setHeightInput(mmToInputString(heightMm, next))
  }

  const spot: ParkingSpot = useMemo(() => {
    const lengthMm =
      parseDimensionInput(lengthInput, inputUnit) ?? defaultPreset.lengthMm
    const widthMm =
      parseDimensionInput(widthInput, inputUnit) ?? defaultPreset.widthMm
    const heightMm = heightEnabled
      ? (parseDimensionInput(heightInput, inputUnit) ?? undefined)
      : undefined
    return { lengthMm, widthMm, heightMm }
  }, [
    lengthInput,
    widthInput,
    heightInput,
    heightEnabled,
    inputUnit,
    defaultPreset.lengthMm,
    defaultPreset.widthMm,
  ])

  const fit1 = useMemo(
    () => checkGarageFit(car1, spot, { useMirrors }),
    [car1, spot, useMirrors],
  )
  const fit2 = useMemo(
    () => checkGarageFit(car2, spot, { useMirrors }),
    [car2, spot, useMirrors],
  )
  const status1 = classifyGarageFit(fit1)
  const status2 = classifyGarageFit(fit2)

  const rootClass = [
    'rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 sm:p-5',
    className,
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <section
      className={rootClass}
      data-testid="garage-fit-checker"
      aria-labelledby="garage-fit-title"
    >
      <div>
        <h2
          id="garage-fit-title"
          className="font-display text-xl font-bold tracking-tight text-[var(--color-ink)] sm:text-2xl"
        >
          Cabe na minha garagem?
        </h2>
        <p className="mt-1 max-w-2xl text-sm text-[var(--color-muted)]">
          Simule vagas brasileiras reais e veja folga longitudinal, lateral para
          abrir as portas e, se quiser, altura do teto — em escala verdadeira.
        </p>
      </div>

      <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="Presets de vaga">
        {BR_PARKING_PRESETS.map((preset) => {
          const active = presetId === preset.id
          return (
            <button
              key={preset.id}
              type="button"
              aria-pressed={active}
              data-testid={`preset-${preset.id}`}
              onClick={() => applyPreset(preset.id)}
              className={
                active
                  ? 'rounded-full bg-[var(--color-accent)] px-3.5 py-1.5 text-sm font-semibold text-[var(--color-on-accent)]'
                  : 'rounded-full border border-[var(--color-border)] bg-[var(--color-bg)] px-3.5 py-1.5 text-sm font-medium text-[var(--color-muted)] transition hover:border-[var(--color-accent)] hover:text-[var(--color-ink)]'
              }
            >
              {preset.label}
            </button>
          )
        })}
      </div>

      <div className="mt-5 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <fieldset data-testid="garage-unit-toggle">
              <legend className="sr-only">Unidade das medidas da vaga</legend>
              <div className="inline-flex gap-1 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-1">
                {(['m', 'cm'] as const).map((unit) => {
                  const active = inputUnit === unit
                  return (
                    <button
                      key={unit}
                      type="button"
                      aria-pressed={active}
                      onClick={() => switchInputUnit(unit)}
                      className={
                        active
                          ? 'rounded-lg bg-[var(--color-accent)] px-3 py-1.5 text-sm font-semibold text-[var(--color-on-accent)]'
                          : 'rounded-lg px-3 py-1.5 text-sm font-medium text-[var(--color-muted)] transition hover:bg-[var(--color-accent-soft)] hover:text-[var(--color-ink)]'
                      }
                    >
                      {unit}
                    </button>
                  )
                })}
              </div>
            </fieldset>

            <fieldset data-testid="mirrors-toggle">
              <legend className="sr-only">Medir largura com ou sem retrovisores</legend>
              <div className="inline-flex gap-1 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-1">
                {(
                  [
                    { id: true, label: 'Com retrovisores' },
                    { id: false, label: 'Sem retrovisores' },
                  ] as const
                ).map((option) => {
                  const active = useMirrors === option.id
                  return (
                    <button
                      key={String(option.id)}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setUseMirrors(option.id)}
                      className={
                        active
                          ? 'rounded-lg bg-[var(--color-accent)] px-3 py-1.5 text-sm font-semibold text-[var(--color-on-accent)]'
                          : 'rounded-lg px-3 py-1.5 text-sm font-medium text-[var(--color-muted)] transition hover:bg-[var(--color-accent-soft)] hover:text-[var(--color-ink)]'
                      }
                    >
                      {option.label}
                    </button>
                  )
                })}
              </div>
            </fieldset>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <label className="flex flex-col gap-1 text-sm">
              <span className="font-medium text-[var(--color-muted)]">
                Comprimento ({inputUnit})
              </span>
              <input
                data-testid="garage-length-input"
                inputMode="decimal"
                value={lengthInput}
                onChange={(event) => {
                  setPresetId('custom')
                  setLengthInput(event.target.value)
                }}
                className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-2 text-[var(--color-ink)] outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)]"
              />
            </label>
            <label className="flex flex-col gap-1 text-sm">
              <span className="font-medium text-[var(--color-muted)]">
                Largura ({inputUnit})
              </span>
              <input
                data-testid="garage-width-input"
                inputMode="decimal"
                value={widthInput}
                onChange={(event) => {
                  setPresetId('custom')
                  setWidthInput(event.target.value)
                }}
                className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-2 text-[var(--color-ink)] outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)]"
              />
            </label>
            <label className="flex flex-col gap-1 text-sm">
              <span className="flex items-center justify-between gap-2 font-medium text-[var(--color-muted)]">
                Altura ({inputUnit})
                <input
                  type="checkbox"
                  data-testid="garage-height-enabled"
                  checked={heightEnabled}
                  onChange={(event) => {
                    setPresetId('custom')
                    setHeightEnabled(event.target.checked)
                  }}
                  className="size-4 accent-[var(--color-accent)]"
                  aria-label="Considerar altura do teto"
                />
              </span>
              <input
                data-testid="garage-height-input"
                inputMode="decimal"
                value={heightInput}
                disabled={!heightEnabled}
                onChange={(event) => {
                  setPresetId('custom')
                  setHeightInput(event.target.value)
                }}
                className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-2 text-[var(--color-ink)] outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)] disabled:opacity-50"
              />
            </label>
          </div>

          <div className="grid gap-3">
            <FitSummary
              label="carro-1"
              car={car1}
              color={CAR1_COLOR}
              result={fit1}
              status={status1}
            />
            <FitSummary
              label="carro-2"
              car={car2}
              color={CAR2_COLOR}
              result={fit2}
              status={status2}
            />
          </div>
        </div>

        <div className="flex flex-col gap-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-3 sm:p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-medium text-[var(--color-muted)]">
              Vista em planta (escala real)
            </p>
            <fieldset data-testid="diagram-car-toggle">
              <legend className="sr-only">Carros no diagrama</legend>
              <div className="inline-flex gap-1 rounded-lg border border-[var(--color-border)] p-0.5">
                {(
                  [
                    { id: 'both' as const, label: 'Ambos' },
                    { id: 'car1' as const, label: 'Carro 1' },
                    { id: 'car2' as const, label: 'Carro 2' },
                  ] as const
                ).map((option) => {
                  const active = diagramSelection === option.id
                  return (
                    <button
                      key={option.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setDiagramSelection(option.id)}
                      className={
                        active
                          ? 'rounded-md bg-[var(--color-accent)] px-2.5 py-1 text-xs font-semibold text-[var(--color-on-accent)]'
                          : 'rounded-md px-2.5 py-1 text-xs font-medium text-[var(--color-muted)]'
                      }
                    >
                      {option.label}
                    </button>
                  )
                })}
              </div>
            </fieldset>
          </div>
          <GarageDiagram
            spot={spot}
            car1={car1}
            car2={car2}
            useMirrors={useMirrors}
            selected={diagramSelection}
          />
        </div>
      </div>
    </section>
  )
}
