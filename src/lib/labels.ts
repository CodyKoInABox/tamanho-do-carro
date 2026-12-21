import type { BodyType, Powertrain } from '../types/car'
import type { CatalogSortKey } from './catalog'

export const BODY_TYPE_LABELS: Record<BodyType, string> = {
  hatch: 'Hatch',
  sedan: 'Sedã',
  suv: 'SUV',
  pickup: 'Picape',
  coupe: 'Cupê',
  wagon: 'Perua',
  minivan: 'Minivan',
}

export const POWERTRAIN_LABELS: Record<Powertrain, string> = {
  flex: 'Flex',
  gasolina: 'Gasolina',
  diesel: 'Diesel',
  hibrido: 'Híbrido',
  'hibrido-plug-in': 'Híbrido plug-in',
  eletrico: 'Elétrico',
}

export const SORT_OPTIONS: { id: CatalogSortKey; label: string }[] = [
  { id: 'name', label: 'Nome' },
  { id: 'length', label: 'Comprimento' },
  { id: 'width', label: 'Largura' },
  { id: 'height', label: 'Altura' },
  { id: 'wheelbase', label: 'Entre-eixos' },
  { id: 'trunk', label: 'Porta-malas' },
  { id: 'weight', label: 'Peso' },
]

export const BODY_TYPE_OPTIONS = Object.entries(BODY_TYPE_LABELS).map(
  ([id, label]) => ({ id: id as BodyType, label }),
)

export const POWERTRAIN_OPTIONS = Object.entries(POWERTRAIN_LABELS).map(
  ([id, label]) => ({ id: id as Powertrain, label }),
)

/** Year range label, e.g. `2024–atual` or `2018–2022`. */
export function formatYearRange(
  yearStart: number,
  yearEnd: number | null,
): string {
  return `${yearStart}–${yearEnd ?? 'atual'}`
}

/** Compact C × L × A dimensions in centimeters. */
export function formatDimsCompact(dims: {
  lengthMm: number
  widthMm: number
  heightMm: number
}): string {
  const toCm = (mm: number) =>
    (Math.round((mm / 10) * 10) / 10).toLocaleString('pt-BR', {
      minimumFractionDigits: Number.isInteger(mm / 10) ? 0 : 1,
      maximumFractionDigits: 1,
    })
  return `${toCm(dims.lengthMm)} × ${toCm(dims.widthMm)} × ${toCm(dims.heightMm)} cm`
}
