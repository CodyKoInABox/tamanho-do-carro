import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { getCarById } from '../data/cars'
import { PickupBedCard } from './PickupBedCard'

const strada = getCarById('fiat-strada-cd')!
const hilux = getCarById('toyota-hilux')!
const dolphinMini = getCarById('byd-dolphin-mini')!
const kwid = getCarById('renault-kwid')!

describe('PickupBedCard', () => {
  it('renders the bed visualizer when at least one car is a pickup', () => {
    render(<PickupBedCard car1={strada} car2={hilux} />)

    expect(
      screen.getByRole('heading', { name: /O que cabe na caçamba/i }),
    ).toBeInTheDocument()
    expect(screen.getByTestId('pickup-bed-card')).toBeInTheDocument()
    expect(screen.getByTestId('pickup-bed-cargo-pills')).toBeInTheDocument()
    expect(screen.getByTestId('pickup-bed-diagram-a')).toBeInTheDocument()
    expect(screen.getByTestId('pickup-bed-diagram-b')).toBeInTheDocument()
    expect(screen.getByTestId('pickup-bed-status-a')).toBeInTheDocument()
    expect(screen.getByTestId('pickup-bed-leftover-a')).toBeInTheDocument()
    expect(screen.getByTestId('pickup-bed-disclaimer')).toHaveTextContent(
      /estimativa/i,
    )
  })

  it('shows a not-pickup note on the hatch side of a mixed pair', () => {
    render(<PickupBedCard car1={dolphinMini} car2={hilux} />)

    expect(screen.getByTestId('pickup-bed-card')).toBeInTheDocument()
    expect(screen.getByTestId('pickup-bed-not-pickup-a')).toHaveTextContent(
      /Não é picape/i,
    )
    expect(screen.getByTestId('pickup-bed-diagram-b')).toBeInTheDocument()
  })

  it('keeps non-pickup comparisons clean with a subtle demo button', async () => {
    const user = userEvent.setup()
    render(<PickupBedCard car1={dolphinMini} car2={kwid} />)

    expect(screen.queryByTestId('pickup-bed-card')).not.toBeInTheDocument()
    expect(screen.getByTestId('pickup-bed-subtle-prompt')).toBeInTheDocument()

    await user.click(screen.getByTestId('pickup-bed-demo-button'))
    expect(screen.getByTestId('pickup-bed-card')).toBeInTheDocument()
    expect(screen.getByTestId('pickup-bed-demo-note')).toHaveTextContent(
      /Strada/i,
    )
    expect(within(screen.getByTestId('pickup-bed-side-a')).getByText(/Strada/i))
      .toBeInTheDocument()
    expect(within(screen.getByTestId('pickup-bed-side-b')).getByText(/Hilux/i))
      .toBeInTheDocument()
  })

  it('switches cargo presets and updates explanations', async () => {
    const user = userEvent.setup()
    render(<PickupBedCard car1={strada} car2={hilux} />)

    expect(screen.getByTestId('pickup-bed-cargo-moto')).toHaveAttribute(
      'aria-pressed',
      'true',
    )

    await user.click(screen.getByTestId('pickup-bed-cargo-kit-praia'))
    expect(screen.getByTestId('pickup-bed-cargo-kit-praia')).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(screen.getByTestId('pickup-bed-cargo-hint')).toHaveTextContent(
      /Cooler/i,
    )
    expect(screen.getByTestId('pickup-bed-explanation-a')).toBeInTheDocument()
  })
})
