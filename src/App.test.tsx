import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import { comparisonPresets } from './data/presets'
import { THEME_STORAGE_KEY } from './lib/theme'

beforeEach(() => {
  window.localStorage.clear()
  document.documentElement.classList.remove('dark')
  document.documentElement.style.colorScheme = ''
})

afterEach(() => {
  window.history.replaceState(null, '', '/')
  window.localStorage.clear()
  document.documentElement.classList.remove('dark')
  document.documentElement.style.colorScheme = ''
  vi.restoreAllMocks()
})

describe('App', () => {
  it('renderiza o shell com a marca, seletor e o canvas de comparação', () => {
    render(<App />)

    expect(
      screen.getByText('Tamanho do Carro', { selector: 'p' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Alternar tema claro/escuro' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'Comparação visual' }),
    ).toBeInTheDocument()
    expect(screen.getByTestId('car-selector-bar')).toBeInTheDocument()
    expect(screen.getByTestId('comparison-canvas')).toBeInTheDocument()
    expect(screen.getByTestId('specs-table')).toBeInTheDocument()
    expect(screen.getByTestId('garage-fit-checker')).toBeInTheDocument()
    const canvas = screen.getByTestId('comparison-canvas')
    expect(
      within(canvas).getByText(/Carro 1 · BYD Dolphin Mini/),
    ).toBeInTheDocument()
    expect(
      within(canvas).getByText(/Carro 2 · Renault Kwid/),
    ).toBeInTheDocument()
  })

  it('inicializa a partir da URL e sincroniza view/mode', async () => {
    window.history.replaceState(
      null,
      '',
      '/?c1=toyota-hilux&c2=byd-shark&view=front&mode=side-by-side',
    )
    const user = userEvent.setup()
    render(<App />)

    const canvas = screen.getByTestId('comparison-canvas')
    expect(
      within(canvas).getByText(/Carro 1 · Toyota Hilux/),
    ).toBeInTheDocument()
    expect(within(canvas).getByText(/Carro 2 · BYD Shark/)).toBeInTheDocument()
    expect(screen.getByTestId('comparison-stage')).toHaveAttribute(
      'data-view',
      'front',
    )
    expect(screen.getByTestId('comparison-stage')).toHaveAttribute(
      'data-mode',
      'side-by-side',
    )

    await user.click(within(canvas).getByRole('button', { name: 'Lateral' }))
    expect(window.location.search).toContain('view=side')
    expect(window.location.search).toContain('c1=toyota-hilux')
  })

  it('troca o preset ativo pelos chips curados', async () => {
    const user = userEvent.setup()
    render(<App />)

    const second = comparisonPresets[1]
    await user.click(screen.getByRole('button', { name: second.title }))

    const canvas = screen.getByTestId('comparison-canvas')
    expect(
      within(canvas).getByText(new RegExp(`Carro 1 · GWM Haval H6`)),
    ).toBeInTheDocument()
    expect(
      within(canvas).getByText(new RegExp(`Carro 2 · Toyota Corolla Cross`)),
    ).toBeInTheDocument()
    expect(screen.getByText(second.description)).toBeInTheDocument()
    expect(window.location.search).toContain('c1=gwm-haval-h6')
  })

  it('inverte os carros com o botão Inverter e atualiza a URL', async () => {
    const user = userEvent.setup()
    render(<App />)

    await user.click(
      screen.getByRole('button', { name: 'Inverter carros da comparação' }),
    )

    const canvas = screen.getByTestId('comparison-canvas')
    expect(
      within(canvas).getByText(/Carro 1 · Renault Kwid/),
    ).toBeInTheDocument()
    expect(
      within(canvas).getByText(/Carro 2 · BYD Dolphin Mini/),
    ).toBeInTheDocument()
    expect(window.location.search).toContain('c1=renault-kwid')
    expect(window.location.search).toContain('c2=byd-dolphin-mini')
  })

  it('copia o link compartilhável para a área de transferência', async () => {
    const user = userEvent.setup()
    const writeText = vi.fn().mockResolvedValue(undefined)
    vi.stubGlobal('navigator', {
      ...navigator,
      clipboard: { writeText },
    })

    render(<App />)
    await user.click(screen.getByTestId('copy-link-button'))

    expect(writeText).toHaveBeenCalled()
    const copied = String(writeText.mock.calls[0][0])
    expect(copied).toContain('c1=byd-dolphin-mini')
    expect(copied).toContain('c2=renault-kwid')
    expect(screen.getByText('Link copiado!')).toBeInTheDocument()
  })

  it('abre o seletor, filtra e atualiza a comparação', async () => {
    const user = userEvent.setup()
    render(<App />)

    await user.click(
      screen.getByRole('button', {
        name: 'Trocar Carro 1: BYD Dolphin Mini',
      }),
    )

    await user.type(screen.getByTestId('car-picker-search'), 'hilux')
    await user.click(screen.getByTestId('car-option-toyota-hilux'))

    const canvas = screen.getByTestId('comparison-canvas')
    expect(
      within(canvas).getByText(/Carro 1 · Toyota Hilux/),
    ).toBeInTheDocument()
    expect(
      within(canvas).getByText(/Carro 2 · Renault Kwid/),
    ).toBeInTheDocument()
    expect(window.location.search).toContain('c1=toyota-hilux')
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
    expect(window.location.search).toContain('view=front')
    expect(window.location.search).toContain('mode=side-by-side')
  })

  it('alterna para Explorar catálogo e usa um carro na comparação', async () => {
    const user = userEvent.setup()
    render(<App />)

    expect(screen.getByTestId('app-mode-tabs')).toBeInTheDocument()
    await user.click(screen.getByTestId('tab-explore'))

    expect(screen.getByTestId('catalog-explorer')).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'Explorar catálogo' }),
    ).toBeInTheDocument()
    expect(screen.queryByTestId('comparison-canvas')).not.toBeInTheDocument()

    await user.type(screen.getByTestId('catalog-search'), 'maverick')
    await user.click(screen.getByTestId('use-as-car1-ford-maverick-table'))

    expect(screen.getByTestId('comparison-canvas')).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'Comparação visual' }),
    ).toBeInTheDocument()
    const canvas = screen.getByTestId('comparison-canvas')
    expect(
      within(canvas).getByText(/Carro 1 · Ford Maverick/),
    ).toBeInTheDocument()
    expect(window.location.search).toContain('c1=ford-maverick')

    await user.click(screen.getByTestId('tab-explore'))
    await user.clear(screen.getByTestId('catalog-search'))
    await user.type(screen.getByTestId('catalog-search'), 'rampage')
    await user.click(screen.getByTestId('use-as-car2-ram-rampage-table'))

    expect(
      within(screen.getByTestId('comparison-canvas')).getByText(
        /Carro 2 · RAM Rampage/,
      ),
    ).toBeInTheDocument()
    expect(window.location.search).toContain('c2=ram-rampage')
  })

  it('alterna o tema claro/escuro e persiste em localStorage', async () => {
    const user = userEvent.setup()
    render(<App />)

    const toggle = screen.getByRole('button', {
      name: 'Alternar tema claro/escuro',
    })
    expect(toggle).toHaveAttribute('aria-pressed', 'false')
    expect(document.documentElement.classList.contains('dark')).toBe(false)

    await user.click(toggle)

    expect(toggle).toHaveAttribute('aria-pressed', 'true')
    expect(document.documentElement.classList.contains('dark')).toBe(true)
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark')

    await user.click(toggle)

    expect(toggle).toHaveAttribute('aria-pressed', 'false')
    expect(document.documentElement.classList.contains('dark')).toBe(false)
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('light')
  })
})
