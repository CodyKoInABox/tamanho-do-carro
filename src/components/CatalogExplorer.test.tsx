import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cars } from '../data/cars'
import { curatedCollections } from '../data/collections'
import { computeBrandSpotlight, listBrands } from '../lib/catalog'
import {
  CATALOG_GARAGE_BOUNDS_STORAGE_KEY,
  filterCarsByGarage,
} from '../lib/catalogGarageFilter'
import {
  getBrandCounts,
  matchesEraFilter,
  matchesSmartSearch,
} from '../lib/catalogSearch'
import { filterByMaxDimensions } from '../lib/similarity'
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

  it('renders curated comparison collections with car chips', () => {
    render(
      <CatalogExplorer onUseAsCar1={vi.fn()} onUseAsCar2={vi.fn()} />,
    )

    expect(screen.getByTestId('catalog-collections')).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: /Coleções prontas para comparar/i }),
    ).toBeInTheDocument()

    for (const collection of curatedCollections) {
      const card = screen.getByTestId(`catalog-collection-${collection.id}`)
      expect(within(card).getByText(collection.title)).toBeInTheDocument()
      expect(within(card).getByText(collection.badge)).toBeInTheDocument()
      for (const carId of collection.carIds) {
        expect(
          screen.getByTestId(
            `catalog-collection-chip-${collection.id}-${carId}`,
          ),
        ).toBeInTheDocument()
      }
    }
  })

  it('calls onComparePair and onOpenLineup from collection actions', async () => {
    const user = userEvent.setup()
    const onComparePair = vi.fn()
    const onOpenLineup = vi.fn()
    const sample = curatedCollections[0]!

    render(
      <CatalogExplorer
        onUseAsCar1={vi.fn()}
        onUseAsCar2={vi.fn()}
        onComparePair={onComparePair}
        onOpenLineup={onOpenLineup}
      />,
    )

    await user.click(
      screen.getByTestId(`catalog-collection-compare-${sample.id}`),
    )
    expect(onComparePair).toHaveBeenCalledWith(
      sample.featuredPair[0],
      sample.featuredPair[1],
    )

    await user.click(
      screen.getByTestId(`catalog-collection-lineup-${sample.id}`),
    )
    expect(onOpenLineup).toHaveBeenCalledWith([...sample.carIds])
  })

  it('hides Ver linha when onOpenLineup is omitted', () => {
    const sample = curatedCollections[0]!
    render(
      <CatalogExplorer
        onUseAsCar1={vi.fn()}
        onUseAsCar2={vi.fn()}
        onComparePair={vi.fn()}
      />,
    )

    expect(
      screen.queryByTestId(`catalog-collection-lineup-${sample.id}`),
    ).not.toBeInTheDocument()
    expect(
      screen.getByTestId(`catalog-collection-compare-${sample.id}`),
    ).toBeEnabled()
  })

  it('filters the catalog when a brand spotlight pill is clicked', async () => {
    const user = userEvent.setup()
    const spotlight = computeBrandSpotlight(cars, 1)[0]!
    render(
      <CatalogExplorer onUseAsCar1={vi.fn()} onUseAsCar2={vi.fn()} />,
    )

    expect(screen.getByTestId('catalog-brand-spotlight')).toBeInTheDocument()
    const pill = screen.getByTestId(`catalog-brand-pill-${spotlight.brand}`)
    await user.click(pill)

    expect(screen.getByTestId('catalog-filter-brand')).toHaveValue(
      spotlight.brand,
    )
    const expected = cars.filter((car) => car.brand === spotlight.brand)
    expect(screen.getByTestId('catalog-result-count')).toHaveTextContent(
      String(expected.length),
    )

    const rows = screen.getAllByTestId(/catalog-row-/)
    for (const row of rows) {
      expect(within(row).getByText(new RegExp(spotlight.brand))).toBeInTheDocument()
    }

    await user.click(pill)
    expect(screen.getByTestId('catalog-filter-brand')).toHaveValue('')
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

  it('shows brand options with counts and filters by Marca', async () => {
    const user = userEvent.setup()
    render(
      <CatalogExplorer onUseAsCar1={vi.fn()} onUseAsCar2={vi.fn()} />,
    )

    const brandSelect = screen.getByTestId('catalog-filter-brand')
    expect(brandSelect).toHaveDisplayValue(`Todas as marcas (${cars.length})`)

    const counts = getBrandCounts(cars)
    const byd = counts.find((item) => item.brand === 'BYD')!
    expect(
      within(brandSelect).getByRole('option', {
        name: `BYD (${byd.count})`,
      }),
    ).toBeInTheDocument()

    await user.selectOptions(brandSelect, 'Volkswagen')
    const expected = cars.filter((car) => car.brand === 'Volkswagen')
    expect(screen.getByTestId('catalog-result-count')).toHaveTextContent(
      String(expected.length),
    )
    for (const row of screen.getAllByTestId(/catalog-row-/)) {
      expect(within(row).getByText(/Volkswagen/)).toBeInTheDocument()
    }
  })

  it('filters by Época pills and clears them with Limpar filtros', async () => {
    const user = userEvent.setup()
    render(
      <CatalogExplorer onUseAsCar1={vi.fn()} onUseAsCar2={vi.fn()} />,
    )

    expect(screen.getByTestId('catalog-era-filter')).toBeInTheDocument()
    expect(screen.getByTestId('catalog-era-all')).toHaveAttribute(
      'aria-checked',
      'true',
    )

    await user.click(screen.getByTestId('catalog-era-classics'))
    const classics = cars.filter((car) => matchesEraFilter(car, 'classics'))
    expect(screen.getByTestId('catalog-result-count')).toHaveTextContent(
      String(classics.length),
    )
    expect(screen.getByTestId('catalog-row-vw-fusca')).toBeInTheDocument()
    expect(screen.queryByTestId('catalog-row-vw-tera')).not.toBeInTheDocument()

    await user.click(screen.getByTestId('catalog-era-modern'))
    const modern = cars.filter((car) => matchesEraFilter(car, 'modern'))
    expect(screen.getByTestId('catalog-result-count')).toHaveTextContent(
      String(modern.length),
    )
    expect(screen.getByTestId('catalog-row-vw-tera')).toBeInTheDocument()
    expect(screen.queryByTestId('catalog-row-vw-fusca')).not.toBeInTheDocument()

    await user.click(screen.getByTestId('catalog-clear-filters'))
    expect(screen.getByTestId('catalog-era-all')).toHaveAttribute(
      'aria-checked',
      'true',
    )
    expect(screen.getByTestId('catalog-result-count')).toHaveTextContent(
      String(cars.length),
    )
  })

  it('supports smart search aliases and hyphen-insensitive models', async () => {
    const user = userEvent.setup()
    render(
      <CatalogExplorer onUseAsCar1={vi.fn()} onUseAsCar2={vi.fn()} />,
    )

    const search = screen.getByTestId('catalog-search')
    expect(search).toHaveAttribute(
      'placeholder',
      'Buscar marca, modelo, segmento…',
    )

    await user.type(search, 'vw suv')
    const vwSuv = cars.filter((car) => matchesSmartSearch(car, 'vw suv'))
    expect(screen.getByTestId('catalog-result-count')).toHaveTextContent(
      String(vwSuv.length),
    )
    expect(screen.getByTestId('catalog-row-vw-t-cross')).toBeInTheDocument()

    await user.clear(search)
    await user.type(search, 'tcross')
    expect(screen.getByTestId('catalog-row-vw-t-cross')).toBeInTheDocument()

    await user.clear(search)
    await user.type(search, 'corola')
    expect(screen.getByTestId('catalog-row-toyota-corolla')).toBeInTheDocument()

    await user.clear(search)
    await user.type(search, 'fusca')
    expect(screen.getByTestId('catalog-row-vw-fusca')).toBeInTheDocument()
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

  it('opens the car detail sheet from Ver ficha', async () => {
    const user = userEvent.setup()
    render(
      <CatalogExplorer onUseAsCar1={vi.fn()} onUseAsCar2={vi.fn()} />,
    )

    await user.type(screen.getByTestId('catalog-search'), 'tera')
    await user.click(screen.getByTestId('catalog-ver-ficha-vw-tera-table'))

    const detail = screen.getByTestId('car-detail-modal')
    expect(detail).toHaveAttribute('open')
    expect(
      within(detail).getByRole('heading', { name: 'Volkswagen Tera' }),
    ).toBeInTheDocument()

    await user.click(screen.getByTestId('car-detail-close'))
    expect(screen.getByTestId('car-detail-modal')).not.toHaveAttribute('open')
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

  it('filters by max dimensions and trunk with presets + reset', async () => {
    const user = userEvent.setup()
    render(
      <CatalogExplorer onUseAsCar1={vi.fn()} onUseAsCar2={vi.fn()} />,
    )

    await user.click(screen.getByTestId('catalog-dimension-toggle'))
    expect(screen.getByTestId('catalog-dimension-panel')).toBeInTheDocument()

    await user.click(screen.getByTestId('catalog-dim-preset-vaga-apertada'))
    const tightExpected = filterByMaxDimensions(cars, { maxLengthMm: 4300 })
    expect(screen.getByTestId('catalog-result-count')).toHaveTextContent(
      String(tightExpected.length),
    )
    expect(screen.getByTestId('catalog-filter-max-length')).toHaveValue('4,30')

    const rows = screen.getAllByTestId(/catalog-row-/)
    for (const row of rows) {
      const id = row.getAttribute('data-testid')!.replace('catalog-row-', '')
      const car = cars.find((item) => item.id === id)!
      expect(car.dimensions.lengthMm).toBeLessThanOrEqual(4300)
    }

    await user.clear(screen.getByTestId('catalog-filter-max-length'))
    await user.type(screen.getByTestId('catalog-filter-max-length'), '4,50')
    await user.type(screen.getByTestId('catalog-filter-min-trunk'), '450')

    const combinedExpected = filterByMaxDimensions(cars, {
      maxLengthMm: 4500,
      minTrunkLiters: 450,
    })
    expect(screen.getByTestId('catalog-result-count')).toHaveTextContent(
      String(combinedExpected.length),
    )
    expect(screen.getByTestId('catalog-dimension-match-hint')).toHaveTextContent(
      /cabem nessas medidas|cabe nessas medidas/,
    )

    await user.click(screen.getByTestId('catalog-clear-dimensions'))
    expect(screen.getByTestId('catalog-filter-max-length')).toHaveValue('')
    expect(screen.getByTestId('catalog-filter-min-trunk')).toHaveValue('')
    expect(screen.getByTestId('catalog-result-count')).toHaveTextContent(
      String(cars.length),
    )
  })

  it('keeps brand filters when applying dimension caps', async () => {
    const user = userEvent.setup()
    render(
      <CatalogExplorer onUseAsCar1={vi.fn()} onUseAsCar2={vi.fn()} />,
    )

    await user.selectOptions(screen.getByTestId('catalog-filter-brand'), 'BYD')
    await user.click(screen.getByTestId('catalog-dimension-toggle'))
    await user.click(screen.getByTestId('catalog-dim-preset-compacto'))

    const bydCars = cars.filter((car) => car.brand === 'BYD')
    const expected = filterByMaxDimensions(bydCars, { maxLengthMm: 4500 })
    expect(screen.getByTestId('catalog-result-count')).toHaveTextContent(
      String(expected.length),
    )

    const rows = screen.getAllByTestId(/catalog-row-/)
    for (const row of rows) {
      expect(within(row).getByText(/BYD/)).toBeInTheDocument()
    }
  })

  it('filters by “Cabe na minha garagem?” with presets, modes, and badges', async () => {
    const user = userEvent.setup()
    render(
      <CatalogExplorer onUseAsCar1={vi.fn()} onUseAsCar2={vi.fn()} />,
    )

    await user.click(screen.getByTestId('catalog-garage-filter-toggle'))
    expect(screen.getByTestId('catalog-garage-filter-panel')).toBeInTheDocument()
    expect(screen.getByTestId('catalog-garage-length')).toHaveValue('4,80')
    expect(screen.getByTestId('catalog-garage-width')).toHaveValue('2,30')

    const fitsExpected = filterCarsByGarage(
      cars,
      { lengthMm: 4800, widthMm: 2300 },
      'fits',
    )
    expect(screen.getByTestId('catalog-garage-fit-count')).toHaveTextContent(
      `${fitsExpected.length} de ${cars.length}`,
    )
    expect(screen.getByTestId('catalog-result-count')).toHaveTextContent(
      String(fitsExpected.length),
    )
    expect(
      screen.getAllByTestId(/catalog-garage-fit-badge-/).length,
    ).toBeGreaterThan(0)

    await user.click(screen.getByTestId('catalog-garage-preset-compacta'))
    expect(screen.getByTestId('catalog-garage-length')).toHaveValue('4,50')
    expect(screen.getByTestId('catalog-garage-width')).toHaveValue('2,20')
    const compactFits = filterCarsByGarage(
      cars,
      { lengthMm: 4500, widthMm: 2200 },
      'fits',
    )
    expect(screen.getByTestId('catalog-result-count')).toHaveTextContent(
      String(compactFits.length),
    )

    await user.click(screen.getByTestId('catalog-garage-mode-comfortable'))
    const comfortable = filterCarsByGarage(
      cars,
      { lengthMm: 4500, widthMm: 2200 },
      'comfortable',
    )
    expect(screen.getByTestId('catalog-result-count')).toHaveTextContent(
      String(comfortable.length),
    )
    for (const badge of screen.getAllByTestId(
      'catalog-garage-fit-badge-comfortable',
    )) {
      expect(badge).toBeInTheDocument()
    }

    await user.click(screen.getByTestId('catalog-garage-mode-all'))
    expect(screen.getByTestId('catalog-result-count')).toHaveTextContent(
      String(cars.length),
    )
    expect(
      screen.getAllByTestId('catalog-garage-fit-badge-no-fit').length,
    ).toBeGreaterThan(0)

    expect(
      JSON.parse(
        window.localStorage.getItem(CATALOG_GARAGE_BOUNDS_STORAGE_KEY)!,
      ),
    ).toMatchObject({ lengthMm: 4500, widthMm: 2200 })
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

beforeEach(() => {
  window.localStorage.clear()
})

afterEach(() => {
  window.localStorage.clear()
  vi.restoreAllMocks()
})
