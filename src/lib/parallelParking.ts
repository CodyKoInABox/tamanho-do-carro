/**
 * Pure helpers for Brazilian parallel street parking (“baliza na rua”) UX.
 */

/** Catalog-facing car inputs for parallel-parking checks. */
export interface ParallelParkingCar {
  id?: string
  brand?: string
  model?: string
  lengthMm: number
  widthMm?: number
  widthWithMirrorsMm?: number
}

export type ParallelParkingPresetId =
  | 'vaga-apertada-centro'
  | 'zona-azul-sp'
  | 'vaga-residencial'
  | 'vaga-larga-avenida'

export interface ParallelParkingPreset {
  id: ParallelParkingPresetId
  label: string
  /** Clear curb gap between the parked bumpers (millimeters). */
  gapLengthMm: number
}

/** Brazilian street parallel-parking gap presets. */
export const PARALLEL_PARKING_PRESETS: readonly ParallelParkingPreset[] = [
  {
    id: 'vaga-apertada-centro',
    label: 'Vaga apertada de centro',
    gapLengthMm: 5000,
  },
  {
    id: 'zona-azul-sp',
    label: 'Zona Azul padrão (SP)',
    gapLengthMm: 5500,
  },
  {
    id: 'vaga-residencial',
    label: 'Vaga residencial folgada',
    gapLengthMm: 6200,
  },
  {
    id: 'vaga-larga-avenida',
    label: 'Vaga larga de avenida',
    gapLengthMm: 7000,
  },
] as const

/** Slider range for the street gap (4,5 m → 7,5 m). */
export const GAP_LENGTH_MIN_MM = 4500
export const GAP_LENGTH_MAX_MM = 7500
export const GAP_LENGTH_STEP_MM = 100
export const DEFAULT_GAP_LENGTH_MM = 5500

/**
 * Comfortable maneuver spare (both bumpers combined) for an “easy” baliza.
 * Below this, sensors/cameras start to matter.
 */
export const COMFORTABLE_SPARE_MM = 1200

/** Minimum spare that still allows a single tight reverse-in. */
export const TIGHT_SPARE_MM = 600

/**
 * Absolute floor — below this the car physically cannot swing in without
 * hitting a bumper (even with many micro-maneuvers).
 */
export const IMPOSSIBLE_SPARE_MM = 250

export type ParallelParkingDifficulty =
  | 'easy'
  | 'tight'
  | 'very-tight'
  | 'impossible'

export const PARALLEL_PARKING_LABELS: Record<
  ParallelParkingDifficulty,
  string
> = {
  easy: 'Baliza tranquila',
  tight: 'Baliza justa — sensor/câmera ajuda',
  'very-tight': 'Muito apertada — várias manobras',
  impossible: 'Não entra na vaga',
}

export const PARALLEL_PARKING_TIPS: Record<ParallelParkingDifficulty, string> =
  {
    easy: 'Sobrou espaço confortável nas duas pontas — dá para centralizar de primeira.',
    tight: 'Cabe, mas a folga é curta: use sensor ou câmera e alinhe o volante cedo.',
    'very-tight':
      'Várias idas e vindas. Avance e recue em passos curtos para não raspar o para-choque.',
    impossible:
      'A vaga é menor que o carro mais a folga mínima de manobra — escolha outro espaço.',
  }

export interface ParallelParkingResult {
  gapLengthMm: number
  carLengthMm: number
  /** Total free length left after the car is parked (gap − car). */
  spareLengthMm: number
  /**
   * Realistic minimum spare to swing in without hitting bumpers.
   * `max(800, round(length × 0.22))` — longer cars need more room to pivot.
   */
  recommendedMinSpareMm: number
  /** Half of total spare, assuming the car is centered in the gap. */
  perBumperMarginMm: number
  difficulty: ParallelParkingDifficulty
  label: string
  tip: string
  /** True when spare meets or exceeds the recommended minimum. */
  meetsRecommended: boolean
}

/** Map a catalog car into parallel-parking inputs. */
export function carSpecFromModel(car: {
  id: string
  brand: string
  model: string
  dimensions: {
    lengthMm: number
    widthMm: number
    widthWithMirrorsMm?: number
  }
}): ParallelParkingCar {
  return {
    id: car.id,
    brand: car.brand,
    model: car.model,
    lengthMm: car.dimensions.lengthMm,
    widthMm: car.dimensions.widthMm,
    widthWithMirrorsMm: car.dimensions.widthWithMirrorsMm,
  }
}

/** Clamp a gap length to the interactive slider range. */
export function clampGapLengthMm(mm: number): number {
  if (!Number.isFinite(mm)) return DEFAULT_GAP_LENGTH_MM
  const stepped = Math.round(mm / GAP_LENGTH_STEP_MM) * GAP_LENGTH_STEP_MM
  return Math.min(GAP_LENGTH_MAX_MM, Math.max(GAP_LENGTH_MIN_MM, stepped))
}

/**
 * Recommended maneuver spare for a car length.
 * Longer cars need more room to swing the nose/tail without clipping bumpers.
 */
export function recommendedMinSpareMm(lengthMm: number): number {
  return Math.max(800, Math.round(lengthMm * 0.22))
}

/** Classify total spare length into a Portuguese difficulty band. */
export function classifyParallelParking(
  spareLengthMm: number,
): ParallelParkingDifficulty {
  if (spareLengthMm >= COMFORTABLE_SPARE_MM) return 'easy'
  if (spareLengthMm >= TIGHT_SPARE_MM) return 'tight'
  if (spareLengthMm >= IMPOSSIBLE_SPARE_MM) return 'very-tight'
  return 'impossible'
}

/**
 * Evaluate how a car fits a parallel street gap of `gapLengthMm`.
 * Pure — no DOM, no randomness.
 */
export function evaluateParallelParking(
  car: ParallelParkingCar,
  gapLengthMm: number,
): ParallelParkingResult {
  const carLengthMm = car.lengthMm
  const spareLengthMm = gapLengthMm - carLengthMm
  const recommended = recommendedMinSpareMm(carLengthMm)
  const difficulty = classifyParallelParking(spareLengthMm)

  return {
    gapLengthMm,
    carLengthMm,
    spareLengthMm,
    recommendedMinSpareMm: recommended,
    perBumperMarginMm: Math.round(spareLengthMm / 2),
    difficulty,
    label: PARALLEL_PARKING_LABELS[difficulty],
    tip: PARALLEL_PARKING_TIPS[difficulty],
    meetsRecommended: spareLengthMm >= recommended,
  }
}

export type ParallelParkingAdvantage = 'a' | 'b' | 'tie'

export interface ParallelParkingComparison {
  a: ParallelParkingResult
  b: ParallelParkingResult
  /** spareA − spareB (positive ⇒ Carro A has more room). */
  spareDeltaMm: number
  advantage: ParallelParkingAdvantage
}

/** Compare two cars in the same street gap. */
export function compareParallelParking(
  carA: ParallelParkingCar,
  carB: ParallelParkingCar,
  gapLengthMm: number,
): ParallelParkingComparison {
  const a = evaluateParallelParking(carA, gapLengthMm)
  const b = evaluateParallelParking(carB, gapLengthMm)
  const spareDeltaMm = a.spareLengthMm - b.spareLengthMm

  let advantage: ParallelParkingAdvantage = 'tie'
  if (spareDeltaMm > 0) advantage = 'a'
  else if (spareDeltaMm < 0) advantage = 'b'

  return { a, b, spareDeltaMm, advantage }
}
