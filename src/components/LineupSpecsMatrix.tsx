import { Check, Copy, Download } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  buildLineupMatrix,
  carDisplayName,
  downloadLineupCsv,
  formatLineupWhatsAppText,
  formatMatrixCell,
  formatMatrixDelta,
  type CarSpec,
} from '../lib/lineupMatrix'
import { type LinearUnit } from '../lib/format'
import { lineupColorAt } from '../lib/lineupScale'

export interface LineupSpecsMatrixProps {
  cars: CarSpec[]
  className?: string
  /** Controlled linear unit. Defaults to internal `cm` state when omitted. */
  unit?: LinearUnit
  onUnitChange?: (unit: LinearUnit) => void
}

const UNIT_OPTIONS: { id: LinearUnit; label: string }[] = [
  { id: 'cm', label: 'cm' },
  { id: 'mm', label: 'mm' },
  { id: 'm', label: 'm' },
]

const COPIED_FEEDBACK_MS = 2000

/**
 * Side-by-side specs matrix for a 2–4 car lineup, with WhatsApp copy + CSV export.
 */
export function LineupSpecsMatrix({
  cars,
  className,
  unit: unitProp,
  onUnitChange,
}: LineupSpecsMatrixProps) {
  const [internalUnit, setInternalUnit] = useState<LinearUnit>('cm')
  const unit = unitProp ?? internalUnit
  const setUnit = (next: LinearUnit) => {
    onUnitChange?.(next)
    if (unitProp === undefined) setInternalUnit(next)
  }

  const [copied, setCopied] = useState(false)
  const copiedTimer = useRef<number | null>(null)

  useEffect(() => {
    return () => {
      if (copiedTimer.current !== null) {
        window.clearTimeout(copiedTimer.current)
      }
    }
  }, [])

  const matrix = useMemo(() => buildLineupMatrix(cars), [cars])

  async function handleCopyWhatsApp() {
    const text = formatLineupWhatsAppText(cars)
    try {
      await navigator.clipboard.writeText(text)
    } catch {
      window.prompt('Copie o resumo da linha:', text)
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

  function handleExportCsv() {
    downloadLineupCsv(cars, 'linha-tamanho-do-carro.csv', unit)
  }

  const sectionClass = [
    'rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 sm:p-5',
    className,
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <section
      className={sectionClass}
      data-testid="lineup-specs-matrix"
      aria-labelledby="lineup-specs-matrix-title"
    >
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h2
            id="lineup-specs-matrix-title"
            className="font-display text-xl font-bold tracking-tight text-[var(--color-ink)] sm:text-2xl"
          >
            Matriz de especificações
          </h2>
          <p className="mt-1 max-w-xl text-sm text-[var(--color-muted)]">
            Compare comprimento, largura, altura e o resto lado a lado — com
            maior, menor e diferença (Δ) em cada linha.
          </p>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
          <div
            className="flex flex-wrap gap-2"
            data-testid="lineup-specs-actions"
          >
            <button
              type="button"
              data-testid="lineup-copy-whatsapp"
              onClick={() => {
                void handleCopyWhatsApp()
              }}
              className="inline-flex items-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-2 text-sm font-semibold text-[var(--color-ink)] transition hover:bg-[var(--color-accent-soft)]"
            >
              {copied ? (
                <Check className="size-4" aria-hidden="true" />
              ) : (
                <Copy className="size-4" aria-hidden="true" />
              )}
              {copied ? 'Copiado!' : 'Copiar resumo (WhatsApp)'}
            </button>
            <button
              type="button"
              data-testid="lineup-export-csv"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-2 text-sm font-semibold text-[var(--color-ink)] transition hover:bg-[var(--color-accent-soft)]"
            >
              <Download className="size-4" aria-hidden="true" />
              Exportar CSV
            </button>
            <span className="sr-only" role="status" aria-live="polite">
              {copied ? 'Resumo copiado para a área de transferência.' : ''}
            </span>
          </div>

          <fieldset data-testid="lineup-unit-toggle">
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

      <div
        className="mt-5 overflow-x-auto"
        role="region"
        aria-labelledby="lineup-specs-matrix-title"
        tabIndex={0}
        data-testid="lineup-specs-scroll"
      >
        <table className="w-full min-w-[40rem] border-collapse text-left text-sm">
          <caption className="sr-only">
            Matriz de especificações entre {cars.length} carros
          </caption>
          <thead>
            <tr className="border-b border-[var(--color-border)] text-[var(--color-muted)]">
              <th
                scope="col"
                className="sticky left-0 z-10 bg-[var(--color-surface)] py-2 pr-3 font-medium"
              >
                Medida
              </th>
              {cars.map((car, index) => (
                <th
                  key={`${car.id}-head-${index}`}
                  scope="col"
                  className="px-3 py-2 font-medium"
                  data-testid={`lineup-matrix-head-${index}`}
                >
                  <span className="inline-flex items-center gap-2">
                    <span
                      className="size-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: lineupColorAt(index) }}
                      aria-hidden="true"
                      data-testid={`lineup-matrix-color-${index}`}
                    />
                    <span className="max-w-[9rem] truncate">
                      {carDisplayName(car)}
                    </span>
                  </span>
                </th>
              ))}
              <th
                scope="col"
                className="px-3 py-2 font-medium whitespace-nowrap"
              >
                Diferença (Δ)
              </th>
            </tr>
          </thead>
          <tbody>
            {matrix.map((row) => (
              <tr
                key={row.id}
                data-testid={`lineup-matrix-row-${row.id}`}
                className="border-b border-[var(--color-border)] last:border-b-0"
              >
                <th
                  scope="row"
                  className="sticky left-0 z-10 bg-[var(--color-surface)] py-3 pr-3 font-medium text-[var(--color-ink)]"
                >
                  {row.label}
                </th>
                {row.values.map((value, index) => {
                  const isMax = row.maxIndex === index
                  const isMin = row.minIndex === index
                  return (
                    <td
                      key={`${row.id}-${index}`}
                      className="px-3 py-3 tabular-nums"
                      data-testid={`lineup-matrix-${row.id}-${index}`}
                      data-extreme={
                        isMax ? 'max' : isMin ? 'min' : undefined
                      }
                    >
                      <span
                        className={
                          isMax
                            ? 'inline-flex flex-wrap items-center gap-1.5 rounded-md bg-[color-mix(in_oklab,var(--color-accent)_22%,transparent)] px-1.5 py-0.5 font-semibold text-[var(--color-ink)]'
                            : isMin
                              ? 'inline-flex flex-wrap items-center gap-1.5 rounded-md bg-[color-mix(in_oklab,var(--color-muted)_18%,transparent)] px-1.5 py-0.5 text-[var(--color-muted)]'
                              : 'text-[var(--color-ink)]'
                        }
                      >
                        {formatMatrixCell(value, row.kind, unit)}
                        {isMax ? (
                          <span
                            className="text-[0.65rem] font-bold uppercase tracking-wide text-[var(--color-accent)]"
                            data-testid={`lineup-matrix-badge-max-${row.id}`}
                          >
                            Maior
                          </span>
                        ) : null}
                        {isMin ? (
                          <span
                            className="text-[0.65rem] font-bold uppercase tracking-wide"
                            data-testid={`lineup-matrix-badge-min-${row.id}`}
                          >
                            Menor
                          </span>
                        ) : null}
                      </span>
                    </td>
                  )
                })}
                <td
                  className="px-3 py-3 tabular-nums text-[var(--color-muted)]"
                  data-testid={`lineup-matrix-delta-${row.id}`}
                >
                  {formatMatrixDelta(row.delta, row.kind, unit)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
