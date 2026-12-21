import {
  formatAreaM2,
  formatLinearMm,
  formatOptionalNumber,
  type LinearUnit,
} from './format'
import type { CarModel } from '../types/car'

/**
 * Specs needed by the lineup comparison matrix.
 * Full catalog `CarModel` values satisfy this shape.
 */
export type CarSpec = Pick<
  CarModel,
  'id' | 'brand' | 'model' | 'bodyType' | 'dimensions'
>

/** Ground footprint in m²: lengthMm × widthMm / 1_000_000 (without mirrors). */
export function lineupFootprintM2(car: CarSpec): number {
  return (car.dimensions.lengthMm * car.dimensions.widthMm) / 1_000_000
}

export type LineupMatrixRowId =
  | 'length'
  | 'width'
  | 'width-mirrors'
  | 'height'
  | 'wheelbase'
  | 'ground-clearance'
  | 'trunk'
  | 'weight'
  | 'footprint'

export type LineupMatrixRowKind = 'linear' | 'liters' | 'kg' | 'area'

export interface LineupMatrixRow {
  id: LineupMatrixRowId
  label: string
  kind: LineupMatrixRowKind
  /** Raw numeric values aligned with the cars array (undefined when missing). */
  values: (number | undefined)[]
  /**
   * Index of the unique largest value.
   * `null` when missing, fewer than one defined value, or a tie for the max.
   */
  maxIndex: number | null
  /**
   * Index of the unique smallest value.
   * `null` when missing, fewer than one defined value, or a tie for the min.
   */
  minIndex: number | null
  /**
   * Spread between the largest and smallest defined values (`max − min`).
   * `null` when fewer than two cars have a defined value.
   */
  delta: number | null
}

const SITE_URL = 'https://codykoinabox.github.io/tamanho-do-carro/'

type RowDef = {
  id: LineupMatrixRowId
  label: string
  kind: LineupMatrixRowKind
  getValue: (car: CarSpec) => number | undefined
}

const MATRIX_ROWS: RowDef[] = [
  {
    id: 'length',
    label: 'Comprimento',
    kind: 'linear',
    getValue: (car) => car.dimensions.lengthMm,
  },
  {
    id: 'width',
    label: 'Largura sem espelhos',
    kind: 'linear',
    getValue: (car) => car.dimensions.widthMm,
  },
  {
    id: 'width-mirrors',
    label: 'Largura com espelhos',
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
    id: 'wheelbase',
    label: 'Entre-eixos',
    kind: 'linear',
    getValue: (car) => car.dimensions.wheelbaseMm,
  },
  {
    id: 'ground-clearance',
    label: 'Vão livre',
    kind: 'linear',
    getValue: (car) => car.dimensions.groundClearanceMm,
  },
  {
    id: 'trunk',
    label: 'Porta-malas / Caçamba',
    kind: 'liters',
    getValue: (car) => car.dimensions.trunkLiters,
  },
  {
    id: 'weight',
    label: 'Peso em ordem de marcha',
    kind: 'kg',
    getValue: (car) => car.dimensions.curbWeightKg,
  },
  {
    id: 'footprint',
    label: 'Área no chão / footprint',
    kind: 'area',
    getValue: (car) => lineupFootprintM2(car),
  },
]

/** Display name used in the matrix, CSV, and WhatsApp summary. */
export function carDisplayName(car: CarSpec): string {
  return `${car.brand} ${car.model}`
}

/**
 * Find the unique extreme index among defined values.
 * Returns `null` when there is no defined value or when more than one car
 * shares the extreme (ties are not marked as a unique winner).
 */
export function uniqueExtremeIndex(
  values: readonly (number | undefined)[],
  extreme: 'min' | 'max',
): number | null {
  const defined: { index: number; value: number }[] = []
  for (let i = 0; i < values.length; i += 1) {
    const value = values[i]
    if (value !== undefined) defined.push({ index: i, value })
  }
  if (defined.length === 0) return null

  const target =
    extreme === 'max'
      ? Math.max(...defined.map((entry) => entry.value))
      : Math.min(...defined.map((entry) => entry.value))

  const matches = defined.filter((entry) => entry.value === target)
  return matches.length === 1 ? matches[0]!.index : null
}

/** `max − min` across defined values, or `null` with fewer than two values. */
export function valueDelta(
  values: readonly (number | undefined)[],
): number | null {
  const defined = values.filter((value): value is number => value !== undefined)
  if (defined.length < 2) return null
  return Math.max(...defined) - Math.min(...defined)
}

/**
 * Build structured comparison rows for a 2–4 car lineup.
 * Optional fields (mirrors width, trunk, weight, ground clearance) stay
 * `undefined` when the catalog entry does not list them.
 */
export function buildLineupMatrix(cars: readonly CarSpec[]): LineupMatrixRow[] {
  return MATRIX_ROWS.map((row) => {
    const values = cars.map((car) => row.getValue(car))
    return {
      id: row.id,
      label: row.label,
      kind: row.kind,
      values,
      maxIndex: uniqueExtremeIndex(values, 'max'),
      minIndex: uniqueExtremeIndex(values, 'min'),
      delta: valueDelta(values),
    }
  })
}

/** Format a single matrix cell for display / export. */
export function formatMatrixCell(
  value: number | undefined,
  kind: LineupMatrixRowKind,
  unit: LinearUnit = 'mm',
): string {
  if (value === undefined) return '—'
  switch (kind) {
    case 'linear':
      return formatLinearMm(value, unit)
    case 'liters':
      return formatOptionalNumber(value, 'L')
    case 'kg':
      return formatOptionalNumber(value, 'kg')
    case 'area':
      return formatAreaM2(value)
  }
}

/** Format the Δ column for a matrix row. */
export function formatMatrixDelta(
  delta: number | null,
  kind: LineupMatrixRowKind,
  unit: LinearUnit = 'mm',
): string {
  if (delta === null) return '—'
  switch (kind) {
    case 'linear':
      return formatLinearMm(delta, unit)
    case 'liters':
      return formatOptionalNumber(delta, 'L')
    case 'kg':
      return formatOptionalNumber(delta, 'kg')
    case 'area':
      return formatAreaM2(delta)
  }
}

function trunkLabelFor(cars: readonly CarSpec[]): string {
  const allPickup = cars.every((car) => car.bodyType === 'pickup')
  if (allPickup) return 'Caçamba'
  const anyPickup = cars.some((car) => car.bodyType === 'pickup')
  return anyPickup ? 'Porta-malas / Caçamba' : 'Porta-malas'
}

/**
 * Brazilian Portuguese WhatsApp-ready summary of the lineup specs.
 * Includes car names, key dimensions, and the public site link.
 */
export function formatLineupWhatsAppText(cars: readonly CarSpec[]): string {
  const matrix = buildLineupMatrix(cars)
  const names = cars.map((car, index) => `${index + 1}. ${carDisplayName(car)}`)

  const lines: string[] = [
    '*Linha — Tamanho do Carro*',
    '',
    ...names,
    '',
  ]

  const keyRows = matrix.filter((row) =>
    [
      'length',
      'width',
      'width-mirrors',
      'height',
      'wheelbase',
      'ground-clearance',
      'trunk',
      'weight',
      'footprint',
    ].includes(row.id),
  )

  for (const row of keyRows) {
    const label =
      row.id === 'trunk' ? trunkLabelFor(cars) : row.label
    lines.push(`*${label}*`)
    cars.forEach((car, index) => {
      const formatted = formatMatrixCell(row.values[index], row.kind, 'mm')
      lines.push(`• ${carDisplayName(car)}: ${formatted}`)
    })
    if (row.delta !== null) {
      lines.push(`Δ ${formatMatrixDelta(row.delta, row.kind, 'mm')}`)
    }
    lines.push('')
  }

  lines.push(`Compare em: ${SITE_URL}`)
  return lines.join('\n').trimEnd() + '\n'
}

/** Escape a CSV field (RFC 4180-ish) for UTF-8 download. */
export function escapeCsvField(value: string): string {
  if (/[",\n\r]/.test(value)) {
    return `"${value.replaceAll('"', '""')}"`
  }
  return value
}

/**
 * UTF-8 CSV of the specs matrix with Portuguese headers.
 * Includes a leading BOM so Excel opens accents correctly on Windows.
 */
export function formatLineupCsv(
  cars: readonly CarSpec[],
  unit: LinearUnit = 'mm',
): string {
  const matrix = buildLineupMatrix(cars)
  const headers = [
    'Medida',
    ...cars.map((car) => carDisplayName(car)),
    'Diferença (Δ)',
  ]

  const rows = matrix.map((row) => {
    const label =
      row.id === 'trunk'
        ? `${trunkLabelFor(cars)} (L)`
        : row.kind === 'linear'
          ? `${row.label} (${unit})`
          : row.kind === 'kg'
            ? `${row.label} (kg)`
            : row.kind === 'area'
              ? `${row.label} (m²)`
              : `${row.label} (L)`

    return [
      label,
      ...row.values.map((value) => formatMatrixCell(value, row.kind, unit)),
      formatMatrixDelta(row.delta, row.kind, unit),
    ]
  })

  const csv = [headers, ...rows]
    .map((cells) => cells.map((cell) => escapeCsvField(cell)).join(','))
    .join('\r\n')

  return `\uFEFF${csv}\r\n`
}

/** Trigger a browser download of the lineup CSV. */
export function downloadLineupCsv(
  cars: readonly CarSpec[],
  filename = 'linha-tamanho-do-carro.csv',
  unit: LinearUnit = 'mm',
): void {
  if (typeof document === 'undefined') return
  const csv = formatLineupCsv(cars, unit)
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
