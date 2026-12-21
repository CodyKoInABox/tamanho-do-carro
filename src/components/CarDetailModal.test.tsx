import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { cars, getCarById } from '../data/cars'
import { footprintAreaM2 } from '../lib/carProfiles'
import { formatAreaM2, formatLinearMm } from '../lib/format'
import { findSimilarCars } from '../lib/similarity'
import * as wikiPhoto from '../lib/wikiPhoto'
import { CarDetailModal } from './CarDetailModal'

const tera = getCarById('vw-tera')!

describe('CarDetailModal', () => {
  it('renders an accessible dialog with specs, similar cars, and actions', async () => {
    const fetchSpy = vi
      .spyOn(wikiPhoto, 'fetchCarReferencePhoto')
      .mockResolvedValue({
        imageUrl: 'https://upload.wikimedia.org/tera.jpg',
        pageUrl: 'https://en.wikipedia.org/wiki/Volkswagen_Tera',
        description: 'Compact SUV',
      })

    render(
      <CarDetailModal
        open
        car={tera}
        onClose={vi.fn()}
        onUseAsCar1={vi.fn()}
        onUseAsCar2={vi.fn()}
        onAddToLineup={vi.fn()}
        savedCarIds={[]}
        onToggleSaved={vi.fn()}
      />,
    )

    const dialog = screen.getByRole('dialog')
    expect(dialog).toHaveAttribute('aria-modal', 'true')
    expect(dialog).toHaveAttribute('data-testid', 'car-detail-modal')
    expect(
      screen.getByRole('heading', { name: 'Volkswagen Tera' }),
    ).toBeInTheDocument()

    expect(screen.getByTestId('detail-spec-length')).toHaveTextContent(
      formatLinearMm(tera.dimensions.lengthMm, 'mm'),
    )
    expect(screen.getByTestId('detail-spec-width')).toHaveTextContent(
      formatLinearMm(tera.dimensions.widthMm, 'mm'),
    )
    expect(screen.getByTestId('detail-spec-area')).toHaveTextContent(
      formatAreaM2(footprintAreaM2(tera)),
    )
    expect(screen.getByTestId('detail-spec-category')).toHaveTextContent('SUV')
    expect(screen.getByTestId('detail-spec-origin')).toHaveTextContent(
      'Mercado brasileiro',
    )
    expect(screen.getByTestId('detail-spec-notes')).toBeInTheDocument()

    const expectedSimilar = findSimilarCars(tera, cars, { limit: 3 })
    expect(expectedSimilar.length).toBeGreaterThan(0)
    for (const match of expectedSimilar) {
      expect(
        screen.getByTestId(`car-detail-similar-${match.car.id}`),
      ).toBeInTheDocument()
    }

    expect(screen.getByTestId('car-detail-use-a')).toBeInTheDocument()
    expect(screen.getByTestId('car-detail-use-b')).toBeInTheDocument()
    expect(screen.getByTestId('car-detail-add-lineup')).toBeInTheDocument()
    expect(screen.getByTestId('car-detail-save-garage')).toHaveTextContent(
      /Salvar na Minha Garagem/,
    )

    expect(
      await screen.findByTestId('car-detail-hero-photo'),
    ).toHaveAttribute('src', 'https://upload.wikimedia.org/tera.jpg')

    fetchSpy.mockRestore()
  })

  it('falls back to the SVG silhouette when no Wikipedia photo is available', async () => {
    const fetchSpy = vi
      .spyOn(wikiPhoto, 'fetchCarReferencePhoto')
      .mockResolvedValue(null)

    render(
      <CarDetailModal
        open
        car={tera}
        onClose={vi.fn()}
        onUseAsCar1={vi.fn()}
        onUseAsCar2={vi.fn()}
      />,
    )

    expect(
      await screen.findByTestId('car-detail-hero-silhouette'),
    ).toBeInTheDocument()
    expect(
      screen.queryByTestId('car-detail-hero-photo'),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByTestId('car-detail-add-lineup'),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByTestId('car-detail-save-garage'),
    ).not.toBeInTheDocument()

    fetchSpy.mockRestore()
  })

  it('calls onClose from the close button and when the dialog closes (Esc / backdrop)', async () => {
    const user = userEvent.setup()
    const onClose = vi.fn()
    render(
      <CarDetailModal
        open
        car={tera}
        onClose={onClose}
        onUseAsCar1={vi.fn()}
        onUseAsCar2={vi.fn()}
      />,
    )

    await user.click(screen.getByTestId('car-detail-close'))
    expect(onClose).toHaveBeenCalledTimes(1)

    onClose.mockClear()
    const dialog = screen.getByTestId('car-detail-modal') as HTMLDialogElement
    // Native <dialog showModal()> closes on Esc / light-dismiss; jsdom polyfill
    // exposes the same close() path used by those platform gestures.
    dialog.close()
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('fires action callbacks and compare against a similar car', async () => {
    const user = userEvent.setup()
    const onUseAsCar1 = vi.fn()
    const onUseAsCar2 = vi.fn()
    const onAddToLineup = vi.fn()
    const onToggleSaved = vi.fn()
    const onClose = vi.fn()
    const similar = findSimilarCars(tera, cars, { limit: 3 })[0]!

    render(
      <CarDetailModal
        open
        car={tera}
        onClose={onClose}
        onUseAsCar1={onUseAsCar1}
        onUseAsCar2={onUseAsCar2}
        onAddToLineup={onAddToLineup}
        savedCarIds={['vw-tera']}
        onToggleSaved={onToggleSaved}
      />,
    )

    await user.click(screen.getByTestId('car-detail-use-a'))
    expect(onUseAsCar1).toHaveBeenCalledWith('vw-tera')
    expect(onClose).toHaveBeenCalled()

    onClose.mockClear()
    onUseAsCar1.mockClear()
    onUseAsCar2.mockClear()

    render(
      <CarDetailModal
        open
        car={tera}
        onClose={onClose}
        onUseAsCar1={onUseAsCar1}
        onUseAsCar2={onUseAsCar2}
        onAddToLineup={onAddToLineup}
        savedCarIds={['vw-tera']}
        onToggleSaved={onToggleSaved}
      />,
    )

    expect(screen.getAllByTestId('car-detail-save-garage')[0]).toHaveAttribute(
      'data-saved',
      'true',
    )

    const dialogs = screen.getAllByTestId('car-detail-modal')
    const active = dialogs[dialogs.length - 1]!

    await user.click(
      active.querySelector(
        '[data-testid="car-detail-use-b"]',
      ) as HTMLButtonElement,
    )
    expect(onUseAsCar2).toHaveBeenCalledWith('vw-tera')

    await user.click(
      active.querySelector(
        '[data-testid="car-detail-save-garage"]',
      ) as HTMLButtonElement,
    )
    expect(onToggleSaved).toHaveBeenCalledWith('vw-tera')

    await user.click(
      active.querySelector(
        '[data-testid="car-detail-add-lineup"]',
      ) as HTMLButtonElement,
    )
    expect(onAddToLineup).toHaveBeenCalledWith('vw-tera')

    onUseAsCar1.mockClear()
    onUseAsCar2.mockClear()
    await user.click(
      active.querySelector(
        `[data-testid="car-detail-compare-${similar.car.id}"]`,
      ) as HTMLButtonElement,
    )
    expect(onUseAsCar1).toHaveBeenCalledWith('vw-tera')
    expect(onUseAsCar2).toHaveBeenCalledWith(similar.car.id)
  })

  it('labels cargo volume as Caçamba for pickups', () => {
    const hilux = getCarById('toyota-hilux')!
    render(
      <CarDetailModal
        open
        car={hilux}
        onClose={vi.fn()}
        onUseAsCar1={vi.fn()}
        onUseAsCar2={vi.fn()}
      />,
    )

    expect(screen.getByTestId('detail-spec-trunk')).toHaveTextContent(/Caçamba/)
  })
})
