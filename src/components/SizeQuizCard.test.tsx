import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { CarModel } from '../types/car'
import * as sizeQuiz from '../lib/sizeQuiz'
import {
  BEST_STREAK_STORAGE_KEY,
  formatQuizShareText,
  QUIZ_QUESTIONS,
  type QuizMetric,
  type QuizRound,
} from '../lib/sizeQuiz'
import { SizeQuizCard } from './SizeQuizCard'

function car(
  overrides: Partial<CarModel> &
    Pick<CarModel, 'id' | 'brand' | 'model' | 'dimensions'>,
): CarModel {
  return {
    generation: '1ª geração',
    yearStart: 2024,
    yearEnd: null,
    bodyType: 'hatch',
    segment: 'B',
    powertrain: 'flex',
    popularInBrazil: true,
    missingOnCarsized: false,
    visual: {
      hoodRatio: 0.25,
      cabinRatio: 0.5,
      trunkRatio: 0.25,
      roofSlope: 0.3,
      defaultColor: '#445566',
    },
    ...overrides,
  }
}

const CATALOG: CarModel[] = [
  car({
    id: 'alpha-curto',
    brand: 'Alpha',
    model: 'Curto',
    bodyType: 'hatch',
    dimensions: {
      lengthMm: 4000,
      widthMm: 1700,
      heightMm: 1500,
      wheelbaseMm: 2500,
      trunkLiters: 300,
    },
  }),
  car({
    id: 'beta-longo',
    brand: 'Beta',
    model: 'Longo',
    bodyType: 'sedan',
    dimensions: {
      lengthMm: 4400,
      widthMm: 1780,
      heightMm: 1480,
      wheelbaseMm: 2650,
      trunkLiters: 470,
    },
  }),
]

beforeEach(() => {
  window.localStorage.clear()
})

afterEach(() => {
  window.localStorage.clear()
  vi.restoreAllMocks()
})

describe('SizeQuizCard', () => {
  it('renders the quiz heading, streak/record, question and two options', () => {
    render(<SizeQuizCard catalog={CATALOG} />)

    expect(
      screen.getByRole('heading', { name: /Quiz: Qual carro é maior\?/i }),
    ).toBeInTheDocument()
    expect(screen.getByTestId('size-quiz-streak')).toHaveTextContent('0')
    expect(screen.getByTestId('size-quiz-best')).toHaveTextContent('0')
    expect(screen.getByTestId('size-quiz-question')).toBeInTheDocument()

    const question = screen.getByTestId('size-quiz-question').textContent ?? ''
    expect(Object.values(QUIZ_QUESTIONS)).toContain(question)

    expect(screen.getByTestId('size-quiz-option-A')).toBeInTheDocument()
    expect(screen.getByTestId('size-quiz-option-B')).toBeInTheDocument()
    expect(screen.getByTestId('size-quiz-category-A')).toBeInTheDocument()
    expect(screen.getByTestId('size-quiz-category-B')).toBeInTheDocument()
  })

  it('loads the best streak from localStorage', () => {
    window.localStorage.setItem(BEST_STREAK_STORAGE_KEY, '6')
    render(<SizeQuizCard catalog={CATALOG} />)
    expect(screen.getByTestId('size-quiz-best')).toHaveTextContent('6')
  })

  it('reveals values, bars and actions after an answer', async () => {
    const user = userEvent.setup()
    render(<SizeQuizCard catalog={CATALOG} onSelectPair={vi.fn()} />)

    await user.click(screen.getByTestId('size-quiz-option-A'))

    expect(screen.getByTestId('size-quiz-result')).toBeInTheDocument()
    expect(screen.getByTestId('size-quiz-feedback')).toBeInTheDocument()
    expect(screen.getByTestId('size-quiz-value-A')).toBeInTheDocument()
    expect(screen.getByTestId('size-quiz-value-B')).toBeInTheDocument()
    expect(screen.getByTestId('size-quiz-bar-A')).toHaveAttribute(
      'data-bar-percent',
    )
    expect(screen.getByTestId('size-quiz-bar-B')).toHaveAttribute(
      'data-bar-percent',
    )
    expect(screen.getByTestId('size-quiz-next')).toHaveTextContent(
      /Próxima rodada/i,
    )
    expect(screen.getByTestId('size-quiz-copy')).toHaveTextContent(
      /Copiar placar/i,
    )
    expect(screen.getByTestId('size-quiz-compare')).toHaveTextContent(
      /Comparar esses dois/i,
    )
  })

  it('increments streak and best record on a correct answer', async () => {
    const user = userEvent.setup()
    const round: QuizRound = {
      carA: CATALOG[0]!,
      carB: CATALOG[1]!,
      metric: 'lengthMm',
      question: QUIZ_QUESTIONS.lengthMm,
      winner: 'A',
      valueA: 4400,
      valueB: 4000,
      diffFormatted: '400 mm',
    }
    vi.spyOn(sizeQuiz, 'generateQuizRound').mockReturnValue(round)

    render(<SizeQuizCard catalog={CATALOG} />)
    await user.click(screen.getByTestId('size-quiz-option-A'))

    expect(screen.getByTestId('size-quiz-feedback')).toHaveTextContent(
      /Acertou/i,
    )
    expect(screen.getByTestId('size-quiz-streak')).toHaveTextContent('1')
    expect(screen.getByTestId('size-quiz-score')).toHaveTextContent(/1/)
    expect(screen.getByTestId('size-quiz-best')).toHaveTextContent('1')
    expect(window.localStorage.getItem(BEST_STREAK_STORAGE_KEY)).toBe('1')
  })

  it('marks the correct option after a wrong guess and zeros the streak', async () => {
    const user = userEvent.setup()
    const round: QuizRound = {
      carA: CATALOG[0]!,
      carB: CATALOG[1]!,
      metric: 'trunkLiters',
      question: QUIZ_QUESTIONS.trunkLiters,
      winner: 'B',
      valueA: 300,
      valueB: 470,
      diffFormatted: '170 L',
    }
    vi.spyOn(sizeQuiz, 'generateQuizRound').mockReturnValue(round)

    render(<SizeQuizCard catalog={CATALOG} />)
    await user.click(screen.getByTestId('size-quiz-option-A'))

    expect(screen.getByTestId('size-quiz-feedback')).toHaveTextContent(/Errou/i)
    expect(screen.getByTestId('size-quiz-streak')).toHaveTextContent('0')
    expect(screen.getByTestId('size-quiz-option-A')).toHaveAttribute(
      'data-winner',
      'false',
    )
    expect(screen.getByTestId('size-quiz-option-B')).toHaveAttribute(
      'data-winner',
      'true',
    )
  })

  it('starts a new round when Próxima rodada is clicked', async () => {
    const user = userEvent.setup()
    render(<SizeQuizCard catalog={CATALOG} />)

    const firstQuestion = screen.getByTestId('size-quiz-question').textContent
    const firstA = screen.getByTestId('size-quiz-option-A').textContent

    await user.click(screen.getByTestId('size-quiz-option-A'))
    await user.click(screen.getByTestId('size-quiz-next'))

    expect(screen.queryByTestId('size-quiz-result')).not.toBeInTheDocument()
    expect(screen.getByTestId('size-quiz-option-A')).toBeEnabled()
    // Question or option text may change; at minimum selection is cleared.
    expect(
      screen.getByTestId('size-quiz-option-A').getAttribute('data-winner'),
    ).toBeNull()
    void firstQuestion
    void firstA
  })

  it('copies the share text with Copiar placar', async () => {
    const user = userEvent.setup()
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    })

    render(<SizeQuizCard catalog={CATALOG} />)
    await user.click(screen.getByTestId('size-quiz-option-A'))
    await user.click(screen.getByTestId('size-quiz-copy'))

    expect(writeText).toHaveBeenCalled()
    const copied = String(writeText.mock.calls[0]![0])
    expect(copied).toContain('Quiz: Qual carro é maior?')
    expect(copied).toContain(
      'https://codykoinabox.github.io/tamanho-do-carro/',
    )
    expect(copied).toBe(
      formatQuizShareText(
        Number(
          (screen.getByTestId('size-quiz-score').textContent ?? '').replace(
            /\D/g,
            '',
          ),
        ) || 0,
        Number(screen.getByTestId('size-quiz-streak').textContent),
        Number(screen.getByTestId('size-quiz-best').textContent),
      ),
    )
    expect(screen.getByTestId('size-quiz-copy')).toHaveTextContent(/Copiado/i)
  })

  it('calls onSelectPair with both car ids', async () => {
    const user = userEvent.setup()
    const onSelectPair = vi.fn()
    render(<SizeQuizCard catalog={CATALOG} onSelectPair={onSelectPair} />)

    await user.click(screen.getByTestId('size-quiz-option-A'))
    await user.click(screen.getByTestId('size-quiz-compare'))

    expect(onSelectPair).toHaveBeenCalledTimes(1)
    const [idA, idB] = onSelectPair.mock.calls[0]!
    expect(CATALOG.some((item) => item.id === idA)).toBe(true)
    expect(CATALOG.some((item) => item.id === idB)).toBe(true)
    expect(idA).not.toBe(idB)
  })

  it('hides Comparar esses dois when onSelectPair is omitted', async () => {
    const user = userEvent.setup()
    render(<SizeQuizCard catalog={CATALOG} />)
    await user.click(screen.getByTestId('size-quiz-option-A'))
    expect(screen.queryByTestId('size-quiz-compare')).not.toBeInTheDocument()
  })

  it('collapses and expands', async () => {
    const user = userEvent.setup()
    render(<SizeQuizCard catalog={CATALOG} />)

    expect(screen.getByTestId('size-quiz-panel')).toBeInTheDocument()
    await user.click(screen.getByTestId('size-quiz-toggle'))
    expect(screen.queryByTestId('size-quiz-panel')).not.toBeInTheDocument()
    await user.click(screen.getByTestId('size-quiz-toggle'))
    expect(screen.getByTestId('size-quiz-panel')).toBeInTheDocument()
  })

  it('shows empty state when catalog has fewer than two cars', () => {
    render(<SizeQuizCard catalog={[CATALOG[0]!]} />)
    expect(screen.getByTestId('size-quiz-empty')).toBeInTheDocument()
  })

  it('shows category badges for both options', () => {
    render(<SizeQuizCard catalog={CATALOG} />)
    const badgeA = screen.getByTestId('size-quiz-category-A')
    const badgeB = screen.getByTestId('size-quiz-category-B')
    expect(badgeA.textContent?.length).toBeGreaterThan(0)
    expect(badgeB.textContent?.length).toBeGreaterThan(0)
    // Ensure option cards mention brand/model
    expect(
      within(screen.getByTestId('size-quiz-option-A')).getByText(/Alpha|Beta/),
    ).toBeInTheDocument()
  })
})

describe('SizeQuizCard metric labels', () => {
  it('uses a known QUIZ_QUESTIONS label', () => {
    render(<SizeQuizCard catalog={CATALOG} />)
    const question = screen.getByTestId('size-quiz-question').textContent ?? ''
    const metrics = Object.keys(QUIZ_QUESTIONS) as QuizMetric[]
    expect(
      metrics.some((metric) => QUIZ_QUESTIONS[metric] === question),
    ).toBe(true)
  })
})
