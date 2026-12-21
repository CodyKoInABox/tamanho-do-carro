import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { cars } from '../data/cars'
import { curatedCollections } from '../data/collections'
import { GENERATION_LINEAGES } from '../lib/generationEvolution'
import { CuratedCollections } from './CuratedCollections'

const catalogById = new Map(cars.map((car) => [car.id, car]))

describe('CuratedCollections', () => {
  it('renders ready-made collections with car chips', () => {
    render(
      <CuratedCollections
        catalogById={catalogById}
        onComparePair={vi.fn()}
        onOpenLineup={vi.fn()}
      />,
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
      <CuratedCollections
        catalogById={catalogById}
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
      <CuratedCollections
        catalogById={catalogById}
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

  it('renders the generation-evolution showcase with lineage pills', () => {
    render(
      <CuratedCollections
        catalogById={catalogById}
        onComparePair={vi.fn()}
      />,
    )

    expect(screen.getByTestId('generation-evolution')).toBeInTheDocument()
    expect(
      screen.getByRole('heading', {
        name: /Evolução das Gerações no Brasil/i,
      }),
    ).toBeInTheDocument()

    for (const lineage of GENERATION_LINEAGES) {
      expect(
        screen.getByTestId(`generation-evolution-pill-${lineage.id}`),
      ).toBeInTheDocument()
    }
  })

  it('switches lineage and compares 1ª × Atual via onComparePair', async () => {
    const user = userEvent.setup()
    const onComparePair = vi.fn()
    const target = GENERATION_LINEAGES.find((l) => l.id === 'ford-ka')!

    render(
      <CuratedCollections
        catalogById={catalogById}
        onComparePair={onComparePair}
      />,
    )

    await user.click(
      screen.getByTestId(`generation-evolution-pill-${target.id}`),
    )

    expect(
      screen.getByTestId(`generation-evolution-panel-${target.id}`),
    ).toBeInTheDocument()
    expect(screen.getByTestId('generation-evolution-headline')).toBeInTheDocument()

    await user.click(screen.getByTestId('generation-evolution-compare'))
    expect(onComparePair).toHaveBeenCalledWith(
      target.carIds[0],
      target.carIds[target.carIds.length - 1],
    )
  })
})
