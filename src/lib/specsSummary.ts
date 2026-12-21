import type { CarModel } from '../types/car'
import { diffCm, diffPercent } from './dimensions'

/** Absolute footprint % below this → treat sizes as nearly identical. */
const NEAR_IDENTICAL_FOOTPRINT_PCT = 2
/** Absolute linear delta (mm) below this → ignore in prose. */
const SIGNIFICANT_LINEAR_MM = 30
/** Absolute trunk delta (L) worth mentioning. */
const SIGNIFICANT_TRUNK_L = 30
/** Max highlight chips in the quick-scan row. */
const MAX_HIGHLIGHTS = 4

export type SpecsHighlightTone = 'positive' | 'negative' | 'neutral'

export interface SpecsHighlight {
  label: string
  value: string
  tone: SpecsHighlightTone
}

export interface SpecsVerdict {
  /** Natural 1–2 sentence pt-BR takeaway (Carro A relative to Carro B). */
  summary: string
  /** Compact chips for quick scanning. */
  highlights: SpecsHighlight[]
}

/** Occupied parking-spot area in m² (body width, without mirrors). */
export function computeFootprintM2(car: CarModel): number {
  const { lengthMm, widthMm } = car.dimensions
  return (lengthMm * widthMm) / 1_000_000
}

/** Rough external bounding-box volume in m³. */
export function computeExternalVolumeM3(car: CarModel): number {
  const { lengthMm, widthMm, heightMm } = car.dimensions
  return (lengthMm * widthMm * heightMm) / 1_000_000_000
}

function carLabel(car: CarModel): string {
  return `${car.brand} ${car.model}`
}

function toneFromDelta(delta: number): SpecsHighlightTone {
  if (delta > 0) return 'positive'
  if (delta < 0) return 'negative'
  return 'neutral'
}

function formatSignedPct(pct: number): string {
  const abs = Math.abs(pct).toLocaleString('pt-BR', {
    maximumFractionDigits: 0,
  })
  if (pct > 0) return `+${abs}%`
  if (pct < 0) return `−${abs}%`
  return '0%'
}

function formatSignedCm(deltaMm: number): string {
  const cm = Math.round(Math.abs(deltaMm) / 10)
  if (deltaMm > 0) return `+${cm} cm`
  if (deltaMm < 0) return `−${cm} cm`
  return '0 cm'
}

function formatSignedLiters(delta: number): string {
  const abs = Math.abs(delta).toLocaleString('pt-BR')
  if (delta > 0) return `+${abs} L`
  if (delta < 0) return `−${abs} L`
  return '0 L'
}

function adjectiveList(parts: string[]): string {
  if (parts.length === 0) return ''
  if (parts.length === 1) return parts[0]
  if (parts.length === 2) return `${parts[0]} e ${parts[1]}`
  return `${parts.slice(0, -1).join(', ')} e ${parts[parts.length - 1]}`
}

/**
 * Crisp pt-BR size takeaway + highlight pills for Carro A vs Carro B.
 * Deltas and percentages are always A relative to B.
 */
export function buildSpecsVerdict(
  carA: CarModel,
  carB: CarModel,
): SpecsVerdict {
  const a = carA.dimensions
  const b = carB.dimensions

  const footprintA = computeFootprintM2(carA)
  const footprintB = computeFootprintM2(carB)
  const footprintPct = diffPercent(footprintA, footprintB) ?? 0

  const lengthDelta = a.lengthMm - b.lengthMm
  const widthDelta = a.widthMm - b.widthMm
  const heightDelta = a.heightMm - b.heightMm
  const wheelbaseDelta = a.wheelbaseMm - b.wheelbaseMm

  const trunkA = a.trunkLiters
  const trunkB = b.trunkLiters
  const hasTrunk = trunkA !== undefined && trunkB !== undefined
  const trunkDelta = hasTrunk ? trunkA - trunkB : null

  const nearlyIdentical =
    Math.abs(footprintPct) < NEAR_IDENTICAL_FOOTPRINT_PCT &&
    Math.abs(lengthDelta) < SIGNIFICANT_LINEAR_MM &&
    Math.abs(widthDelta) < SIGNIFICANT_LINEAR_MM &&
    Math.abs(heightDelta) < SIGNIFICANT_LINEAR_MM &&
    (trunkDelta === null || Math.abs(trunkDelta) < SIGNIFICANT_TRUNK_L)

  const highlights: SpecsHighlight[] = []

  highlights.push({
    label: 'Área na vaga',
    value: formatSignedPct(footprintPct),
    tone: toneFromDelta(footprintPct),
  })

  if (Math.abs(wheelbaseDelta) >= SIGNIFICANT_LINEAR_MM) {
    highlights.push({
      label: 'Entre-eixos',
      value: formatSignedCm(wheelbaseDelta),
      tone: toneFromDelta(wheelbaseDelta),
    })
  }

  if (Math.abs(lengthDelta) >= SIGNIFICANT_LINEAR_MM) {
    highlights.push({
      label: 'Comprimento',
      value: formatSignedCm(lengthDelta),
      tone: toneFromDelta(lengthDelta),
    })
  }

  if (Math.abs(widthDelta) >= SIGNIFICANT_LINEAR_MM) {
    highlights.push({
      label: 'Largura',
      value: formatSignedCm(widthDelta),
      tone: toneFromDelta(widthDelta),
    })
  }

  if (Math.abs(heightDelta) >= SIGNIFICANT_LINEAR_MM) {
    highlights.push({
      label: 'Altura',
      value: formatSignedCm(heightDelta),
      tone: toneFromDelta(heightDelta),
    })
  }

  if (trunkDelta !== null && Math.abs(trunkDelta) >= SIGNIFICANT_TRUNK_L) {
    highlights.push({
      label: 'Porta-malas',
      value: formatSignedLiters(trunkDelta),
      tone: toneFromDelta(trunkDelta),
    })
  }

  // Prefer footprint + the largest absolute differences for the chip row.
  const ranked = [...highlights].sort((x, y) => {
    const score = (h: SpecsHighlight) => {
      if (h.label === 'Área na vaga') return 1_000
      const n = Number.parseFloat(
        h.value.replace('−', '-').replace(/[^\d.-]/g, '').replace(',', '.'),
      )
      return Number.isFinite(n) ? Math.abs(n) : 0
    }
    return score(y) - score(x)
  })

  const clipped = ranked.slice(0, MAX_HIGHLIGHTS)

  const labelA = carLabel(carA)
  const labelB = carLabel(carB)

  if (nearlyIdentical) {
    return {
      summary: `Carro A (${labelA}) e Carro B (${labelB}) têm tamanho praticamente idêntico — diferenças desprezíveis na área da vaga e no envelope externo.`,
      highlights: clipped.length > 0 ? clipped : highlights.slice(0, 1),
    }
  }

  const sizeTraits: string[] = []
  if (Math.abs(lengthDelta) >= SIGNIFICANT_LINEAR_MM) {
    sizeTraits.push(lengthDelta > 0 ? 'mais longo' : 'mais curto')
  }
  if (Math.abs(widthDelta) >= SIGNIFICANT_LINEAR_MM) {
    sizeTraits.push(widthDelta > 0 ? 'mais largo' : 'mais estreito')
  }
  if (Math.abs(heightDelta) >= SIGNIFICANT_LINEAR_MM) {
    sizeTraits.push(heightDelta > 0 ? 'mais alto' : 'mais baixo')
  }

  const pctAbs = Math.abs(footprintPct).toLocaleString('pt-BR', {
    maximumFractionDigits: 0,
  })

  let sentence1: string
  if (sizeTraits.length > 0) {
    const traits = adjectiveList(sizeTraits)
    const areaClause =
      Math.abs(footprintPct) >= NEAR_IDENTICAL_FOOTPRINT_PCT
        ? footprintPct > 0
          ? `, ocupando cerca de ${pctAbs}% a mais de área na vaga`
          : `, ocupando cerca de ${pctAbs}% a menos de área na vaga`
        : ''
    sentence1 = `O Carro A (${labelA}) é ${traits} que o Carro B (${labelB})${areaClause}.`
  } else if (Math.abs(footprintPct) >= NEAR_IDENTICAL_FOOTPRINT_PCT) {
    sentence1 =
      footprintPct > 0
        ? `O Carro A (${labelA}) ocupa cerca de ${pctAbs}% a mais de área na vaga que o Carro B (${labelB}).`
        : `O Carro A (${labelA}) ocupa cerca de ${pctAbs}% a menos de área na vaga que o Carro B (${labelB}).`
  } else {
    sentence1 = `O Carro A (${labelA}) e o Carro B (${labelB}) têm envelopes externos parecidos.`
  }

  let sentence2 = ''
  if (trunkDelta !== null && Math.abs(trunkDelta) >= SIGNIFICANT_TRUNK_L) {
    const liters = Math.abs(trunkDelta).toLocaleString('pt-BR')
    sentence2 =
      trunkDelta > 0
        ? ` O porta-malas também leva vantagem, com +${liters} L.`
        : ` Já o porta-malas fica atrás, com −${liters} L.`
  } else if (
    Math.abs(wheelbaseDelta) >= SIGNIFICANT_LINEAR_MM &&
    sizeTraits.length === 0
  ) {
    const cm = Math.abs(diffCm(a.wheelbaseMm, b.wheelbaseMm)).toLocaleString(
      'pt-BR',
      { maximumFractionDigits: 0 },
    )
    sentence2 =
      wheelbaseDelta > 0
        ? ` O entre-eixos é ${cm} cm maior.`
        : ` O entre-eixos é ${cm} cm menor.`
  }

  return {
    summary: `${sentence1}${sentence2}`.trim(),
    highlights: clipped,
  }
}
