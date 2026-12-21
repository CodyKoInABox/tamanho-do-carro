import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import { comparisonPresets } from './data/presets'
import {
  COMPARISON_FAVORITES_STORAGE_KEY,
  COMPARISON_HISTORY_STORAGE_KEY,
} from './lib/comparisonHistory'
import {
  RECENT_COMPARISONS_STORAGE_KEY,
  SAVED_CARS_STORAGE_KEY,
} from './lib/garageStorage'
import { QUICK_GUIDE_SEEN_STORAGE_KEY } from './lib/quickGuide'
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
    expect(screen.getByTestId('reference-photo-strip')).toBeInTheDocument()
    expect(screen.getByTestId('specs-table')).toBeInTheDocument()
    expect(screen.getByTestId('trunk-and-agility-card')).toBeInTheDocument()
    expect(screen.getByTestId('similar-cars-section')).toBeInTheDocument()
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

  it('mostra o chip de boas-vindas só para visitantes novos e abre o guia', async () => {
    const user = userEvent.setup()
    render(<App />)

    expect(screen.getByTestId('quick-guide-welcome-chip')).toBeInTheDocument()
    expect(screen.getByTestId('quick-guide-button')).toBeInTheDocument()

    await user.click(screen.getByTestId('quick-guide-welcome-open'))
    expect(screen.getByTestId('quick-guide-modal')).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'Guia rápido' }),
    ).toBeInTheDocument()

    await user.click(screen.getByTestId('quick-guide-skip'))
    expect(window.localStorage.getItem(QUICK_GUIDE_SEEN_STORAGE_KEY)).toBe('1')
    expect(
      screen.queryByTestId('quick-guide-welcome-chip'),
    ).not.toBeInTheDocument()
  })

  it('não mostra o chip de boas-vindas quando o guia já foi visto', () => {
    window.localStorage.setItem(QUICK_GUIDE_SEEN_STORAGE_KEY, '1')
    render(<App />)

    expect(
      screen.queryByTestId('quick-guide-welcome-chip'),
    ).not.toBeInTheDocument()
    expect(screen.getByTestId('quick-guide-button')).toBeInTheDocument()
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

  it('salva um carro na Minha Garagem e carrega como Carro 1 / Carro 2', async () => {
    const user = userEvent.setup()
    render(<App />)

    expect(screen.getByTestId('minha-garagem')).toBeInTheDocument()
    expect(screen.getByTestId('minha-garagem-empty')).toBeInTheDocument()

    await user.click(screen.getByTestId('save-car-selector-carro-1'))
    expect(screen.getByTestId('save-car-selector-carro-1')).toHaveAttribute(
      'data-saved',
      'true',
    )
    expect(screen.getByTestId('minha-garagem-badge')).toHaveTextContent('1')
    expect(JSON.parse(window.localStorage.getItem(SAVED_CARS_STORAGE_KEY)!)).toEqual([
      'byd-dolphin-mini',
    ])

    await user.click(screen.getByTestId('minha-garagem-toggle'))
    await user.click(screen.getByTestId('garagem-use-car2-byd-dolphin-mini'))

    const canvas = screen.getByTestId('comparison-canvas')
    expect(
      within(canvas).getByText(/Carro 2 · BYD Dolphin Mini/),
    ).toBeInTheDocument()

    // Swap selection via garagem Carro 1 after saving another model.
    await user.click(
      screen.getByRole('button', { name: /Trocar Carro 1:/ }),
    )
    await user.type(screen.getByTestId('car-picker-search'), 'hilux')
    await user.click(screen.getByTestId('car-option-toyota-hilux'))
    await user.click(screen.getByTestId('save-car-selector-carro-1'))

    await user.click(screen.getByTestId('garagem-use-car1-toyota-hilux'))
    expect(
      within(screen.getByTestId('comparison-canvas')).getByText(
        /Carro 1 · Toyota Hilux/,
      ),
    ).toBeInTheDocument()
  })

  it('registra comparações recentes e restaura o par com um clique', async () => {
    const user = userEvent.setup()
    render(<App />)

    // Default pair is not recorded until the user changes the comparison.
    expect(
      window.localStorage.getItem(RECENT_COMPARISONS_STORAGE_KEY),
    ).toBeNull()

    const second = comparisonPresets[1]
    await user.click(screen.getByRole('button', { name: second.title }))

    const stored = JSON.parse(
      window.localStorage.getItem(RECENT_COMPARISONS_STORAGE_KEY)!,
    ) as Array<{ car1Id: string; car2Id: string }>
    expect(stored[0]).toEqual({
      car1Id: second.carIds[0],
      car2Id: second.carIds[1],
    })

    // Change again so the previous pair stays in history for restore.
    await user.click(
      screen.getByRole('button', { name: comparisonPresets[0].title }),
    )

    await user.click(screen.getByTestId('minha-garagem-toggle'))
    await user.click(
      screen.getByTestId(
        `garagem-recent-${second.carIds[0]}-${second.carIds[1]}`,
      ),
    )

    const canvas = screen.getByTestId('comparison-canvas')
    expect(
      within(canvas).getByText(/Carro 1 · GWM Haval H6/),
    ).toBeInTheDocument()
    expect(
      within(canvas).getByText(/Carro 2 · Toyota Corolla Cross/),
    ).toBeInTheDocument()
  })

  it('barra Recentes e Favoritos grava o par, favorita e restaura', async () => {
    const user = userEvent.setup()
    render(<App />)

    expect(screen.getByTestId('comparison-history-bar')).toBeInTheDocument()
    expect(
      window.localStorage.getItem(COMPARISON_HISTORY_STORAGE_KEY),
    ).toBeNull()

    const second = comparisonPresets[1]
    await user.click(screen.getByRole('button', { name: second.title }))

    const history = JSON.parse(
      window.localStorage.getItem(COMPARISON_HISTORY_STORAGE_KEY)!,
    ) as Array<{ carAId: string; carBId: string }>
    expect(history[0]).toMatchObject({
      carAId: second.carIds[0],
      carBId: second.carIds[1],
    })

    await user.click(screen.getByTestId('comparison-favorite-toggle'))
    expect(
      JSON.parse(window.localStorage.getItem(COMPARISON_FAVORITES_STORAGE_KEY)!),
    ).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          carAId: second.carIds[0],
          carBId: second.carIds[1],
        }),
      ]),
    )
    expect(screen.getByTestId('comparison-favorite-toggle')).toHaveAttribute(
      'data-favorited',
      'true',
    )

    await user.click(
      screen.getByRole('button', { name: comparisonPresets[0].title }),
    )
    await user.click(
      screen.getByTestId(
        `comparison-fav-${second.carIds[0]}-${second.carIds[1]}`,
      ),
    )

    const canvas = screen.getByTestId('comparison-canvas')
    expect(
      within(canvas).getByText(/Carro 1 · GWM Haval H6/),
    ).toBeInTheDocument()
    expect(
      within(canvas).getByText(/Carro 2 · Toyota Corolla Cross/),
    ).toBeInTheDocument()
  })
})
