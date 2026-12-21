import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { cars, getCarById } from '../data/cars'
import { computeFleetPercentiles } from '../lib/fleetPercentiles'
import { FleetPercentileCard } from './FleetPercentileCard'

const dolphin = getCarById('byd-dolphin-mini')!
const hilux = getCarById('toyota-hilux')!

describe('FleetPercentileCard', () => {
  it('renders the Brazilian fleet percentile heading and six dimension rows', () => {
    render(<FleetPercentileCard car1={dolphin} car2={hilux} cars={cars} />)

    expect(
      screen.getByRole('heading', { name: /Percentil na Frota Brasileira/i }),
    ).toBeInTheDocument()
    expect(screen.getByTestId('fleet-percentile-card')).toBeInTheDocument()
    expect(screen.getByTestId('fleet-percentile-pair-labels')).toHaveTextContent(
      /Dolphin Mini/i,
    )
    expect(screen.getByTestId('fleet-percentile-pair-labels')).toHaveTextContent(
      /Hilux/i,
    )

    for (const id of [
      'length',
      'width',
      'height',
      'trunk',
      'clearance',
      'weight',
    ]) {
      expect(
        screen.getByTestId(`fleet-percentile-row-${id}`),
      ).toBeInTheDocument()
    }
  })

  it('places color-coded pins with exact percentile labels', () => {
    render(<FleetPercentileCard car1={dolphin} car2={hilux} cars={cars} />)

    const expected = computeFleetPercentiles(dolphin, hilux, cars)
    const length = expected.rows.find((row) => row.dimension.id === 'length')!
    const row = screen.getByTestId('fleet-percentile-row-length')

    const pinA = within(row).getByTestId('fleet-percentile-pin-a')
    const pinB = within(row).getByTestId('fleet-percentile-pin-b')
    expect(pinA).toHaveAttribute(
      'data-percentile',
      String(length.car1.percentile),
    )
    expect(pinB).toHaveAttribute(
      'data-percentile',
      String(length.car2.percentile),
    )
    expect(pinA).toHaveAttribute(
      'data-track-percent',
      String(length.car1.trackPercent),
    )
    expect(pinB).toHaveAttribute(
      'data-track-percent',
      String(length.car2.trackPercent),
    )

    expect(within(row).getByTestId('fleet-percentile-badge-a')).toHaveTextContent(
      length.car1.badge!,
    )
    expect(within(row).getByTestId('fleet-percentile-badge-b')).toHaveTextContent(
      length.car2.badge!,
    )
  })

  it('exposes car selectors when change handlers are provided', async () => {
    const user = userEvent.setup()
    const onChangeCar1 = vi.fn()
    const onChangeCar2 = vi.fn()

    render(
      <FleetPercentileCard
        car1={dolphin}
        car2={hilux}
        cars={cars}
        onChangeCar1={onChangeCar1}
        onChangeCar2={onChangeCar2}
      />,
    )

    expect(
      screen.queryByTestId('fleet-percentile-pair-labels'),
    ).not.toBeInTheDocument()
    expect(screen.getByTestId('fleet-percentile-selectors')).toBeInTheDocument()

    const selectA = screen.getByTestId('fleet-percentile-select-car1')
    await user.selectOptions(selectA, 'renault-kwid')
    expect(onChangeCar1).toHaveBeenCalledWith('renault-kwid')
  })
})
