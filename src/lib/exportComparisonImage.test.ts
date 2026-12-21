import { afterEach, describe, expect, it, vi } from 'vitest'
import { getCarById } from '../data/cars'
import {
  buildComparisonExportSvg,
  buildLineupExportSvg,
  comparisonExportBasename,
  downloadComparisonImage,
  downloadLineupImage,
  lineupExportBasename,
} from './exportComparisonImage'

const dolphinMini = getCarById('byd-dolphin-mini')!
const kwid = getCarById('renault-kwid')!
const haval = getCarById('gwm-haval-h6')!
const jetour = getCarById('jetour-t2')!

describe('exportComparisonImage', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('builds a deterministic filename basename', () => {
    expect(comparisonExportBasename(dolphinMini.id, kwid.id, 'side')).toBe(
      'byd-dolphin-mini-vs-renault-kwid-side',
    )
  })

  it('serializes titles, callouts, deltas and watermark into SVG', () => {
    const svg = buildComparisonExportSvg({
      car1: dolphinMini,
      car2: kwid,
      view: 'side',
      mode: 'side-by-side',
    })

    expect(svg).toContain('BYD Dolphin Mini vs Renault Kwid')
    expect(svg).toContain('Carro 1 · BYD Dolphin Mini')
    expect(svg).toContain('Carro 2 · Renault Kwid')
    expect(svg).toContain('Comprimento:')
    expect(svg).toContain('Δ Comprimento:')
    expect(svg).toContain('tamanhodocarro')
  })

  it('includes human silhouette and wheelbase overlays when requested', () => {
    const svg = buildComparisonExportSvg({
      car1: dolphinMini,
      car2: kwid,
      view: 'side',
      mode: 'overlay',
      showHuman: true,
      humanHeightMm: 1750,
      showWheelbaseClearance: true,
    })

    expect(svg).toContain('export-human-scale')
    expect(svg).toContain('1,75 m')
    expect(svg).toContain('export-wheelbase-clearance')
    expect(svg).toContain('lombada 10 cm')
  })

  it('omits wheelbase overlays outside Lateral view even when requested', () => {
    const svg = buildComparisonExportSvg({
      car1: dolphinMini,
      car2: kwid,
      view: 'front',
      showHuman: true,
      showWheelbaseClearance: true,
    })

    expect(svg).toContain('export-human-scale')
    expect(svg).not.toContain('export-wheelbase-clearance')
  })

  it('exports Superior view with footprint callouts and optional parking bay', () => {
    const svg = buildComparisonExportSvg({
      car1: dolphinMini,
      car2: kwid,
      view: 'top',
      mode: 'overlay',
      showParkingSpot: true,
    })

    expect(svg).toContain('Vista Superior')
    expect(svg).toContain('Área:')
    expect(svg).toContain('Largura (sem):')
    expect(svg).toContain('export-parking-spot')
    expect(svg).toContain('Vaga 2,50 × 5,00 m')
    expect(comparisonExportBasename(dolphinMini.id, kwid.id, 'top')).toBe(
      'byd-dolphin-mini-vs-renault-kwid-top',
    )
  })

  it('omits the parking bay outside Superior view even when requested', () => {
    const svg = buildComparisonExportSvg({
      car1: dolphinMini,
      car2: kwid,
      view: 'side',
      showParkingSpot: true,
    })
    expect(svg).not.toContain('export-parking-spot')
  })

  it('falls back to SVG download when canvas PNG export is unavailable', async () => {
    const createObjectURL = vi.fn((blob: Blob) => {
      expect(blob.type).toContain('image/svg+xml')
      return 'blob:comparison'
    })
    const revokeObjectURL = vi.fn()
    vi.stubGlobal('URL', {
      ...URL,
      createObjectURL,
      revokeObjectURL,
    })

    const click = vi.fn()
    HTMLAnchorElement.prototype.click = click
    HTMLCanvasElement.prototype.getContext = vi.fn(() => null)

    const format = await downloadComparisonImage({
      car1: dolphinMini,
      car2: kwid,
      view: 'front',
    })

    expect(format).toBe('svg')
    expect(click).toHaveBeenCalled()
    expect(createObjectURL).toHaveBeenCalled()
  })
})

describe('lineup export', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('builds a multi-id filename basename', () => {
    expect(
      lineupExportBasename(
        [dolphinMini.id, kwid.id, haval.id],
        'side',
      ),
    ).toBe('byd-dolphin-mini-vs-renault-kwid-vs-gwm-haval-h6-side')
  })

  it('serializes all cars, layout label and watermark into SVG', () => {
    const svg = buildLineupExportSvg({
      cars: [dolphinMini, kwid, haval, jetour],
      view: 'side',
      layout: 'side-by-side',
    })

    expect(svg).toContain('BYD Dolphin Mini')
    expect(svg).toContain('Renault Kwid')
    expect(svg).toContain('GWM Haval H6')
    expect(svg).toContain('Jetour T2')
    expect(svg).toContain('Lado a lado')
    expect(svg).toContain('tamanhodocarro')
  })

  it('supports stacked-rear layout labeling', () => {
    const svg = buildLineupExportSvg({
      cars: [dolphinMini, kwid],
      view: 'front',
      layout: 'stacked-rear',
    })
    expect(svg).toContain('Empilhado')
    expect(svg).toContain('Vista Frontal')
  })

  it('falls back to SVG download for lineup when PNG is unavailable', async () => {
    const createObjectURL = vi.fn((blob: Blob) => {
      expect(blob.type).toContain('image/svg+xml')
      return 'blob:lineup'
    })
    vi.stubGlobal('URL', {
      ...URL,
      createObjectURL,
      revokeObjectURL: vi.fn(),
    })
    const click = vi.fn()
    HTMLAnchorElement.prototype.click = click
    HTMLCanvasElement.prototype.getContext = vi.fn(() => null)

    const format = await downloadLineupImage({
      cars: [dolphinMini, kwid, haval],
      view: 'rear',
    })

    expect(format).toBe('svg')
    expect(click).toHaveBeenCalled()
  })
})
