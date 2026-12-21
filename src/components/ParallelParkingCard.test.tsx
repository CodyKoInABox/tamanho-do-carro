import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { getCarById } from '../data/cars'
import {
  PARALLEL_PARKING_LABELS,
  compareParallelParking,
  carSpecFromModel,
} from '../lib/parallelParking'
import { ParallelParkingCard } from './ParallelParkingCard'

const dolphinMini = getCarById('byd-dolphin-mini')!
const kwid = getCarById('renault-kwid')!
const hilux = getCarById('toyota-hilux')!
const shark = getCarById('byd-shark')!

describe('ParallelParkingCard', () => {
  it('renders heading, presets, slider, diagram, and both car summaries', () => {
    render(<ParallelParkingCard car1={dolphinMini} car2={kwid} />)

    expect(
      screen.getByRole('heading', { name: 'Simulador de Baliza na Rua' }),
    ).toBeInTheDocument()
    expect(screen.getByTestId('parallel-parking-card')).toBeInTheDocument()
    expect(screen.getByTestId('parallel-preset-pills')).toBeInTheDocument()
    expect(screen.getByTestId('parallel-gap-slider')).toBeInTheDocument()
    expect(screen.getByTestId('parallel-parking-diagram')).toBeInTheDocument()
    expect(screen.getByTestId('parallel-curb')).toBeInTheDocument()
    expect(screen.getByText('Meio-fio')).toBeInTheDocument()

    const sideA = screen.getByTestId('parallel-parking-card-a')
    const sideB = screen.getByTestId('parallel-parking-card-b')
    expect(within(sideA).getByText(/Dolphin Mini/i)).toBeInTheDocument()
    expect(within(sideB).getByText(/Kwid/i)).toBeInTheDocument()
  })

  it('defaults to Zona Azul 5,5 m and shows easy verdict for city hatches', () => {
    render(<ParallelParkingCard car1={dolphinMini} car2={kwid} />)

    expect(screen.getByTestId('parallel-preset-zona-azul-sp')).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(screen.getByTestId('parallel-gap-value')).toHaveTextContent('5,5 m')
    expect(screen.getByTestId('parallel-difficulty-a')).toHaveTextContent(
      PARALLEL_PARKING_LABELS.easy,
    )
    expect(screen.getByTestId('parallel-difficulty-b')).toHaveTextContent(
      PARALLEL_PARKING_LABELS.easy,
    )

    const comparison = compareParallelParking(
      carSpecFromModel(dolphinMini),
      carSpecFromModel(kwid),
      5500,
    )
    expect(screen.getByTestId('parallel-verdict')).toHaveTextContent(
      comparison.advantage === 'b' ? /Carro B/i : /Carro A/i,
    )
  })

  it('aplica preset apertado de centro e marca picapes como impossível', async () => {
    const user = userEvent.setup()
    render(<ParallelParkingCard car1={hilux} car2={shark} />)

    await user.click(screen.getByTestId('parallel-preset-vaga-apertada-centro'))

    expect(screen.getByTestId('parallel-gap-value')).toHaveTextContent('5,0 m')
    expect(screen.getByTestId('parallel-difficulty-a')).toHaveTextContent(
      PARALLEL_PARKING_LABELS.impossible,
    )
    expect(screen.getByTestId('parallel-difficulty-b')).toHaveTextContent(
      PARALLEL_PARKING_LABELS.impossible,
    )
  })

  it('updates gap length when the slider moves to a custom value', async () => {
    const user = userEvent.setup()
    render(<ParallelParkingCard car1={hilux} car2={kwid} />)

    await user.click(screen.getByTestId('parallel-preset-vaga-larga-avenida'))
    expect(screen.getByTestId('parallel-gap-value')).toHaveTextContent('7,0 m')

    const slider = screen.getByTestId('parallel-gap-slider')
    fireEvent.change(slider, { target: { value: '5800' } })

    expect(screen.getByTestId('parallel-gap-value')).toHaveTextContent('5,8 m')
    expect(Number(slider.getAttribute('aria-valuenow'))).toBe(5800)
    expect(screen.getByTestId('parallel-preset-zona-azul-sp')).toHaveAttribute(
      'aria-pressed',
      'false',
    )
  })

  it('shows front/rear clearance callouts in the diagram for both cars', () => {
    render(<ParallelParkingCard car1={dolphinMini} car2={kwid} />)

    expect(screen.getByTestId('parallel-diagram-lane-a')).toBeInTheDocument()
    expect(screen.getByTestId('parallel-diagram-lane-b')).toBeInTheDocument()
    expect(screen.getByTestId('parallel-diagram-rear-cm-a')).toBeInTheDocument()
    expect(
      screen.getByTestId('parallel-diagram-front-cm-a'),
    ).toBeInTheDocument()
    expect(screen.getByTestId('parallel-diagram-rear-cm-b')).toBeInTheDocument()
    expect(
      screen.getByTestId('parallel-diagram-front-cm-b'),
    ).toBeInTheDocument()
  })

  it('applies residencial and avenida presets', async () => {
    const user = userEvent.setup()
    render(<ParallelParkingCard car1={dolphinMini} car2={kwid} />)

    await user.click(screen.getByTestId('parallel-preset-vaga-residencial'))
    expect(screen.getByTestId('parallel-gap-value')).toHaveTextContent('6,2 m')
    expect(
      screen.getByTestId('parallel-preset-vaga-residencial'),
    ).toHaveAttribute('aria-pressed', 'true')

    await user.click(screen.getByTestId('parallel-preset-vaga-larga-avenida'))
    expect(screen.getByTestId('parallel-gap-value')).toHaveTextContent('7,0 m')
  })
})
