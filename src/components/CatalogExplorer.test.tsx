import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cars } from '../data/cars'
import { listBrands } from '../lib/catalog'
import * as wikiPhoto from '../lib/wikiPhoto'
import { CatalogExplorer } from './CatalogExplorer'

describe('CatalogExplorer', () => {
  it('shows catalog summary stats', () => {
    render(
      <CatalogExplorer onUseAsCar1={vi.fn()} onUseAsCar2={vi.fn()} />,
    )

    const stats = screen.getByTestId('catalog-stats')
    expect(within(stats).getByText(String(cars.length))).toBeInTheDocument()
    expect(
      within(stats).getByText(String(listBrands(cars).length)),
    ).toBeInTheDocument()
    expect(
      within(stats).getByText(
        String(cars.filter((car) => car.missingOnCarsized).length),
      ),
    ).toBeInTheDocument()
  })

  it('filters by search, brand, and Só fora do CarSized', async () => {
    const user = userEvent.setup()
    render(
      <CatalogExplorer onUseAsCar1={vi.fn()} onUseAsCar2={vi.fn()} />,
    )

    await user.type(screen.getByTestId('catalog-search'), 'hãval')
    expect(screen.getByTestId('catalog-result-count')).toHaveTextContent(
      /modelo/,
    )
    expect(screen.getByTestId('catalog-row-gwm-haval-h6')).toBeInTheDocument()

    await user.selectOptions(screen.getByTestId('catalog-filter-brand'), 'BYD')
    expect(screen.queryByTestId('catalog-row-gwm-haval-h6')).not.toBeInTheDocument()

    await user.clear(screen.getByTestId('catalog-search'))
    await user.click(screen.getByTestId('catalog-filter-missing'))

    const rows = screen.getAllByTestId(/catalog-row-/)
    expect(rows.length).toBeGreaterThan(0)
    for (const row of rows) {
      expect(within(row).getByText(/Fora do CarSized/i)).toBeInTheDocument()
    }
  })

  it('sorts by comprimento when selected', async () => {
    const user = userEvent.setup()
    render(
      <CatalogExplorer onUseAsCar1={vi.fn()} onUseAsCar2={vi.fn()} />,
    )

    await user.selectOptions(
      screen.getByTestId('catalog-filter-sort'),
      'length',
    )

    const rows = screen.getAllByTestId(/catalog-row-/)
    const firstId = rows[0].getAttribute('data-testid')?.replace(
      'catalog-row-',
      '',
    )
    const secondId = rows[1].getAttribute('data-testid')?.replace(
      'catalog-row-',
      '',
    )
    const first = cars.find((car) => car.id === firstId)!
    const second = cars.find((car) => car.id === secondId)!
    expect(first.dimensions.lengthMm).toBeGreaterThanOrEqual(
      second.dimensions.lengthMm,
    )
  })

  it('calls onUseAsCar1 / onUseAsCar2 from row actions', async () => {
    const user = userEvent.setup()
    const onUseAsCar1 = vi.fn()
    const onUseAsCar2 = vi.fn()
    render(
      <CatalogExplorer
        onUseAsCar1={onUseAsCar1}
        onUseAsCar2={onUseAsCar2}
      />,
    )

    await user.type(screen.getByTestId('catalog-search'), 'tera')
    await user.click(screen.getByTestId('use-as-car1-vw-tera-table'))
    expect(onUseAsCar1).toHaveBeenCalledWith('vw-tera')

    await user.click(screen.getByTestId('use-as-car2-vw-tera-table'))
    expect(onUseAsCar2).toHaveBeenCalledWith('vw-tera')
  })

  it('shows save-to-garage controls and toggles favorites', async () => {
    const user = userEvent.setup()
    const onToggleSaved = vi.fn()
    render(
      <CatalogExplorer
        onUseAsCar1={vi.fn()}
        onUseAsCar2={vi.fn()}
        savedCarIds={['vw-tera']}
        onToggleSaved={onToggleSaved}
      />,
    )

    await user.type(screen.getByTestId('catalog-search'), 'tera')
    const saveBtn = screen.getByTestId('save-car-catalog-vw-tera-table')
    expect(saveBtn).toHaveAttribute('data-saved', 'true')

    await user.click(saveBtn)
    expect(onToggleSaved).toHaveBeenCalledWith('vw-tera')
  })

  it('lazy-loads a Wikimedia thumbnail once the card enters the viewport', async () => {
    const fetchSpy = vi
      .spyOn(wikiPhoto, 'fetchCarReferencePhoto')
      .mockResolvedValue({
        imageUrl: 'https://upload.wikimedia.org/tera.jpg',
        pageUrl: 'https://en.wikipedia.org/wiki/Volkswagen_Tera',
        description: 'Compact SUV',
      })

    class ImmediateIntersectionObserver {
      callback: IntersectionObserverCallback
      constructor(callback: IntersectionObserverCallback) {
        this.callback = callback
      }
      observe(target: Element) {
        this.callback(
          [
            {
              isIntersecting: true,
              target,
              intersectionRatio: 1,
            } as IntersectionObserverEntry,
          ],
          this as unknown as IntersectionObserver,
        )
      }
      unobserve() {}
      disconnect() {}
      takeRecords() {
        return []
      }
      root = null
      rootMargin = ''
      thresholds = []
    }

    vi.stubGlobal('IntersectionObserver', ImmediateIntersectionObserver)

    const user = userEvent.setup()
    render(
      <CatalogExplorer onUseAsCar1={vi.fn()} onUseAsCar2={vi.fn()} />,
    )
    await user.type(screen.getByTestId('catalog-search'), 'tera')

    const cardPhoto = await screen.findByTestId('catalog-card-photo-vw-tera')
    expect(cardPhoto).toHaveAttribute('data-in-view', 'true')
    expect(
      await screen.findByTestId('catalog-card-photo-img-vw-tera'),
    ).toHaveAttribute('src', 'https://upload.wikimedia.org/tera.jpg')
    expect(fetchSpy).toHaveBeenCalledWith('vw-tera')

    fetchSpy.mockRestore()
    vi.unstubAllGlobals()
  })
})

afterEach(() => {
  vi.restoreAllMocks()
})
