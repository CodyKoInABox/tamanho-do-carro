import { afterEach, describe, expect, it, vi } from 'vitest'
import { getCarById } from '../data/cars'
import {
  buildSpecDeltaCards,
  carDisplayName,
  formatSignedCmDelta,
  formatSignedLiterDelta,
  formatSignedMmDelta,
  layoutSocialShareCard,
  SOCIAL_CAR_A_COLOR,
  SOCIAL_CAR_B_COLOR,
  SOCIAL_SHARE_SIZES,
  SOCIAL_SHARE_WATERMARK,
  socialShareBasename,
  socialShareCardSize,
  type CarSpec,
} from './socialShareCard'

const dolphinMini = getCarById('byd-dolphin-mini')!
const kwid = getCarById('renault-kwid')!

describe('socialShareCard helpers', () => {
  it('exposes 16:9 and 9:16 canvas sizes', () => {
    expect(socialShareCardSize('landscape')).toEqual(SOCIAL_SHARE_SIZES.landscape)
    expect(socialShareCardSize('stories')).toEqual(SOCIAL_SHARE_SIZES.stories)
    expect(SOCIAL_SHARE_SIZES.landscape).toEqual({ width: 1200, height: 675 })
    expect(SOCIAL_SHARE_SIZES.stories).toEqual({ width: 1080, height: 1920 })
  })

  it('builds download basenames with format suffix', () => {
    expect(socialShareBasename(dolphinMini.id, kwid.id, 'landscape')).toBe(
      'tamanho-do-carro-byd-dolphin-mini-vs-renault-kwid-landscape',
    )
    expect(socialShareBasename(dolphinMini.id, kwid.id, 'stories')).toBe(
      'tamanho-do-carro-byd-dolphin-mini-vs-renault-kwid-stories',
    )
  })

  it('formats display names and watermark', () => {
    expect(carDisplayName(dolphinMini)).toBe('BYD Dolphin Mini')
    expect(SOCIAL_SHARE_WATERMARK).toBe('codykoinabox.github.io/tamanho-do-carro')
    expect(SOCIAL_CAR_A_COLOR).toBe('#0f766e')
    expect(SOCIAL_CAR_B_COLOR).toBe('#c2410c')
  })

  it('formats signed cm / mm / liter deltas in pt-BR', () => {
    expect(formatSignedCmDelta(4000, 3800)).toBe('+20,0 cm')
    expect(formatSignedCmDelta(3800, 4000)).toBe('−20,0 cm')
    expect(formatSignedCmDelta(4000, 4000)).toBe('0,0 cm')

    expect(formatSignedMmDelta(180, 165)).toBe('+15 mm')
    expect(formatSignedMmDelta(165, 180)).toBe('−15 mm')
    expect(formatSignedMmDelta(undefined, 180)).toBe('—')

    expect(formatSignedLiterDelta(440, 400)).toBe('+40 L')
    expect(formatSignedLiterDelta(400, 440)).toBe('−40 L')
    expect(formatSignedLiterDelta(undefined, 400)).toBe('—')
  })

  it('builds the six key spec delta cards', () => {
    const cards = buildSpecDeltaCards(dolphinMini, kwid)
    expect(cards).toHaveLength(6)
    expect(cards.map((c) => c.id)).toEqual([
      'length',
      'width',
      'height',
      'wheelbase',
      'trunk',
      'clearance',
    ])
    expect(cards.map((c) => c.label)).toEqual([
      'Comprimento',
      'Largura',
      'Altura',
      'Entre-eixos',
      'Porta-malas',
      'Vão livre',
    ])

    const length = cards[0]!
    expect(length.valueA).toContain('mm')
    expect(length.valueB).toContain('mm')
    expect(length.delta).toMatch(/cm$/)
    expect(length.sign).toBe(
      Math.sign(dolphinMini.dimensions.lengthMm - kwid.dimensions.lengthMm) as
        | -1
        | 0
        | 1,
    )
  })

  it('handles missing optional trunk / clearance without throwing', () => {
    const sparseA = {
      ...dolphinMini,
      dimensions: {
        ...dolphinMini.dimensions,
        trunkLiters: undefined,
        groundClearanceMm: undefined,
      },
    } satisfies CarSpec
    const sparseB = {
      ...kwid,
      dimensions: {
        ...kwid.dimensions,
        trunkLiters: undefined,
        groundClearanceMm: undefined,
      },
    } satisfies CarSpec

    const cards = buildSpecDeltaCards(sparseA, sparseB)
    const trunk = cards.find((c) => c.id === 'trunk')!
    const clearance = cards.find((c) => c.id === 'clearance')!
    expect(trunk.valueA).toBe('—')
    expect(trunk.delta).toBe('—')
    expect(clearance.valueB).toBe('—')
    expect(clearance.delta).toBe('—')
    expect(trunk.sign).toBe(0)
  })

  it('computes layout regions for landscape and stories', () => {
    const landscape = layoutSocialShareCard('landscape')
    expect(landscape.width).toBe(1200)
    expect(landscape.height).toBe(675)
    expect(landscape.specs.columns).toBe(3)
    expect(landscape.specs.rows).toBe(2)
    expect(landscape.stage.width).toBeGreaterThan(0)
    expect(landscape.footerY).toBeLessThan(landscape.height)

    const stories = layoutSocialShareCard('stories')
    expect(stories.width).toBe(1080)
    expect(stories.height).toBe(1920)
    expect(stories.specs.columns).toBe(2)
    expect(stories.specs.rows).toBe(3)
    expect(stories.stage.y).toBeGreaterThan(landscape.stage.y)
  })
})

describe('renderSocialShareCard (canvas smoke)', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('draws onto a canvas with the expected pixel size', async () => {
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
    const rotate = vi.fn()
    const setLineDash = vi.fn()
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
      rotate,
      setLineDash,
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

    // Path2D may be missing or incomplete in jsdom — stub a minimal ctor.
    const OriginalPath2D = globalThis.Path2D
    class Path2DStub {
      // Accept SVG path strings the same way as the browser Path2D ctor.
      constructor(path?: string) {
        void path
      }
    }
    vi.stubGlobal('Path2D', Path2DStub)

    const { renderSocialShareCard } = await import('./socialShareCard')
    const canvas = renderSocialShareCard({
      format: 'landscape',
      theme: 'dark',
      carA: dolphinMini,
      carB: kwid,
    })

    expect(canvas.width).toBe(1200)
    expect(canvas.height).toBe(675)
    expect(fillRect).toHaveBeenCalled()
    expect(fillText).toHaveBeenCalled()
    const drawnText = fillText.mock.calls.map((call) => String(call[0]))
    expect(drawnText.some((t) => t.includes('Tamanho do Carro'))).toBe(true)
    expect(drawnText.some((t) => t.includes('vs'))).toBe(true)
    expect(drawnText.some((t) => t.includes(SOCIAL_SHARE_WATERMARK))).toBe(true)

    if (OriginalPath2D) {
      vi.stubGlobal('Path2D', OriginalPath2D)
    }
  })
})
