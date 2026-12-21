import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { getCarById } from '../data/cars'
import { compareTrunkAndAgility, formatTrunkAdvantageBadge } from '../lib/trunkCompare'
import { TrunkAndAgilityCard } from './TrunkAndAgilityCard'

const dolphinMini = getCarById('byd-dolphin-mini')!
const kwid = getCarById('renault-kwid')!
const hilux = getCarById('toyota-hilux')!
const shark = getCarById('byd-shark')!

describe('TrunkAndAgilityCard', () => {
  it('renders heading, both sides, volume bars, and agility row', () => {
    render(<TrunkAndAgilityCard car1={dolphinMini} car2={kwid} />)

    expect(
      screen.getByRole('heading', {
        name: /Porta-malas visual & agilidade urbana/i,
      }),
    ).toBeInTheDocument()
    expect(screen.getByTestId('trunk-and-agility-card')).toBeInTheDocument()

    const sideA = screen.getByTestId('trunk-side-a')
    const sideB = screen.getByTestId('trunk-side-b')
    expect(within(sideA).getByText(/Dolphin Mini/i)).toBeInTheDocument()
    expect(within(sideB).getByText(/Kwid/i)).toBeInTheDocument()
    expect(screen.getByTestId('trunk-liters-a')).toHaveTextContent('330 L')
    expect(screen.getByTestId('trunk-liters-b')).toHaveTextContent('290 L')
    expect(screen.getByTestId('trunk-bar-a')).toBeInTheDocument()
    expect(screen.getByTestId('trunk-bar-b')).toBeInTheDocument()

    const comparison = compareTrunkAndAgility(dolphinMini, kwid)
    expect(screen.getByTestId('trunk-advantage-a')).toHaveTextContent(
      formatTrunkAdvantageBadge(
        Math.abs(comparison.deltaLiters!),
        Math.abs(comparison.deltaPct!),
      ),
    )
    expect(screen.queryByTestId('trunk-advantage-b')).not.toBeInTheDocument()

    expect(screen.getByTestId('luggage-simulator')).toBeInTheDocument()
    expect(
      screen.getByRole('heading', {
        name: /Simulador de Malas no Porta-malas/i,
      }),
    ).toBeInTheDocument()

    expect(screen.getByTestId('agility-footprint-row')).toBeInTheDocument()
    expect(screen.getByTestId('agility-tier-a')).toHaveTextContent('Ágil')
    expect(screen.getByTestId('agility-tier-b')).toHaveTextContent(
      'Muito ágil',
    )
    expect(screen.getByTestId('footprint-delta')).toHaveTextContent(/Δ área/)
  })

  it('defaults to Malas grandes and toggles to Malas de bordo', async () => {
    const user = userEvent.setup()
    render(<TrunkAndAgilityCard car1={dolphinMini} car2={kwid} />)

    expect(screen.getByTestId('luggage-kind-large')).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(screen.getByTestId('trunk-luggage-a')).toHaveTextContent(
      /malas grandes/i,
    )
    expect(screen.getByTestId('trunk-luggage-a')).toHaveTextContent(
      String(Math.floor(330 / 90)),
    )

    await user.click(screen.getByTestId('luggage-kind-carry-on'))
    expect(screen.getByTestId('luggage-kind-carry-on')).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(screen.getByTestId('trunk-luggage-a')).toHaveTextContent(
      /malas de bordo/i,
    )
    expect(screen.getByTestId('trunk-luggage-a')).toHaveTextContent(
      String(Math.floor(330 / 42)),
    )
  })

  it('shows Caçamba label and fallback when a pickup has no trunk liters', () => {
    render(<TrunkAndAgilityCard car1={dolphinMini} car2={hilux} />)

    const sideB = screen.getByTestId('trunk-side-b')
    expect(within(sideB).getByText('Caçamba')).toBeInTheDocument()
    expect(screen.getByTestId('trunk-liters-b')).toHaveTextContent('—')
    expect(screen.getByTestId('trunk-missing-note-b')).toHaveTextContent(
      /caçamba não registrado/i,
    )
    expect(screen.getByTestId('trunk-luggage-fallback-b')).toHaveTextContent(
      /Volume não registrado/i,
    )
    expect(screen.queryByTestId('trunk-advantage-a')).not.toBeInTheDocument()
    expect(screen.queryByTestId('trunk-advantage-b')).not.toBeInTheDocument()
    expect(screen.getByTestId('agility-tier-b')).toHaveTextContent(
      /Longo \/ requer atenção/i,
    )
  })

  it('shows a shared note when both cars lack trunk liters', () => {
    render(<TrunkAndAgilityCard car1={hilux} car2={shark} />)

    expect(screen.getByTestId('trunk-both-missing-note')).toHaveTextContent(
      /nenhum dos dois modelos/i,
    )
    expect(screen.getByTestId('trunk-missing-note-a')).toBeInTheDocument()
    expect(screen.getByTestId('trunk-missing-note-b')).toBeInTheDocument()
    expect(screen.getByTestId('agility-footprint-row')).toBeInTheDocument()
  })
})
