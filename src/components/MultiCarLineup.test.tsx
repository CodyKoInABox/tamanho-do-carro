import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import App from '../App'
import { getCarById } from '../data/cars'
import { lineupPresets } from '../data/presets'
import { getCarGraphicSizePx } from '../lib/carGraphic'
import { lineupPixelsPerMm } from '../lib/lineupScale'
import { MultiCarLineup } from './MultiCarLineup'

const dolphinMini = getCarById('byd-dolphin-mini')!
const yuanPro = getCarById('byd-yuan-pro')!
const haval = getCarById('gwm-haval-h6')!
const jetour = getCarById('jetour-t2')!

describe('MultiCarLineup', () => {
  it('preloads four Brazilian cars on a shared true-to-scale stage', () => {
    render(<MultiCarLineup />)

    expect(screen.getByTestId('multi-car-lineup')).toBeInTheDocument()
    expect(screen.getByTestId('lineup-stage')).toHaveAttribute(
      'data-car-count',
      '4',
    )
    expect(
      within(screen.getByTestId('lineup-slot-0')).getByText(/BYD Dolphin Mini/),
    ).toBeInTheDocument()
    expect(
      within(screen.getByTestId('lineup-slot-1')).getByText(/BYD Yuan Pro/),
    ).toBeInTheDocument()
    expect(
      within(screen.getByTestId('lineup-slot-2')).getByText(/GWM Haval H6/),
    ).toBeInTheDocument()
    expect(
      within(screen.getByTestId('lineup-slot-3')).getByText(/Jetour T2/),
    ).toBeInTheDocument()

    const expectedScale = lineupPixelsPerMm(
      [dolphinMini, yuanPro, haval, jetour],
      'side',
      720,
      40,
    )
    const stage = screen.getByTestId('lineup-stage')
    expect(stage).toHaveAttribute('data-scale', expectedScale.toFixed(6))

    for (let i = 0; i < 4; i += 1) {
      expect(screen.getByTestId(`lineup-graphic-${i}`)).toHaveAttribute(
        'data-scale',
        expectedScale.toFixed(6),
      )
    }

    const size = getCarGraphicSizePx(dolphinMini, 'side', expectedScale)
    expect(size.widthPx).toBeCloseTo(
      dolphinMini.dimensions.lengthMm * expectedScale,
      5,
    )
  })

  it('enforces min 2 / max 4 cars when removing and adding', async () => {
    const user = userEvent.setup()
    render(<MultiCarLineup />)

    await user.click(screen.getByTestId('lineup-remove-3'))
    expect(screen.getByTestId('lineup-stage')).toHaveAttribute(
      'data-car-count',
      '3',
    )
    expect(screen.getByTestId('lineup-add-car')).toBeInTheDocument()

    await user.click(screen.getByTestId('lineup-remove-2'))
    expect(screen.getByTestId('lineup-stage')).toHaveAttribute(
      'data-car-count',
      '2',
    )
    expect(screen.getByTestId('lineup-remove-0')).toBeDisabled()
    expect(screen.getByTestId('lineup-remove-1')).toBeDisabled()

    await user.click(screen.getByTestId('lineup-add-car'))
    expect(screen.getByTestId('car-picker-modal')).toBeInTheDocument()
    await user.type(screen.getByTestId('car-picker-search'), 'hilux')
    await user.click(screen.getByTestId('car-option-toyota-hilux'))
    expect(screen.getByTestId('lineup-stage')).toHaveAttribute(
      'data-car-count',
      '3',
    )

    await user.click(screen.getByTestId('lineup-add-car'))
    await user.type(screen.getByTestId('car-picker-search'), 'kwid')
    await user.click(screen.getByTestId('car-option-renault-kwid'))
    expect(screen.getByTestId('lineup-stage')).toHaveAttribute(
      'data-car-count',
      '4',
    )
    expect(screen.queryByTestId('lineup-add-car')).not.toBeInTheDocument()
    expect(screen.getByTestId('lineup-full-hint')).toBeInTheDocument()
  })

  it('switches views and layouts', async () => {
    const user = userEvent.setup()
    render(<MultiCarLineup />)

    const stage = screen.getByTestId('lineup-stage')
    expect(stage).toHaveAttribute('data-view', 'side')
    expect(stage).toHaveAttribute('data-layout', 'side-by-side')
    expect(screen.getByTestId('lineup-side-by-side')).toBeInTheDocument()

    const viewGroup = screen.getByRole('group', { name: 'Vista' })
    await user.click(within(viewGroup).getByRole('button', { name: 'Frontal' }))
    expect(stage).toHaveAttribute('data-view', 'front')

    await user.click(
      within(viewGroup).getByRole('button', { name: 'Traseira' }),
    )
    expect(stage).toHaveAttribute('data-view', 'rear')

    await user.click(
      screen.getByRole('button', {
        name: 'Empilhado alinhado pela traseira',
      }),
    )
    expect(stage).toHaveAttribute('data-layout', 'stacked-rear')
    expect(screen.getByTestId('lineup-stacked')).toBeInTheDocument()
    expect(screen.getByTestId('lineup-graphic-0')).toHaveAttribute(
      'data-rear-aligned',
      'true',
    )

    await user.click(screen.getByRole('button', { name: 'Lado a lado' }))
    expect(stage).toHaveAttribute('data-layout', 'side-by-side')
    expect(screen.getByTestId('lineup-side-by-side')).toBeInTheDocument()
  })

  it('loads a lineup preset and highlights extremes in the specs table', async () => {
    const user = userEvent.setup()
    render(<MultiCarLineup />)

    const preset = lineupPresets.find((p) => p.id === 'linha-byd')!
    await user.click(screen.getByTestId('lineup-preset-linha-byd'))

    expect(screen.getByTestId('lineup-preset-linha-byd')).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(screen.getByTestId('lineup-stage')).toHaveAttribute(
      'data-car-count',
      String(preset.carIds.length),
    )
    expect(
      within(screen.getByTestId('lineup-slot-3')).getByText(/BYD Song Plus/),
    ).toBeInTheDocument()

    const lengthRow = screen.getByTestId('lineup-spec-row-length')
    const cells = within(lengthRow).getAllByTestId(/lineup-spec-length-/)
    const extremes = cells
      .map((cell) => cell.getAttribute('data-extreme'))
      .filter(Boolean)
    expect(extremes).toContain('max')
    expect(extremes).toContain('min')
  })

  it('reorders cars left and right', async () => {
    const user = userEvent.setup()
    render(<MultiCarLineup />)

    const firstBefore = screen.getByTestId('lineup-slot-0')
    expect(within(firstBefore).getByText(/BYD Dolphin Mini/)).toBeInTheDocument()

    await user.click(screen.getByTestId('lineup-move-right-0'))
    const firstAfter = screen.getByTestId('lineup-slot-0')
    expect(within(firstAfter).getByText(/BYD Yuan Pro/)).toBeInTheDocument()
  })
})

describe('App lineup tab', () => {
  beforeEach(() => {
    window.localStorage.clear()
    window.history.replaceState(null, '', '/')
    document.documentElement.classList.remove('dark')
  })

  afterEach(() => {
    window.history.replaceState(null, '', '/')
    window.localStorage.clear()
  })

  it('switches to the Linha (até 4) tab from the main navigation', async () => {
    const user = userEvent.setup()
    render(<App />)

    expect(screen.queryByTestId('multi-car-lineup')).not.toBeInTheDocument()
    await user.click(screen.getByTestId('tab-lineup'))
    expect(screen.getByTestId('tab-lineup')).toHaveAttribute(
      'aria-selected',
      'true',
    )
    expect(screen.getByTestId('multi-car-lineup')).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'Linha comparativa' }),
    ).toBeInTheDocument()
    expect(screen.queryByTestId('comparison-canvas')).not.toBeInTheDocument()
  })
})
