import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cars, getCarById } from '../data/cars'
import type { CarModel } from '../types/car'
import {
  BEST_STREAK_STORAGE_KEY,
  formatQuizDiff,
  formatQuizMetricValue,
  formatQuizShareText,
  generateQuizRound,
  getQuizMetricValue,
  loadBestStreak,
  QUIZ_DIFF_MAX_PCT,
  QUIZ_DIFF_MIN_PCT,
  QUIZ_METRICS,
  QUIZ_QUESTIONS,
  QUIZ_SITE_URL,
  relativeDiffPct,
  saveBestStreak,
  type QuizCar,
  type QuizMetric,
} from './sizeQuiz'

function minimalCar(
  overrides: Partial<QuizCar> &
    Pick<QuizCar, 'id' | 'brand' | 'model' | 'dimensions'>,
): QuizCar {
  return {
    generation: '1ª geração',
    yearStart: 2024,
    yearEnd: null,
    bodyType: 'hatch',
    ...overrides,
  }
}

/** Deterministic RNG from a fixed sequence of [0,1) values. */
function sequenceRng(values: number[]): () => number {
  let index = 0
  return () => {
    const value = values[index % values.length] ?? 0
    index += 1
    return value
  }
}

beforeEach(() => {
  window.localStorage.clear()
})

afterEach(() => {
  window.localStorage.clear()
  vi.restoreAllMocks()
})

describe('QUIZ_QUESTIONS', () => {
  it('covers every quiz metric with pt-BR labels', () => {
    for (const metric of QUIZ_METRICS) {
      expect(QUIZ_QUESTIONS[metric].length).toBeGreaterThan(5)
    }
    expect(QUIZ_QUESTIONS.lengthMm).toMatch(/comprido/i)
    expect(QUIZ_QUESTIONS.widthMm).toMatch(/largo/i)
    expect(QUIZ_QUESTIONS.heightMm).toMatch(/alto/i)
    expect(QUIZ_QUESTIONS.trunkLiters).toMatch(/porta-malas/i)
    expect(QUIZ_QUESTIONS.wheelbaseMm).toMatch(/entre-eixos/i)
  })
})

describe('getQuizMetricValue / format helpers', () => {
  it('reads positive metric values and ignores missing trunk', () => {
    const car = minimalCar({
      id: 'x',
      brand: 'X',
      model: 'Y',
      dimensions: {
        lengthMm: 4000,
        widthMm: 1700,
        heightMm: 1500,
        wheelbaseMm: 2500,
      },
    })
    expect(getQuizMetricValue(car, 'lengthMm')).toBe(4000)
    expect(getQuizMetricValue(car, 'trunkLiters')).toBeUndefined()
  })

  it('formats mm and liters in pt-BR', () => {
    expect(formatQuizMetricValue('lengthMm', 4075)).toBe('4075 mm')
    expect(formatQuizMetricValue('trunkLiters', 475)).toMatch(/475\s*L/)
    expect(formatQuizDiff('lengthMm', 4100, 4000)).toBe('100 mm')
    expect(formatQuizDiff('trunkLiters', 500, 460)).toMatch(/40\s*L/)
  })

  it('computes relative difference against the smaller value', () => {
    expect(relativeDiffPct(100, 110)).toBeCloseTo(10)
    expect(relativeDiffPct(200, 200)).toBe(0)
  })
})

describe('generateQuizRound', () => {
  it('throws when fewer than two cars are provided', () => {
    expect(() => generateQuizRound([])).toThrow(/two cars/i)
    expect(() =>
      generateQuizRound([
        minimalCar({
          id: 'only',
          brand: 'Solo',
          model: 'One',
          dimensions: {
            lengthMm: 4000,
            widthMm: 1700,
            heightMm: 1500,
            wheelbaseMm: 2500,
          },
        }),
      ]),
    ).toThrow(/two cars/i)
  })

  it('returns a complete round with a clear winner on sample cars', () => {
    const sample: QuizCar[] = [
      minimalCar({
        id: 'short',
        brand: 'Alpha',
        model: 'Curto',
        dimensions: {
          lengthMm: 4000,
          widthMm: 1700,
          heightMm: 1500,
          wheelbaseMm: 2500,
          trunkLiters: 300,
        },
      }),
      minimalCar({
        id: 'long',
        brand: 'Beta',
        model: 'Longo',
        dimensions: {
          lengthMm: 4300,
          widthMm: 1750,
          heightMm: 1550,
          wheelbaseMm: 2650,
          trunkLiters: 340,
        },
      }),
    ]

    const round = generateQuizRound(sample, () => 0)
    expect(QUIZ_METRICS).toContain(round.metric)
    expect(round.question).toBe(QUIZ_QUESTIONS[round.metric])
    expect(round.carA.id).not.toBe(round.carB.id)
    expect(round.valueA).toBeGreaterThan(0)
    expect(round.valueB).toBeGreaterThan(0)
    expect(round.valueA).not.toBe(round.valueB)
    expect(round.winner).toMatch(/^[AB]$/)
    const winnerValue = round.winner === 'A' ? round.valueA : round.valueB
    const loserValue = round.winner === 'A' ? round.valueB : round.valueA
    expect(winnerValue).toBeGreaterThan(loserValue)
    expect(round.diffFormatted.length).toBeGreaterThan(0)
  })

  it('prefers pairs inside the 2%–18% surprise band when available', () => {
    // Force lengthMm by making other metrics identical / missing,
    // and provide one in-band pair plus one huge outlier pair.
    const sample: QuizCar[] = [
      minimalCar({
        id: 'a',
        brand: 'A',
        model: 'InBand-Small',
        dimensions: {
          lengthMm: 4000,
          widthMm: 1700,
          heightMm: 1500,
          wheelbaseMm: 2500,
          trunkLiters: 300,
        },
      }),
      minimalCar({
        id: 'b',
        brand: 'B',
        model: 'InBand-Large',
        dimensions: {
          lengthMm: 4400, // +10%
          widthMm: 1700,
          heightMm: 1500,
          wheelbaseMm: 2500,
          trunkLiters: 300,
        },
      }),
      minimalCar({
        id: 'c',
        brand: 'C',
        model: 'Huge',
        dimensions: {
          lengthMm: 6000, // +50% vs a — outside band
          widthMm: 1700,
          heightMm: 1500,
          wheelbaseMm: 2500,
          trunkLiters: 300,
        },
      }),
    ]

    // RNG: keep metric order starting at lengthMm (index 0 after shuffle
    // that always swaps with itself when rng returns 0), then pick first pair.
    const round = generateQuizRound(sample, () => 0)
    expect(round.metric).toBe('lengthMm')
    const ids = new Set([round.carA.id, round.carB.id])
    expect(ids.has('c')).toBe(false)
    expect(ids.has('a')).toBe(true)
    expect(ids.has('b')).toBe(true)
    const pct = relativeDiffPct(round.valueA, round.valueB)
    expect(pct).toBeGreaterThanOrEqual(QUIZ_DIFF_MIN_PCT)
    expect(pct).toBeLessThanOrEqual(QUIZ_DIFF_MAX_PCT)
  })

  it('falls back to any unequal pair when no in-band pair exists', () => {
    const sample: QuizCar[] = [
      minimalCar({
        id: 'tiny',
        brand: 'Tiny',
        model: 'One',
        dimensions: {
          lengthMm: 3000,
          widthMm: 1500,
          heightMm: 1400,
          wheelbaseMm: 2200,
          trunkLiters: 200,
        },
      }),
      minimalCar({
        id: 'huge',
        brand: 'Huge',
        model: 'Two',
        dimensions: {
          lengthMm: 5500,
          widthMm: 2000,
          heightMm: 1900,
          wheelbaseMm: 3200,
          trunkLiters: 700,
        },
      }),
    ]

    const round = generateQuizRound(sample, () => 0)
    expect(round.carA.id).not.toBe(round.carB.id)
    expect(round.valueA).not.toBe(round.valueB)
    const pct = relativeDiffPct(round.valueA, round.valueB)
    expect(pct).toBeGreaterThan(QUIZ_DIFF_MAX_PCT)
  })

  it('works on the real Brazilian catalog with classic surprise pairs', () => {
    const creta = getCarById('hyundai-creta')
    const cronos = getCarById('fiat-cronos')
    const renegade = getCarById('jeep-renegade')
    const city = getCarById('honda-city')
    const fusca = getCarById('vw-fusca')
    const mobi = getCarById('fiat-mobi')
    expect(creta && cronos && renegade && city && fusca && mobi).toBeTruthy()

    const subset = [creta, cronos, renegade, city, fusca, mobi] as CarModel[]
    const round = generateQuizRound(subset, sequenceRng([0.1, 0.2, 0.3, 0.4]))
    expect(round.question).toBe(QUIZ_QUESTIONS[round.metric as QuizMetric])
    expect(subset.some((car) => car.id === round.carA.id)).toBe(true)
    expect(subset.some((car) => car.id === round.carB.id)).toBe(true)
  })

  it('produces valid rounds from the full catalog', () => {
    for (let i = 0; i < 12; i += 1) {
      const round = generateQuizRound(cars, sequenceRng([i / 12, 0.3, 0.7, 0.1]))
      expect(round.carA.id).not.toBe(round.carB.id)
      expect(round.valueA).not.toBe(round.valueB)
      const winnerValue = round.winner === 'A' ? round.valueA : round.valueB
      const loserValue = round.winner === 'A' ? round.valueB : round.valueA
      expect(winnerValue).toBeGreaterThan(loserValue)
    }
  })
})

describe('loadBestStreak / saveBestStreak', () => {
  it('defaults to 0 and round-trips through localStorage', () => {
    expect(loadBestStreak()).toBe(0)
    saveBestStreak(7)
    expect(window.localStorage.getItem(BEST_STREAK_STORAGE_KEY)).toBe('7')
    expect(loadBestStreak()).toBe(7)
  })

  it('ignores invalid stored values and negative inputs', () => {
    window.localStorage.setItem(BEST_STREAK_STORAGE_KEY, 'nope')
    expect(loadBestStreak()).toBe(0)
    saveBestStreak(-3)
    expect(loadBestStreak()).toBe(0)
    saveBestStreak(4.9)
    expect(loadBestStreak()).toBe(4)
  })

  it('swallows localStorage errors (private mode)', () => {
    const getItem = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    expect(loadBestStreak()).toBe(0)
    expect(() => saveBestStreak(3)).not.toThrow()
    getItem.mockRestore()
    setItem.mockRestore()
  })
})

describe('formatQuizShareText', () => {
  it('builds a short pt-BR share blurb with the site link', () => {
    const text = formatQuizShareText(5, 3, 8)
    expect(text).toContain('Quiz: Qual carro é maior?')
    expect(text).toContain('Acertei 5')
    expect(text).toContain('Sequência 3')
    expect(text).toContain('Recorde 8')
    expect(text).toContain(QUIZ_SITE_URL)
  })

  it('floors negative numbers to zero', () => {
    const text = formatQuizShareText(-1, -2, -3)
    expect(text).toContain('Acertei 0')
    expect(text).toContain('Sequência 0')
    expect(text).toContain('Recorde 0')
  })
})
