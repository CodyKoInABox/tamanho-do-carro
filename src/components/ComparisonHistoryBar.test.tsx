import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { getCarById } from '../data/cars'
import type { ComparisonPair } from '../lib/comparisonHistory'
import { ComparisonHistoryBar } from './ComparisonHistoryBar'

const ONIX = 'chevrolet-onix'
const POLO = 'vw-polo'
const COROLLA = 'toyota-corolla'
const HILUX = 'toyota-hilux'

function pair(
  carAId: string,
  carBId: string,
  timestamp = 1,
): ComparisonPair {
  return { carAId, carBId, timestamp }
}

describe('ComparisonHistoryBar', () => {
  it('não renderiza nada sem par ativo e sem histórico', () => {
    const { container } = render(
      <ComparisonHistoryBar
        carAId=""
        carBId=""
        history={[]}
        favorites={[]}
        resolveCar={getCarById}
        onSelectPair={vi.fn()}
        onToggleFavorite={vi.fn()}
        onClearHistory={vi.fn()}
      />,
    )
    expect(container).toBeEmptyDOMElement()
  })

  it('mostra Favoritar e permite alternar o par atual', async () => {
    const user = userEvent.setup()
    const onToggleFavorite = vi.fn()

    const { rerender } = render(
      <ComparisonHistoryBar
        carAId={ONIX}
        carBId={POLO}
        history={[]}
        favorites={[]}
        resolveCar={getCarById}
        onSelectPair={vi.fn()}
        onToggleFavorite={onToggleFavorite}
        onClearHistory={vi.fn()}
      />,
    )

    const toggle = screen.getByTestId('comparison-favorite-toggle')
    expect(toggle).toHaveAttribute('aria-label', 'Favoritar')
    expect(toggle).toHaveAttribute('data-favorited', 'false')
    expect(
      screen.queryByTestId('comparison-clear-recent'),
    ).not.toBeInTheDocument()

    await user.click(toggle)
    expect(onToggleFavorite).toHaveBeenCalledTimes(1)

    rerender(
      <ComparisonHistoryBar
        carAId={ONIX}
        carBId={POLO}
        history={[]}
        favorites={[pair(ONIX, POLO)]}
        resolveCar={getCarById}
        onSelectPair={vi.fn()}
        onToggleFavorite={onToggleFavorite}
        onClearHistory={vi.fn()}
      />,
    )

    expect(screen.getByTestId('comparison-favorite-toggle')).toHaveAttribute(
      'aria-label',
      'Favoritada',
    )
    expect(screen.getByTestId('comparison-favorite-toggle')).toHaveAttribute(
      'data-favorited',
      'true',
    )
  })

  it('lista favoritos com estrela antes dos recentes e restaura o par ao clicar', async () => {
    const user = userEvent.setup()
    const onSelectPair = vi.fn()

    render(
      <ComparisonHistoryBar
        carAId={HILUX}
        carBId={COROLLA}
        history={[pair(ONIX, POLO, 2), pair(COROLLA, HILUX, 1)]}
        favorites={[pair(POLO, ONIX, 9)]}
        resolveCar={getCarById}
        onSelectPair={onSelectPair}
        onToggleFavorite={vi.fn()}
        onClearHistory={vi.fn()}
      />,
    )

    const pills = screen.getByTestId('comparison-history-pills')
    const buttons = within(pills).getAllByRole('listitem')
    expect(buttons[0]).toHaveAttribute(
      'data-testid',
      `comparison-fav-${POLO}-${ONIX}`,
    )
    expect(buttons[0]).toHaveAttribute('data-favorite', 'true')
    expect(buttons[0]).toHaveTextContent('Polo vs Onix')
    expect(buttons[0].querySelector('svg')).toBeTruthy()

    // Favorited pair is omitted from the recent list.
    expect(
      screen.queryByTestId(`comparison-recent-${ONIX}-${POLO}`),
    ).not.toBeInTheDocument()
    expect(
      screen.getByTestId(`comparison-recent-${COROLLA}-${HILUX}`),
    ).toHaveTextContent('Corolla vs Hilux')

    await user.click(screen.getByTestId(`comparison-fav-${POLO}-${ONIX}`))
    expect(onSelectPair).toHaveBeenCalledWith(POLO, ONIX)
  })

  it('mostra Limpar recentes só com mais de um item no histórico', async () => {
    const user = userEvent.setup()
    const onClearHistory = vi.fn()

    const { rerender } = render(
      <ComparisonHistoryBar
        carAId={ONIX}
        carBId={POLO}
        history={[pair(ONIX, POLO)]}
        favorites={[]}
        resolveCar={getCarById}
        onSelectPair={vi.fn()}
        onToggleFavorite={vi.fn()}
        onClearHistory={onClearHistory}
      />,
    )

    expect(
      screen.queryByTestId('comparison-clear-recent'),
    ).not.toBeInTheDocument()

    rerender(
      <ComparisonHistoryBar
        carAId={ONIX}
        carBId={POLO}
        history={[pair(ONIX, POLO, 2), pair(COROLLA, HILUX, 1)]}
        favorites={[]}
        resolveCar={getCarById}
        onSelectPair={vi.fn()}
        onToggleFavorite={vi.fn()}
        onClearHistory={onClearHistory}
      />,
    )

    await user.click(screen.getByTestId('comparison-clear-recent'))
    expect(onClearHistory).toHaveBeenCalledTimes(1)
  })

  it('ignora pares cujo carro não resolve no catálogo', () => {
    render(
      <ComparisonHistoryBar
        carAId={ONIX}
        carBId={POLO}
        history={[pair('ghost-a', 'ghost-b'), pair(ONIX, POLO)]}
        favorites={[pair('ghost-a', ONIX)]}
        resolveCar={getCarById}
        onSelectPair={vi.fn()}
        onToggleFavorite={vi.fn()}
        onClearHistory={vi.fn()}
      />,
    )

    expect(
      screen.getByTestId(`comparison-recent-${ONIX}-${POLO}`),
    ).toBeInTheDocument()
    expect(screen.queryByText(/ghost/i)).not.toBeInTheDocument()
  })
})
