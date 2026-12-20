import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import App from './App'
import { comparisonPresets } from './data/presets'

describe('App', () => {
  it('renderiza o shell com a marca e o canvas de comparação', () => {
    render(<App />)

    expect(
      screen.getByText('Tamanho do Carro', { selector: 'p' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'Comparação visual' }),
    ).toBeInTheDocument()
    expect(screen.getByTestId('comparison-canvas')).toBeInTheDocument()
    expect(
      screen.getByText(/Carro 1 · BYD Dolphin Mini/),
    ).toBeInTheDocument()
    expect(screen.getByText(/Carro 2 · Renault Kwid/)).toBeInTheDocument()
  })

  it('troca o preset ativo pelos chips curados', async () => {
    const user = userEvent.setup()
    render(<App />)

    const second = comparisonPresets[1]
    await user.click(screen.getByRole('button', { name: second.title }))

    expect(
      screen.getByText(new RegExp(`Carro 1 · GWM Haval H6`)),
    ).toBeInTheDocument()
    expect(
      screen.getByText(new RegExp(`Carro 2 · Toyota Corolla Cross`)),
    ).toBeInTheDocument()
    expect(screen.getByText(second.description)).toBeInTheDocument()
  })

  it('inverte os carros com o botão Inverter', async () => {
    const user = userEvent.setup()
    render(<App />)

    await user.click(
      screen.getByRole('button', { name: 'Inverter carros da comparação' }),
    )

    expect(screen.getByText(/Carro 1 · Renault Kwid/)).toBeInTheDocument()
    expect(screen.getByText(/Carro 2 · BYD Dolphin Mini/)).toBeInTheDocument()
  })

  it('expõe os controles de vista e modo no canvas', async () => {
    const user = userEvent.setup()
    render(<App />)

    const canvas = screen.getByTestId('comparison-canvas')
    await user.click(within(canvas).getByRole('button', { name: 'Frontal' }))
    expect(screen.getByTestId('comparison-stage')).toHaveAttribute(
      'data-view',
      'front',
    )

    await user.click(
      within(canvas).getByRole('button', { name: 'Lado a lado' }),
    )
    expect(screen.getByTestId('comparison-stage')).toHaveAttribute(
      'data-mode',
      'side-by-side',
    )
  })
})
