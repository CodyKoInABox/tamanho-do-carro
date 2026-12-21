import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { cars } from '../data/cars'
import { createCustomCar, mergeCatalog } from '../lib/customCars'
import { formatProportionalDims } from '../lib/format'
import {
  CommandPalette,
  type CommandPaletteProps,
} from './CommandPalette'

function renderPalette(overrides: Partial<CommandPaletteProps> = {}) {
  const props: CommandPaletteProps = {
    open: true,
    onClose: vi.fn(),
    catalog: cars,
    onSelectCarA: vi.fn(),
    onSelectCarB: vi.fn(),
    onAddToLineup: vi.fn(),
    onNavigate: vi.fn(),
    onSwap: vi.fn(),
    onRandom: vi.fn(),
    onToggleTheme: vi.fn(),
    theme: 'light',
    ...overrides,
  }
  const result = render(<CommandPalette {...props} />)
  return { ...result, props }
}

describe('formatProportionalDims', () => {
  it('formats length × width in meters (pt-BR)', () => {
    expect(
      formatProportionalDims({ lengthMm: 4075, widthMm: 1775 }),
    ).toBe('4,08 m × 1,78 m')
  })
})

describe('CommandPalette', () => {
  it('renders dialog ARIA roles and empty-query quick actions', () => {
    renderPalette()

    const dialog = screen.getByTestId('command-palette')
    expect(dialog).toHaveAttribute('aria-modal', 'true')
    expect(
      screen.getByRole('heading', { name: 'Paleta de comandos' }),
    ).toBeInTheDocument()

    const input = screen.getByTestId('command-palette-input')
    expect(input).toHaveAttribute('role', 'combobox')
    expect(input).toHaveAttribute('aria-expanded', 'true')
    expect(input).toHaveAttribute('aria-autocomplete', 'list')

    expect(screen.getByTestId('command-palette-list')).toHaveAttribute(
      'role',
      'listbox',
    )

    expect(
      screen.getByTestId('command-palette-item-nav-comparar'),
    ).toHaveTextContent('Comparar')
    expect(
      screen.getByTestId('command-palette-item-nav-linha'),
    ).toHaveTextContent('Linha (até 4)')
    expect(
      screen.getByTestId('command-palette-item-nav-garagem'),
    ).toHaveTextContent('Garagem')
    expect(
      screen.getByTestId('command-palette-item-nav-catalogo'),
    ).toHaveTextContent('Catálogo')
    expect(
      screen.getByTestId('command-palette-item-nav-rankings'),
    ).toHaveTextContent('Rankings')
    expect(
      screen.getByTestId('command-palette-item-action-swap'),
    ).toHaveTextContent('Inverter A ↔ B')
    expect(
      screen.getByTestId('command-palette-item-action-random'),
    ).toHaveTextContent('Carro aleatório')
    expect(
      screen.getByTestId('command-palette-item-action-theme'),
    ).toHaveTextContent('Alternar tema claro/escuro')
  })

  it('finds cars with smart search aliases and shows proportional dims', async () => {
    const user = userEvent.setup()
    renderPalette()

    await user.type(screen.getByTestId('command-palette-input'), 'vw suv')

    const tCross = screen.getByTestId('command-palette-car-vw-t-cross')
    expect(tCross).toBeInTheDocument()
    expect(within(tCross).getByText(/Volkswagen T-Cross/i)).toBeInTheDocument()
    expect(
      within(tCross).getByText(
        formatProportionalDims(
          cars.find((car) => car.id === 'vw-t-cross')!.dimensions,
        ),
      ),
    ).toBeInTheDocument()

    // Quick nav should not dominate car search unless the query matches tabs.
    expect(
      screen.queryByTestId('command-palette-item-nav-comparar'),
    ).not.toBeInTheDocument()
  })

  it('matches misspellings, nicknames, and brand aliases', async () => {
    const user = userEvent.setup()
    const { rerender, props } = renderPalette()

    await user.type(screen.getByTestId('command-palette-input'), 'tcross')
    expect(
      screen.getByTestId('command-palette-car-vw-t-cross'),
    ).toBeInTheDocument()

    rerender(<CommandPalette {...props} open />)
    await user.clear(screen.getByTestId('command-palette-input'))
    await user.type(screen.getByTestId('command-palette-input'), 'corola')
    expect(
      screen.getByTestId('command-palette-car-toyota-corolla'),
    ).toBeInTheDocument()

    await user.clear(screen.getByTestId('command-palette-input'))
    await user.type(screen.getByTestId('command-palette-input'), 'fusca')
    expect(
      screen.getByTestId('command-palette-car-vw-fusca'),
    ).toBeInTheDocument()

    await user.clear(screen.getByTestId('command-palette-input'))
    await user.type(screen.getByTestId('command-palette-input'), 'byd')
    expect(
      screen.getByTestId('command-palette-car-byd-dolphin-mini'),
    ).toBeInTheDocument()
  })

  it('includes custom cars in smart search results', async () => {
    const user = userEvent.setup()
    const custom = createCustomCar({
      brand: 'Oficina',
      model: 'Protótipo X',
      bodyType: 'hatch',
      powertrain: 'flex',
      lengthMm: 3900,
      widthMm: 1700,
      heightMm: 1500,
      id: 'custom-oficina-prototipo-x-abc123',
    })

    renderPalette({ catalog: mergeCatalog([custom], cars) })
    await user.type(screen.getByTestId('command-palette-input'), 'prototipo')

    expect(
      screen.getByTestId(`command-palette-car-${custom.id}`),
    ).toBeInTheDocument()
  })

  it('limits visible car matches to 8 by default', async () => {
    const user = userEvent.setup()
    renderPalette()

    await user.type(screen.getByTestId('command-palette-input'), 'a')

    const carRows = screen
      .getAllByRole('option')
      .filter((el) =>
        (el.getAttribute('data-testid') ?? '').startsWith(
          'command-palette-car-',
        ),
      )
    expect(carRows.length).toBeGreaterThan(0)
    expect(carRows.length).toBeLessThanOrEqual(8)
  })

  it('Enter on a car sets Carro A; Carro B and + Linha buttons work', async () => {
    const user = userEvent.setup()
    const onSelectCarA = vi.fn()
    const onSelectCarB = vi.fn()
    const onAddToLineup = vi.fn()
    const onClose = vi.fn()

    renderPalette({
      onSelectCarA,
      onSelectCarB,
      onAddToLineup,
      onClose,
    })

    await user.type(screen.getByTestId('command-palette-input'), 'hilux')
    const hiluxOption = screen.getByTestId('command-palette-car-toyota-hilux')
    expect(hiluxOption).toHaveAttribute('aria-selected', 'true')

    await user.keyboard('{Enter}')
    expect(onSelectCarA).toHaveBeenCalledWith('toyota-hilux')
    expect(onClose).toHaveBeenCalled()

    onClose.mockClear()
    onSelectCarA.mockClear()

    // Re-open state: component stays mounted with open=true; type again.
    await user.clear(screen.getByTestId('command-palette-input'))
    await user.type(screen.getByTestId('command-palette-input'), 'hilux')
    await user.click(screen.getByTestId('command-palette-car-b-toyota-hilux'))
    expect(onSelectCarB).toHaveBeenCalledWith('toyota-hilux')
    expect(onClose).toHaveBeenCalled()

    onClose.mockClear()
    await user.clear(screen.getByTestId('command-palette-input'))
    await user.type(screen.getByTestId('command-palette-input'), 'hilux')
    await user.click(screen.getByTestId('command-palette-lineup-toyota-hilux'))
    expect(onAddToLineup).toHaveBeenCalledWith('toyota-hilux')
    expect(onClose).toHaveBeenCalled()
  })

  it('navigates with ArrowUp/ArrowDown and runs the active quick action', async () => {
    const user = userEvent.setup()
    const onNavigate = vi.fn()
    const onSwap = vi.fn()
    const onClose = vi.fn()

    renderPalette({ onNavigate, onSwap, onClose })

    const input = screen.getByTestId('command-palette-input')
    expect(
      screen.getByTestId('command-palette-item-nav-comparar'),
    ).toHaveAttribute('aria-selected', 'true')

    await user.type(input, '{ArrowDown}')
    expect(
      screen.getByTestId('command-palette-item-nav-linha'),
    ).toHaveAttribute('aria-selected', 'true')

    await user.type(input, '{Enter}')
    expect(onNavigate).toHaveBeenCalledWith('linha')
    expect(onClose).toHaveBeenCalled()

    onClose.mockClear()
    // Jump to swap action via query match.
    await user.clear(input)
    await user.type(input, 'inverter')
    expect(
      screen.getByTestId('command-palette-item-action-swap'),
    ).toBeInTheDocument()
    await user.keyboard('{Enter}')
    expect(onSwap).toHaveBeenCalled()
    expect(onClose).toHaveBeenCalled()
  })

  it('shows matching tab nav when query matches tab names', async () => {
    const user = userEvent.setup()
    const onNavigate = vi.fn()
    const onClose = vi.fn()
    renderPalette({ onNavigate, onClose })

    await user.type(screen.getByTestId('command-palette-input'), 'rankings')
    expect(
      screen.getByTestId('command-palette-item-nav-rankings'),
    ).toBeInTheDocument()
    await user.keyboard('{Enter}')
    expect(onNavigate).toHaveBeenCalledWith('rankings')
    expect(onClose).toHaveBeenCalled()
  })

  it('runs random and theme quick actions', async () => {
    const user = userEvent.setup()
    const onRandom = vi.fn()
    const onToggleTheme = vi.fn()
    const onClose = vi.fn()
    renderPalette({ onRandom, onToggleTheme, onClose })

    await user.click(screen.getByTestId('command-palette-item-action-random'))
    expect(onRandom).toHaveBeenCalled()
    expect(onClose).toHaveBeenCalled()

    onClose.mockClear()
    await user.click(screen.getByTestId('command-palette-item-action-theme'))
    expect(onToggleTheme).toHaveBeenCalled()
    expect(onClose).toHaveBeenCalled()
  })

  it('closes on Escape and via the dialog close event (backdrop)', async () => {
    const user = userEvent.setup()
    const onClose = vi.fn()
    renderPalette({ onClose })

    const input = screen.getByTestId('command-palette-input')
    input.focus()
    await user.keyboard('{Escape}')
    expect(onClose).toHaveBeenCalled()

    onClose.mockClear()
    const dialog = screen.getByTestId('command-palette') as HTMLDialogElement
    // Native <dialog showModal()> closes on Esc / light-dismiss; jsdom polyfill
    // may not emit that path, so close() exercises the same `close` listener.
    dialog.close()
    expect(onClose).toHaveBeenCalled()
  })

  it('shows empty state when nothing matches', async () => {
    const user = userEvent.setup()
    renderPalette()

    await user.type(
      screen.getByTestId('command-palette-input'),
      'xyzzy-no-such-car',
    )
    expect(screen.getByTestId('command-palette-empty')).toHaveTextContent(
      /Nenhum resultado/i,
    )
  })
})
