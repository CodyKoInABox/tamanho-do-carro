import type { CarModel } from '../types/car'

/**
 * Iconic Brazilian multi-generation lineages present in the catalog.
 * `carIds` are ordered oldest → newest and must resolve in `cars.ts`.
 */
export interface GenerationLineage {
  id: string
  title: string
  subtitle: string
  carIds: readonly string[]
}

/** Per-generation bar ratios relative to the largest value in the lineage (0–1). */
export interface LineageBarRatios {
  carId: string
  lengthRatio: number
  widthRatio: number
  heightRatio: number
  footprintRatio: number
}

/** Growth from the first generation to the latest in a lineage. */
export interface LineageGrowth {
  oldestId: string
  newestId: string
  lengthDeltaMm: number
  lengthDeltaPct: number
  widthDeltaMm: number
  widthDeltaPct: number
  heightDeltaMm: number
  /** ((newest L×W) − (oldest L×W)) / (oldest L×W) × 100 */
  footprintDeltaPct: number
  /** Newest trunk − oldest trunk when both publish liters; otherwise null. */
  trunkDeltaL: number | null
  bars: LineageBarRatios[]
}

export type CarsById = ReadonlyMap<string, CarModel>

/**
 * 8 classic Brazilian size-evolution stories drawn only from catalog IDs.
 */
export const GENERATION_LINEAGES: readonly GenerationLineage[] = [
  {
    id: 'honda-civic',
    title: 'Honda Civic',
    subtitle: 'Do Civic 6ª geração (anos 90) ao e:HEV atual.',
    carIds: ['honda-civic-gen6', 'honda-civic-hibrido'],
  },
  {
    id: 'toyota-corolla',
    title: 'Toyota Corolla',
    subtitle: 'Do “Brad Pitt” (E120) ao Corolla 12ª geração.',
    carIds: ['toyota-corolla-gen9', 'toyota-corolla'],
  },
  {
    id: 'vw-gol-polo',
    title: 'VW Gol → Polo',
    subtitle: 'Do Gol Quadrado ao Polo — o hatch que cresceu de geração em geração.',
    carIds: ['vw-gol-quadrado', 'vw-gol-g6', 'vw-gol-g8', 'vw-polo'],
  },
  {
    id: 'fiat-uno-mobi',
    title: 'Fiat Uno → Mobi',
    subtitle: 'Do Uno Mille ao Mobi — o city car brasileiro encolheu e mudou de nome.',
    carIds: ['fiat-uno-mille', 'fiat-uno-vivace', 'fiat-mobi'],
  },
  {
    id: 'gm-corsa-onix',
    title: 'GM Corsa → Onix',
    subtitle: 'Do Corsa Wind ao Onix 2ª geração — o popular da GM em escala.',
    carIds: ['chevrolet-corsa-wind', 'chevrolet-onix'],
  },
  {
    id: 'ford-ka',
    title: 'Ford Ka',
    subtitle: 'Do Ka bolinha ao Ka 3ª geração — compacto que ganhou presença.',
    carIds: ['ford-ka-bolinha', 'ford-ka'],
  },
  {
    id: 'fiat-palio-argo',
    title: 'Fiat Palio → Argo',
    subtitle: 'Do Palio 1ª geração ao Argo — a linha Fire que virou hatch moderno.',
    carIds: ['fiat-palio-gen1', 'fiat-palio', 'fiat-argo'],
  },
  {
    id: 'hyundai-hb20',
    title: 'Hyundai HB20',
    subtitle: 'Da 1ª geração (2012) ao HB20 atual — o hatch que virou referência.',
    carIds: ['hyundai-hb20-gen1', 'hyundai-hb20'],
  },
]

/** Lookup a lineage by id. */
export function getLineageById(id: string): GenerationLineage | undefined {
  return GENERATION_LINEAGES.find((lineage) => lineage.id === id)
}

function pctDelta(next: number, base: number): number {
  if (base === 0) return 0
  return ((next - base) / base) * 100
}

function ratioToMax(value: number, max: number): number {
  if (max <= 0) return 0
  return value / max
}

/**
 * Resolve catalog cars for a lineage in declaration order.
 * Skips missing ids (callers should keep lineages catalog-valid).
 */
export function resolveLineageCars(
  lineage: GenerationLineage,
  carsById: CarsById,
): CarModel[] {
  const resolved: CarModel[] = []
  for (const id of lineage.carIds) {
    const car = carsById.get(id)
    if (car) resolved.push(car)
  }
  return resolved
}

/**
 * Exact growth from the oldest to the newest generation in a lineage,
 * plus proportional bar ratios for every generation.
 */
export function computeLineageGrowth(
  lineage: GenerationLineage,
  carsById: CarsById,
): LineageGrowth | null {
  const gens = resolveLineageCars(lineage, carsById)
  if (gens.length < 2) return null

  const oldest = gens[0]!
  const newest = gens[gens.length - 1]!

  const oldL = oldest.dimensions.lengthMm
  const oldW = oldest.dimensions.widthMm
  const oldH = oldest.dimensions.heightMm
  const newL = newest.dimensions.lengthMm
  const newW = newest.dimensions.widthMm
  const newH = newest.dimensions.heightMm

  const oldFootprint = oldL * oldW
  const newFootprint = newL * newW

  const oldTrunk = oldest.dimensions.trunkLiters
  const newTrunk = newest.dimensions.trunkLiters
  const trunkDeltaL =
    oldTrunk !== undefined && newTrunk !== undefined
      ? newTrunk - oldTrunk
      : null

  const maxLength = Math.max(...gens.map((car) => car.dimensions.lengthMm))
  const maxWidth = Math.max(...gens.map((car) => car.dimensions.widthMm))
  const maxHeight = Math.max(...gens.map((car) => car.dimensions.heightMm))
  const maxFootprint = Math.max(
    ...gens.map(
      (car) => car.dimensions.lengthMm * car.dimensions.widthMm,
    ),
  )

  const bars: LineageBarRatios[] = gens.map((car) => {
    const length = car.dimensions.lengthMm
    const width = car.dimensions.widthMm
    const height = car.dimensions.heightMm
    const footprint = length * width
    return {
      carId: car.id,
      lengthRatio: ratioToMax(length, maxLength),
      widthRatio: ratioToMax(width, maxWidth),
      heightRatio: ratioToMax(height, maxHeight),
      footprintRatio: ratioToMax(footprint, maxFootprint),
    }
  })

  return {
    oldestId: oldest.id,
    newestId: newest.id,
    lengthDeltaMm: newL - oldL,
    lengthDeltaPct: pctDelta(newL, oldL),
    widthDeltaMm: newW - oldW,
    widthDeltaPct: pctDelta(newW, oldW),
    heightDeltaMm: newH - oldH,
    footprintDeltaPct: pctDelta(newFootprint, oldFootprint),
    trunkDeltaL,
    bars,
  }
}

/** Format mm delta as compact cm for headlines, e.g. `+42 cm` / `−12 cm`. */
export function formatDeltaCm(deltaMm: number): string {
  const cm = Math.round(deltaMm / 10)
  if (cm === 0) return '0 cm'
  const abs = Math.abs(cm).toLocaleString('pt-BR')
  return cm > 0 ? `+${abs} cm` : `−${abs} cm`
}

/** Format a percent delta for headlines, e.g. `+10%` / `−3%`. */
export function formatDeltaPct(pct: number): string {
  const rounded = Math.round(pct)
  if (rounded === 0) return '0%'
  const abs = Math.abs(rounded).toLocaleString('pt-BR')
  return rounded > 0 ? `+${abs}%` : `−${abs}%`
}

/**
 * One-line pt-BR growth headline for the UI, e.g.
 * `+42 cm mais comprido (+10%) · +14 cm mais largo · +20% área na vaga`.
 */
export function formatGrowthHeadline(growth: LineageGrowth): string {
  const lengthPart = `${formatDeltaCm(growth.lengthDeltaMm)} mais comprido (${formatDeltaPct(growth.lengthDeltaPct)})`
  const widthPart = `${formatDeltaCm(growth.widthDeltaMm)} mais largo`
  const areaPart = `${formatDeltaPct(growth.footprintDeltaPct)} área na vaga`
  return `${lengthPart} · ${widthPart} · ${areaPart}`
}
