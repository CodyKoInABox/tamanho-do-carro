import { diffPercent } from './dimensions'
import {
  formatAreaM2,
  formatLinearMm,
  formatOptionalNumber,
  mmToUnit,
  type LinearUnit,
} from './format'

/** Spec value kinds mirrored from the specs table. */
export type SpecsExportKind = 'linear' | 'liters' | 'kg' | 'area'

/** One comparable metric row for filter / Markdown / CSV export. */
export type SpecsExportRow = {
  id: string
  label: string
  kind: SpecsExportKind
  /** Raw value for Carro A (mm / L / kg / m² depending on kind). */
  a: number | undefined
  /** Raw value for Carro B (mm / L / kg / m² depending on kind). */
  b: number | undefined
}

/**
 * Thresholds for “Só diferenças relevantes”.
 * A row is meaningful when |%| ≥ 3 or the absolute delta clears the
 * kind-specific floor (≥ 2 cm / 20 L / 30 kg). Area uses % only.
 */
export const MEANINGFUL_DIFF_THRESHOLDS = {
  percent: 3,
  /** 2 cm expressed in millimeters (linear rows store mm). */
  linearMm: 20,
  liters: 20,
  kg: 30,
} as const

/**
 * Whether Carro A vs Carro B differs enough to keep when the
 * “Só diferenças relevantes” filter is on.
 */
export function isMeaningfulDifference(
  a: number | undefined,
  b: number | undefined,
  kind: SpecsExportKind,
): boolean {
  if (a === undefined || b === undefined) return false

  const absDelta = Math.abs(a - b)
  if (absDelta === 0) return false

  const pct = diffPercent(a, b)
  if (pct !== null && Math.abs(pct) >= MEANINGFUL_DIFF_THRESHOLDS.percent) {
    return true
  }

  switch (kind) {
    case 'linear':
      return absDelta >= MEANINGFUL_DIFF_THRESHOLDS.linearMm
    case 'liters':
      return absDelta >= MEANINGFUL_DIFF_THRESHOLDS.liters
    case 'kg':
      return absDelta >= MEANINGFUL_DIFF_THRESHOLDS.kg
    case 'area':
      // No absolute m² floor — percent threshold above is the gate.
      return false
  }
}

/** Format a raw cell value with the same helpers as SpecsTable. */
export function formatSpecsExportValue(
  value: number | undefined,
  kind: SpecsExportKind,
  unit: LinearUnit,
): string {
  if (value === undefined) return '—'
  if (kind === 'linear') return formatLinearMm(value, unit)
  if (kind === 'liters') return formatOptionalNumber(value, 'L')
  if (kind === 'area') return formatAreaM2(value)
  return formatOptionalNumber(value, 'kg')
}

/** Absolute signed delta without the parenthetical percentage. */
export function formatSpecsExportDelta(
  a: number | undefined,
  b: number | undefined,
  kind: SpecsExportKind,
  unit: LinearUnit,
): string {
  if (a === undefined || b === undefined) return '—'

  const delta = a - b
  const sign = delta > 0 ? '+' : delta < 0 ? '−' : ''

  if (kind === 'linear') {
    const deltaValue = mmToUnit(delta, unit)
    const absValue = Math.abs(deltaValue)
    const digits = unit === 'mm' ? 0 : unit === 'cm' ? 1 : 3
    if (delta === 0) {
      return `0${unit === 'mm' ? '' : unit === 'cm' ? ',0' : ',000'} ${unit}`
    }
    const formattedAbs = absValue.toLocaleString('pt-BR', {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
      useGrouping: unit !== 'mm',
    })
    return `${sign}${formattedAbs} ${unit}`
  }

  if (kind === 'area') {
    const abs = Math.abs(delta)
    const formattedAbs = abs.toLocaleString('pt-BR', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })
    return delta === 0 ? '0,00 m²' : `${sign}${formattedAbs} m²`
  }

  const unitLabel = kind === 'liters' ? 'L' : 'kg'
  const abs = Math.abs(delta).toLocaleString('pt-BR', {
    minimumFractionDigits: Number.isInteger(delta) ? 0 : 1,
    maximumFractionDigits: 1,
  })
  return delta === 0 ? `0 ${unitLabel}` : `${sign}${abs} ${unitLabel}`
}

/** Signed percent of A relative to B, e.g. `+9,2%`. */
export function formatSpecsExportPercent(
  a: number | undefined,
  b: number | undefined,
): string {
  if (a === undefined || b === undefined) return '—'
  const pct = diffPercent(a, b)
  if (pct === null) return '—'
  const pctAbs = Math.abs(pct).toLocaleString('pt-BR', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })
  const pctSign = pct > 0 ? '+' : pct < 0 ? '−' : ''
  return `${pctSign}${pctAbs}%`
}

function escapeMarkdownCell(value: string): string {
  return value.replaceAll('|', '\\|').replaceAll('\n', ' ')
}

/**
 * GitHub-flavored Markdown table (pt-BR) for pasting into forums / Notion /
 * WhatsApp (as monospace) — Medida | Carro A | Carro B | Diferença | %.
 */
export function formatSpecsMarkdownTable(
  carALabel: string,
  carBLabel: string,
  rows: readonly SpecsExportRow[],
  unit: LinearUnit = 'cm',
): string {
  const headers = [
    'Medida',
    `Carro A · ${carALabel}`,
    `Carro B · ${carBLabel}`,
    'Diferença',
    '%',
  ]
  const separator = headers.map(() => '---')

  const body = rows.map((row) => [
    row.label,
    formatSpecsExportValue(row.a, row.kind, unit),
    formatSpecsExportValue(row.b, row.kind, unit),
    formatSpecsExportDelta(row.a, row.b, row.kind, unit),
    formatSpecsExportPercent(row.a, row.b),
  ])

  const lines = [headers, separator, ...body].map(
    (cells) => `| ${cells.map(escapeMarkdownCell).join(' | ')} |`,
  )

  return `${lines.join('\n')}\n`
}

/** Escape a CSV field per RFC 4180. */
export function escapeCsvField(value: string): string {
  if (/[",\n\r]/.test(value)) {
    return `"${value.replaceAll('"', '""')}"`
  }
  return value
}

/**
 * RFC 4180 CSV (comma-separated, CRLF) with a leading UTF-8 BOM so Excel
 * opens Portuguese accents correctly on Windows / pt-BR locales.
 */
export function formatSpecsCsv(
  carALabel: string,
  carBLabel: string,
  rows: readonly SpecsExportRow[],
  unit: LinearUnit = 'cm',
): string {
  const headers = [
    'Medida',
    `Carro A · ${carALabel}`,
    `Carro B · ${carBLabel}`,
    'Diferença',
    '%',
  ]

  const body = rows.map((row) => [
    row.label,
    formatSpecsExportValue(row.a, row.kind, unit),
    formatSpecsExportValue(row.b, row.kind, unit),
    formatSpecsExportDelta(row.a, row.b, row.kind, unit),
    formatSpecsExportPercent(row.a, row.b),
  ])

  const csv = [headers, ...body]
    .map((cells) => cells.map((cell) => escapeCsvField(cell)).join(','))
    .join('\r\n')

  return `\uFEFF${csv}\r\n`
}

/** Trigger a browser download of the specs comparison CSV. */
export function downloadSpecsCsv(
  carALabel: string,
  carBLabel: string,
  rows: readonly SpecsExportRow[],
  filename = 'comparacao-especificacoes.csv',
  unit: LinearUnit = 'cm',
): void {
  if (typeof document === 'undefined') return
  const csv = formatSpecsCsv(carALabel, carBLabel, rows, unit)
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  anchor.rel = 'noopener'
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 0)
}
