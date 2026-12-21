import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { getCarById } from '../data/cars'
import {
  applyLuggagePreset,
  evaluateLuggageFit,
  totalLuggageLiters,
} from '../lib/luggageFit'
import { LuggageSimulator } from './LuggageSimulator'

const dolphinMini = getCarById('byd-dolphin-mini')!
const kwid = getCarById('renault-kwid')!
const hilux = getCarById('toyota-hilux')!

describe('LuggageSimulator', () => {
  it('renders heading, presets, steppers, and both packing panels', () => {
    render(<LuggageSimulator car1={dolphinMini} car2={kwid} />)

    expect(
      screen.getByRole('heading', {
        name: /Simulador de Malas no Porta-malas/i,
      }),
    ).toBeInTheDocument()
    expect(screen.getByTestId('luggage-simulator')).toBeInTheDocument()
    expect(screen.getByTestId('luggage-preset-fim-de-semana')).toBeInTheDocument()
    expect(screen.getByTestId('luggage-preset-praia-familia')).toBeInTheDocument()
    expect(screen.getByTestId('luggage-preset-viagem-longa')).toBeInTheDocument()
    expect(screen.getByTestId('luggage-preset-familia-bebe')).toBeInTheDocument()
    expect(screen.getByTestId('luggage-stepper-mala-p')).toBeInTheDocument()
    expect(screen.getByTestId('luggage-stepper-compras')).toBeInTheDocument()
    expect(screen.getByTestId('luggage-side-a')).toBeInTheDocument()
    expect(screen.getByTestId('luggage-side-b')).toBeInTheDocument()
  })

  it('applies a trip preset and shows comfortable status for typical hatches', async () => {
    const user = userEvent.setup()
    render(<LuggageSimulator car1={dolphinMini} car2={kwid} />)

    await user.click(screen.getByTestId('luggage-preset-fim-de-semana'))

    expect(screen.getByTestId('luggage-preset-fim-de-semana')).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(screen.getByTestId('luggage-count-mala-p')).toHaveTextContent('2')
    expect(screen.getByTestId('luggage-count-mochila')).toHaveTextContent('2')

    const expected = evaluateLuggageFit(
      dolphinMini.dimensions.trunkLiters,
      applyLuggagePreset('fim-de-semana'),
    )
    expect(screen.getByTestId('luggage-status-a')).toHaveTextContent(
      expected.verdict,
    )
    expect(screen.getByTestId('luggage-load-a')).toHaveTextContent(
      String(totalLuggageLiters(applyLuggagePreset('fim-de-semana'))),
    )
    expect(screen.getByTestId('luggage-usable-a')).toHaveTextContent(
      /aproveitamento/i,
    )
  })

  it('increments and decrements item counts with steppers', async () => {
    const user = userEvent.setup()
    render(<LuggageSimulator car1={dolphinMini} car2={kwid} />)

    expect(screen.getByTestId('luggage-count-mala-m')).toHaveTextContent('0')
    await user.click(screen.getByTestId('luggage-inc-mala-m'))
    await user.click(screen.getByTestId('luggage-inc-mala-m'))
    expect(screen.getByTestId('luggage-count-mala-m')).toHaveTextContent('2')

    await user.click(screen.getByTestId('luggage-dec-mala-m'))
    expect(screen.getByTestId('luggage-count-mala-m')).toHaveTextContent('1')
    expect(screen.getByTestId('luggage-segment-a-mala-m')).toBeInTheDocument()
  })

  it('resets the load with Zerar', async () => {
    const user = userEvent.setup()
    render(<LuggageSimulator car1={dolphinMini} car2={kwid} />)

    await user.click(screen.getByTestId('luggage-preset-praia-familia'))
    expect(screen.getByTestId('luggage-count-cooler')).toHaveTextContent('1')

    await user.click(screen.getByTestId('luggage-reset'))
    expect(screen.getByTestId('luggage-count-cooler')).toHaveTextContent('0')
    expect(screen.getByTestId('luggage-count-mala-m')).toHaveTextContent('0')
    expect(screen.getByTestId('luggage-preset-praia-familia')).toHaveAttribute(
      'aria-pressed',
      'false',
    )
  })

  it('shows Sem dado de porta-malas for pickups without trunk liters', () => {
    render(<LuggageSimulator car1={dolphinMini} car2={hilux} />)

    const sideB = screen.getByTestId('luggage-side-b')
    expect(within(sideB).getByTestId('luggage-status-b')).toHaveTextContent(
      'Sem dado de porta-malas',
    )
    expect(within(sideB).getByTestId('luggage-pack-bar-b')).toHaveTextContent(
      /Sem dado de porta-malas/i,
    )
    expect(within(sideB).getByText(/Caçamba sem volume/i)).toBeInTheDocument()
  })

  it('shows overflow verdict when the load exceeds usable capacity', async () => {
    const user = userEvent.setup()
    render(<LuggageSimulator car1={kwid} car2={dolphinMini} />)

    // Kwid ~290 L usable ~246 L; viagem longa = 380 L → overflow
    await user.click(screen.getByTestId('luggage-preset-viagem-longa'))

    const fit = evaluateLuggageFit(
      kwid.dimensions.trunkLiters,
      applyLuggagePreset('viagem-longa'),
    )
    expect(fit.status).toBe('overflow')
    expect(screen.getByTestId('luggage-status-a')).toHaveTextContent(
      /Faltam .+ L/,
    )
    expect(screen.getByTestId('luggage-overflow-segment-a')).toBeInTheDocument()
  })
})
