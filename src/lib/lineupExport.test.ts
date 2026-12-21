import { afterEach, describe, expect, it, vi } from 'vitest'
import { getCarById } from '../data/cars'
import {
  LINEUP_EXPORT_BRAND,
  LINEUP_EXPORT_FILENAME,
  LINEUP_EXPORT_WIDTH,
  lineupExportSize,
  renderLineupExportCanvas,
} from './lineupExport'

const dolphinMini = getCarById('byd-dolphin-mini')!
const kwid = getCarById('renault-kwid')!
const haval = getCarById('gwm-haval-h6')!

describe('lineupExportSize', () => {
  it('defaults to 1600×900 for 2–3 cars and grows slightly for 4', () => {
    expect(lineupExportSize(2)).toEqual({
      width: LINEUP_EXPORT_WIDTH,
      height: 900,
    })
    expect(lineupExportSize(3)).toEqual({ width: 1600, height: 900 })
    expect(lineupExportSize(4)).toEqual({ width: 1600, height: 960 })
  })
})

describe('renderLineupExportCanvas (canvas smoke)', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('draws a branded high-res lineup canvas', async () => {
    const fillRect = vi.fn()
    const fillText = vi.fn()
    const measureText = vi.fn(() => ({ width: 80 }))
    const stroke = vi.fn()
    const fill = vi.fn()
    const beginPath = vi.fn()
    const moveTo = vi.fn()
    const lineTo = vi.fn()
    const arc = vi.fn()
    const arcTo = vi.fn()
    const closePath = vi.fn()
    const save = vi.fn()
    const restore = vi.fn()
    const translate = vi.fn()
    const scale = vi.fn()
    const createRadialGradient = vi.fn(() => ({
      addColorStop: vi.fn(),
    }))

    const ctx = {
      fillRect,
      fillText,
      measureText,
      stroke,
      fill,
      beginPath,
      moveTo,
      lineTo,
      arc,
      arcTo,
      closePath,
      save,
      restore,
      translate,
      scale,
      createRadialGradient,
      font: '',
      fillStyle: '',
      strokeStyle: '',
      lineWidth: 1,
      globalAlpha: 1,
      textAlign: 'left',
      textBaseline: 'alphabetic',
    }

    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
      ctx as unknown as CanvasRenderingContext2D,
    )

    const OriginalPath2D = globalThis.Path2D
    class Path2DStub {
      constructor(path?: string) {
        void path
      }
    }
    vi.stubGlobal('Path2D', Path2DStub)

    const canvas = renderLineupExportCanvas({
      cars: [dolphinMini, kwid, haval],
      theme: 'light',
    })

    expect(canvas.width).toBe(1600)
    expect(canvas.height).toBe(900)
    expect(fillRect).toHaveBeenCalled()
    expect(fillText).toHaveBeenCalled()
    const drawnText = fillText.mock.calls.map((call) => String(call[0]))
    expect(drawnText.some((t) => t.includes(LINEUP_EXPORT_BRAND))).toBe(true)
    expect(drawnText.some((t) => t.includes('Dolphin Mini'))).toBe(true)
    expect(drawnText.some((t) => t.includes('Kwid'))).toBe(true)
    expect(drawnText.some((t) => t.includes('1 m'))).toBe(true)
    expect(LINEUP_EXPORT_FILENAME).toBe('linha-tamanho-do-carro.png')

    if (OriginalPath2D) {
      vi.stubGlobal('Path2D', OriginalPath2D)
    }
  })
})
