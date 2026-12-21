import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { getCarById } from '../data/cars'
import {
  VERDICT_LABELS,
  carSpecFromModel,
  compareClearance,
  obstacleFromPreset,
} from '../lib/clearance'
import {
  GARAGE_VALETA_VERDICT_LABELS,
  compareGarageValeta,
  garageRampFromPreset,
  streetValetaFromPreset,
} from '../lib/garageRampValeta'
import { ClearanceSimulatorCard } from './ClearanceSimulatorCard'

const dolphinMini = getCarById('byd-dolphin-mini')!
const kwid = getCarById('renault-kwid')!
const hilux = getCarById('toyota-hilux')!
const corolla = getCarById('toyota-corolla')!

describe('ClearanceSimulatorCard', () => {
  it('renders heading, presets, diagram, and both comparison sides', () => {
    render(<ClearanceSimulatorCard car1={dolphinMini} car2={kwid} />)

    expect(
      screen.getByRole('heading', { name: /Passa na lombada \/ rampa\?/i }),
    ).toBeInTheDocument()
    expect(screen.getByTestId('clearance-simulator-card')).toBeInTheDocument()
    expect(screen.getByTestId('clearance-mode-tabs')).toBeInTheDocument()
    expect(screen.getByTestId('clearance-mode-lombada')).toHaveAttribute(
      'aria-selected',
      'true',
    )
    expect(screen.getByTestId('clearance-diagram')).toBeInTheDocument()
    expect(screen.getByTestId('clearance-diagram-car-a')).toBeInTheDocument()
    expect(screen.getByTestId('clearance-diagram-car-b')).toBeInTheDocument()

    expect(screen.getByTestId('clearance-preset-lombada-contran')).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(screen.getByTestId('clearance-preset-lombada-alta')).toBeInTheDocument()
    expect(screen.getByTestId('clearance-preset-rampa-suave')).toBeInTheDocument()
    expect(screen.getByTestId('clearance-preset-rampa-ingreme')).toBeInTheDocument()
    expect(screen.getByTestId('clearance-preset-valeta')).toBeInTheDocument()

    const sideA = screen.getByTestId('clearance-side-a')
    const sideB = screen.getByTestId('clearance-side-b')
    expect(within(sideA).getByText(/Dolphin Mini/i)).toBeInTheDocument()
    expect(within(sideB).getByText(/Kwid/i)).toBeInTheDocument()

    const comparison = compareClearance(
      carSpecFromModel(dolphinMini),
      carSpecFromModel(kwid),
      obstacleFromPreset('lombada-contran'),
      'empty',
    )
    expect(screen.getByTestId('clearance-verdict-a')).toHaveTextContent(
      VERDICT_LABELS[comparison.a.verdict],
    )
    expect(screen.getByTestId('clearance-verdict-b')).toHaveTextContent(
      VERDICT_LABELS[comparison.b.verdict],
    )
    expect(screen.getByTestId('clearance-effective-a')).toHaveTextContent(/mm/)
    expect(screen.getByTestId('clearance-breakover-a')).toHaveTextContent(/°/)
    expect(screen.getByTestId('clearance-margin-a')).toHaveTextContent(/mm/)
  })

  it('defaults to Só motorista and toggles to Carro cheio', async () => {
    const user = userEvent.setup()
    render(<ClearanceSimulatorCard car1={dolphinMini} car2={hilux} />)

    expect(screen.getByTestId('clearance-load-empty')).toHaveAttribute(
      'aria-pressed',
      'true',
    )

    const emptyMargin = screen.getByTestId('clearance-margin-a').textContent
    await user.click(screen.getByTestId('clearance-load-loaded'))
    expect(screen.getByTestId('clearance-load-loaded')).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(screen.getByTestId('clearance-margin-a').textContent).not.toBe(
      emptyMargin,
    )

    const loaded = compareClearance(
      carSpecFromModel(dolphinMini),
      carSpecFromModel(hilux),
      obstacleFromPreset('lombada-contran'),
      'loaded',
    )
    expect(screen.getByTestId('clearance-effective-a')).toHaveTextContent(
      String(Math.round(loaded.a.effectiveClearanceMm)),
    )
  })

  it('switches presets and updates verdicts for a tall lombada', async () => {
    const user = userEvent.setup()
    render(<ClearanceSimulatorCard car1={corolla} car2={hilux} />)

    await user.click(screen.getByTestId('clearance-preset-lombada-alta'))
    expect(screen.getByTestId('clearance-preset-lombada-alta')).toHaveAttribute(
      'aria-pressed',
      'true',
    )

    const comparison = compareClearance(
      carSpecFromModel(corolla),
      carSpecFromModel(hilux),
      obstacleFromPreset('lombada-alta'),
      'empty',
    )
    expect(screen.getByTestId('clearance-verdict-a')).toHaveTextContent(
      VERDICT_LABELS[comparison.a.verdict],
    )
    expect(screen.getByTestId('clearance-verdict-b')).toHaveTextContent(
      VERDICT_LABELS[comparison.b.verdict],
    )
  })

  it('opens custom controls and adjusts height slider', async () => {
    const user = userEvent.setup()
    render(<ClearanceSimulatorCard car1={dolphinMini} car2={kwid} />)

    await user.click(screen.getByTestId('clearance-preset-custom'))
    expect(screen.getByTestId('clearance-custom-controls')).toBeInTheDocument()
    expect(screen.getByTestId('clearance-custom-height')).toBeInTheDocument()

    const heightInput = within(
      screen.getByTestId('clearance-custom-height'),
    ).getByRole('slider')
    expect(heightInput).toHaveAttribute('min', '4')
    expect(heightInput).toHaveAttribute('max', '18')

    await user.click(screen.getByTestId('clearance-custom-kind-ramp'))
    expect(screen.queryByTestId('clearance-custom-height')).not.toBeInTheDocument()
    expect(screen.getByTestId('clearance-custom-grade')).toBeInTheDocument()

    const gradeInput = within(
      screen.getByTestId('clearance-custom-grade'),
    ).getByRole('slider')
    expect(gradeInput).toHaveAttribute('min', '5')
    expect(gradeInput).toHaveAttribute('max', '28')
  })

  it('shows a practical tip when one car is clearly safer', () => {
    render(<ClearanceSimulatorCard car1={corolla} car2={hilux} />)

    const comparison = compareClearance(
      carSpecFromModel(corolla),
      carSpecFromModel(hilux),
      obstacleFromPreset('lombada-contran'),
      'empty',
    )
    if (comparison.practicalTip) {
      expect(screen.getByTestId('clearance-practical-tip')).toHaveTextContent(
        comparison.practicalTip,
      )
    } else {
      expect(
        screen.queryByTestId('clearance-practical-tip'),
      ).not.toBeInTheDocument()
    }
  })

  it('switches to Rampa & Valeta mode with garage-ramp presets and true-scale diagram', async () => {
    const user = userEvent.setup()
    render(<ClearanceSimulatorCard car1={corolla} car2={hilux} />)

    await user.click(screen.getByTestId('clearance-mode-rampa-valeta'))
    expect(screen.getByTestId('clearance-mode-rampa-valeta')).toHaveAttribute(
      'aria-selected',
      'true',
    )
    expect(
      screen.getByTestId('clearance-panel-rampa-valeta'),
    ).toBeInTheDocument()
    expect(screen.queryByTestId('clearance-panel-lombada')).not.toBeInTheDocument()
    expect(screen.getByTestId('garage-valeta-diagram')).toBeInTheDocument()
    expect(screen.getByTestId('garage-diagram-car-a')).toBeInTheDocument()
    expect(screen.getByTestId('garage-diagram-car-b')).toBeInTheDocument()

    expect(screen.getByTestId('garage-kind-garage-ramp')).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(
      screen.getByTestId('garage-preset-condominio-novo-18'),
    ).toHaveAttribute('aria-pressed', 'true')
    expect(
      screen.getByTestId('garage-preset-predio-padrao-22'),
    ).toBeInTheDocument()
    expect(
      screen.getByTestId('garage-preset-subsolo-antigo-28'),
    ).toBeInTheDocument()
    expect(
      screen.getByTestId('garage-preset-rampa-critica-32'),
    ).toBeInTheDocument()

    const gradeInput = within(
      screen.getByTestId('garage-grade-slider'),
    ).getByRole('slider')
    expect(gradeInput).toHaveAttribute('min', '10')
    expect(gradeInput).toHaveAttribute('max', '35')

    const comparison = compareGarageValeta(
      carSpecFromModel(corolla),
      carSpecFromModel(hilux),
      garageRampFromPreset('condominio-novo-18'),
      'empty',
    )
    expect(screen.getByTestId('garage-verdict-a')).toHaveTextContent(
      GARAGE_VALETA_VERDICT_LABELS[comparison.a.verdict],
    )
    expect(screen.getByTestId('garage-verdict-b')).toHaveTextContent(
      GARAGE_VALETA_VERDICT_LABELS[comparison.b.verdict],
    )
    expect(screen.getByTestId('garage-approach-a')).toHaveTextContent(/°/)
    expect(screen.getByTestId('garage-breakover-a')).toHaveTextContent(/°/)
    expect(screen.getByTestId('garage-departure-a')).toHaveTextContent(/°/)
    expect(screen.getByTestId('garage-scrape-a')).toBeInTheDocument()
  })

  it('switches garage presets and updates critical margin', async () => {
    const user = userEvent.setup()
    render(<ClearanceSimulatorCard car1={corolla} car2={hilux} />)

    await user.click(screen.getByTestId('clearance-mode-rampa-valeta'))
    const softMargin = screen.getByTestId('garage-margin-a').textContent

    await user.click(screen.getByTestId('garage-preset-rampa-critica-32'))
    expect(
      screen.getByTestId('garage-preset-rampa-critica-32'),
    ).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByTestId('garage-margin-a').textContent).not.toBe(
      softMargin,
    )

    const comparison = compareGarageValeta(
      carSpecFromModel(corolla),
      carSpecFromModel(hilux),
      garageRampFromPreset('rampa-critica-32'),
      'empty',
    )
    expect(screen.getByTestId('garage-verdict-a')).toHaveTextContent(
      GARAGE_VALETA_VERDICT_LABELS[comparison.a.verdict],
    )
  })

  it('shows street-valeta presets with Passa reto / diagonal / alto risco verdicts', async () => {
    const user = userEvent.setup()
    render(<ClearanceSimulatorCard car1={corolla} car2={hilux} />)

    await user.click(screen.getByTestId('clearance-mode-rampa-valeta'))
    await user.click(screen.getByTestId('garage-kind-street-valeta'))
    expect(screen.getByTestId('garage-kind-street-valeta')).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(screen.getByTestId('valeta-preset-valeta-leve-8')).toBeInTheDocument()
    expect(
      screen.getByTestId('valeta-preset-valeta-padrao-sp-12'),
    ).toHaveAttribute('aria-pressed', 'true')
    expect(
      screen.getByTestId('valeta-preset-valeta-funda-16'),
    ).toBeInTheDocument()

    await user.click(screen.getByTestId('valeta-preset-valeta-funda-16'))
    const comparison = compareGarageValeta(
      carSpecFromModel(corolla),
      carSpecFromModel(hilux),
      streetValetaFromPreset('valeta-funda-16'),
      'empty',
    )
    expect(screen.getByTestId('garage-verdict-a')).toHaveTextContent(
      GARAGE_VALETA_VERDICT_LABELS[comparison.a.verdict],
    )
    expect(screen.getByTestId('garage-verdict-b')).toHaveTextContent(
      GARAGE_VALETA_VERDICT_LABELS[comparison.b.verdict],
    )
  })
})
