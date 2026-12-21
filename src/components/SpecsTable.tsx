import { Printer } from 'lucide-react'
import { useMemo, useState } from 'react'
import { diffPercent } from '../lib/dimensions'
import {
  formatAreaDelta,
  formatAreaM2,
  formatLinearMm,
  formatOptionalNumber,
  formatSignedDelta,
  type LinearUnit,
} from '../lib/format'
import {
  buildSpecsVerdict,
  computeFootprintM2,
  type SpecsHighlightTone,
} from '../lib/specsSummary'
import type { CarModel } from '../types/car'
import { CAR1_COLOR, CAR2_COLOR } from './ComparisonCanvas'
import { RearSeatFitCard } from './RearSeatFitCard'
import { UpgradeImpactCard } from './UpgradeImpactCard'

export interface SpecsTableProps {
  car1: CarModel
  car2: CarModel
  className?: string
}

type SpecKind = 'linear' | 'liters' | 'kg' | 'area'

type SpecRowDef = {
  id: string
  label: string
  kind: SpecKind
  getValue: (car: CarModel) => number | undefined
}

const SPEC_ROWS: SpecRowDef[] = [
  {
    id: 'length',
    label: 'Comprimento',
    kind: 'linear',
    getValue: (car) => car.dimensions.lengthMm,
  },
  {
    id: 'width',
    label: 'Largura (sem retrovisores)',
    kind: 'linear',
    getValue: (car) => car.dimensions.widthMm,
  },
  {
    id: 'width-mirrors',
    label: 'Largura (com retrovisores)',
    kind: 'linear',
    getValue: (car) => car.dimensions.widthWithMirrorsMm,
  },
  {
    id: 'height',
    label: 'Altura',
    kind: 'linear',
    getValue: (car) => car.dimensions.heightMm,
  },
  {
    id: 'footprint',
    label: 'Área na vaga (m²)',
    kind: 'area',
    getValue: (car) => computeFootprintM2(car),
  },
  {
    id: 'wheelbase',
    label: 'Entre-eixos',
    kind: 'linear',
    getValue: (car) => car.dimensions.wheelbaseMm,
  },
  {
    id: 'ground-clearance',
    label: 'Vão livre do solo',
    kind: 'linear',
    getValue: (car) => car.dimensions.groundClearanceMm,
  },
  {
    id: 'trunk',
    label: 'Porta-malas (L)',
    kind: 'liters',
    getValue: (car) => car.dimensions.trunkLiters,
  },
  {
    id: 'weight',
    label: 'Peso (kg)',
    kind: 'kg',
    getValue: (car) => car.dimensions.curbWeightKg,
  },
]

function highlightToneClass(tone: SpecsHighlightTone): string {
  switch (tone) {
    case 'positive':
      return 'border-[var(--color-accent)]/30 bg-[var(--color-accent-soft)] text-[var(--color-accent)]'
    case 'negative':
      return 'border-[#c2410c]/30 bg-[#c2410c]/10 text-[#c2410c]'
    default:
      return 'border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-muted)]'
  }
}

function highlightTestId(label: string): string {
  return `specs-highlight-${label
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')}`
}

const UNIT_OPTIONS: { id: LinearUnit; label: string }[] = [
  { id: 'cm', label: 'cm' },
  { id: 'mm', label: 'mm' },
  { id: 'm', label: 'm' },
]

function formatCell(
  value: number | undefined,
  kind: SpecKind,
  unit: LinearUnit,
): string {
  if (value === undefined) return '—'
  if (kind === 'linear') return formatLinearMm(value, unit)
  if (kind === 'liters') return formatOptionalNumber(value, 'L')
  if (kind === 'area') return formatAreaM2(value)
  return formatOptionalNumber(value, 'kg')
}

function formatNonLinearDelta(
  a: number | undefined,
  b: number | undefined,
  unitLabel: string,
): string {
  if (a === undefined || b === undefined) return '—'
  const delta = a - b
  const abs = Math.abs(delta).toLocaleString('pt-BR', {
    minimumFractionDigits: Number.isInteger(delta) ? 0 : 1,
    maximumFractionDigits: 1,
  })
  const sign = delta > 0 ? '+' : delta < 0 ? '−' : ''
  const deltaPart =
    delta === 0 ? `0 ${unitLabel}` : `${sign}${abs} ${unitLabel}`
  const pct = diffPercent(a, b)
  if (pct === null) return deltaPart
  const pctAbs = Math.abs(pct).toLocaleString('pt-BR', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })
  const pctSign = pct > 0 ? '+' : pct < 0 ? '−' : ''
  return `${deltaPart} (${pctSign}${pctAbs}%)`
}

function ComparisonBars({
  a,
  b,
  colorA,
  colorB,
}: {
  a: number | undefined
  b: number | undefined
  colorA: string
  colorB: string
}) {
  if (a === undefined && b === undefined) {
    return <span className="text-[var(--color-muted)]">—</span>
  }

  const max = Math.max(a ?? 0, b ?? 0, 1)
  const widthA = a === undefined ? 0 : (a / max) * 100
  const widthB = b === undefined ? 0 : (b / max) * 100

  return (
    <div
      className="flex w-full min-w-[7rem] flex-col gap-1.5"
      data-testid="comparison-bars"
      aria-hidden="true"
    >
      <div className="h-2 overflow-hidden rounded-full bg-[var(--color-grid)]">
        <div
          className="h-full rounded-full transition-[width] duration-300 ease-out"
          style={{ width: `${widthA}%`, backgroundColor: colorA }}
        />
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-[var(--color-grid)]">
        <div
          className="h-full rounded-full transition-[width] duration-300 ease-out"
          style={{ width: `${widthB}%`, backgroundColor: colorB }}
        />
      </div>
    </div>
  )
}

export function SpecsTable({ car1, car2, className }: SpecsTableProps) {
  const [unit, setUnit] = useState<LinearUnit>('cm')

  const verdict = useMemo(
    () => buildSpecsVerdict(car1, car2),
    [car1, car2],
  )

  const rows = useMemo(
    () =>
      SPEC_ROWS.map((row) => {
        const a = row.getValue(car1)
        const b = row.getValue(car2)
        let delta: string
        if (row.kind === 'linear') {
          delta = formatSignedDelta(a, b, unit) ?? '—'
        } else if (row.kind === 'liters') {
          delta = formatNonLinearDelta(a, b, 'L')
        } else if (row.kind === 'area') {
          delta =
            a === undefined || b === undefined ? '—' : formatAreaDelta(a, b)
        } else {
          delta = formatNonLinearDelta(a, b, 'kg')
        }
        return {
          ...row,
          a,
          b,
          aLabel: formatCell(a, row.kind, unit),
          bLabel: formatCell(b, row.kind, unit),
          delta,
        }
      }),
    [car1, car2, unit],
  )

  const wrapperClass = ['flex flex-col gap-6', className]
    .filter(Boolean)
    .join(' ')

  return (
    <div className={wrapperClass}>
      <section
        className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 sm:p-5"
        data-testid="specs-table"
        aria-labelledby="specs-table-title"
      >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2
            id="specs-table-title"
            className="font-display text-xl font-bold tracking-tight text-[var(--color-ink)] sm:text-2xl"
          >
            Tabela de especificações
          </h2>
          <p className="mt-1 max-w-xl text-sm text-[var(--color-muted)]">
            Comparação lado a lado com diferença absoluta e percentual — Carro 1
            relativo ao Carro 2.
          </p>
        </div>

        <div className="flex flex-wrap items-end gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="no-print print:hidden inline-flex items-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-2 text-sm font-medium text-[var(--color-ink)] transition hover:bg-[var(--color-accent-soft)] hover:text-[var(--color-accent)]"
            data-testid="print-comparison"
            aria-label="Imprimir ou salvar comparação em PDF"
          >
            <Printer className="size-4" aria-hidden="true" />
            Imprimir / PDF
          </button>
          <fieldset data-testid="unit-toggle">
            <legend className="sr-only">Unidade das dimensões lineares</legend>
            <div className="inline-flex gap-1 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-1">
              {UNIT_OPTIONS.map((option) => {
                const active = option.id === unit
                return (
                  <button
                    key={option.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setUnit(option.id)}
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
      </div>

      <aside
        className="mt-5 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-3.5 sm:p-4"
        data-testid="specs-verdict"
        aria-labelledby="specs-verdict-title"
      >
        <p
          id="specs-verdict-title"
          className="text-xs font-semibold uppercase tracking-[0.08em] text-[var(--color-muted)]"
        >
          Resumo rápido
        </p>
        <p
          className="mt-1.5 text-sm leading-relaxed text-[var(--color-ink)]"
          data-testid="specs-verdict-summary"
        >
          {verdict.summary}
        </p>
        {verdict.highlights.length > 0 && (
          <ul
            className="mt-3 flex list-none flex-wrap gap-2 p-0"
            data-testid="specs-verdict-highlights"
          >
            {verdict.highlights.map((chip) => (
              <li
                key={`${chip.label}-${chip.value}`}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold tabular-nums ${highlightToneClass(chip.tone)}`}
                data-testid={highlightTestId(chip.label)}
              >
                <span className="font-medium opacity-80">{chip.label}:</span>
                <span>{chip.value}</span>
              </li>
            ))}
          </ul>
        )}
      </aside>

      <div
        className="mt-5 overflow-x-auto"
        role="region"
        aria-labelledby="specs-table-title"
        tabIndex={0}
      >
        <table className="w-full min-w-[40rem] border-collapse text-left text-sm">
          <caption className="sr-only">
            Especificações de {car1.brand} {car1.model} versus {car2.brand}{' '}
            {car2.model}
          </caption>
          <thead>
            <tr className="border-b border-[var(--color-border)] text-[var(--color-muted)]">
              <th scope="col" className="py-2 pr-3 font-medium">
                Medida
              </th>
              <th scope="col" className="px-3 py-2 font-medium">
                <span className="inline-flex items-center gap-2">
                  <span
                    className="size-2.5 rounded-full"
                    style={{ backgroundColor: CAR1_COLOR }}
                    aria-hidden="true"
                  />
                  Carro 1 · {car1.brand} {car1.model}
                </span>
              </th>
              <th scope="col" className="px-3 py-2 font-medium">
                <span className="inline-flex items-center gap-2">
                  <span
                    className="size-2.5 rounded-full"
                    style={{ backgroundColor: CAR2_COLOR }}
                    aria-hidden="true"
                  />
                  Carro 2 · {car2.brand} {car2.model}
                </span>
              </th>
              <th scope="col" className="px-3 py-2 font-medium">
                Diferença
              </th>
              <th scope="col" className="py-2 pl-3 font-medium">
                Proporção
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr
                key={row.id}
                data-testid={`spec-row-${row.id}`}
                className="border-b border-[var(--color-border)] last:border-b-0"
              >
                <th
                  scope="row"
                  className="py-3 pr-3 font-medium text-[var(--color-ink)]"
                >
                  {row.label}
                </th>
                <td
                  className="px-3 py-3 tabular-nums text-[var(--color-ink)]"
                  data-testid={`spec-${row.id}-car1`}
                >
                  {row.aLabel}
                </td>
                <td
                  className="px-3 py-3 tabular-nums text-[var(--color-ink)]"
                  data-testid={`spec-${row.id}-car2`}
                >
                  {row.bLabel}
                </td>
                <td
                  className="px-3 py-3 tabular-nums text-[var(--color-muted)]"
                  data-testid={`spec-${row.id}-delta`}
                >
                  {row.delta}
                </td>
                <td className="py-3 pl-3">
                  <ComparisonBars
                    a={row.a}
                    b={row.b}
                    colorA={CAR1_COLOR}
                    colorB={CAR2_COLOR}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      </section>

      <UpgradeImpactCard car1={car1} car2={car2} />

      <RearSeatFitCard car1={car1} car2={car2} />
    </div>
  )
}
