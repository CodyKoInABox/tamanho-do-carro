import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { getCarById } from '../data/cars'
import { findSimilarCars } from '../lib/similarity'
import { cars } from '../data/cars'
import { SimilarCarsSection } from './SimilarCarsSection'

const dolphinMini = getCarById('byd-dolphin-mini')!
const kwid = getCarById('renault-kwid')!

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

    expect(
      screen.getByRole('heading', { name: /Carros de tamanho parecido/i }),
    ).toBeInTheDocument()
    expect(screen.getByTestId('similar-cars-section')).toBeInTheDocument()
    expect(screen.getByTestId('similar-target-label')).toHaveTextContent(
      /Dolphin Mini/i,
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
})
