import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { getCarById } from '../data/cars'
import { CarSelectorBar } from './CarSelectorBar'

const dolphinMini = getCarById('byd-dolphin-mini')!
const kwid = getCarById('renault-kwid')!
const hilux = getCarById('toyota-hilux')!

describe('CarSelectorBar', () => {
  it('mostra os cards com badges e destaque Fora do CarSized', () => {
    render(
      <CarSelectorBar
        car1={dolphinMini}
        car2={kwid}
        onChangeCar1={vi.fn()}
        onChangeCar2={vi.fn()}
        onSwap={vi.fn()}
        onRandom={vi.fn()}
        onCopyLink={vi.fn()}
      />,
    )

    expect(
      within(screen.getByTestId('selector-card-carro-1')).getByText(
        'BYD Dolphin Mini',
      ),
    ).toBeInTheDocument()
    expect(
      within(screen.getByTestId('selector-card-carro-2')).getByText(
        'Renault Kwid',
      ),
    ).toBeInTheDocument()
    expect(
      screen.getAllByTestId('missing-carsized-badge').length,
    ).toBeGreaterThan(0)
    expect(
      within(screen.getByTestId('selector-card-carro-1')).getByText(/C × L × A/),
    ).toBeInTheDocument()
  })

  it('abre o picker, busca sem acento, filtra e seleciona um carro', async () => {
    const user = userEvent.setup()
    const onChangeCar1 = vi.fn()

    render(
      <CarSelectorBar
        car1={dolphinMini}
        car2={kwid}
        onChangeCar1={onChangeCar1}
        onChangeCar2={vi.fn()}
        onSwap={vi.fn()}
        onRandom={vi.fn()}
        onCopyLink={vi.fn()}
      />,
    )

    await user.click(
      screen.getByRole('button', {
        name: 'Trocar Carro 1: BYD Dolphin Mini',
      }),
    )

    const modal = screen.getByTestId('car-picker-modal')
    expect(modal).toBeInTheDocument()

    await user.type(screen.getByTestId('car-picker-search'), 'hãval')
    expect(screen.getByTestId('car-option-gwm-haval-h6')).toBeInTheDocument()

    await user.clear(screen.getByTestId('car-picker-search'))
    await user.selectOptions(screen.getByTestId('filter-brand'), 'Toyota')
    expect(screen.getByTestId('car-option-toyota-hilux')).toBeInTheDocument()
    expect(
      screen.queryByTestId('car-option-byd-dolphin-mini'),
    ).not.toBeInTheDocument()

    await user.click(screen.getByTestId('filter-missing-carsized'))
    // Toyota catalog entries are typically on carsized; missing-only should empty or shrink.
    const countText = screen.getByTestId('result-count').textContent ?? ''
    expect(countText).toMatch(/\d+ modelo/)

    await user.click(screen.getByTestId('clear-filters'))
    await user.type(screen.getByTestId('car-picker-search'), 'hilux')
    await user.click(screen.getByTestId('car-option-toyota-hilux'))

    expect(onChangeCar1).toHaveBeenCalledWith(hilux.id)
  })

  it('filtra Só fora do CarSized para modelos BR/chineses', async () => {
    const user = userEvent.setup()
    render(
      <CarSelectorBar
        car1={dolphinMini}
        car2={kwid}
        onChangeCar1={vi.fn()}
        onChangeCar2={vi.fn()}
        onSwap={vi.fn()}
        onRandom={vi.fn()}
        onCopyLink={vi.fn()}
      />,
    )

    await user.click(
      screen.getByRole('button', {
        name: 'Trocar Carro 2: Renault Kwid',
      }),
    )

    await user.click(screen.getByTestId('filter-missing-carsized'))
    const list = screen.getByRole('listbox', { name: 'Resultados do catálogo' })
    // Carro 1 (Dolphin Mini) is excluded from this slot's list.
    expect(
      within(list).getByTestId('car-option-jetour-t2'),
    ).toBeInTheDocument()
    expect(
      within(list).getByTestId('car-option-gwm-haval-h6'),
    ).toBeInTheDocument()
    expect(
      within(list).queryByTestId('car-option-renault-kwid'),
    ).not.toBeInTheDocument()
    expect(
      within(list).queryByTestId('car-option-byd-dolphin-mini'),
    ).not.toBeInTheDocument()
  })

  it('chama Inverter e Copiar link', async () => {
    const user = userEvent.setup()
    const onSwap = vi.fn()
    const onCopyLink = vi.fn().mockResolvedValue(undefined)

    render(
      <CarSelectorBar
        car1={dolphinMini}
        car2={kwid}
        onChangeCar1={vi.fn()}
        onChangeCar2={vi.fn()}
        onSwap={onSwap}
        onRandom={vi.fn()}
        onCopyLink={onCopyLink}
      />,
    )

    await user.click(
      screen.getByRole('button', { name: 'Inverter carros da comparação' }),
    )
    expect(onSwap).toHaveBeenCalledTimes(1)

    await user.click(screen.getByTestId('copy-link-button'))
    expect(onCopyLink).toHaveBeenCalledTimes(1)
    expect(screen.getByText('Link copiado!')).toBeInTheDocument()
  })

  it('mostra botões de salvar na garagem e chama onToggleSaved', async () => {
    const user = userEvent.setup()
    const onToggleSaved = vi.fn()

    render(
      <CarSelectorBar
        car1={dolphinMini}
        car2={kwid}
        onChangeCar1={vi.fn()}
        onChangeCar2={vi.fn()}
        onSwap={vi.fn()}
        onRandom={vi.fn()}
        onCopyLink={vi.fn()}
        savedCarIds={[dolphinMini.id]}
        onToggleSaved={onToggleSaved}
      />,
    )

    const saveCar1 = screen.getByTestId('save-car-selector-carro-1')
    const saveCar2 = screen.getByTestId('save-car-selector-carro-2')
    expect(saveCar1).toHaveAttribute('data-saved', 'true')
    expect(saveCar1).toHaveTextContent('Salvo')
    expect(saveCar2).toHaveAttribute('data-saved', 'false')
    expect(saveCar2).toHaveTextContent('Salvar')

    await user.click(saveCar2)
    expect(onToggleSaved).toHaveBeenCalledWith(kwid.id)
  })
})
