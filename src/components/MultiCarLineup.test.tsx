import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../App'
import { getCarById } from '../data/cars'
import { lineupPresets } from '../data/presets'
import { getCarGraphicSizePx } from '../lib/carGraphic'
import { lineupPixelsPerMm } from '../lib/lineupScale'
import { MultiCarLineup } from './MultiCarLineup'

const downloadLineupImage = vi.hoisted(() =>
  vi.fn().mockResolvedValue('png' as const),
)
const downloadLineupScalePng = vi.hoisted(() =>
  vi.fn().mockResolvedValue('linha-tamanho-do-carro.png'),
)

vi.mock('../lib/exportComparisonImage', async () => {
  const actual = await vi.importActual<
    typeof import('../lib/exportComparisonImage')
  >('../lib/exportComparisonImage')
  return {
    ...actual,
    downloadLineupImage,
  }
})

vi.mock('../lib/lineupExport', async () => {
  const actual = await vi.importActual<typeof import('../lib/lineupExport')>(
    '../lib/lineupExport',
  )
  return {
    ...actual,
    downloadLineupScalePng,
  }
})

const dolphinMini = getCarById('byd-dolphin-mini')!
const yuanPro = getCarById('byd-yuan-pro')!
const haval = getCarById('gwm-haval-h6')!
const jetour = getCarById('jetour-t2')!

describe('MultiCarLineup', () => {
  it('preloads four Brazilian cars on a shared true-to-scale stage', () => {
    render(<MultiCarLineup />)

    expect(screen.getByTestId('multi-car-lineup')).toBeInTheDocument()
    expect(screen.getByTestId('lineup-stage')).toHaveAttribute(
      'data-car-count',
      '4',
    )
    expect(
      within(screen.getByTestId('lineup-slot-0')).getByText(/BYD Dolphin Mini/),
    ).toBeInTheDocument()
    expect(
      within(screen.getByTestId('lineup-slot-1')).getByText(/BYD Yuan Pro/),
    ).toBeInTheDocument()
    expect(
      within(screen.getByTestId('lineup-slot-2')).getByText(/GWM Haval H6/),
    ).toBeInTheDocument()
    expect(
      within(screen.getByTestId('lineup-slot-3')).getByText(/Jetour T2/),
    ).toBeInTheDocument()

    const expectedScale = lineupPixelsPerMm(
      [dolphinMini, yuanPro, haval, jetour],
      'side',
      720,
      40,
    )
    const stage = screen.getByTestId('lineup-stage')
    expect(stage).toHaveAttribute('data-scale', expectedScale.toFixed(6))

    for (let i = 0; i < 4; i += 1) {
      expect(screen.getByTestId(`lineup-graphic-${i}`)).toHaveAttribute(
        'data-scale',
        expectedScale.toFixed(6),
      )
    }

    const size = getCarGraphicSizePx(dolphinMini, 'side', expectedScale)
    expect(size.widthPx).toBeCloseTo(
      dolphinMini.dimensions.lengthMm * expectedScale,
      5,
    )
  })

  it('enforces min 2 / max 4 cars when removing and adding', async () => {
    const user = userEvent.setup()
    render(<MultiCarLineup />)

    await user.click(screen.getByTestId('lineup-remove-3'))
    expect(screen.getByTestId('lineup-stage')).toHaveAttribute(
      'data-car-count',
      '3',
    )
    expect(screen.getByTestId('lineup-add-car')).toBeInTheDocument()

    await user.click(screen.getByTestId('lineup-remove-2'))
    expect(screen.getByTestId('lineup-stage')).toHaveAttribute(
      'data-car-count',
      '2',
    )
    expect(screen.getByTestId('lineup-remove-0')).toBeDisabled()
    expect(screen.getByTestId('lineup-remove-1')).toBeDisabled()

    await user.click(screen.getByTestId('lineup-add-car'))
    expect(screen.getByTestId('car-picker-modal')).toBeInTheDocument()
    await user.type(screen.getByTestId('car-picker-search'), 'hilux')
    await user.click(screen.getByTestId('car-option-toyota-hilux'))
    expect(screen.getByTestId('lineup-stage')).toHaveAttribute(
      'data-car-count',
      '3',
    )

    await user.click(screen.getByTestId('lineup-add-car'))
    await user.type(screen.getByTestId('car-picker-search'), 'kwid')
    await user.click(screen.getByTestId('car-option-renault-kwid'))
    expect(screen.getByTestId('lineup-stage')).toHaveAttribute(
      'data-car-count',
      '4',
    )
    expect(screen.queryByTestId('lineup-add-car')).not.toBeInTheDocument()
    expect(screen.getByTestId('lineup-full-hint')).toBeInTheDocument()
  })

  it('switches views and layouts', async () => {
    const user = userEvent.setup()
    render(<MultiCarLineup />)

    const stage = screen.getByTestId('lineup-stage')
    expect(stage).toHaveAttribute('data-view', 'side')
    expect(stage).toHaveAttribute('data-layout', 'side-by-side')
    expect(screen.getByTestId('lineup-side-by-side')).toBeInTheDocument()

    const viewGroup = screen.getByRole('group', { name: 'Vista' })
    await user.click(within(viewGroup).getByRole('button', { name: 'Frontal' }))
    expect(stage).toHaveAttribute('data-view', 'front')

    await user.click(
      within(viewGroup).getByRole('button', { name: 'Traseira' }),
    )
    expect(stage).toHaveAttribute('data-view', 'rear')

    await user.click(
      within(viewGroup).getByRole('button', { name: 'Superior' }),
    )
    expect(stage).toHaveAttribute('data-view', 'top')

    await user.click(
      screen.getByRole('button', {
        name: 'Empilhado alinhado pela traseira',
      }),
    )
    expect(stage).toHaveAttribute('data-layout', 'stacked-rear')
    expect(screen.getByTestId('lineup-stacked')).toBeInTheDocument()
    expect(screen.getByTestId('lineup-graphic-0')).toHaveAttribute(
      'data-rear-aligned',
      'true',
    )

    await user.click(screen.getByRole('button', { name: 'Lado a lado' }))
    expect(stage).toHaveAttribute('data-layout', 'side-by-side')
    expect(screen.getByTestId('lineup-side-by-side')).toBeInTheDocument()
  })

  it('loads a lineup preset and highlights extremes in the specs matrix', async () => {
    const user = userEvent.setup()
    render(<MultiCarLineup />)

    const preset = lineupPresets.find((p) => p.id === 'linha-byd')!
    await user.click(screen.getByTestId('lineup-preset-linha-byd'))

    expect(screen.getByTestId('lineup-preset-linha-byd')).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(screen.getByTestId('lineup-stage')).toHaveAttribute(
      'data-car-count',
      String(preset.carIds.length),
    )
    expect(
      within(screen.getByTestId('lineup-slot-3')).getByText(/BYD Song Plus/),
    ).toBeInTheDocument()

    expect(screen.getByTestId('lineup-specs-matrix')).toBeInTheDocument()
    const lengthRow = screen.getByTestId('lineup-matrix-row-length')
    const cells = within(lengthRow).getAllByTestId(/lineup-matrix-length-/)
    const extremes = cells
      .map((cell) => cell.getAttribute('data-extreme'))
      .filter(Boolean)
    expect(extremes).toContain('max')
    expect(extremes).toContain('min')
    expect(screen.getByTestId('lineup-matrix-delta-length')).toBeInTheDocument()
  })

  it('reorders cars left and right', async () => {
    const user = userEvent.setup()
    render(<MultiCarLineup />)

    const firstBefore = screen.getByTestId('lineup-slot-0')
    expect(within(firstBefore).getByText(/BYD Dolphin Mini/)).toBeInTheDocument()

    await user.click(screen.getByTestId('lineup-move-right-0'))
    const firstAfter = screen.getByTestId('lineup-slot-0')
    expect(within(firstAfter).getByText(/BYD Yuan Pro/)).toBeInTheDocument()
  })

  it('exposes Copiar link, Baixar PNG and Baixar PNG da linha controls', async () => {
    const user = userEvent.setup()
    const onCopyLink = vi.fn().mockResolvedValue(undefined)
    downloadLineupImage.mockClear()
    downloadLineupImage.mockResolvedValue('png')
    downloadLineupScalePng.mockClear()
    downloadLineupScalePng.mockResolvedValue('linha-tamanho-do-carro.png')

    render(
      <MultiCarLineup
        onCopyLink={onCopyLink}
        carIds={[dolphinMini.id, yuanPro.id, haval.id]}
      />,
    )

    expect(screen.getByTestId('lineup-share-actions')).toBeInTheDocument()
    await user.click(screen.getByTestId('lineup-copy-link'))
    expect(onCopyLink).toHaveBeenCalledTimes(1)
    expect(screen.getByText('Link copiado!')).toBeInTheDocument()

    const download = screen.getByTestId('lineup-download-png')
    expect(download).toHaveTextContent('Baixar PNG')
    await user.click(download)
    expect(downloadLineupImage).toHaveBeenCalledTimes(1)
    expect(downloadLineupImage).toHaveBeenCalledWith(
      expect.objectContaining({
        view: 'side',
        layout: 'side-by-side',
        cars: expect.arrayContaining([
          expect.objectContaining({ id: dolphinMini.id }),
          expect.objectContaining({ id: yuanPro.id }),
          expect.objectContaining({ id: haval.id }),
        ]),
      }),
    )

    const scaleDownload = screen.getByTestId('lineup-download-scale-png')
    expect(scaleDownload).toHaveTextContent('Baixar PNG da linha')
    await user.click(scaleDownload)
    expect(downloadLineupScalePng).toHaveBeenCalledTimes(1)
    expect(downloadLineupScalePng).toHaveBeenCalledWith(
      expect.objectContaining({
        cars: expect.arrayContaining([
          expect.objectContaining({ id: dolphinMini.id }),
          expect.objectContaining({ id: yuanPro.id }),
          expect.objectContaining({ id: haval.id }),
        ]),
      }),
    )
  })

  it('reorders the lineup via Ordenar por tamanho pills', async () => {
    const user = userEvent.setup()
    const onCarIdsChange = vi.fn()
    // Shortest → longest among these three: dolphinMini, yuanPro, haval
    render(
      <MultiCarLineup
        carIds={[haval.id, dolphinMini.id, yuanPro.id]}
        onCarIdsChange={onCarIdsChange}
      />,
    )

    expect(screen.getByTestId('lineup-sort-bar')).toBeInTheDocument()
    await user.click(screen.getByTestId('lineup-sort-lengthMm'))
    expect(onCarIdsChange).toHaveBeenCalled()
    const sortedDesc = onCarIdsChange.mock.calls.at(-1)?.[0] as string[]
    expect(sortedDesc[0]).toBe(haval.id)

    await user.click(screen.getByTestId('lineup-sort-direction'))
    const sortedAsc = onCarIdsChange.mock.calls.at(-1)?.[0] as string[]
    expect(sortedAsc[0]).toBe(dolphinMini.id)
    expect(screen.getByTestId('lineup-sort-direction')).toHaveAttribute(
      'data-direction',
      'asc',
    )
  })

  it('calls onCompareFirstTwo with the first two lineup cars', async () => {
    const user = userEvent.setup()
    const onCompareFirstTwo = vi.fn()
    render(
      <MultiCarLineup
        carIds={['toyota-hilux', 'byd-shark', 'jeep-compass']}
        onCompareFirstTwo={onCompareFirstTwo}
      />,
    )

    await user.click(screen.getByTestId('lineup-compare-first-two'))
    expect(onCompareFirstTwo).toHaveBeenCalledWith('toyota-hilux', 'byd-shark')
  })
})

describe('App lineup tab', () => {
  beforeEach(() => {
    window.localStorage.clear()
    window.history.replaceState(null, '', '/')
    document.documentElement.classList.remove('dark')
  })

  afterEach(() => {
    window.history.replaceState(null, '', '/')
    window.localStorage.clear()
    vi.restoreAllMocks()
  })

  it('switches to the Linha (até 4) tab from the main navigation', async () => {
    const user = userEvent.setup()
    render(<App />)

    expect(screen.queryByTestId('multi-car-lineup')).not.toBeInTheDocument()
    await user.click(screen.getByTestId('tab-lineup'))
    expect(screen.getByTestId('tab-lineup')).toHaveAttribute(
      'aria-selected',
      'true',
    )
    expect(screen.getByTestId('multi-car-lineup')).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'Linha comparativa' }),
    ).toBeInTheDocument()
    expect(screen.queryByTestId('comparison-canvas')).not.toBeInTheDocument()
    expect(window.location.search).toContain('tab=linha')
    expect(window.location.search).toContain('cars=')
  })

  it('opens Linha with exact cars from ?tab=linha&cars=…', () => {
    window.history.replaceState(
      null,
      '',
      '/?tab=linha&cars=toyota-hilux,byd-shark,jeep-compass&lview=front&llayout=stacked',
    )
    render(<App />)

    expect(screen.getByTestId('tab-lineup')).toHaveAttribute(
      'aria-selected',
      'true',
    )
    expect(screen.getByTestId('multi-car-lineup')).toBeInTheDocument()
    expect(screen.getByTestId('lineup-stage')).toHaveAttribute(
      'data-car-count',
      '3',
    )
    expect(screen.getByTestId('lineup-stage')).toHaveAttribute(
      'data-view',
      'front',
    )
    expect(screen.getByTestId('lineup-stage')).toHaveAttribute(
      'data-layout',
      'stacked-rear',
    )
    expect(
      within(screen.getByTestId('lineup-slot-0')).getByText(/Toyota Hilux/),
    ).toBeInTheDocument()
    expect(
      within(screen.getByTestId('lineup-slot-1')).getByText(/BYD Shark/),
    ).toBeInTheDocument()
    expect(
      within(screen.getByTestId('lineup-slot-2')).getByText(/Jeep Compass/),
    ).toBeInTheDocument()
  })

  it('hides the Visual toggle when no lineup car has a cutout photo', () => {
    render(<MultiCarLineup carIds={[yuanPro.id, 'gwm-haval-h6']} />)
    expect(screen.queryByRole('group', { name: 'Visual' })).not.toBeInTheDocument()
    expect(
      screen.queryByTestId('lineup-photo-attribution'),
    ).not.toBeInTheDocument()
  })

  it('toggles Auto / Silhueta and photo attribution when a cutout is configured', async () => {
    const user = userEvent.setup()
    const originalSide = dolphinMini.visual.sideImageUrl
    const originalAttribution = dolphinMini.visual.photoAttribution
    const originalLicense = dolphinMini.visual.photoLicense
    const originalSource = dolphinMini.visual.photoSourceUrl
    dolphinMini.visual.sideImageUrl = 'https://example.com/dolphin-side.png'
    dolphinMini.visual.photoAttribution = 'Acervo demo'
    dolphinMini.visual.photoLicense = 'CC0-1.0'
    dolphinMini.visual.photoSourceUrl = 'https://example.com/dolphin'

    try {
      const { container } = render(
        <MultiCarLineup carIds={[dolphinMini.id, yuanPro.id]} />,
      )

      const visualGroup = screen.getByRole('group', { name: 'Visual' })
      expect(screen.getByTestId('lineup-stage')).toHaveAttribute(
        'data-visual',
        'auto',
      )
      expect(
        container.querySelector('img[data-render-mode="photo"]'),
      ).not.toBeNull()
      expect(screen.getByTestId('lineup-photo-attribution')).toHaveTextContent(
        /Acervo demo/,
      )
      expect(
        screen.getByRole('link', { name: 'Acervo demo' }),
      ).toHaveAttribute('href', 'https://example.com/dolphin')

      await user.click(
        within(visualGroup).getByRole('button', { name: 'Silhueta' }),
      )
      expect(screen.getByTestId('lineup-stage')).toHaveAttribute(
        'data-visual',
        'silhouette',
      )
      expect(container.querySelector('img[data-render-mode="photo"]')).toBeNull()
      expect(
        container.querySelector('svg[data-render-mode="silhouette"]'),
      ).not.toBeNull()
      expect(
        screen.queryByTestId('lineup-photo-attribution'),
      ).not.toBeInTheDocument()
    } finally {
      dolphinMini.visual.sideImageUrl = originalSide
      dolphinMini.visual.photoAttribution = originalAttribution
      dolphinMini.visual.photoLicense = originalLicense
      dolphinMini.visual.photoSourceUrl = originalSource
    }
  })

  it('copies a lineup share link and exports PNG from the Linha tab', async () => {
    const user = userEvent.setup()
    const writeText = vi.fn().mockResolvedValue(undefined)
    vi.stubGlobal('navigator', {
      ...navigator,
      clipboard: { writeText },
    })
    downloadLineupImage.mockClear()
    downloadLineupImage.mockResolvedValue('png')

    window.history.replaceState(
      null,
      '',
      '/?tab=linha&cars=byd-dolphin-mini,renault-kwid,gwm-haval-h6&lview=side&llayout=row',
    )
    render(<App />)

    await user.click(screen.getByTestId('lineup-copy-link'))
    expect(writeText).toHaveBeenCalled()
    const copied = String(writeText.mock.calls[0]![0])
    expect(copied).toContain('tab=linha')
    expect(copied).toContain('cars=byd-dolphin-mini')
    expect(copied).toContain('renault-kwid')
    expect(screen.getByText('Link copiado!')).toBeInTheDocument()

    await user.click(screen.getByTestId('lineup-download-png'))
    expect(downloadLineupImage).toHaveBeenCalled()
  })

  it('loads the first two lineup cars into Comparar via Comparar esses 2', async () => {
    const user = userEvent.setup()
    window.history.replaceState(
      null,
      '',
      '/?tab=linha&cars=toyota-hilux,byd-shark,jeep-compass&lview=side&llayout=row',
    )
    render(<App />)

    await user.click(screen.getByTestId('lineup-compare-first-two'))

    expect(screen.getByTestId('tab-compare')).toHaveAttribute(
      'aria-selected',
      'true',
    )
    const canvas = screen.getByTestId('comparison-canvas')
    expect(
      within(canvas).getByText(/Carro 1 · Toyota Hilux/),
    ).toBeInTheDocument()
    expect(
      within(canvas).getByText(/Carro 2 · BYD Shark/),
    ).toBeInTheDocument()
    expect(window.location.search).toContain('c1=toyota-hilux')
    expect(window.location.search).toContain('c2=byd-shark')
    expect(window.location.search).not.toContain('tab=')
  })
})
