import { describe, expect, it } from 'vitest'
import { getCarById } from '../data/cars'
import type { CarModel } from '../types/car'
import {
  DEFAULT_DOUBLE_GARAGE_LENGTH_MM,
  DEFAULT_DOUBLE_GARAGE_WIDTH_MM,
  DOUBLE_GARAGE_LENGTH_MAX_MM,
  DOUBLE_GARAGE_LENGTH_MIN_MM,
  DOUBLE_GARAGE_PRESETS,
  DOUBLE_GARAGE_PRESET_BY_ID,
  DOUBLE_GARAGE_STATUS_LABELS,
  DOUBLE_GARAGE_THRESHOLDS,
  DOUBLE_GARAGE_WIDTH_MAX_MM,
  DOUBLE_GARAGE_WIDTH_MIN_MM,
  ESTIMATED_MIRROR_OVERHANG_MM,
  FOLDED_MIRROR_ALLOWANCE_MM,
  GAP_SPLIT,
  carSpecFromModel,
  classifyDoubleGarageFit,
  clampDoubleGarageLengthMm,
  clampDoubleGarageWidthMm,
  doubleGarageVerdict,
  evaluateDoubleGarageFit,
  formatCmNumber,
  resolveDoubleGarageWidthMm,
  splitHorizontalGaps,
  type Car,
} from './doubleGarageFit'

const dolphinMini = getCarById('byd-dolphin-mini')!
const kwid = getCarById('renault-kwid')!
const hilux = getCarById('toyota-hilux')!
const shark = getCarById('byd-shark')!

function asSpec(car: CarModel): Car {
  return carSpecFromModel(car)
}

describe('DOUBLE_GARAGE_PRESETS', () => {
  it('lists Brazilian side-by-side double garage sizes in pt-BR', () => {
    expect(DOUBLE_GARAGE_PRESETS).toEqual([
      {
        id: 'condominio-estreita',
        label: 'Vaga dupla condomínio (4,60 × 5,00 m)',
        widthMm: 4600,
        lengthMm: 5000,
      },
      {
        id: 'casa-padrao',
        label: 'Garagem dupla padrão (5,20 × 5,50 m)',
        widthMm: 5200,
        lengthMm: 5500,
      },
      {
        id: 'casa-ampla',
        label: 'Garagem ampla (6,00 × 6,00 m)',
        widthMm: 6000,
        lengthMm: 6000,
      },
    ])
    expect(DEFAULT_DOUBLE_GARAGE_WIDTH_MM).toBe(5200)
    expect(DEFAULT_DOUBLE_GARAGE_LENGTH_MM).toBe(5500)
    expect(DOUBLE_GARAGE_PRESET_BY_ID['casa-padrao'].widthMm).toBe(5200)
    expect(GAP_SPLIT.wallRatio + GAP_SPLIT.centerRatio + GAP_SPLIT.wallRatio).toBe(
      1,
    )
  })
})

describe('resolveDoubleGarageWidthMm', () => {
  it('uses body width + 60 mm when mirrors are folded', () => {
    const resolved = resolveDoubleGarageWidthMm(asSpec(dolphinMini), true)
    expect(resolved.widthMm).toBe(
      dolphinMini.dimensions.widthMm + FOLDED_MIRROR_ALLOWANCE_MM,
    )
    expect(resolved.exact).toBe(false)
  })

  it('uses catalog widthWithMirrorsMm when mirrors are open', () => {
    const resolved = resolveDoubleGarageWidthMm(asSpec(dolphinMini), false)
    expect(resolved.widthMm).toBe(dolphinMini.dimensions.widthWithMirrorsMm)
    expect(resolved.exact).toBe(true)
  })

  it('estimates widthMm + 220 when widthWithMirrorsMm is missing', () => {
    const bare: Car = {
      lengthMm: 4000,
      widthMm: 1800,
    }
    const resolved = resolveDoubleGarageWidthMm(bare, false)
    expect(resolved.widthMm).toBe(1800 + ESTIMATED_MIRROR_OVERHANG_MM)
    expect(resolved.exact).toBe(false)
  })
})

describe('splitHorizontalGaps', () => {
  it('favors the center door gap with a 28/44/28 split', () => {
    const gaps = splitHorizontalGaps(1000)
    expect(gaps.wallGapAMm).toBeCloseTo(280)
    expect(gaps.centerGapMm).toBeCloseTo(440)
    expect(gaps.wallGapBMm).toBeCloseTo(280)
  })

  it('keeps proportional negative gaps when cars overflow the width', () => {
    const gaps = splitHorizontalGaps(-500)
    expect(gaps.wallGapAMm).toBeCloseTo(-140)
    expect(gaps.centerGapMm).toBeCloseTo(-220)
    expect(gaps.wallGapBMm).toBeCloseTo(-140)
  })
})

describe('clampDoubleGarage dimensions', () => {
  it('clamps width and length to slider ranges on 50 mm steps', () => {
    expect(clampDoubleGarageWidthMm(3500)).toBe(DOUBLE_GARAGE_WIDTH_MIN_MM)
    expect(clampDoubleGarageWidthMm(8000)).toBe(DOUBLE_GARAGE_WIDTH_MAX_MM)
    expect(clampDoubleGarageWidthMm(5230)).toBe(5250)
    expect(clampDoubleGarageWidthMm(Number.NaN)).toBe(
      DEFAULT_DOUBLE_GARAGE_WIDTH_MM,
    )

    expect(clampDoubleGarageLengthMm(4000)).toBe(DOUBLE_GARAGE_LENGTH_MIN_MM)
    expect(clampDoubleGarageLengthMm(8000)).toBe(DOUBLE_GARAGE_LENGTH_MAX_MM)
    expect(clampDoubleGarageLengthMm(5520)).toBe(5500)
    expect(clampDoubleGarageLengthMm(Number.NaN)).toBe(
      DEFAULT_DOUBLE_GARAGE_LENGTH_MM,
    )
  })
})

describe('classifyDoubleGarageFit', () => {
  it('maps threshold bands to comfortable / tight / no-fit', () => {
    const c = DOUBLE_GARAGE_THRESHOLDS.comfortable
    const t = DOUBLE_GARAGE_THRESHOLDS.tight

    expect(
      classifyDoubleGarageFit({
        centerGapMm: c.centerGapMm,
        wallGapAMm: c.sideGapMm,
        wallGapBMm: c.sideGapMm,
        lengthClearanceAMm: c.lengthMarginMm,
        lengthClearanceBMm: c.lengthMarginMm,
        fitsPhysically: true,
      }),
    ).toBe('comfortable')

    expect(
      classifyDoubleGarageFit({
        centerGapMm: t.centerGapMm,
        wallGapAMm: t.sideGapMm,
        wallGapBMm: t.sideGapMm,
        lengthClearanceAMm: t.lengthMarginMm,
        lengthClearanceBMm: t.lengthMarginMm,
        fitsPhysically: true,
      }),
    ).toBe('tight')

    expect(
      classifyDoubleGarageFit({
        centerGapMm: t.centerGapMm - 1,
        wallGapAMm: t.sideGapMm,
        wallGapBMm: t.sideGapMm,
        lengthClearanceAMm: t.lengthMarginMm,
        lengthClearanceBMm: t.lengthMarginMm,
        fitsPhysically: true,
      }),
    ).toBe('no-fit')

    expect(
      classifyDoubleGarageFit({
        centerGapMm: 800,
        wallGapAMm: 500,
        wallGapBMm: 500,
        lengthClearanceAMm: 400,
        lengthClearanceBMm: 400,
        fitsPhysically: false,
      }),
    ).toBe('comfortable')

    expect(
      classifyDoubleGarageFit({
        centerGapMm: 400,
        wallGapAMm: 200,
        wallGapBMm: 200,
        lengthClearanceAMm: 150,
        lengthClearanceBMm: 150,
        fitsPhysically: false,
      }),
    ).toBe('no-fit')
  })
})

describe('doubleGarageVerdict / formatCmNumber', () => {
  it('formats Portuguese verdicts with exact centimeter values', () => {
    expect(formatCmNumber(850)).toBe('85')
    expect(formatCmNumber(-120)).toBe('12')

    expect(
      doubleGarageVerdict('comfortable', {
        centerGapMm: 850,
        wallGapAMm: 450,
        wallGapBMm: 450,
        lengthClearanceAMm: 400,
        lengthClearanceBMm: 500,
        remainingWidthMm: 1750,
      }),
    ).toBe(
      'Cabem com folga — vão central 85 cm · laterais 45 cm · comprimento 40 cm',
    )

    expect(
      doubleGarageVerdict('tight', {
        centerGapMm: 420,
        wallGapAMm: 180,
        wallGapBMm: 200,
        lengthClearanceAMm: 150,
        lengthClearanceBMm: 200,
        remainingWidthMm: 800,
      }),
    ).toBe(
      'Cabem apertados — vão central 42 cm · laterais 18 cm · comprimento 15 cm',
    )

    expect(
      doubleGarageVerdict('no-fit', {
        centerGapMm: -100,
        wallGapAMm: -50,
        wallGapBMm: -50,
        lengthClearanceAMm: 200,
        lengthClearanceBMm: 200,
        remainingWidthMm: -200,
      }),
    ).toBe('Não cabem juntos — faltam 20 cm na largura')

    expect(
      doubleGarageVerdict('no-fit', {
        centerGapMm: 400,
        wallGapAMm: 200,
        wallGapBMm: 200,
        lengthClearanceAMm: -150,
        lengthClearanceBMm: 50,
        remainingWidthMm: 800,
      }),
    ).toBe('Não cabem juntos — faltam 15 cm no comprimento')
  })
})

describe('evaluateDoubleGarageFit', () => {
  it('marks city hatches as tight in a casa-padrão bay with open mirrors', () => {
    const result = evaluateDoubleGarageFit(
      asSpec(dolphinMini),
      asSpec(kwid),
      5200,
      5500,
      false,
    )

    expect(result.effectiveWidthAMm).toBe(
      dolphinMini.dimensions.widthWithMirrorsMm,
    )
    expect(result.effectiveWidthBMm).toBe(kwid.dimensions.widthWithMirrorsMm)
    expect(result.mirrorWidthExactA).toBe(true)
    expect(result.mirrorWidthExactB).toBe(true)

    const remaining =
      5200 -
      dolphinMini.dimensions.widthWithMirrorsMm! -
      kwid.dimensions.widthWithMirrorsMm!
    expect(result.remainingWidthMm).toBe(remaining)
    expect(result.centerGapMm).toBeCloseTo(remaining * GAP_SPLIT.centerRatio)
    expect(result.wallGapAMm).toBeCloseTo(remaining * GAP_SPLIT.wallRatio)
    expect(result.wallGapBMm).toBeCloseTo(remaining * GAP_SPLIT.wallRatio)
    expect(result.lengthClearanceAMm).toBe(5500 - dolphinMini.dimensions.lengthMm)
    expect(result.lengthClearanceBMm).toBe(5500 - kwid.dimensions.lengthMm)
    expect(result.fitsPhysically).toBe(true)
    expect(result.status).toBe('tight')
    expect(result.statusLabel).toBe(DOUBLE_GARAGE_STATUS_LABELS.tight)
    expect(result.verdict).toMatch(/Cabem apertados/)
  })

  it('marks the same hatches as comfortable in an ampla 6×6 m bay', () => {
    const result = evaluateDoubleGarageFit(
      asSpec(dolphinMini),
      asSpec(kwid),
      6000,
      6000,
      false,
    )
    expect(result.status).toBe('comfortable')
    expect(result.statusLabel).toBe(DOUBLE_GARAGE_STATUS_LABELS.comfortable)
    expect(result.centerGapMm).toBeGreaterThanOrEqual(
      DOUBLE_GARAGE_THRESHOLDS.comfortable.centerGapMm,
    )
    expect(result.verdict).toMatch(/Cabem com folga/)
  })

  it('improves a condo bay from no-fit to tight when mirrors are folded', () => {
    const open = evaluateDoubleGarageFit(
      asSpec(dolphinMini),
      asSpec(kwid),
      4600,
      5000,
      false,
    )
    const folded = evaluateDoubleGarageFit(
      asSpec(dolphinMini),
      asSpec(kwid),
      4600,
      5000,
      true,
    )

    expect(open.status).toBe('no-fit')
    expect(folded.effectiveWidthAMm).toBe(
      dolphinMini.dimensions.widthMm + FOLDED_MIRROR_ALLOWANCE_MM,
    )
    expect(folded.effectiveWidthBMm).toBe(
      kwid.dimensions.widthMm + FOLDED_MIRROR_ALLOWANCE_MM,
    )
    expect(folded.remainingWidthMm).toBeGreaterThan(open.remainingWidthMm)
    expect(folded.status).toBe('tight')
  })

  it('returns no-fit when pickups overflow length in a condo bay', () => {
    const result = evaluateDoubleGarageFit(
      asSpec(hilux),
      asSpec(shark),
      5200,
      5000,
      false,
    )
    expect(result.lengthClearanceAMm).toBeLessThan(0)
    expect(result.fitsPhysically).toBe(false)
    expect(result.status).toBe('no-fit')
    expect(result.verdict).toMatch(/comprimento/)
  })

  it('returns no-fit when combined widths exceed a narrow bay', () => {
    const wide: Car = {
      lengthMm: 4000,
      widthMm: 2000,
      widthWithMirrorsMm: 2300,
    }
    const result = evaluateDoubleGarageFit(wide, wide, 4000, 5500, false)
    expect(result.remainingWidthMm).toBeLessThan(0)
    expect(result.fitsPhysically).toBe(false)
    expect(result.status).toBe('no-fit')
    expect(result.verdict).toMatch(/largura/)
  })
})
