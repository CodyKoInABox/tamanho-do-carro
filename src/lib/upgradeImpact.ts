/**
 * Pure helpers for the “Impacto da Troca de Carro” upgrade / downsize simulator.
 * Deltas are always nextCar − currentCar (what changes when you switch).
 */

import type { CarModel } from '../types/car'
import { diffCm, diffPercent } from './dimensions'
import {
  ESTIMATED_MIRROR_OVERHANG_MM,
  carSpecFromModel,
  evaluateTurningCircle,
} from './streetManeuver'

/** Swap direction: leave Car A for B, or the reverse. */
export type UpgradeDirection = 'a-to-b' | 'b-to-a'

export type MetricTone = 'positive' | 'caution' | 'neutral'

export type MetricId =
  | 'length'
  | 'width-mirrors'
  | 'height'
  | 'trunk'
  | 'ground-clearance'
  | 'weight'
  | 'turning-circle'

export type MetricUnit = 'cm' | 'L' | 'kg' | 'm'

export interface MetricDelta {
  id: MetricId
  label: string
  unit: MetricUnit
  /** Absolute delta in `unit` (next − current). Null when either side is missing. */
  delta: number | null
  /** Percent change relative to current. Null when unavailable. */
  percent: number | null
  /** Compact pt-BR display, e.g. `+24 cm / +5,8%` or `+4,5 cm`. */
  display: string
  available: boolean
  tone: MetricTone
  /** True when turning circle was estimated from wheelbase. */
  estimated?: boolean
}

export type TransitionKind = 'upgrade' | 'equivalent' | 'downsize'

export const TRANSITION_LABELS: Record<TransitionKind, string> = {
  upgrade: 'Upgrade de porte',
  equivalent: 'Troca equivalente',
  downsize: 'Downsize mais ágil',
}

export interface ImpactCallout {
  id: string
  title: string
  text: string
  tone: MetricTone
}

export interface UpgradeImpactResult {
  direction: UpgradeDirection
  currentCar: CarModel
  nextCar: CarModel
  currentLabel: string
  nextLabel: string
  /** Short toggle label: `Trocando do A → B`. */
  directionToggleLabel: string
  /** Sentence for the header: `Saindo do X → Indo para o Y`. */
  directionSentence: string
  transition: TransitionKind
  transitionLabel: string
  metrics: MetricDelta[]
  callouts: ImpactCallout[]
}

/** Absolute footprint % below this → treat sizes as nearly equivalent. */
const EQUIVALENT_FOOTPRINT_PCT = 3
/** Absolute length delta (mm) below this → ignore for transition / baliza. */
const SIGNIFICANT_LENGTH_MM = 40
/** Absolute mirror-width delta (mm) worth a parking callout. */
const SIGNIFICANT_WIDTH_MM = 30
/** Absolute ground-clearance delta (mm) worth a lombada callout. */
const SIGNIFICANT_CLEARANCE_MM = 15
/** Absolute trunk delta (L) worth a family/travel callout. */
const SIGNIFICANT_TRUNK_L = 25
/** Absolute weight delta (kg) worth mentioning. */
const SIGNIFICANT_WEIGHT_KG = 40
/** Absolute turning-circle delta (m) worth an agility callout. */
const SIGNIFICANT_TURNING_M = 0.3

const MAX_CALLOUTS = 4

function carLabel(car: CarModel): string {
  return `${car.brand} ${car.model}`
}

/** Prefer catalog mirror span; otherwise body + typical BR overhang estimate. */
export function resolveWidthWithMirrorsMm(car: CarModel): {
  mm: number
  exact: boolean
} {
  if (car.dimensions.widthWithMirrorsMm !== undefined) {
    return { mm: car.dimensions.widthWithMirrorsMm, exact: true }
  }
  return {
    mm: car.dimensions.widthMm + ESTIMATED_MIRROR_OVERHANG_MM,
    exact: false,
  }
}

/** Parking footprint using length × (width with mirrors when known). */
export function upgradeFootprintM2(car: CarModel): number {
  const { mm: widthMm } = resolveWidthWithMirrorsMm(car)
  return (car.dimensions.lengthMm * widthMm) / 1_000_000
}

function formatSignedNumber(
  value: number,
  options: Intl.NumberFormatOptions,
): string {
  const abs = Math.abs(value).toLocaleString('pt-BR', options)
  if (value > 0) return `+${abs}`
  if (value < 0) return `−${abs}`
  return abs
}

function formatCmDelta(deltaCm: number): string {
  const digits = Number.isInteger(deltaCm) ? 0 : 1
  return `${formatSignedNumber(deltaCm, {
    minimumFractionDigits: digits,
    maximumFractionDigits: 1,
  })} cm`
}

function formatPercent(pct: number, maxFractionDigits = 1): string {
  return `${formatSignedNumber(pct, {
    minimumFractionDigits: maxFractionDigits === 0 ? 0 : 1,
    maximumFractionDigits: maxFractionDigits,
  })}%`
}

/**
 * Combine absolute + percent into the compact badge form used in the card.
 * When `includePercent` is false (vão livre / raio de giro), only the absolute.
 */
export function formatMetricDisplay(
  delta: number,
  unit: MetricUnit,
  percent: number | null,
  includePercent: boolean,
): string {
  let absolute: string
  if (unit === 'cm') {
    absolute = formatCmDelta(delta)
  } else if (unit === 'm') {
    absolute = `${formatSignedNumber(delta, {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    })} m`
  } else if (unit === 'L') {
    absolute = `${formatSignedNumber(delta, {
      maximumFractionDigits: Number.isInteger(delta) ? 0 : 1,
    })} L`
  } else {
    absolute = `${formatSignedNumber(delta, {
      maximumFractionDigits: Number.isInteger(delta) ? 0 : 1,
    })} kg`
  }

  if (!includePercent || percent === null) return absolute

  const pctDigits = unit === 'L' || unit === 'kg' ? 0 : 1
  return `${absolute} / ${formatPercent(percent, pctDigits)}`
}

function toneForSizeDelta(delta: number): MetricTone {
  if (delta > 0) return 'caution'
  if (delta < 0) return 'positive'
  return 'neutral'
}

function toneForBenefitDelta(delta: number): MetricTone {
  if (delta > 0) return 'positive'
  if (delta < 0) return 'caution'
  return 'neutral'
}

function toneForWeightDelta(delta: number): MetricTone {
  if (Math.abs(delta) < SIGNIFICANT_WEIGHT_KG) return 'neutral'
  if (delta > 0) return 'caution'
  return 'positive'
}

function toneForTurningDelta(delta: number): MetricTone {
  // Larger turning circle = less agile → caution; smaller = more agile.
  if (delta > 0) return 'caution'
  if (delta < 0) return 'positive'
  return 'neutral'
}

function buildLinearMetric(args: {
  id: MetricId
  label: string
  currentMm: number | undefined
  nextMm: number | undefined
  tone: (deltaCm: number) => MetricTone
  includePercent: boolean
}): MetricDelta {
  const { id, label, currentMm, nextMm, tone, includePercent } = args
  if (currentMm === undefined || nextMm === undefined) {
    return {
      id,
      label,
      unit: 'cm',
      delta: null,
      percent: null,
      display: '—',
      available: false,
      tone: 'neutral',
    }
  }

  const deltaCm = diffCm(nextMm, currentMm)
  const percent = diffPercent(nextMm, currentMm)
  return {
    id,
    label,
    unit: 'cm',
    delta: deltaCm,
    percent,
    display: formatMetricDisplay(deltaCm, 'cm', percent, includePercent),
    available: true,
    tone: tone(deltaCm),
  }
}

function classifyTransition(
  footprintPct: number,
  lengthDeltaMm: number,
  turningDeltaM: number | null,
): TransitionKind {
  const bigger =
    footprintPct >= EQUIVALENT_FOOTPRINT_PCT ||
    lengthDeltaMm >= SIGNIFICANT_LENGTH_MM
  const smaller =
    footprintPct <= -EQUIVALENT_FOOTPRINT_PCT ||
    lengthDeltaMm <= -SIGNIFICANT_LENGTH_MM

  if (bigger && !smaller) return 'upgrade'
  if (smaller && !bigger) return 'downsize'

  // Similar envelope: prefer agility signal when turning changes clearly.
  if (turningDeltaM !== null) {
    if (turningDeltaM <= -SIGNIFICANT_TURNING_M) return 'downsize'
    if (turningDeltaM >= SIGNIFICANT_TURNING_M) return 'upgrade'
  }

  return 'equivalent'
}

function buildCallouts(args: {
  lengthDeltaMm: number
  widthDeltaMm: number | null
  clearanceDeltaMm: number | null
  trunkDeltaL: number | null
  turningDeltaM: number | null
  weightDeltaKg: number | null
}): ImpactCallout[] {
  const {
    lengthDeltaMm,
    widthDeltaMm,
    clearanceDeltaMm,
    trunkDeltaL,
    turningDeltaM,
    weightDeltaKg,
  } = args

  /** Prefer everyday BR concerns first when several deltas qualify. */
  const priority: Record<string, number> = {
    baliza: 0,
    lombadas: 1,
    trunk: 2,
    vaga: 3,
    turning: 4,
    weight: 5,
  }

  const candidates: ImpactCallout[] = []

  if (Math.abs(lengthDeltaMm) >= SIGNIFICANT_LENGTH_MM) {
    const cm = Math.round(Math.abs(lengthDeltaMm) / 10)
    const cmLabel = cm.toLocaleString('pt-BR')
    if (lengthDeltaMm > 0) {
      candidates.push({
        id: 'baliza',
        title: 'Baliza na rua',
        text: `Vai precisar de ~${cmLabel} cm a mais de espaço para encaixar entre os carros.`,
        tone: 'caution',
      })
    } else {
      candidates.push({
        id: 'baliza',
        title: 'Baliza na rua',
        text: `Ganha ~${cmLabel} cm a menos de carro — baliza e Zona Azul ficam bem mais fáceis.`,
        tone: 'positive',
      })
    }
  }

  if (
    clearanceDeltaMm !== null &&
    Math.abs(clearanceDeltaMm) >= SIGNIFICANT_CLEARANCE_MM
  ) {
    const absCm = Math.round((Math.abs(clearanceDeltaMm) / 10) * 10) / 10
    const cmLabel = absCm.toLocaleString('pt-BR', {
      minimumFractionDigits: Number.isInteger(absCm) ? 0 : 1,
      maximumFractionDigits: 1,
    })
    if (clearanceDeltaMm > 0) {
      candidates.push({
        id: 'lombadas',
        title: 'Lombadas e valetas',
        text: `+${cmLabel} cm de vão livre — muito menos chance de raspar em lombada alta ou valeta.`,
        tone: 'positive',
      })
    } else {
      candidates.push({
        id: 'lombadas',
        title: 'Lombadas e valetas',
        text: `−${cmLabel} cm de vão livre — mais cuidado em lombadas altas, valetas e rampas de garagem.`,
        tone: 'caution',
      })
    }
  }

  if (trunkDeltaL !== null && Math.abs(trunkDeltaL) >= SIGNIFICANT_TRUNK_L) {
    const liters = Math.abs(trunkDeltaL).toLocaleString('pt-BR')
    if (trunkDeltaL > 0) {
      candidates.push({
        id: 'trunk',
        title: 'Viagens em família',
        text: `+${liters} L extras no porta-malas — cabe mais mala, mercado ou o carrinho do bebê.`,
        tone: 'positive',
      })
    } else {
      candidates.push({
        id: 'trunk',
        title: 'Viagens em família',
        text: `−${liters} L no porta-malas — planeje malas menores ou use o banco de trás com cuidado.`,
        tone: 'caution',
      })
    }
  }

  if (
    widthDeltaMm !== null &&
    Math.abs(widthDeltaMm) >= SIGNIFICANT_WIDTH_MM
  ) {
    const cm = Math.round(Math.abs(widthDeltaMm) / 10)
    const cmLabel = cm.toLocaleString('pt-BR')
    if (widthDeltaMm > 0) {
      candidates.push({
        id: 'vaga',
        title: 'Vaga apertada',
        text: `+${cmLabel} cm de largura com retrovisores — atenção às portas no prédio e no shopping.`,
        tone: 'caution',
      })
    } else {
      candidates.push({
        id: 'vaga',
        title: 'Vaga apertada',
        text: `−${cmLabel} cm de largura com retrovisores — mais folga para abrir as portas na vaga.`,
        tone: 'positive',
      })
    }
  }

  if (
    turningDeltaM !== null &&
    Math.abs(turningDeltaM) >= SIGNIFICANT_TURNING_M
  ) {
    const meters = Math.abs(turningDeltaM).toLocaleString('pt-BR', {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    })
    if (turningDeltaM > 0) {
      candidates.push({
        id: 'turning',
        title: 'Agilidade urbana',
        text: `Raio de giro ~${meters} m maior — retorno em U e garagem de prédio pedem mais espaço.`,
        tone: 'caution',
      })
    } else {
      candidates.push({
        id: 'turning',
        title: 'Agilidade urbana',
        text: `Raio de giro ~${meters} m menor — manobras no centro e em garagens ficam mais leves.`,
        tone: 'positive',
      })
    }
  }

  if (
    weightDeltaKg !== null &&
    Math.abs(weightDeltaKg) >= SIGNIFICANT_WEIGHT_KG
  ) {
    const kg = Math.abs(weightDeltaKg).toLocaleString('pt-BR')
    if (weightDeltaKg > 0) {
      candidates.push({
        id: 'weight',
        title: 'Peso na cidade',
        text: `+${kg} kg — sensação mais “pesada” em lombadas e freios; pneu e suspensão trabalham mais.`,
        tone: 'caution',
      })
    } else {
      candidates.push({
        id: 'weight',
        title: 'Peso na cidade',
        text: `−${kg} kg — carro mais leve no dia a dia, com resposta mais viva em acelerações curtas.`,
        tone: 'positive',
      })
    }
  }

  candidates.sort(
    (a, b) => (priority[a.id] ?? 99) - (priority[b.id] ?? 99),
  )
  return candidates.slice(0, MAX_CALLOUTS)
}

/**
 * Compute the full upgrade / downsize impact of leaving `currentCar` for `nextCar`.
 * Pass `direction` so labels stay aligned with Car A / Car B in the UI.
 */
export function computeUpgradeImpact(
  carA: CarModel,
  carB: CarModel,
  direction: UpgradeDirection = 'a-to-b',
): UpgradeImpactResult {
  const currentCar = direction === 'a-to-b' ? carA : carB
  const nextCar = direction === 'a-to-b' ? carB : carA

  const currentLabel = carLabel(currentCar)
  const nextLabel = carLabel(nextCar)
  const fromSlot = direction === 'a-to-b' ? 'A' : 'B'
  const toSlot = direction === 'a-to-b' ? 'B' : 'A'

  const lengthDeltaMm =
    nextCar.dimensions.lengthMm - currentCar.dimensions.lengthMm

  const currentWidth = resolveWidthWithMirrorsMm(currentCar)
  const nextWidth = resolveWidthWithMirrorsMm(nextCar)
  const widthDeltaMm = nextWidth.mm - currentWidth.mm

  const currentClearance = currentCar.dimensions.groundClearanceMm
  const nextClearance = nextCar.dimensions.groundClearanceMm
  const clearanceDeltaMm =
    currentClearance !== undefined && nextClearance !== undefined
      ? nextClearance - currentClearance
      : null

  const currentTrunk = currentCar.dimensions.trunkLiters
  const nextTrunk = nextCar.dimensions.trunkLiters
  const trunkDeltaL =
    currentTrunk !== undefined && nextTrunk !== undefined
      ? nextTrunk - currentTrunk
      : null
  const trunkPercent =
    currentTrunk !== undefined && nextTrunk !== undefined
      ? diffPercent(nextTrunk, currentTrunk)
      : null

  const currentWeight = currentCar.dimensions.curbWeightKg
  const nextWeight = nextCar.dimensions.curbWeightKg
  const weightDeltaKg =
    currentWeight !== undefined && nextWeight !== undefined
      ? nextWeight - currentWeight
      : null
  const weightPercent =
    currentWeight !== undefined && nextWeight !== undefined
      ? diffPercent(nextWeight, currentWeight)
      : null

  const currentTurning = evaluateTurningCircle(carSpecFromModel(currentCar))
  const nextTurning = evaluateTurningCircle(carSpecFromModel(nextCar))
  const turningDeltaM =
    Math.round((nextTurning.diameterM - currentTurning.diameterM) * 10) / 10
  const turningEstimated = !currentTurning.exact || !nextTurning.exact

  const footprintCurrent = upgradeFootprintM2(currentCar)
  const footprintNext = upgradeFootprintM2(nextCar)
  const footprintPct = diffPercent(footprintNext, footprintCurrent) ?? 0

  const transition = classifyTransition(
    footprintPct,
    lengthDeltaMm,
    turningDeltaM,
  )

  const metrics: MetricDelta[] = [
    buildLinearMetric({
      id: 'length',
      label: 'Comprimento',
      currentMm: currentCar.dimensions.lengthMm,
      nextMm: nextCar.dimensions.lengthMm,
      tone: toneForSizeDelta,
      includePercent: true,
    }),
    {
      ...buildLinearMetric({
        id: 'width-mirrors',
        label: 'Largura com retrovisores',
        currentMm: currentWidth.mm,
        nextMm: nextWidth.mm,
        tone: toneForSizeDelta,
        includePercent: true,
      }),
      estimated: !currentWidth.exact || !nextWidth.exact,
    },
    buildLinearMetric({
      id: 'height',
      label: 'Altura',
      currentMm: currentCar.dimensions.heightMm,
      nextMm: nextCar.dimensions.heightMm,
      // Taller often reads as more presence / SUV comfort in BR daily use.
      tone: toneForBenefitDelta,
      includePercent: true,
    }),
    trunkDeltaL === null
      ? {
          id: 'trunk',
          label: 'Porta-malas',
          unit: 'L' as const,
          delta: null,
          percent: null,
          display: '—',
          available: false,
          tone: 'neutral' as const,
        }
      : {
          id: 'trunk',
          label: 'Porta-malas',
          unit: 'L' as const,
          delta: trunkDeltaL,
          percent: trunkPercent,
          display: formatMetricDisplay(
            trunkDeltaL,
            'L',
            trunkPercent,
            true,
          ),
          available: true,
          tone: toneForBenefitDelta(trunkDeltaL),
        },
    buildLinearMetric({
      id: 'ground-clearance',
      label: 'Vão livre do solo',
      currentMm: currentClearance,
      nextMm: nextClearance,
      tone: toneForBenefitDelta,
      includePercent: false,
    }),
    weightDeltaKg === null
      ? {
          id: 'weight',
          label: 'Peso',
          unit: 'kg' as const,
          delta: null,
          percent: null,
          display: '—',
          available: false,
          tone: 'neutral' as const,
        }
      : {
          id: 'weight',
          label: 'Peso',
          unit: 'kg' as const,
          delta: weightDeltaKg,
          percent: weightPercent,
          display: formatMetricDisplay(
            weightDeltaKg,
            'kg',
            weightPercent,
            true,
          ),
          available: true,
          tone: toneForWeightDelta(weightDeltaKg),
        },
    {
      id: 'turning-circle',
      label: 'Raio de giro / agilidade urbana',
      unit: 'm',
      delta: turningDeltaM,
      percent: null,
      display: formatMetricDisplay(turningDeltaM, 'm', null, false),
      available: true,
      tone: toneForTurningDelta(turningDeltaM),
      estimated: turningEstimated,
    },
  ]

  const callouts = buildCallouts({
    lengthDeltaMm,
    widthDeltaMm,
    clearanceDeltaMm,
    trunkDeltaL,
    turningDeltaM,
    weightDeltaKg,
  })

  // When almost nothing changed, still give a calm equivalent callout.
  const finalCallouts =
    callouts.length > 0
      ? callouts
      : [
          {
            id: 'equivalent',
            title: 'No dia a dia',
            text: 'Porte bem parecido — a troca muda pouco baliza, vaga e lombadas no uso urbano.',
            tone: 'neutral' as const,
          },
        ]

  return {
    direction,
    currentCar,
    nextCar,
    currentLabel,
    nextLabel,
    directionToggleLabel: `Trocando do ${fromSlot} → ${toSlot}`,
    directionSentence: `Saindo do ${currentLabel} → Indo para o ${nextLabel}`,
    transition,
    transitionLabel: TRANSITION_LABELS[transition],
    metrics,
    callouts: finalCallouts,
  }
}

/** Flip A→B into B→A (and vice versa). */
export function flipUpgradeDirection(
  direction: UpgradeDirection,
): UpgradeDirection {
  return direction === 'a-to-b' ? 'b-to-a' : 'a-to-b'
}
