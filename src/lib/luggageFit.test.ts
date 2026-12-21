import { describe, expect, it } from 'vitest'
import {
  DEFAULT_PACKING_EFFICIENCY,
  LUGGAGE_ITEMS,
  LUGGAGE_PRESETS,
  MAX_LUGGAGE_COUNT,
  applyLuggagePreset,
  clampLuggageCount,
  emptyLuggageCounts,
  evaluateLuggageFit,
  getLuggageItem,
  luggageStatusBadgeLabel,
  normalizeLuggageCounts,
  packingSegments,
  totalLuggageLiters,
} from './luggageFit'

describe('LUGGAGE_ITEMS catalog', () => {
  it('defines the eight Brazilian travel items with expected liters', () => {
    expect(LUGGAGE_ITEMS).toHaveLength(8)
    expect(getLuggageItem('mala-p')).toMatchObject({
      label: 'Mala P',
      description: 'Mala de bordo P',
      liters: 35,
    })
    expect(getLuggageItem('mala-m').liters).toBe(65)
    expect(getLuggageItem('mala-g').liters).toBe(100)
    expect(getLuggageItem('mochila').liters).toBe(25)
    expect(getLuggageItem('carrinho-bebe').liters).toBe(85)
    expect(getLuggageItem('cooler').liters).toBe(40)
    expect(getLuggageItem('praia').liters).toBe(30)
    expect(getLuggageItem('compras').liters).toBe(90)
  })

  it('exposes pt-BR descriptions for every item', () => {
    for (const item of LUGGAGE_ITEMS) {
      expect(item.description.length).toBeGreaterThan(2)
      expect(item.label.length).toBeGreaterThan(1)
      expect(item.liters).toBeGreaterThan(0)
    }
  })
})

describe('LUGGAGE_PRESETS', () => {
  it('includes the four Brazilian trip presets with expected loads', () => {
    expect(LUGGAGE_PRESETS.map((p) => p.id)).toEqual([
      'fim-de-semana',
      'praia-familia',
      'viagem-longa',
      'familia-bebe',
    ])

    expect(applyLuggagePreset('fim-de-semana')).toEqual({
      ...emptyLuggageCounts(),
      'mala-p': 2,
      mochila: 2,
    })
    expect(totalLuggageLiters(applyLuggagePreset('fim-de-semana'))).toBe(
      35 * 2 + 25 * 2,
    )

    expect(applyLuggagePreset('praia-familia')).toMatchObject({
      'mala-m': 2,
      cooler: 1,
      praia: 1,
      mochila: 2,
    })
    expect(totalLuggageLiters(applyLuggagePreset('praia-familia'))).toBe(
      65 * 2 + 40 + 30 + 25 * 2,
    )

    expect(applyLuggagePreset('viagem-longa')).toMatchObject({
      'mala-g': 2,
      'mala-m': 2,
      mochila: 2,
    })
    expect(totalLuggageLiters(applyLuggagePreset('viagem-longa'))).toBe(
      100 * 2 + 65 * 2 + 25 * 2,
    )

    expect(applyLuggagePreset('familia-bebe')).toMatchObject({
      'carrinho-bebe': 1,
      'mala-m': 2,
      'mala-p': 1,
      mochila: 1,
    })
    expect(totalLuggageLiters(applyLuggagePreset('familia-bebe'))).toBe(
      85 + 65 * 2 + 35 + 25,
    )
  })
})

describe('count helpers', () => {
  it('clamps counts into [0, MAX_LUGGAGE_COUNT]', () => {
    expect(clampLuggageCount(-3)).toBe(0)
    expect(clampLuggageCount(2.6)).toBe(3)
    expect(clampLuggageCount(99)).toBe(MAX_LUGGAGE_COUNT)
    expect(clampLuggageCount(Number.NaN)).toBe(0)
  })

  it('normalizes partial maps onto a full zeroed baseline', () => {
    expect(normalizeLuggageCounts({ 'mala-p': 2, compras: 99 })).toEqual({
      ...emptyLuggageCounts(),
      'mala-p': 2,
      compras: MAX_LUGGAGE_COUNT,
    })
  })
})

describe('evaluateLuggageFit', () => {
  it('returns unknown when trunk liters are missing or zero', () => {
    const missing = evaluateLuggageFit(undefined, { 'mala-p': 1 })
    expect(missing.status).toBe('unknown')
    expect(missing.usableLiters).toBeNull()
    expect(missing.remainingLiters).toBeNull()
    expect(missing.fillPercent).toBeNull()
    expect(missing.fillPercentRaw).toBeNull()
    expect(missing.totalItemLiters).toBe(35)
    expect(missing.verdict).toBe('Sem dado de porta-malas')

    const zero = evaluateLuggageFit(0, { mochila: 2 })
    expect(zero.status).toBe('unknown')
    expect(zero.verdict).toBe('Sem dado de porta-malas')
  })

  it('marks comfortable loads at or below 80% of usable capacity', () => {
    // 400 L × 0.85 = 340 usable; 2× Mala P + 2× Mochila = 120 L → ~35%
    const result = evaluateLuggageFit(400, applyLuggagePreset('fim-de-semana'))
    expect(DEFAULT_PACKING_EFFICIENCY).toBe(0.85)
    expect(result.usableLiters).toBe(340)
    expect(result.totalItemLiters).toBe(120)
    expect(result.remainingLiters).toBe(220)
    expect(result.fillPercentRaw).toBeCloseTo((120 / 340) * 100, 5)
    expect(result.fillPercent).toBeCloseTo((120 / 340) * 100, 5)
    expect(result.status).toBe('comfortable')
    expect(result.verdict).toBe('Cabe com folga')
    expect(luggageStatusBadgeLabel(result)).toBe('Cabe com folga')
  })

  it('marks tight loads between 80% and 100% of usable capacity', () => {
    // 200 L × 0.85 = 170 usable; 170 L of items → exactly 100%? use 81%
    // 3× Mala M = 195; too much. Use trunk 230 → usable 196; 3× Mala M = 195 → 99.5%
    const result = evaluateLuggageFit(230, { 'mala-m': 3 })
    expect(result.usableLiters).toBe(196)
    expect(result.totalItemLiters).toBe(195)
    expect(result.fillPercentRaw!).toBeGreaterThan(80)
    expect(result.fillPercentRaw!).toBeLessThanOrEqual(100)
    expect(result.status).toBe('tight')
    expect(result.verdict).toBe('No limite')
  })

  it('treats exactly 80% as comfortable (threshold is exclusive above 80)', () => {
    // usable 100 → 80 L is exactly 80%
    const result = evaluateLuggageFit(100 / 0.85, { cooler: 2 })
    expect(result.usableLiters).toBe(100)
    expect(result.totalItemLiters).toBe(80)
    expect(result.fillPercentRaw).toBeCloseTo(80, 5)
    expect(result.status).toBe('comfortable')
  })

  it('marks overflow above usable capacity and clamps fillPercent', () => {
    // 300 L × 0.85 = 255 usable; viagem longa = 380 L
    const result = evaluateLuggageFit(300, applyLuggagePreset('viagem-longa'))
    expect(result.usableLiters).toBe(255)
    expect(result.totalItemLiters).toBe(380)
    expect(result.remainingLiters).toBe(255 - 380)
    expect(result.fillPercentRaw!).toBeGreaterThan(100)
    expect(result.fillPercent).toBe(100)
    expect(result.status).toBe('overflow')
    expect(result.verdict).toBe(
      `Faltam ${Math.ceil(380 - 255).toLocaleString('pt-BR')} L`,
    )
  })

  it('respects a custom packing efficiency', () => {
    const result = evaluateLuggageFit(400, { 'mala-g': 1 }, 1)
    expect(result.usableLiters).toBe(400)
    expect(result.totalItemLiters).toBe(100)
    expect(result.status).toBe('comfortable')
  })

  it('falls back to default efficiency when given a non-positive value', () => {
    const result = evaluateLuggageFit(400, { 'mala-p': 1 }, 0)
    expect(result.usableLiters).toBe(Math.round(400 * DEFAULT_PACKING_EFFICIENCY))
  })
})

describe('packingSegments', () => {
  it('returns proportional segments ordered by catalog and skips zeros', () => {
    const counts = normalizeLuggageCounts({ 'mala-p': 2, mochila: 1, cooler: 0 })
    const segments = packingSegments(counts, 200)
    expect(segments).toEqual([
      {
        id: 'mala-p',
        label: 'Mala P',
        count: 2,
        liters: 70,
        percentOfUsable: (70 / 200) * 100,
      },
      {
        id: 'mochila',
        label: 'Mochila',
        count: 1,
        liters: 25,
        percentOfUsable: (25 / 200) * 100,
      },
    ])
  })

  it('falls back to total item liters when usable capacity is unknown', () => {
    const counts = { 'mala-m': 1, cooler: 1 }
    const segments = packingSegments(counts, null)
    const total = 65 + 40
    expect(segments[0]?.percentOfUsable).toBeCloseTo((65 / total) * 100, 5)
    expect(segments[1]?.percentOfUsable).toBeCloseTo((40 / total) * 100, 5)
  })
})
