import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { getCarById } from '../data/cars'
import {
  DOUBLE_GARAGE_STATUS_LABELS,
  FOLDED_MIRROR_ALLOWANCE_MM,
  carSpecFromModel,
  evaluateDoubleGarageFit,
} from '../lib/doubleGarageFit'
import { DoubleGarageCard } from './DoubleGarageCard'

const dolphinMini = getCarById('byd-dolphin-mini')!
const kwid = getCarById('renault-kwid')!
const hilux = getCarById('toyota-hilux')!
const shark = getCarById('byd-shark')!

describe('DoubleGarageCard', () => {
  it('renders heading, presets, sliders, diagram, and both car summaries', () => {
    render(<DoubleGarageCard car1={dolphinMini} car2={kwid} />)

    expect(
      screen.getByRole('heading', { name: 'Garagem Dupla (Lado a Lado)' }),
    ).toBeInTheDocument()
    expect(screen.getByTestId('double-garage-card')).toBeInTheDocument()
    expect(screen.getByTestId('double-garage-presets')).toBeInTheDocument()
    expect(screen.getByTestId('double-garage-width-slider')).toBeInTheDocument()
    expect(
      screen.getByTestId('double-garage-length-slider'),
    ).toBeInTheDocument()
    expect(screen.getByTestId('double-garage-diagram')).toBeInTheDocument()
    expect(screen.getByTestId('double-garage-box')).toBeInTheDocument()
    expect(screen.getByTestId('double-garage-callout-center')).toBeInTheDocument()
    expect(screen.getByTestId('double-garage-callout-wall-a')).toBeInTheDocument()
    expect(screen.getByTestId('double-garage-callout-wall-b')).toBeInTheDocument()
    expect(
      screen.getByTestId('double-garage-callout-front-a'),
    ).toBeInTheDocument()
    expect(
      screen.getByTestId('double-garage-callout-rear-b'),
    ).toBeInTheDocument()

    const sideA = screen.getByTestId('double-garage-card-a')
    const sideB = screen.getByTestId('double-garage-card-b')
    expect(within(sideA).getByText(/Dolphin Mini/i)).toBeInTheDocument()
    expect(within(sideB).getByText(/Kwid/i)).toBeInTheDocument()
  })

  it('defaults to casa-padrão and shows the expected fit status for hatches', () => {
    render(<DoubleGarageCard car1={dolphinMini} car2={kwid} />)

    expect(
      screen.getByTestId('double-garage-preset-casa-padrao'),
    ).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByTestId('double-garage-width-value')).toHaveTextContent(
      '5,20 m',
    )
    expect(screen.getByTestId('double-garage-length-value')).toHaveTextContent(
      '5,50 m',
    )

    const expected = evaluateDoubleGarageFit(
      carSpecFromModel(dolphinMini),
      carSpecFromModel(kwid),
      5200,
      5500,
      false,
    )
    expect(screen.getByTestId('double-garage-status')).toHaveTextContent(
      DOUBLE_GARAGE_STATUS_LABELS[expected.status],
    )
    expect(screen.getByTestId('double-garage-verdict')).toHaveTextContent(
      expected.verdict,
    )
    expect(screen.getByTestId('double-garage-gap-center')).toHaveTextContent(
      /cm/,
    )
  })

  it('applies the ampla preset and upgrades hatches to comfortable', async () => {
    const user = userEvent.setup()
    render(<DoubleGarageCard car1={dolphinMini} car2={kwid} />)

    await user.click(screen.getByTestId('double-garage-preset-casa-ampla'))

    expect(screen.getByTestId('double-garage-width-value')).toHaveTextContent(
      '6,00 m',
    )
    expect(screen.getByTestId('double-garage-length-value')).toHaveTextContent(
      '6,00 m',
    )
    expect(screen.getByTestId('double-garage-status')).toHaveTextContent(
      DOUBLE_GARAGE_STATUS_LABELS.comfortable,
    )
    expect(
      screen.getByTestId('double-garage-preset-casa-ampla'),
    ).toHaveAttribute('aria-pressed', 'true')
  })

  it('toggles Retrovisores rebatidos and narrows effective width', async () => {
    const user = userEvent.setup()
    render(<DoubleGarageCard car1={dolphinMini} car2={kwid} />)

    const openWidth = screen.getByTestId('double-garage-width-a').textContent
    expect(openWidth).toMatch(/exata/)

    await user.click(screen.getByTestId('double-garage-mirrors-checkbox'))

    const folded = evaluateDoubleGarageFit(
      carSpecFromModel(dolphinMini),
      carSpecFromModel(kwid),
      5200,
      5500,
      true,
    )
    expect(folded.effectiveWidthAMm).toBe(
      dolphinMini.dimensions.widthMm + FOLDED_MIRROR_ALLOWANCE_MM,
    )
    expect(screen.getByTestId('double-garage-width-a')).toHaveTextContent(
      /estimada/,
    )
    expect(screen.getByTestId('double-garage-width-a').textContent).not.toEqual(
      openWidth,
    )
    expect(screen.getByTestId('double-garage-verdict')).toHaveTextContent(
      folded.verdict,
    )
  })

  it('moves width/length sliders and marks presets as custom when unmatched', () => {
    render(<DoubleGarageCard car1={dolphinMini} car2={kwid} />)

    fireEvent.change(screen.getByTestId('double-garage-width-slider'), {
      target: { value: '5450' },
    })
    fireEvent.change(screen.getByTestId('double-garage-length-slider'), {
      target: { value: '5800' },
    })

    expect(screen.getByTestId('double-garage-width-value')).toHaveTextContent(
      '5,45 m',
    )
    expect(screen.getByTestId('double-garage-length-value')).toHaveTextContent(
      '5,80 m',
    )
    for (const preset of [
      'condominio-estreita',
      'casa-padrao',
      'casa-ampla',
    ]) {
      expect(
        screen.getByTestId(`double-garage-preset-${preset}`),
      ).toHaveAttribute('aria-pressed', 'false')
    }
  })

  it('shows no-fit for long pickups in a condo bay', async () => {
    const user = userEvent.setup()
    render(<DoubleGarageCard car1={hilux} car2={shark} />)

    await user.click(
      screen.getByTestId('double-garage-preset-condominio-estreita'),
    )

    expect(screen.getByTestId('double-garage-status')).toHaveTextContent(
      DOUBLE_GARAGE_STATUS_LABELS['no-fit'],
    )
    expect(screen.getByTestId('double-garage-verdict').textContent).toMatch(
      /Não cabem juntos/,
    )
  })
})
