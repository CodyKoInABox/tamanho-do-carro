import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { MinhaGaragem } from './MinhaGaragem'

describe('MinhaGaragem', () => {
  it('mostra dica compacta quando vazia', () => {
    render(
      <MinhaGaragem
        savedCarIds={[]}
        recentComparisons={[]}
        onUseAsCar1={vi.fn()}
        onUseAsCar2={vi.fn()}
        onRemoveSaved={vi.fn()}
        onRestoreComparison={vi.fn()}
        onClearRecent={vi.fn()}
      />,
    )

    expect(screen.getByTestId('minha-garagem-empty')).toHaveTextContent(
      'Salve seu carro atual ou favoritos para comparar rápido',
    )
    expect(screen.queryByTestId('minha-garagem-badge')).not.toBeInTheDocument()
  })

  it('lista salvos com Carro 1 / Carro 2 / remover e restaura recentes', async () => {
    const user = userEvent.setup()
    const onUseAsCar1 = vi.fn()
    const onUseAsCar2 = vi.fn()
    const onRemoveSaved = vi.fn()
    const onRestoreComparison = vi.fn()
    const onClearRecent = vi.fn()

    render(
      <MinhaGaragem
        savedCarIds={['byd-dolphin-mini', 'toyota-hilux']}
        recentComparisons={[
          { car1Id: 'gwm-haval-h6', car2Id: 'toyota-corolla-cross' },
        ]}
        onUseAsCar1={onUseAsCar1}
        onUseAsCar2={onUseAsCar2}
        onRemoveSaved={onRemoveSaved}
        onRestoreComparison={onRestoreComparison}
        onClearRecent={onClearRecent}
      />,
    )

    expect(screen.getByTestId('minha-garagem-badge')).toHaveTextContent('2')

    // Open the collapsible panel.
    await user.click(screen.getByTestId('minha-garagem-toggle'))

    const saved = screen.getByTestId('minha-garagem-saved-list')
    expect(within(saved).getByText('BYD Dolphin Mini')).toBeInTheDocument()
    expect(within(saved).getByText('Toyota Hilux')).toBeInTheDocument()

    await user.click(screen.getByTestId('garagem-use-car1-toyota-hilux'))
    expect(onUseAsCar1).toHaveBeenCalledWith('toyota-hilux')

    await user.click(screen.getByTestId('garagem-use-car2-byd-dolphin-mini'))
    expect(onUseAsCar2).toHaveBeenCalledWith('byd-dolphin-mini')

    await user.click(screen.getByTestId('garagem-remove-toyota-hilux'))
    expect(onRemoveSaved).toHaveBeenCalledWith('toyota-hilux')

    await user.click(
      screen.getByTestId('garagem-recent-gwm-haval-h6-toyota-corolla-cross'),
    )
    expect(onRestoreComparison).toHaveBeenCalledWith({
      car1Id: 'gwm-haval-h6',
      car2Id: 'toyota-corolla-cross',
    })

    await user.click(screen.getByTestId('garagem-clear-recent'))
    expect(onClearRecent).toHaveBeenCalledTimes(1)
  })
})
