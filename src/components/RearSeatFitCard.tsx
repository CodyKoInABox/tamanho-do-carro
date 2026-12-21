import { useMemo, useState } from 'react'
import {
  DEFAULT_REAR_SEAT_PRESET_ID,
  REAR_SEAT_DISCLAIMER,
  REAR_SEAT_PRESETS,
  REAR_SEAT_STATUS_LABELS,
  carSpecFromModel,
  compareRearSeatFit,
  type RearSeatFitResult,
  type RearSeatFitStatus,
  type RearSeatPresetId,
  type RearSeatRole,
  type RearSeatSlot,
} from '../lib/rearSeatFit'
import type { CarModel } from '../types/car'
import { CAR1_COLOR, CAR2_COLOR } from './ComparisonCanvas'

export interface RearSeatFitCardProps {
  car1: CarModel
  car2: CarModel
  className?: string
}

const STATUS_STYLES: Record<RearSeatFitStatus, string> = {
  comfortable:
    'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 ring-1 ring-emerald-500/30',
  tight:
    'bg-amber-500/15 text-amber-800 dark:text-amber-200 ring-1 ring-amber-500/30',
  'no-fit':
    'bg-red-500/15 text-red-700 dark:text-red-300 ring-1 ring-red-500/30',
}

/** Fill colors for seat-role blocks (readable in light and dark themes). */
const ROLE_FILL: Record<RearSeatRole, string> = {
  adulto: 'color-mix(in oklab, #0ea5e9 72%, var(--color-ink))',
  cadeirinha: 'color-mix(in oklab, #059669 75%, var(--color-ink))',
  bebe: 'color-mix(in oklab, #d97706 78%, var(--color-ink))',
  booster: 'color-mix(in oklab, #ea580c 75%, var(--color-ink))',
}

const ROLE_LEGEND: { role: RearSeatRole; label: string }[] = [
  { role: 'adulto', label: 'Adulto' },
  { role: 'cadeirinha', label: 'Cadeirinha' },
  { role: 'bebe', label: 'Bebê-conforto' },
  { role: 'booster', label: 'Booster' },
]

function formatCmFromMm(mm: number): string {
  const cm = Math.round((mm / 10) * 10) / 10
  return `${cm.toLocaleString('pt-BR', {
    minimumFractionDigits: Number.isInteger(cm) ? 0 : 1,
    maximumFractionDigits: 1,
  })} cm`
}

function formatSignedCm(mm: number): string {
  const cm = Math.round(mm / 10)
  const abs = Math.abs(cm).toLocaleString('pt-BR')
  if (cm > 0) return `+${abs} cm`
  if (cm < 0) return `−${abs} cm`
  return `0 cm`
}

function formatAbsCm(mm: number): string {
  const cm = Math.round(Math.abs(mm) / 10)
  return `${cm.toLocaleString('pt-BR')} cm`
}

function StatusBadge({
  status,
  testId,
}: {
  status: RearSeatFitStatus
  testId: string
}) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${STATUS_STYLES[status]}`}
      data-testid={testId}
    >
      {REAR_SEAT_STATUS_LABELS[status]}
    </span>
  )
}

function BenchDiagram({
  result,
  slot,
  color,
}: {
  result: RearSeatFitResult
  slot: 'a' | 'b'
  color: string
}) {
  const viewW = 320
  const viewH = 118
  const padX = 14
  const benchY = 28
  const benchH = 52
  const benchW = viewW - padX * 2
  const gap = 4

  const totalRequired = result.requiredWidthMm
  const widths = result.seats.map((seat) =>
    Math.max(28, (seat.widthMm / totalRequired) * (benchW - gap * 2)),
  )
  const scaleFix =
    (benchW - gap * 2) / widths.reduce((sum, w) => sum + w, 0)
  const scaled = widths.map((w) => w * scaleFitOrOne(scaleFix))

  const blockXs = scaled.map((_, index) => {
    const prior = scaled.slice(0, index).reduce((sum, w) => sum + w, 0)
    return padX + prior + gap * index
  })
  const blocks = result.seats.map((seat, index) => ({
    seat,
    x: blockXs[index]!,
    w: scaled[index]!,
    index,
  }))

  const overflow =
    result.status === 'no-fit'
      ? Math.min(18, Math.max(6, Math.abs(result.marginMm) / 20))
      : 0

  return (
    <svg
      viewBox={`0 0 ${viewW} ${viewH}`}
      className="h-auto w-full"
      role="img"
      aria-label={`Vista superior do banco traseiro — Carro ${slot === 'a' ? 'A' : 'B'}`}
      data-testid={`rear-seat-diagram-${slot}`}
    >
      {/* Cabin outline */}
      <rect
        x={padX - 6}
        y={benchY - 14}
        width={benchW + 12}
        height={benchH + 36}
        rx={10}
        fill="color-mix(in oklab, var(--color-grid) 55%, transparent)"
        stroke="var(--color-border)"
        strokeWidth={1.25}
      />
      {/* Bench rail */}
      <rect
        x={padX}
        y={benchY + benchH + 4}
        width={benchW}
        height={8}
        rx={3}
        fill="color-mix(in oklab, var(--color-muted) 35%, transparent)"
      />
      {/* Car accent strip */}
      <rect
        x={padX}
        y={benchY - 10}
        width={benchW}
        height={4}
        rx={2}
        fill={color}
        opacity={0.85}
      />

      {blocks.map(({ seat, x, w, index }) => (
        <SeatBlock
          key={`${slot}-${index}-${seat.role}`}
          seat={seat}
          x={x}
          y={benchY}
          width={w}
          height={benchH}
          overflow={index === 1 ? overflow : 0}
        />
      ))}

      <text
        x={viewW / 2}
        y={viewH - 6}
        textAnchor="middle"
        fill="var(--color-muted)"
        fontSize={10}
        fontFamily="var(--font-body)"
        data-testid={`rear-seat-bench-label-${slot}`}
      >
        Banco ≈ {formatCmFromMm(result.benchWidthMm)} · precisa{' '}
        {formatCmFromMm(result.requiredWidthMm)}
      </text>
    </svg>
  )
}

function scaleFitOrOne(value: number): number {
  return Number.isFinite(value) && value > 0 ? value : 1
}

function SeatBlock({
  seat,
  x,
  y,
  width,
  height,
  overflow,
}: {
  seat: RearSeatSlot
  x: number
  y: number
  width: number
  height: number
  overflow: number
}) {
  const fill = ROLE_FILL[seat.role]
  const label = formatCmFromMm(seat.widthMm)

  return (
    <g data-testid={`rear-seat-block-${seat.role}`}>
      <rect
        x={x}
        y={y - overflow / 2}
        width={width}
        height={height + overflow}
        rx={6}
        fill={fill}
        opacity={0.88}
        stroke="color-mix(in oklab, var(--color-bg) 40%, transparent)"
        strokeWidth={1}
      />
      <text
        x={x + width / 2}
        y={y + height / 2 - 4}
        textAnchor="middle"
        fill="var(--color-bg)"
        fontSize={9}
        fontWeight={600}
        fontFamily="var(--font-body)"
      >
        {seat.role === 'bebe'
          ? 'Bebê'
          : seat.role === 'cadeirinha'
            ? 'Cadeira'
            : seat.label}
      </text>
      <text
        x={x + width / 2}
        y={y + height / 2 + 10}
        textAnchor="middle"
        fill="var(--color-bg)"
        fontSize={10}
        fontWeight={700}
        fontFamily="var(--font-body)"
        className="tabular-nums"
      >
        {label}
      </text>
    </g>
  )
}

function SidePanel({
  label,
  slot,
  car,
  color,
  result,
}: {
  label: string
  slot: 'a' | 'b'
  car: CarModel
  color: string
  result: RearSeatFitResult
}) {
  return (
    <article
      className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-3.5 sm:p-4"
      data-testid={`rear-seat-side-${slot}`}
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
        <StatusBadge status={result.status} testId={`rear-seat-status-${slot}`} />
      </div>

      <div className="mt-3">
        <BenchDiagram result={result} slot={slot} color={color} />
      </div>

      <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-3">
        <div>
          <dt className="text-[var(--color-muted)]">Banco útil</dt>
          <dd
            className="tabular-nums font-medium text-[var(--color-ink)]"
            data-testid={`rear-seat-bench-${slot}`}
          >
            {formatCmFromMm(result.benchWidthMm)}
          </dd>
        </div>
        <div>
          <dt className="text-[var(--color-muted)]">Centro</dt>
          <dd
            className="tabular-nums font-medium text-[var(--color-ink)]"
            data-testid={`rear-seat-center-${slot}`}
          >
            {formatCmFromMm(result.centerSeatMm)}
          </dd>
        </div>
        <div>
          <dt className="text-[var(--color-muted)]">Folga</dt>
          <dd
            className="tabular-nums font-medium text-[var(--color-ink)]"
            data-testid={`rear-seat-margin-${slot}`}
          >
            {formatSignedCm(result.marginMm)}
          </dd>
        </div>
      </dl>

      <p
        className="mt-3 text-sm leading-relaxed text-[var(--color-ink)]"
        data-testid={`rear-seat-verdict-${slot}`}
      >
        {result.verdict}
      </p>
    </article>
  )
}

/**
 * Interactive “Banco Traseiro & Cadeirinhas” estimator — presets + top-down
 * rear-bench SVG for Carro A and Carro B side by side.
 */
export function RearSeatFitCard({
  car1,
  car2,
  className,
}: RearSeatFitCardProps) {
  const [presetId, setPresetId] = useState<RearSeatPresetId>(
    DEFAULT_REAR_SEAT_PRESET_ID,
  )

  const spec1 = useMemo(() => carSpecFromModel(car1), [car1])
  const spec2 = useMemo(() => carSpecFromModel(car2), [car2])

  const comparison = useMemo(
    () => compareRearSeatFit(spec1, spec2, presetId),
    [spec1, spec2, presetId],
  )

  const activePreset =
    REAR_SEAT_PRESETS.find((preset) => preset.id === presetId) ??
    REAR_SEAT_PRESETS[0]!

  const comparisonLine = (() => {
    if (comparison.advantage === 'tie') {
      return 'Empate — mesma folga estimada no banco traseiro.'
    }
    const winner = comparison.advantage === 'a' ? 'Carro A' : 'Carro B'
    return `${winner} tem ${formatAbsCm(comparison.marginDeltaMm)} a mais de folga nesta configuração.`
  })()

  const rootClass = [
    'rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 sm:p-5',
    className,
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <section
      className={rootClass}
      data-testid="rear-seat-fit-card"
      aria-labelledby="rear-seat-fit-title"
    >
      <div>
        <h2
          id="rear-seat-fit-title"
          className="font-display text-xl font-bold tracking-tight text-[var(--color-ink)] sm:text-2xl"
        >
          Banco Traseiro & Cadeirinhas
        </h2>
        <p className="mt-1 max-w-2xl text-sm text-[var(--color-muted)]">
          Cabem 3 atrás ou 2 cadeirinhas? Estimativa da largura útil do banco a
          partir da largura externa — compare Carro A e Carro B na mesma
          configuração.
        </p>
      </div>

      <div
        className="mt-4 flex flex-wrap gap-2"
        role="group"
        aria-label="Configurações do banco traseiro"
        data-testid="rear-seat-preset-pills"
      >
        {REAR_SEAT_PRESETS.map((preset) => {
          const active = presetId === preset.id
          return (
            <button
              key={preset.id}
              type="button"
              aria-pressed={active}
              data-testid={`rear-seat-preset-${preset.id}`}
              onClick={() => setPresetId(preset.id)}
              className={
                active
                  ? 'rounded-lg bg-[var(--color-accent)] px-3 py-1.5 text-sm font-semibold text-[var(--color-on-accent)]'
                  : 'rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-1.5 text-sm font-medium text-[var(--color-muted)] transition hover:border-[var(--color-accent)] hover:text-[var(--color-ink)]'
              }
            >
              {preset.label}
            </button>
          )
        })}
      </div>

      <p
        className="mt-3 text-xs text-[var(--color-muted)]"
        data-testid="rear-seat-preset-hint"
      >
        {activePreset.label}
        {activePreset.id === '3-adultos' && activePreset.adultTightMm
          ? ` — ${activePreset.seats[0]!.widthMm} mm confortável / ${activePreset.adultTightMm} mm justo por adulto`
          : ` — ${activePreset.seats.map((s) => s.widthMm).join(' + ')} mm`}
      </p>

      <p
        className="mt-4 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3.5 py-2.5 text-sm font-medium text-[var(--color-ink)]"
        data-testid="rear-seat-comparison-verdict"
      >
        {comparisonLine}
      </p>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <SidePanel
          label="Carro A"
          slot="a"
          car={car1}
          color={CAR1_COLOR}
          result={comparison.a}
        />
        <SidePanel
          label="Carro B"
          slot="b"
          car={car2}
          color={CAR2_COLOR}
          result={comparison.b}
        />
      </div>

      <ul
        className="mt-4 flex list-none flex-wrap items-center gap-3 p-0 text-xs text-[var(--color-muted)]"
        data-testid="rear-seat-legend"
        aria-label="Legenda das cores"
      >
        {ROLE_LEGEND.map((item) => (
          <li key={item.role} className="inline-flex items-center gap-1.5">
            <span
              className="size-2.5 rounded-sm"
              style={{ backgroundColor: ROLE_FILL[item.role] }}
              aria-hidden="true"
            />
            {item.label}
          </li>
        ))}
      </ul>

      <p
        className="mt-3 text-xs text-[var(--color-muted)]"
        data-testid="rear-seat-disclaimer"
      >
        {REAR_SEAT_DISCLAIMER}
      </p>
    </section>
  )
}
