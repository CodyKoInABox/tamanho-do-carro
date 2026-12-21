import { diffCm, diffPercent } from './dimensions'

export type LinearUnit = 'mm' | 'cm' | 'm'

/** Convert millimeters into the requested linear unit. */
export function mmToUnit(mm: number, unit: LinearUnit): number {
  switch (unit) {
    case 'mm':
      return mm
    case 'cm':
      return Math.round((mm / 10) * 10) / 10
    case 'm':
      return Math.round((mm / 1000) * 1000) / 1000
  }
}

/** Format a linear value from millimeters in pt-BR (e.g. `4,075 m`). */
export function formatLinearMm(mm: number, unit: LinearUnit): string {
  const value = mmToUnit(mm, unit)
  const fractionDigits =
    unit === 'mm' ? 0 : unit === 'cm' ? (Number.isInteger(value) ? 0 : 1) : 3
  const formatted = value.toLocaleString('pt-BR', {
    minimumFractionDigits: unit === 'm' ? 3 : fractionDigits,
    maximumFractionDigits: unit === 'm' ? 3 : unit === 'cm' ? 1 : 0,
    // Avoid "4.075 mm" (pt-BR thousands separator) — keep raw integer mm.
    useGrouping: unit !== 'mm',
  })
  return `${formatted} ${unit}`
}

/** Format millimeters as Brazilian centimeters (e.g. `407,5 cm`). */
export function formatCmLabel(mm: number): string {
  return formatLinearMm(mm, 'cm')
}

/** Bold delta badge text (e.g. `+34,4 cm`). */
export function formatDeltaBadge(aMm: number, bMm: number): string {
  const cm = diffCm(aMm, bMm)
  const formatted = Math.abs(cm).toLocaleString('pt-BR', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })
  if (cm > 0) return `+${formatted} cm`
  if (cm < 0) return `−${formatted} cm`
  return `0,0 cm`
}

/**
 * Signed linear delta with percentage, e.g. `+42,0 cm (+10,1%)`.
 * Returns `null` when either value is missing.
 */
export function formatSignedDelta(
  aMm: number | undefined,
  bMm: number | undefined,
  unit: LinearUnit,
): string | null {
  if (aMm === undefined || bMm === undefined) return null

  const deltaMm = aMm - bMm
  const deltaValue = mmToUnit(deltaMm, unit)
  const absValue = Math.abs(deltaValue)
  const digits =
    unit === 'mm' ? 0 : unit === 'cm' ? 1 : 3
  const formattedAbs = absValue.toLocaleString('pt-BR', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
    useGrouping: unit !== 'mm',
  })
  const sign = deltaMm > 0 ? '+' : deltaMm < 0 ? '−' : ''
  const deltaPart =
    deltaMm === 0
      ? `0${unit === 'mm' ? '' : unit === 'cm' ? ',0' : ',000'} ${unit}`
      : `${sign}${formattedAbs} ${unit}`

  const pct = diffPercent(aMm, bMm)
  if (pct === null) return deltaPart

  const pctAbs = Math.abs(pct).toLocaleString('pt-BR', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })
  const pctSign = pct > 0 ? '+' : pct < 0 ? '−' : ''
  return `${deltaPart} (${pctSign}${pctAbs}%)`
}

/** Format liters or kilograms in pt-BR, or `—` when missing. */
export function formatOptionalNumber(
  value: number | undefined,
  unit: string,
): string {
  if (value === undefined) return '—'
  return `${value.toLocaleString('pt-BR')} ${unit}`
}

/** Length × width in meters, pt-BR (e.g. `4,08 m × 1,78 m`). */
export function formatProportionalDims(dims: {
  lengthMm: number
  widthMm: number
}): string {
  const toM = (mm: number) =>
    (mm / 1000).toLocaleString('pt-BR', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })
  return `${toM(dims.lengthMm)} m × ${toM(dims.widthMm)} m`
}

/** Format a footprint area in m² (pt-BR), e.g. `7,25 m²`. */
export function formatAreaM2(areaM2: number): string {
  const formatted = areaM2.toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
  return `${formatted} m²`
}

/**
 * Signed footprint delta with percentage, e.g. `+0,42 m² (+6,1%)`.
 * `a` relative to `b`.
 */
export function formatAreaDelta(aM2: number, bM2: number): string {
  const delta = aM2 - bM2
  const abs = Math.abs(delta)
  const formattedAbs = abs.toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
  const sign = delta > 0 ? '+' : delta < 0 ? '−' : ''
  const deltaPart =
    delta === 0 ? `0,00 m²` : `${sign}${formattedAbs} m²`

  if (bM2 === 0) return deltaPart

  const pct = (delta / bM2) * 100
  const pctAbs = Math.abs(pct).toLocaleString('pt-BR', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })
  const pctSign = pct > 0 ? '+' : pct < 0 ? '−' : ''
  return `${deltaPart} (${pctSign}${pctAbs}%)`
}
