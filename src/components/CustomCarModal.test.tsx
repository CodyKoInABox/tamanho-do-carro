import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  createCustomCar,
  isCustomCarId,
  type CustomCarInput,
} from '../lib/customCars'
import { CustomCarModal } from './CustomCarModal'

const baseInput: CustomCarInput = {
  brand: 'Fictícia',
  model: 'Urbano',
  year: 2023,
  bodyType: 'hatch',
  powertrain: 'flex',
  lengthMm: 3850,
  widthMm: 1680,
  heightMm: 1520,
}

beforeEach(() => {
  window.localStorage.clear()
})

afterEach(() => {
  window.localStorage.clear()
})

async function fillRequiredFields(
  user: ReturnType<typeof userEvent.setup>,
  overrides: Partial<{
    brand: string
    model: string
    length: string
    width: string
    height: string
  }> = {},
) {
  const brand = overrides.brand ?? 'Nova'
  const model = overrides.model ?? 'Marca X'
  const length = overrides.length ?? '4200'
  const width = overrides.width ?? '1780'
  const height = overrides.height ?? '1550'

  await user.clear(screen.getByTestId('custom-car-brand'))
  await user.type(screen.getByTestId('custom-car-brand'), brand)
  await user.clear(screen.getByTestId('custom-car-model'))
  await user.type(screen.getByTestId('custom-car-model'), model)
  await user.clear(screen.getByTestId('custom-car-length'))
  await user.type(screen.getByTestId('custom-car-length'), length)
  await user.clear(screen.getByTestId('custom-car-width'))
  await user.type(screen.getByTestId('custom-car-width'), width)
  await user.clear(screen.getByTestId('custom-car-height'))
  await user.type(screen.getByTestId('custom-car-height'), height)
}

describe('CustomCarModal', () => {
  it('opens with create title and empty preview hint', () => {
    render(
      <CustomCarModal open onClose={() => {}} onSave={() => {}} />,
    )

    const dialog = screen.getByTestId('custom-car-modal')
    expect(dialog).toHaveAttribute('open')
    expect(
      screen.getByRole('heading', { name: /adicionar carro personalizado/i }),
    ).toBeInTheDocument()
    expect(screen.getByTestId('custom-car-preview')).toHaveTextContent(
      /digite comprimento/i,
    )
  })

  it('shows live SVG silhouette as dimensions are typed', async () => {
    const user = userEvent.setup()
    render(
      <CustomCarModal open onClose={() => {}} onSave={() => {}} />,
    )

    await user.type(screen.getByTestId('custom-car-length'), '4000')
    await user.type(screen.getByTestId('custom-car-width'), '1700')
    await user.type(screen.getByTestId('custom-car-height'), '1500')

    const preview = screen.getByTestId('custom-car-preview')
    expect(
      within(preview).getByTestId('side-silhouette'),
    ).toBeInTheDocument()
    expect(preview.querySelector('[data-render-mode="silhouette"]')).not.toBeNull()
  })

  it('blocks submit with field errors when required data is missing', async () => {
    const user = userEvent.setup()
    const onSave = vi.fn()
    render(<CustomCarModal open onClose={() => {}} onSave={onSave} />)

    await user.click(screen.getByTestId('custom-car-submit'))

    expect(onSave).not.toHaveBeenCalled()
    expect(screen.getByTestId('custom-car-brand-error')).toBeInTheDocument()
    expect(screen.getByTestId('custom-car-model-error')).toBeInTheDocument()
    expect(screen.getByTestId('custom-car-length-error')).toBeInTheDocument()
  })

  it('rejects out-of-bounds length on submit', async () => {
    const user = userEvent.setup()
    const onSave = vi.fn()
    render(<CustomCarModal open onClose={() => {}} onSave={onSave} />)

    await fillRequiredFields(user, { length: '9000' })
    await user.click(screen.getByTestId('custom-car-submit'))

    expect(onSave).not.toHaveBeenCalled()
    expect(screen.getByTestId('custom-car-length-error')).toHaveTextContent(
      /comprimento entre/i,
    )
  })

  it('submits a new custom car via onSave', async () => {
    const user = userEvent.setup()
    const onSave = vi.fn()
    const onClose = vi.fn()
    render(<CustomCarModal open onClose={onClose} onSave={onSave} />)

    await fillRequiredFields(user, {
      brand: 'Teste',
      model: 'Alpha',
      length: '4100',
      width: '1750',
      height: '1480',
    })
    await user.selectOptions(
      screen.getByTestId('custom-car-powertrain'),
      'eletrico',
    )
    await user.click(screen.getByTestId('custom-car-optionals-toggle'))
    await user.type(screen.getByTestId('custom-car-trunk'), '350')
    await user.click(screen.getByTestId('custom-car-submit'))

    expect(onSave).toHaveBeenCalledTimes(1)
    const saved = onSave.mock.calls[0]![0]
    expect(isCustomCarId(saved.id)).toBe(true)
    expect(saved.brand).toBe('Teste')
    expect(saved.model).toBe('Alpha')
    expect(saved.powertrain).toBe('eletrico')
    expect(saved.dimensions.lengthMm).toBe(4100)
    expect(saved.dimensions.trunkLiters).toBe(350)
    expect(saved.dimensions.wheelbaseMm).toBe(Math.round(4100 * 0.6))
  })

  it('edits an existing car and can delete it', async () => {
    const user = userEvent.setup()
    const existing = createCustomCar({
      ...baseInput,
      id: 'custom-ficticia-urbano-edit01',
    })
    const onSave = vi.fn()
    const onDelete = vi.fn()

    render(
      <CustomCarModal
        open
        car={existing}
        onClose={() => {}}
        onSave={onSave}
        onDelete={onDelete}
      />,
    )

    expect(
      screen.getByRole('heading', { name: /editar carro personalizado/i }),
    ).toBeInTheDocument()
    expect(screen.getByTestId('custom-car-brand')).toHaveValue('Fictícia')

    await user.clear(screen.getByTestId('custom-car-model'))
    await user.type(screen.getByTestId('custom-car-model'), 'Urbano GT')
    await user.click(screen.getByTestId('custom-car-submit'))

    expect(onSave).toHaveBeenCalledTimes(1)
    expect(onSave.mock.calls[0]![0].id).toBe(existing.id)
    expect(onSave.mock.calls[0]![0].model).toBe('Urbano GT')

    // Re-open style: render again for delete confirmation flow.
    onSave.mockClear()
    render(
      <CustomCarModal
        open
        car={existing}
        onClose={() => {}}
        onSave={onSave}
        onDelete={onDelete}
      />,
    )

    const deleteButtons = screen.getAllByTestId('custom-car-delete')
    await user.click(deleteButtons[deleteButtons.length - 1]!)
    expect(onDelete).not.toHaveBeenCalled()
    await user.click(screen.getAllByTestId('custom-car-delete').at(-1)!)
    expect(onDelete).toHaveBeenCalledWith(existing.id)
  })
})
