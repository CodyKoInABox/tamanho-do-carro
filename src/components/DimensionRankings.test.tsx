import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { cars } from '../data/cars'
import { computeRanking } from '../lib/rankings'
import { DimensionRankings } from './DimensionRankings'

describe('DimensionRankings', () => {
  it('renders Rankings do Brasil heading and top 8 trunk leaders by default', () => {
    render(
      <DimensionRankings onUseAsCar1={vi.fn()} onUseAsCar2={vi.fn()} />,
    )

    expect(
      screen.getByRole('heading', { name: /Rankings do Brasil/i }),
    ).toBeInTheDocument()
    expect(screen.getByTestId('dimension-rankings-panel')).toBeInTheDocument()
    expect(screen.getByTestId('size-quiz-card')).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: /Quiz: Qual carro é maior\?/i }),
    ).toBeInTheDocument()
    expect(screen.getByTestId('rankings-metric-trunk')).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(screen.getByTestId('rankings-active-label')).toHaveTextContent(
      /porta-malas/i,
    )

    const expected = computeRanking(cars, 'trunk', { limit: 8 })
    const list = screen.getByTestId('rankings-list')
    const rows = within(list).getAllByTestId(/rankings-row-/)
    expect(rows).toHaveLength(expected.length)

    expected.forEach((entry, index) => {
      const row = screen.getByTestId(`rankings-row-${entry.car.id}`)
      expect(row).toHaveAttribute('data-rank', String(index + 1))
      expect(row).toHaveTextContent(entry.car.model)
      expect(
        within(row).getByTestId(`rankings-value-${entry.car.id}`),
      ).toHaveTextContent(entry.formattedValue)
      expect(
        within(row).getByTestId(`rankings-bar-${entry.car.id}`),
      ).toHaveAttribute('data-bar-percent', String(entry.barPercent))
    })

    const leader = expected[0]
    expect(
      screen.getByTestId(`rankings-badge-${leader.car.id}`),
    ).toHaveTextContent('#1')
    expect(
      screen.queryByTestId(`rankings-compare-leader-${leader.car.id}`),
    ).not.toBeInTheDocument()
  })

  it('switches metric pills and updates the list', async () => {
    const user = userEvent.setup()
    render(
      <DimensionRankings onUseAsCar1={vi.fn()} onUseAsCar2={vi.fn()} />,
    )

    await user.click(screen.getByTestId('rankings-metric-compact'))
    expect(screen.getByTestId('rankings-metric-compact')).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(screen.getByTestId('rankings-active-label')).toHaveTextContent(
      /compacto/i,
    )

    const expected = computeRanking(cars, 'compact', { limit: 8 })
    expect(
      screen.getByTestId(`rankings-row-${expected[0].car.id}`),
    ).toHaveAttribute('data-rank', '1')
  })

  it('filters by category pills', async () => {
    const user = userEvent.setup()
    render(
      <DimensionRankings onUseAsCar1={vi.fn()} onUseAsCar2={vi.fn()} />,
    )

    await user.click(screen.getByTestId('rankings-category-suv'))
    expect(screen.getByTestId('rankings-category-suv')).toHaveAttribute(
      'aria-pressed',
      'true',
    )

    const expected = computeRanking(cars, 'trunk', {
      category: 'suv',
      limit: 8,
    })
    const rows = screen.getAllByTestId(/rankings-row-/)
    expect(rows).toHaveLength(expected.length)
    for (const entry of expected) {
      expect(entry.car.bodyType).toBe('suv')
      expect(
        screen.getByTestId(`rankings-row-${entry.car.id}`),
      ).toBeInTheDocument()
    }
  })

  it('calls Carro A / Carro B actions', async () => {
    const user = userEvent.setup()
    const onUseAsCar1 = vi.fn()
    const onUseAsCar2 = vi.fn()
    render(
      <DimensionRankings
        onUseAsCar1={onUseAsCar1}
        onUseAsCar2={onUseAsCar2}
      />,
    )

    const expected = computeRanking(cars, 'trunk', { limit: 8 })
    const target = expected[0].car

    await user.click(screen.getByTestId(`rankings-car1-${target.id}`))
    expect(onUseAsCar1).toHaveBeenCalledWith(target.id)

    await user.click(screen.getByTestId(`rankings-car2-${target.id}`))
    expect(onUseAsCar2).toHaveBeenCalledWith(target.id)
  })

  it('compares a ranked car with #1 via onComparePair', async () => {
    const user = userEvent.setup()
    const onComparePair = vi.fn()
    const onUseAsCar1 = vi.fn()
    const onUseAsCar2 = vi.fn()
    render(
      <DimensionRankings
        onUseAsCar1={onUseAsCar1}
        onUseAsCar2={onUseAsCar2}
        onComparePair={onComparePair}
      />,
    )

    const expected = computeRanking(cars, 'trunk', { limit: 8 })
    expect(expected.length).toBeGreaterThan(1)
    const leader = expected[0].car
    const challenger = expected[1].car

    await user.click(
      screen.getByTestId(`rankings-compare-leader-${challenger.id}`),
    )
    expect(onComparePair).toHaveBeenCalledWith(leader.id, challenger.id)
    expect(onUseAsCar1).not.toHaveBeenCalled()
    expect(onUseAsCar2).not.toHaveBeenCalled()
  })

  it('falls back to car1/car2 callbacks when onComparePair is missing', async () => {
    const user = userEvent.setup()
    const onUseAsCar1 = vi.fn()
    const onUseAsCar2 = vi.fn()
    render(
      <DimensionRankings
        onUseAsCar1={onUseAsCar1}
        onUseAsCar2={onUseAsCar2}
      />,
    )

    const expected = computeRanking(cars, 'trunk', { limit: 8 })
    const leader = expected[0].car
    const challenger = expected[1].car

    await user.click(
      screen.getByTestId(`rankings-compare-leader-${challenger.id}`),
    )
    expect(onUseAsCar1).toHaveBeenCalledWith(leader.id)
    expect(onUseAsCar2).toHaveBeenCalledWith(challenger.id)
  })

  it('collapses and expands the panel', async () => {
    const user = userEvent.setup()
    render(
      <DimensionRankings onUseAsCar1={vi.fn()} onUseAsCar2={vi.fn()} />,
    )

    expect(screen.getByTestId('dimension-rankings-panel')).toBeInTheDocument()
    await user.click(screen.getByTestId('dimension-rankings-toggle'))
    expect(
      screen.queryByTestId('dimension-rankings-panel'),
    ).not.toBeInTheDocument()
    expect(screen.getByTestId('dimension-rankings-toggle')).toHaveAttribute(
      'aria-expanded',
      'false',
    )

    await user.click(screen.getByTestId('dimension-rankings-toggle'))
    expect(screen.getByTestId('dimension-rankings-panel')).toBeInTheDocument()
  })

  it('exposes all six metric pills and category options', () => {
    render(
      <DimensionRankings onUseAsCar1={vi.fn()} onUseAsCar2={vi.fn()} />,
    )

    for (const id of [
      'trunk',
      'compact',
      'longest',
      'clearance',
      'widest',
      'tallest',
    ]) {
      expect(screen.getByTestId(`rankings-metric-${id}`)).toBeInTheDocument()
    }

    for (const id of ['all', 'hatch', 'sedan', 'suv', 'pickup', 'minivan']) {
      expect(screen.getByTestId(`rankings-category-${id}`)).toBeInTheDocument()
    }
    expect(screen.getByTestId('rankings-category-minivan')).toHaveTextContent(
      'Minivan/Van',
    )
  })

  it('forwards onComparePair from the size quiz Comparar esses dois button', async () => {
    const user = userEvent.setup()
    const onComparePair = vi.fn()
    render(
      <DimensionRankings
        onUseAsCar1={vi.fn()}
        onUseAsCar2={vi.fn()}
        onComparePair={onComparePair}
      />,
    )

    await user.click(screen.getByTestId('size-quiz-option-A'))
    await user.click(screen.getByTestId('size-quiz-compare'))
    expect(onComparePair).toHaveBeenCalledTimes(1)
    const [idA, idB] = onComparePair.mock.calls[0]!
    expect(typeof idA).toBe('string')
    expect(typeof idB).toBe('string')
    expect(idA).not.toBe(idB)
  })

  it('renders the fleet percentile card at the top of the rankings panel', () => {
    render(
      <DimensionRankings onUseAsCar1={vi.fn()} onUseAsCar2={vi.fn()} />,
    )

    const panel = screen.getByTestId('dimension-rankings-panel')
    const fleetCard = within(panel).getByTestId('fleet-percentile-card')
    expect(fleetCard).toBeInTheDocument()
    expect(
      within(fleetCard).getByRole('heading', {
        name: /Percentil na Frota Brasileira/i,
      }),
    ).toBeInTheDocument()
    expect(
      within(fleetCard).getByTestId('fleet-percentile-selectors'),
    ).toBeInTheDocument()
  })

  it('seeds the fleet percentile card from optional car1 / car2 props', () => {
    const car1 = cars.find((car) => car.id === 'toyota-hilux')!
    const car2 = cars.find((car) => car.id === 'vw-polo')!
    render(
      <DimensionRankings
        onUseAsCar1={vi.fn()}
        onUseAsCar2={vi.fn()}
        car1={car1}
        car2={car2}
      />,
    )

    const labels = screen.getByTestId('fleet-percentile-pair-labels')
    expect(labels).toHaveTextContent(/Hilux/i)
    expect(labels).toHaveTextContent(/Polo/i)
    expect(
      screen.queryByTestId('fleet-percentile-selectors'),
    ).not.toBeInTheDocument()
  })
})
