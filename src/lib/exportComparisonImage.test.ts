import { afterEach, describe, expect, it, vi } from 'vitest'
import { getCarById } from '../data/cars'
import {
  buildComparisonExportSvg,
  comparisonExportBasename,
  downloadComparisonImage,
} from './exportComparisonImage'

const dolphinMini = getCarById('byd-dolphin-mini')!
const kwid = getCarById('renault-kwid')!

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
