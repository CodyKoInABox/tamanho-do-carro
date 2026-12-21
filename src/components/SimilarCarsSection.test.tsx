import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cars, getCarById } from '../data/cars'
import {
  findSimilarCars,
  findSmartReplacements,
  SMART_GOAL_OPTIONS,
} from '../lib/similarity'
import { SimilarCarsSection } from './SimilarCarsSection'

const dolphinMini = getCarById('byd-dolphin-mini')!
const kwid = getCarById('renault-kwid')!
const onix = getCarById('chevrolet-onix')!
const hb20 = getCarById('hyundai-hb20')!

describe('SimilarCarsSection', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('renders heading, target A by default, and top similar cards', () => {
    render(
      <SimilarCarsSection
        car1={dolphinMini}
        car2={kwid}
        onCompareWithCar1={vi.fn()}
        onCompareWithCar2={vi.fn()}
      />,
    )

    expect(screen.getByTestId('similar-smart-eyebrow')).toHaveTextContent(
      /Substituto Inteligente/i,
    )
    expect(
      screen.getByRole('heading', { name: /Carros de tamanho parecido/i }),
    ).toBeInTheDocument()
    expect(screen.getByTestId('similar-cars-section')).toBeInTheDocument()
    expect(screen.getByTestId('similar-target-label')).toHaveTextContent(
      /Dolphin Mini/i,
    )
    expect(screen.getByTestId('similar-goal-similar-size')).toHaveAttribute(
      'aria-pressed',
      'true',
    )

    const expected = findSimilarCars(dolphinMini, cars, {
      limit: 6,
      excludeIds: [dolphinMini.id, kwid.id],
    })
    expect(expected.length).toBeGreaterThan(0)

    const grid = screen.getByTestId('similar-cars-grid')
    for (const match of expected) {
      const card = within(grid).getByTestId(`similar-card-${match.car.id}`)
      expect(card).toHaveTextContent(match.car.model)
      expect(
        within(card).getByTestId(`similar-pct-${match.car.id}`),
      ).toHaveTextContent(`${match.similarityPct}% parecido`)
      expect(
        within(card).getByTestId(`similar-silhouette-${match.car.id}`),
      ).toBeInTheDocument()
      expect(
        within(card).getByTestId(`similar-deltas-${match.car.id}`),
      ).toHaveTextContent(/comp\./)
      expect(
        within(card).getByTestId(`similar-chip-${match.car.id}-length`),
      ).toBeInTheDocument()
    }
  })

  it('renders all Substituto Inteligente goal chips', () => {
    render(
      <SimilarCarsSection
        car1={dolphinMini}
        car2={kwid}
        onCompareWithCar1={vi.fn()}
        onCompareWithCar2={vi.fn()}
      />,
    )

    const chips = screen.getByTestId('similar-goal-chips')
    for (const option of SMART_GOAL_OPTIONS) {
      expect(
        within(chips).getByTestId(`similar-goal-${option.id}`),
      ).toHaveTextContent(option.label)
    }
  })

  it('switches the reference to Carro B', async () => {
    const user = userEvent.setup()
    render(
      <SimilarCarsSection
        car1={dolphinMini}
        car2={kwid}
        onCompareWithCar1={vi.fn()}
        onCompareWithCar2={vi.fn()}
      />,
    )

    await user.click(screen.getByTestId('similar-target-b'))
    expect(screen.getByTestId('similar-target-b')).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(screen.getByTestId('similar-target-label')).toHaveTextContent(
      /Kwid/i,
    )

    const expected = findSimilarCars(kwid, cars, {
      limit: 6,
      excludeIds: [dolphinMini.id, kwid.id],
    })
    expect(
      screen.getByTestId(`similar-card-${expected[0].car.id}`),
    ).toBeInTheDocument()
  })

  it('filters to the same body type when toggled', async () => {
    const user = userEvent.setup()
    render(
      <SimilarCarsSection
        car1={dolphinMini}
        car2={kwid}
        onCompareWithCar1={vi.fn()}
        onCompareWithCar2={vi.fn()}
      />,
    )

    await user.click(screen.getByTestId('similar-same-body'))

    const expected = findSimilarCars(dolphinMini, cars, {
      limit: 6,
      excludeIds: [dolphinMini.id, kwid.id],
      sameBodyType: true,
    })
    const cards = screen.getAllByTestId(/similar-card-/)
    expect(cards).toHaveLength(expected.length)
    for (const match of expected) {
      expect(match.car.bodyType).toBe(dolphinMini.bodyType)
    }
  })

  it('switches to more-trunk goal chips and ranks trunk gains', async () => {
    const user = userEvent.setup()
    render(
      <SimilarCarsSection
        car1={onix}
        car2={hb20}
        onCompareWithCar1={vi.fn()}
        onCompareWithCar2={vi.fn()}
      />,
    )

    await user.click(screen.getByTestId('similar-goal-more-trunk'))
    expect(screen.getByTestId('similar-goal-more-trunk')).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(
      screen.getByRole('heading', { name: /Substituto Inteligente/i }),
    ).toBeInTheDocument()
    expect(screen.getByTestId('similar-target-label')).toHaveTextContent(
      /Mais mala que/i,
    )

    const expected = findSmartReplacements(onix, cars, {
      limit: 6,
      excludeIds: [onix.id, hb20.id],
      goal: 'more-trunk',
    })
    expect(expected.length).toBeGreaterThan(0)

    const first = expected[0]
    const card = screen.getByTestId(`similar-card-${first.car.id}`)
    expect(
      within(card).getByTestId(`similar-goal-badge-${first.car.id}`),
    ).toHaveTextContent(/L mala/)
    expect(
      within(card).getByTestId(`similar-chip-${first.car.id}-trunk`),
    ).toHaveTextContent(/L mala/)
    expect(
      within(card).getByTestId(`similar-chip-${first.car.id}-length`),
    ).toHaveTextContent(/comp\./)
  })

  it('switches to smaller-garage and shows length/width chips', async () => {
    const user = userEvent.setup()
    render(
      <SimilarCarsSection
        car1={onix}
        car2={hb20}
        onCompareWithCar1={vi.fn()}
        onCompareWithCar2={vi.fn()}
      />,
    )

    await user.click(screen.getByTestId('similar-goal-smaller-garage'))

    const expected = findSmartReplacements(onix, cars, {
      limit: 6,
      excludeIds: [onix.id, hb20.id],
      goal: 'smaller-garage',
    })
    expect(expected.length).toBeGreaterThan(0)
    const first = expected[0]
    const card = screen.getByTestId(`similar-card-${first.car.id}`)
    expect(
      within(card).getByTestId(`similar-chip-${first.car.id}-length`),
    ).toHaveTextContent(/comp\./)
    expect(
      within(card).getByTestId(`similar-chip-${first.car.id}-width`),
    ).toHaveTextContent(/larg\./)
  })

  it('calls compare callbacks and scrolls to the canvas', async () => {
    const user = userEvent.setup()
    const onCompareWithCar1 = vi.fn()
    const onCompareWithCar2 = vi.fn()
    const scrollIntoView = vi.fn()

    const canvas = document.createElement('div')
    canvas.setAttribute('data-testid', 'comparison-canvas')
    canvas.scrollIntoView = scrollIntoView
    document.body.appendChild(canvas)

    render(
      <SimilarCarsSection
        car1={dolphinMini}
        car2={kwid}
        onCompareWithCar1={onCompareWithCar1}
        onCompareWithCar2={onCompareWithCar2}
      />,
    )

    const expected = findSimilarCars(dolphinMini, cars, {
      limit: 6,
      excludeIds: [dolphinMini.id, kwid.id],
    })
    const firstId = expected[0].car.id

    await user.click(screen.getByTestId(`similar-compare-a-${firstId}`))
    expect(onCompareWithCar2).toHaveBeenCalledWith(firstId)
    expect(scrollIntoView).toHaveBeenCalledWith({
      behavior: 'smooth',
      block: 'start',
    })

    await user.click(screen.getByTestId(`similar-compare-b-${firstId}`))
    expect(onCompareWithCar1).toHaveBeenCalledWith(firstId)
    expect(scrollIntoView).toHaveBeenCalledTimes(2)

    canvas.remove()
  })

  it('keeps compare actions working after switching goals', async () => {
    const user = userEvent.setup()
    const onCompareWithCar2 = vi.fn()
    const scrollIntoView = vi.fn()

    const canvas = document.createElement('div')
    canvas.setAttribute('data-testid', 'comparison-canvas')
    canvas.scrollIntoView = scrollIntoView
    document.body.appendChild(canvas)

    render(
      <SimilarCarsSection
        car1={onix}
        car2={hb20}
        onCompareWithCar1={vi.fn()}
        onCompareWithCar2={onCompareWithCar2}
      />,
    )

    await user.click(screen.getByTestId('similar-goal-higher-clearance'))
    const expected = findSmartReplacements(onix, cars, {
      limit: 6,
      excludeIds: [onix.id, hb20.id],
      goal: 'higher-clearance',
    })
    expect(expected.length).toBeGreaterThan(0)
    const firstId = expected[0].car.id

    await user.click(screen.getByTestId(`similar-compare-a-${firstId}`))
    expect(onCompareWithCar2).toHaveBeenCalledWith(firstId)
    expect(scrollIntoView).toHaveBeenCalled()

    canvas.remove()
  })
})
