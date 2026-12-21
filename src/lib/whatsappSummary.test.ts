import { describe, expect, it } from 'vitest'
import { getCarById } from '../data/cars'
import type { CarModel } from '../types/car'
import {
  buildWhatsAppShareUrl,
  buildWhatsAppVerdict,
  formatSignedMmDelta,
  formatSignedUnitDelta,
  formatWhatsAppComparison,
  whatsappCarName,
} from './whatsappSummary'

const dolphinMini = getCarById('byd-dolphin-mini')!
const kwid = getCarById('renault-kwid')!

const SHARE_URL =
  'https://codykoinabox.github.io/tamanho-do-carro/?c1=byd-dolphin-mini&c2=renault-kwid'

function cloneCar(
  car: CarModel,
  dims: Partial<CarModel['dimensions']>,
): CarModel {
  return {
    ...car,
    dimensions: { ...car.dimensions, ...dims },
  }
}

describe('whatsappCarName', () => {
  it('joins brand and model', () => {
    expect(whatsappCarName(dolphinMini)).toBe('BYD Dolphin Mini')
    expect(whatsappCarName(kwid)).toBe('Renault Kwid')
  })
})

describe('formatSignedMmDelta', () => {
  it('formats positive, negative, and zero millimeter deltas in pt-BR', () => {
    expect(formatSignedMmDelta(4075, 3731)).toBe('+344 mm')
    expect(formatSignedMmDelta(3731, 4075)).toBe('−344 mm')
    expect(formatSignedMmDelta(4000, 4000)).toBe('0 mm')
  })

  it('returns null when either side is missing', () => {
    expect(formatSignedMmDelta(undefined, 180)).toBeNull()
    expect(formatSignedMmDelta(180, undefined)).toBeNull()
    expect(formatSignedMmDelta(undefined, undefined)).toBeNull()
  })
})

describe('formatSignedUnitDelta', () => {
  it('formats liter and kilogram deltas', () => {
    expect(formatSignedUnitDelta(330, 290, 'L')).toBe('+40 L')
    expect(formatSignedUnitDelta(290, 330, 'L')).toBe('−40 L')
    expect(formatSignedUnitDelta(1400, 850, 'kg')).toBe('+550 kg')
    expect(formatSignedUnitDelta(850, 850, 'kg')).toBe('0 kg')
  })

  it('returns null when either side is missing', () => {
    expect(formatSignedUnitDelta(undefined, 290, 'L')).toBeNull()
    expect(formatSignedUnitDelta(330, undefined, 'L')).toBeNull()
  })
})

describe('buildWhatsAppVerdict', () => {
  it('notes longer, wider, and bigger trunk when A leads', () => {
    const verdict = buildWhatsAppVerdict(dolphinMini, kwid)
    expect(verdict).toMatch(/^✅ O BYD Dolphin Mini/)
    expect(verdict).toMatch(/mais longo/)
    expect(verdict).toMatch(/mais largo/)
    expect(verdict).toMatch(/porta-malas maior/)
  })

  it('notes shorter / narrower when A is smaller', () => {
    const verdict = buildWhatsAppVerdict(kwid, dolphinMini)
    expect(verdict).toMatch(/mais curto/)
    expect(verdict).toMatch(/mais estreito/)
    expect(verdict).toMatch(/porta-malas menor/)
  })

  it('notes near-identical cars', () => {
    const twin = cloneCar(dolphinMini, {})
    expect(buildWhatsAppVerdict(dolphinMini, twin)).toMatch(
      /têm tamanho bem parecido/,
    )
  })

  it('mentions only trunk when linear sizes match', () => {
    const twin = cloneCar(dolphinMini, {
      trunkLiters: (dolphinMini.dimensions.trunkLiters ?? 300) + 80,
    })
    const verdict = buildWhatsAppVerdict(twin, dolphinMini)
    expect(verdict).toMatch(/tem porta-malas maior/)
    expect(verdict).not.toMatch(/mais longo|mais largo/)
  })
})

describe('formatWhatsAppComparison', () => {
  it('builds a crisp WhatsApp summary with header, dims, verdict, and link', () => {
    const text = formatWhatsAppComparison(dolphinMini, kwid, SHARE_URL)

    expect(text).toContain(
      '🚗 *BYD Dolphin Mini vs Renault Kwid* — Tamanho do Carro',
    )
    expect(text).toContain('*Comprimento:*')
    expect(text).toContain('4075 mm vs 3731 mm')
    expect(text).toContain('(Δ +344 mm)')
    expect(text).toContain('*Largura (c/ retrovisores):*')
    expect(text).toContain('2015 mm vs 1819 mm')
    expect(text).toContain('*Altura:*')
    expect(text).toContain('*Entre-eixos:*')
    expect(text).toContain('*Vão livre:*')
    expect(text).toContain('*Porta-malas:*')
    expect(text).toContain('330 L vs 290 L')
    expect(text).toContain('(Δ +40 L)')
    expect(text).toContain('*Peso:*')
    expect(text).toContain(
      `${(1400).toLocaleString('pt-BR')} kg vs ${(850).toLocaleString('pt-BR')} kg`,
    )
    expect(text).toMatch(/^✅ /m)
    expect(text).toContain(`🔗 Veja lado a lado: ${SHARE_URL}`)
  })

  it('uses WhatsApp bold markers around labels and the vs header', () => {
    const text = formatWhatsAppComparison(dolphinMini, kwid, SHARE_URL)
    expect(text).toMatch(/\*[^*]+\*/)
    expect(text).toContain('*BYD Dolphin Mini vs Renault Kwid*')
  })

  it('omits peso when both curb weights are missing', () => {
    const sparseA = cloneCar(dolphinMini, { curbWeightKg: undefined })
    const sparseB = cloneCar(kwid, { curbWeightKg: undefined })
    const text = formatWhatsAppComparison(sparseA, sparseB, SHARE_URL)

    expect(text).not.toContain('*Peso:*')
    expect(text).toContain('*Comprimento:*')
  })

  it('omits vão livre and porta-malas when both sides are missing', () => {
    const sparseA = cloneCar(dolphinMini, {
      groundClearanceMm: undefined,
      trunkLiters: undefined,
    })
    const sparseB = cloneCar(kwid, {
      groundClearanceMm: undefined,
      trunkLiters: undefined,
    })
    const text = formatWhatsAppComparison(sparseA, sparseB, SHARE_URL)

    expect(text).not.toContain('*Vão livre:*')
    expect(text).not.toContain('*Porta-malas:*')
  })

  it('falls back to body width when mirrors span is missing', () => {
    const noMirrorsA = cloneCar(dolphinMini, {
      widthWithMirrorsMm: undefined,
    })
    const noMirrorsB = cloneCar(kwid, { widthWithMirrorsMm: undefined })
    const text = formatWhatsAppComparison(noMirrorsA, noMirrorsB, SHARE_URL)

    expect(text).toContain('*Largura (c/ retrovisores):*')
    expect(text).toContain(
      `${dolphinMini.dimensions.widthMm.toLocaleString('pt-BR', { useGrouping: false })} mm vs ${kwid.dimensions.widthMm.toLocaleString('pt-BR', { useGrouping: false })} mm`,
    )
  })

  it('shows — when only one side has an optional value', () => {
    const sparseB = cloneCar(kwid, { curbWeightKg: undefined })
    const text = formatWhatsAppComparison(dolphinMini, sparseB, SHARE_URL)

    const weight = `${(1400).toLocaleString('pt-BR')} kg vs —`
    expect(text).toContain('*Peso:*')
    expect(text).toContain(weight)
    // Weight line should not invent a delta when B is missing
    expect(text).toMatch(new RegExp(`\\*Peso:\\* ${weight.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'm'))
  })
})

describe('buildWhatsAppShareUrl', () => {
  it('builds a wa.me URL with encodeURIComponent text', () => {
    const text = '🚗 *A vs B* — Tamanho do Carro\n🔗 Veja: https://example.com/?x=1&y=2'
    const url = buildWhatsAppShareUrl(text)

    expect(url.startsWith('https://wa.me/?text=')).toBe(true)
    expect(url).toBe(`https://wa.me/?text=${encodeURIComponent(text)}`)
    expect(decodeURIComponent(url.slice('https://wa.me/?text='.length))).toBe(
      text,
    )
  })

  it('encodes spaces, newlines, and punctuation safely', () => {
    const text = 'linha 1\nlinha 2 & mais'
    const url = buildWhatsAppShareUrl(text)
    expect(url).not.toContain(' ')
    expect(url).not.toContain('\n')
    expect(url).toContain('%0A')
    expect(url).toContain('%26')
  })
})
