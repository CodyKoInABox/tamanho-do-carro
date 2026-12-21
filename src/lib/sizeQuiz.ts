import type { CarModel } from '../types/car'
import { formatLinearMm, formatOptionalNumber } from './format'

/**
 * Quiz-facing car shape. Full catalog `CarModel` values satisfy this.
 */
export type QuizCar = Pick<
  CarModel,
  | 'id'
  | 'brand'
  | 'model'
  | 'generation'
  | 'yearStart'
  | 'yearEnd'
  | 'bodyType'
  | 'dimensions'
>

/** Dimension keys used by the size quiz. */
export type QuizMetric =
  | 'lengthMm'
  | 'widthMm'
  | 'heightMm'
  | 'trunkLiters'
  | 'wheelbaseMm'

export type QuizWinner = 'A' | 'B'

export interface QuizRound {
  carA: QuizCar
  carB: QuizCar
  metric: QuizMetric
  question: string
  winner: QuizWinner
  valueA: number
  valueB: number
  diffFormatted: string
}

export const QUIZ_SITE_URL =
  'https://codykoinabox.github.io/tamanho-do-carro/'

export const BEST_STREAK_STORAGE_KEY = 'tdc-size-quiz-best-streak'

/** Preferred relative difference band for surprising-but-fair rounds. */
export const QUIZ_DIFF_MIN_PCT = 2
export const QUIZ_DIFF_MAX_PCT = 18

export const QUIZ_METRICS: readonly QuizMetric[] = [
  'lengthMm',
  'widthMm',
  'heightMm',
  'trunkLiters',
  'wheelbaseMm',
] as const

/** pt-BR question labels keyed by metric. */
export const QUIZ_QUESTIONS: Record<QuizMetric, string> = {
  lengthMm: 'Qual carro é mais comprido?',
  widthMm: 'Qual é mais largo?',
  heightMm: 'Qual é mais alto?',
  trunkLiters: 'Qual tem maior porta-malas?',
  wheelbaseMm: 'Qual tem maior entre-eixos?',
}

type Rng = () => number

interface MetricCandidate {
  car: QuizCar
  value: number
}

interface PairCandidate {
  a: MetricCandidate
  b: MetricCandidate
  metric: QuizMetric
  relativePct: number
}

function isBrowser(): boolean {
  return typeof window !== 'undefined'
}

function isPositiveNumber(value: number | undefined): value is number {
  return value !== undefined && Number.isFinite(value) && value > 0
}

function clamp01(rng: Rng): number {
  const value = rng()
  if (!Number.isFinite(value)) return 0
  if (value <= 0) return 0
  if (value >= 1) return 0.999999999999
  return value
}

function pickIndex(length: number, rng: Rng): number {
  if (length <= 0) return 0
  return Math.floor(clamp01(rng) * length)
}

function shuffleInPlace<T>(items: T[], rng: Rng): T[] {
  for (let i = items.length - 1; i > 0; i -= 1) {
    const j = pickIndex(i + 1, rng)
    const tmp = items[i]!
    items[i] = items[j]!
    items[j] = tmp
  }
  return items
}

/** Read the metric value from a car, or `undefined` when missing/invalid. */
export function getQuizMetricValue(
  car: QuizCar,
  metric: QuizMetric,
): number | undefined {
  const value = car.dimensions[metric]
  return isPositiveNumber(value) ? value : undefined
}

/** Format a quiz metric value in pt-BR (mm or L). */
export function formatQuizMetricValue(
  metric: QuizMetric,
  value: number,
): string {
  if (metric === 'trunkLiters') {
    return formatOptionalNumber(value, 'L')
  }
  return formatLinearMm(value, 'mm')
}

/**
 * Absolute difference between two metric values, formatted for reveal UI.
 * Example: `85 mm`, `40 L`.
 */
export function formatQuizDiff(
  metric: QuizMetric,
  valueA: number,
  valueB: number,
): string {
  const abs = Math.abs(valueA - valueB)
  if (metric === 'trunkLiters') {
    return `${Math.round(abs).toLocaleString('pt-BR')} L`
  }
  return `${Math.round(abs).toLocaleString('pt-BR', { useGrouping: false })} mm`
}

/** Relative difference as a percentage of the smaller value. */
export function relativeDiffPct(a: number, b: number): number {
  const min = Math.min(a, b)
  if (min <= 0) return Number.POSITIVE_INFINITY
  return (Math.abs(a - b) / min) * 100
}

function collectCandidates(
  cars: readonly QuizCar[],
  metric: QuizMetric,
): MetricCandidate[] {
  const result: MetricCandidate[] = []
  for (const car of cars) {
    const value = getQuizMetricValue(car, metric)
    if (value === undefined) continue
    result.push({ car, value })
  }
  return result
}

function buildPairs(
  candidates: MetricCandidate[],
  metric: QuizMetric,
): PairCandidate[] {
  const pairs: PairCandidate[] = []
  for (let i = 0; i < candidates.length; i += 1) {
    for (let j = i + 1; j < candidates.length; j += 1) {
      const a = candidates[i]!
      const b = candidates[j]!
      if (a.value === b.value) continue
      pairs.push({
        a,
        b,
        metric,
        relativePct: relativeDiffPct(a.value, b.value),
      })
    }
  }
  return pairs
}

function pickPair(
  preferred: PairCandidate[],
  fallback: PairCandidate[],
  rng: Rng,
): PairCandidate | null {
  const pool = preferred.length > 0 ? preferred : fallback
  if (pool.length === 0) return null
  return pool[pickIndex(pool.length, rng)] ?? null
}

/**
 * Build one quiz round from the catalog.
 * Prefers pairs whose relative difference sits between 2% and 18% so
 * rounds feel fair but non-obvious (Creta vs Cronos, Renegade vs City…).
 * Falls back to any unequal pair when the preferred band is empty.
 */
export function generateQuizRound(
  cars: readonly QuizCar[],
  rng: Rng = Math.random,
): QuizRound {
  if (cars.length < 2) {
    throw new Error('generateQuizRound requires at least two cars')
  }

  const metrics = shuffleInPlace([...QUIZ_METRICS], rng)
  let chosen: PairCandidate | null = null

  // First pass: try preferred band across shuffled metrics.
  for (const metric of metrics) {
    const candidates = collectCandidates(cars, metric)
    if (candidates.length < 2) continue
    const pairs = buildPairs(candidates, metric)
    const preferred = pairs.filter(
      (pair) =>
        pair.relativePct >= QUIZ_DIFF_MIN_PCT &&
        pair.relativePct <= QUIZ_DIFF_MAX_PCT,
    )
    chosen = pickPair(preferred, [], rng)
    if (chosen) break
  }

  // Fallback: any unequal pair on any metric.
  if (!chosen) {
    for (const metric of metrics) {
      const candidates = collectCandidates(cars, metric)
      if (candidates.length < 2) continue
      const pairs = buildPairs(candidates, metric)
      chosen = pickPair([], pairs, rng)
      if (chosen) break
    }
  }

  // Last resort: two distinct cars even if values tie / metric missing —
  // pick length when available, else first two cars with synthetic values.
  if (!chosen) {
    const carA = cars[0]!
    const carB = cars[1]!
    const metric: QuizMetric = 'lengthMm'
    const valueA = getQuizMetricValue(carA, metric) ?? 1
    const valueB =
      getQuizMetricValue(carB, metric) ?? (valueA === 1 ? 2 : valueA + 1)
    const winner: QuizWinner = valueA >= valueB ? 'A' : 'B'
    return {
      carA,
      carB,
      metric,
      question: QUIZ_QUESTIONS[metric],
      winner,
      valueA,
      valueB,
      diffFormatted: formatQuizDiff(metric, valueA, valueB),
    }
  }

  // Randomize which car lands in slot A vs B.
  const swap = clamp01(rng) < 0.5
  const left = swap ? chosen.b : chosen.a
  const right = swap ? chosen.a : chosen.b
  const winner: QuizWinner = left.value > right.value ? 'A' : 'B'

  return {
    carA: left.car,
    carB: right.car,
    metric: chosen.metric,
    question: QUIZ_QUESTIONS[chosen.metric],
    winner,
    valueA: left.value,
    valueB: right.value,
    diffFormatted: formatQuizDiff(chosen.metric, left.value, right.value),
  }
}

/** Load the best streak from localStorage (0 when unavailable). */
export function loadBestStreak(): number {
  if (!isBrowser()) return 0
  try {
    const raw = window.localStorage.getItem(BEST_STREAK_STORAGE_KEY)
    if (raw === null) return 0
    const parsed = Number.parseInt(raw, 10)
    if (!Number.isFinite(parsed) || parsed < 0) return 0
    return parsed
  } catch {
    return 0
  }
}

/** Persist the best streak (no-op when storage is blocked / SSR). */
export function saveBestStreak(n: number): void {
  if (!isBrowser()) return
  const value = Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0
  try {
    window.localStorage.setItem(BEST_STREAK_STORAGE_KEY, String(value))
  } catch {
    // private mode / quota — ignore
  }
}

/**
 * Short fun pt-BR share text for WhatsApp / X, including the public site link.
 */
export function formatQuizShareText(
  score: number,
  streak: number,
  bestStreak: number,
): string {
  const safeScore = Math.max(0, Math.floor(score))
  const safeStreak = Math.max(0, Math.floor(streak))
  const safeBest = Math.max(0, Math.floor(bestStreak))

  return [
    '🎯 Quiz: Qual carro é maior?',
    `Acertei ${safeScore} · Sequência ${safeStreak} · Recorde ${safeBest}`,
    'Consegue bater? Descubra no Tamanho do Carro:',
    QUIZ_SITE_URL,
  ].join('\n')
}
