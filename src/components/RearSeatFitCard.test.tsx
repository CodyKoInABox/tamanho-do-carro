import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { getCarById } from '../data/cars'
import {
  REAR_SEAT_DISCLAIMER,
  REAR_SEAT_STATUS_LABELS,
  carSpecFromModel,
  evaluateRearSeatFit,
} from '../lib/rearSeatFit'
import { RearSeatFitCard } from './RearSeatFitCard'

const dolphinMini = getCarById('byd-dolphin-mini')!
const kwid = getCarById('renault-kwid')!
const hilux = getCarById('toyota-hilux')!

describe('RearSeatFitCard', () => {
  it('renders heading, presets, side-by-side diagrams and disclaimer', () => {
    render(<RearSeatFitCard car1={dolphinMini} car2={kwid} />)

    expect(
      screen.getByRole('heading', { name: 'Banco Traseiro & Cadeirinhas' }),
    ).toBeInTheDocument()
    expect(screen.getByTestId('rear-seat-fit-card')).toBeInTheDocument()
    expect(screen.getByTestId('rear-seat-preset-pills')).toBeInTheDocument()
    expect(screen.getByTestId('rear-seat-preset-3-adultos')).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(screen.getByTestId('rear-seat-side-a')).toBeInTheDocument()
    expect(screen.getByTestId('rear-seat-side-b')).toBeInTheDocument()
    expect(screen.getByTestId('rear-seat-diagram-a')).toBeInTheDocument()
    expect(screen.getByTestId('rear-seat-diagram-b')).toBeInTheDocument()
    expect(screen.getByTestId('rear-seat-disclaimer')).toHaveTextContent(
      REAR_SEAT_DISCLAIMER,
    )
    expect(screen.getByTestId('rear-seat-legend')).toBeInTheDocument()
  })

  it('switches presets and updates verdicts for both cars', async () => {
    const user = userEvent.setup()
    render(<RearSeatFitCard car1={dolphinMini} car2={kwid} />)

    await user.click(screen.getByTestId('rear-seat-preset-3-cadeirinhas'))

    expect(screen.getByTestId('rear-seat-preset-3-cadeirinhas')).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(screen.getByTestId('rear-seat-preset-3-adultos')).toHaveAttribute(
      'aria-pressed',
      'false',
    )

    const expectedA = evaluateRearSeatFit(
      carSpecFromModel(dolphinMini),
      '3-cadeirinhas',
    )
    const expectedB = evaluateRearSeatFit(carSpecFromModel(kwid), '3-cadeirinhas')

    expect(screen.getByTestId('rear-seat-status-a')).toHaveTextContent(
      REAR_SEAT_STATUS_LABELS[expectedA.status],
    )
    expect(screen.getByTestId('rear-seat-status-b')).toHaveTextContent(
      REAR_SEAT_STATUS_LABELS[expectedB.status],
    )
    expect(screen.getByTestId('rear-seat-verdict-b')).toHaveTextContent(
      /Não cabe|Cabe/,
    )
  })

  it('shows Carro A with more room than a narrow hatch for 3 adultos', () => {
    render(<RearSeatFitCard car1={hilux} car2={kwid} />)

    const comparison = screen.getByTestId('rear-seat-comparison-verdict')
    expect(comparison).toHaveTextContent(/Carro A/)

    const sideA = screen.getByTestId('rear-seat-side-a')
    const sideB = screen.getByTestId('rear-seat-side-b')
    expect(within(sideA).getByText(/Hilux/)).toBeInTheDocument()
    expect(within(sideB).getByText(/Kwid/)).toBeInTheDocument()
  })

  it('lists all five preset pills with Portuguese labels', () => {
    render(<RearSeatFitCard car1={dolphinMini} car2={kwid} />)

    expect(screen.getByTestId('rear-seat-preset-3-adultos')).toHaveTextContent(
      '3 adultos',
    )
    expect(
      screen.getByTestId('rear-seat-preset-2-cadeirinhas-adulto'),
    ).toHaveTextContent('2 cadeirinhas + 1 adulto')
    expect(
      screen.getByTestId('rear-seat-preset-bebe-cadeirinha-adulto'),
    ).toHaveTextContent('Bebê-conforto + cadeirinha + adulto')
    expect(
      screen.getByTestId('rear-seat-preset-3-cadeirinhas'),
    ).toHaveTextContent('3 cadeirinhas infantis')
    expect(
      screen.getByTestId('rear-seat-preset-2-adultos-booster'),
    ).toHaveTextContent('2 adultos + assento (booster)')
  })
})
