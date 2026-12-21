import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cars } from '../data/cars'
import {
  createCustomCar,
  isCustomCarId,
  loadCustomCars,
  mergeCatalog,
} from '../lib/customCars'
import { CarPickerModal } from './CarPickerModal'

beforeEach(() => {
  window.localStorage.clear()
})

afterEach(() => {
  window.localStorage.clear()
})

describe('CarPickerModal — custom cars', () => {
  it('shows the add-custom CTA and Personalizado pill for custom entries', async () => {
    const custom = createCustomCar({
      brand: 'Casa',
      model: 'Meu Hatch',
      bodyType: 'hatch',
      powertrain: 'flex',
      lengthMm: 3800,
      widthMm: 1650,
      heightMm: 1480,
      id: 'custom-casa-meu-hatch-aaa111',
    })
    const catalog = mergeCatalog([custom], cars)

    render(
      <CarPickerModal
        open
        title="Escolher Carro 1"
        catalog={catalog}
        onClose={() => {}}
        onSelect={() => {}}
      />,
    )

    expect(screen.getByTestId('add-custom-car-button')).toHaveTextContent(
      /adicionar carro personalizado/i,
    )
    expect(
      screen.getByTestId(`custom-car-pill-${custom.id}`),
    ).toHaveTextContent(/personalizado/i)
    expect(screen.getByTestId(`edit-custom-car-${custom.id}`)).toBeInTheDocument()
    expect(
      screen.getByTestId(`delete-custom-car-${custom.id}`),
    ).toBeInTheDocument()
  })

  it('creates a custom car from the modal and selects it into the active slot', async () => {
    const user = userEvent.setup()
    const onSelect = vi.fn()
    const onPersist = vi.fn()

    render(
      <CarPickerModal
        open
        title="Escolher Carro 2"
        catalog={cars}
        onPersistCustomCar={onPersist}
        onClose={() => {}}
        onSelect={onSelect}
      />,
    )

    await user.click(screen.getByTestId('add-custom-car-button'))

    const form = screen.getByTestId('custom-car-form')
    await user.type(within(form).getByTestId('custom-car-brand'), 'Oficina')
    await user.type(within(form).getByTestId('custom-car-model'), 'Protótipo')
    await user.type(within(form).getByTestId('custom-car-length'), '4300')
    await user.type(within(form).getByTestId('custom-car-width'), '1800')
    await user.type(within(form).getByTestId('custom-car-height'), '1600')
    await user.click(within(form).getByTestId('custom-car-submit'))

    expect(onPersist).toHaveBeenCalledTimes(1)
    const saved = onPersist.mock.calls[0]![0]
    expect(isCustomCarId(saved.id)).toBe(true)
    expect(saved.brand).toBe('Oficina')
    expect(onSelect).toHaveBeenCalledWith(saved.id)
  })

  it('deletes a custom car via the row action', async () => {
    const user = userEvent.setup()
    const custom = createCustomCar({
      brand: 'Temp',
      model: 'Delete Me',
      bodyType: 'sedan',
      powertrain: 'gasolina',
      lengthMm: 4500,
      widthMm: 1800,
      heightMm: 1450,
      id: 'custom-temp-delete-me-bbb222',
    })
    const onDelete = vi.fn()

    render(
      <CarPickerModal
        open
        title="Escolher Carro 1"
        catalog={mergeCatalog([custom], cars)}
        onDeleteCustomCar={onDelete}
        onClose={() => {}}
        onSelect={() => {}}
      />,
    )

    await user.click(screen.getByTestId(`delete-custom-car-${custom.id}`))
    expect(onDelete).toHaveBeenCalledWith(custom.id)
  })

  it('falls back to localStorage when persist handlers are omitted', async () => {
    const user = userEvent.setup()
    const onSelect = vi.fn()

    render(
      <CarPickerModal
        open
        title="Escolher Carro 1"
        onClose={() => {}}
        onSelect={onSelect}
      />,
    )

    await user.click(screen.getByTestId('add-custom-car-button'))
    const form = screen.getByTestId('custom-car-form')
    await user.type(within(form).getByTestId('custom-car-brand'), 'Local')
    await user.type(within(form).getByTestId('custom-car-model'), 'Storage')
    await user.type(within(form).getByTestId('custom-car-length'), '4000')
    await user.type(within(form).getByTestId('custom-car-width'), '1700')
    await user.type(within(form).getByTestId('custom-car-height'), '1500')
    await user.click(within(form).getByTestId('custom-car-submit'))

    expect(loadCustomCars()).toHaveLength(1)
    expect(onSelect).toHaveBeenCalled()
  })
})
