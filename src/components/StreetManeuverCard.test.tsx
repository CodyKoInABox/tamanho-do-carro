import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { getCarById } from '../data/cars'
import {
  FOLDED_MIRROR_ALLOWANCE_MM,
  GATE_PASS_LABELS,
  carSpecFromModel,
  evaluateGatePass,
  evaluateTurningCircle,
} from '../lib/streetManeuver'
import { StreetManeuverCard } from './StreetManeuverCard'

const dolphinMini = getCarById('byd-dolphin-mini')!
const kwid = getCarById('renault-kwid')!
const hilux = getCarById('toyota-hilux')!

describe('StreetManeuverCard', () => {
  it('renders heading, gate presets, diagram, and turning comparison', () => {
    render(<StreetManeuverCard car1={dolphinMini} car2={kwid} />)

    expect(
      screen.getByRole('heading', { name: 'Portão estreito & retorno' }),
    ).toBeInTheDocument()
    expect(screen.getByTestId('street-maneuver-card')).toBeInTheDocument()
    expect(screen.getByTestId('gate-front-diagram')).toBeInTheDocument()
    expect(screen.getByTestId('gate-preset-corredor-padrao')).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(screen.getByTestId('gate-pass-card-a')).toBeInTheDocument()
    expect(screen.getByTestId('gate-pass-card-b')).toBeInTheDocument()
    expect(screen.getByTestId('turning-card-a')).toBeInTheDocument()
    expect(screen.getByTestId('turning-card-b')).toBeInTheDocument()
    expect(screen.getByTestId('turning-bar-a')).toBeInTheDocument()
    expect(screen.getByTestId('turning-bar-b')).toBeInTheDocument()
  })

  it('applies Brazilian gate presets and updates clearance', async () => {
    const user = userEvent.setup()
    render(<StreetManeuverCard car1={dolphinMini} car2={hilux} />)

    await user.click(screen.getByTestId('gate-preset-portao-antigo'))

    expect(screen.getByTestId('gate-width-value')).toHaveTextContent('2,10 m')
    expect(screen.getByTestId('gate-preset-portao-antigo')).toHaveAttribute(
      'aria-pressed',
      'true',
    )

    const expectedHilux = evaluateGatePass(
      carSpecFromModel(hilux),
      2100,
      false,
    )
    expect(screen.getByTestId('gate-verdict-b')).toHaveTextContent(
      GATE_PASS_LABELS[expectedHilux.verdict],
    )
  })

  it('toggles Espelhos rebatidos and narrows effective width', async () => {
    const user = userEvent.setup()
    render(<StreetManeuverCard car1={dolphinMini} car2={kwid} />)

    const openWidth = screen.getByTestId('gate-width-a').textContent
    expect(openWidth).toMatch(/exata/)

    await user.click(screen.getByTestId('mirrors-folded-checkbox'))

    const folded = evaluateGatePass(carSpecFromModel(dolphinMini), 2300, true)
    expect(folded.effectiveWidthMm).toBe(
      dolphinMini.dimensions.widthMm + FOLDED_MIRROR_ALLOWANCE_MM,
    )
    expect(screen.getByTestId('gate-width-a')).toHaveTextContent(/estimada/)
    expect(screen.getByTestId('gate-width-a').textContent).not.toEqual(
      openWidth,
    )
  })

  it('moves the gate slider and marks preset as custom when unmatched', () => {
    render(<StreetManeuverCard car1={dolphinMini} car2={kwid} />)

    const slider = screen.getByTestId('gate-width-slider')
    fireEvent.change(slider, { target: { value: '2450' } })

    expect(screen.getByTestId('gate-width-value')).toHaveTextContent('2,45 m')
    for (const preset of [
      'portao-antigo',
      'corredor-padrao',
      'cancela-shopping',
      'portao-largo',
    ]) {
      expect(screen.getByTestId(`gate-preset-${preset}`)).toHaveAttribute(
        'aria-pressed',
        'false',
      )
    }
  })

  it('shows estimated turning diameters and lane verdicts for both cars', () => {
    render(<StreetManeuverCard car1={dolphinMini} car2={hilux} />)

    const turnA = evaluateTurningCircle(carSpecFromModel(dolphinMini))
    const turnB = evaluateTurningCircle(carSpecFromModel(hilux))

    expect(screen.getByTestId('turning-diameter-a')).toHaveTextContent(
      turnA.diameterM.toLocaleString('pt-BR', {
        minimumFractionDigits: 1,
        maximumFractionDigits: 1,
      }),
    )
    expect(screen.getByTestId('turning-diameter-a')).toHaveTextContent(
      'estimado',
    )
    expect(screen.getByTestId('turning-diameter-b')).toHaveTextContent(
      'estimado',
    )
    expect(screen.getByTestId('turning-agility-a')).toHaveTextContent(
      /Excelente|Boa|Média|Ampla/,
    )
    expect(turnB.diameterM).toBeGreaterThan(turnA.diameterM)

    expect(screen.getByTestId('lane-275-verdict-a')).toBeInTheDocument()
    expect(screen.getByTestId('lane-300-verdict-b')).toBeInTheDocument()
    expect(screen.getByTestId('turning-estimate-disclaimer')).toBeInTheDocument()
  })

  it('draws clearance callouts on the front-view diagram', () => {
    render(<StreetManeuverCard car1={dolphinMini} car2={kwid} />)

    expect(screen.getByTestId('gate-pillar-left')).toBeInTheDocument()
    expect(screen.getByTestId('gate-pillar-right')).toBeInTheDocument()

    const diagramA = screen.getByTestId('gate-diagram-car-a')
    expect(
      within(diagramA).getByTestId('gate-diagram-clearance-a-left'),
    ).toBeInTheDocument()
    expect(
      within(diagramA).getByTestId('gate-diagram-clearance-a-right'),
    ).toBeInTheDocument()
  })
})
