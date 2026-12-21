import { describe, expect, it } from 'vitest'
import { getCarById } from '../data/cars'
import {
  CEILING_MAX_MM,
  CEILING_MIN_MM,
  CEILING_PRESETS,
  CEILING_PRESET_BY_ID,
  DEFAULT_CEILING_MM,
  ROOF_ACCESSORIES,
  ROOF_ACCESSORY_BY_ID,
  ROOF_CLEARANCE_THRESHOLDS,
  carSpecFromModel,
  classifyRoofClearanceStatus,
  clampCeilingMm,
  evaluateRoofClearance,
  formatClearanceCmNumber,
  roofClearanceTip,
  roofClearanceVerdictLabel,
  type RoofClearanceCar,
} from './roofClearance'

const dolphinMini = getCarById('byd-dolphin-mini')!
const hilux = getCarById('toyota-hilux')!
const kwid = getCarById('renault-kwid')!

const sedan: RoofClearanceCar = {
  id: 'test-sedan',
  brand: 'Test',
  model: 'Sedan',
  heightMm: 1450,
}

const tallSuv: RoofClearanceCar = {
  id: 'test-suv',
  brand: 'Test',
  model: 'SUV',
  heightMm: 1800,
}

describe('ROOF_ACCESSORIES', () => {
  it('lists Brazilian roof add-on presets with expected heights', () => {
    expect(ROOF_ACCESSORIES).toHaveLength(4)
    expect(ROOF_ACCESSORY_BY_ID.none).toMatchObject({
      label: 'Sem rack',
      heightMm: 0,
    })
    expect(ROOF_ACCESSORY_BY_ID.bars).toMatchObject({
      label: 'Rack + barras',
      heightMm: 120,
    })
    expect(ROOF_ACCESSORY_BY_ID.box).toMatchObject({
      label: 'Maleiro / bagageiro',
      heightMm: 400,
    })
    expect(ROOF_ACCESSORY_BY_ID.bike).toMatchObject({
      label: 'Bike no teto',
      heightMm: 950,
    })
  })
})

describe('CEILING_PRESETS', () => {
  it('lists Brazilian underground / shopping height limits', () => {
    expect(CEILING_PRESETS).toEqual([
      {
        id: 'subsolo-antigo',
        label: 'Subsolo antigo',
        chipLabel: '1,85 m',
        heightMm: 1850,
      },
      {
        id: 'shopping-padrao',
        label: 'Shopping padrão',
        chipLabel: '2,00 m',
        heightMm: 2000,
      },
      {
        id: 'condominio-predio',
        label: 'Condomínio / prédio',
        chipLabel: '2,10 m',
        heightMm: 2100,
      },
      {
        id: 'galpao-coberto',
        label: 'Galpão / coberto',
        chipLabel: '2,30 m',
        heightMm: 2300,
      },
    ])
    expect(DEFAULT_CEILING_MM).toBe(2000)
    expect(CEILING_MIN_MM).toBe(1600)
    expect(CEILING_MAX_MM).toBe(2600)
    expect(CEILING_PRESET_BY_ID['shopping-padrao'].heightMm).toBe(2000)
  })
})

describe('classifyRoofClearanceStatus', () => {
  it('maps clearance thresholds to comfortable / tight / danger / hit', () => {
    expect(ROOF_CLEARANCE_THRESHOLDS.comfortableMm).toBe(150)
    expect(ROOF_CLEARANCE_THRESHOLDS.tightMm).toBe(40)

    expect(classifyRoofClearanceStatus(150)).toBe('comfortable')
    expect(classifyRoofClearanceStatus(320)).toBe('comfortable')
    expect(classifyRoofClearanceStatus(149)).toBe('tight')
    expect(classifyRoofClearanceStatus(40)).toBe('tight')
    expect(classifyRoofClearanceStatus(39)).toBe('danger')
    expect(classifyRoofClearanceStatus(0)).toBe('danger')
    expect(classifyRoofClearanceStatus(-1)).toBe('hit')
    expect(classifyRoofClearanceStatus(-120)).toBe('hit')
  })
})

describe('verdict labels and tips', () => {
  it('formats Portuguese verdicts for each status', () => {
    expect(formatClearanceCmNumber(320)).toBe('32')
    expect(roofClearanceVerdictLabel('comfortable', 320)).toBe('Folga de 32 cm')
    expect(roofClearanceVerdictLabel('tight', 70)).toBe('Passa apertado (7 cm)')
    expect(roofClearanceVerdictLabel('danger', 30)).toBe('Passa raspando (3 cm)')
    expect(roofClearanceVerdictLabel('hit', -120)).toBe(
      'Bate no teto por 12 cm!',
    )
  })

  it('returns a practical tip per status', () => {
    expect(roofClearanceTip('comfortable')).toMatch(/tranquilo/i)
    expect(roofClearanceTip('tight')).toMatch(/devagar/i)
    expect(roofClearanceTip('danger')).toMatch(/raspar/i)
    expect(roofClearanceTip('hit')).toMatch(/Não entre/i)
  })
})

describe('evaluateRoofClearance', () => {
  it('computes total height, clearance, and comfortable status', () => {
    // 1450 + 0 = 1450; ceiling 2000 → clearance 550 → comfortable
    const result = evaluateRoofClearance(sedan, 2000, 'none')
    expect(result.carHeightMm).toBe(1450)
    expect(result.accessoryHeightMm).toBe(0)
    expect(result.totalHeightMm).toBe(1450)
    expect(result.clearanceMm).toBe(550)
    expect(result.status).toBe('comfortable')
    expect(result.verdictLabel).toBe('Folga de 55 cm')
    expect(result.tip).toMatch(/tranquilo/i)
  })

  it('adds accessory height for bars / box / bike', () => {
    const bars = evaluateRoofClearance(sedan, 2000, 'bars')
    expect(bars.totalHeightMm).toBe(1450 + 120)
    expect(bars.clearanceMm).toBe(2000 - 1570)
    expect(bars.status).toBe('comfortable')

    const box = evaluateRoofClearance(sedan, 2000, 'box')
    expect(box.totalHeightMm).toBe(1850)
    expect(box.clearanceMm).toBe(150)
    expect(box.status).toBe('comfortable')

    const bike = evaluateRoofClearance(sedan, 2000, 'bike')
    expect(bike.totalHeightMm).toBe(2400)
    expect(bike.clearanceMm).toBe(-400)
    expect(bike.status).toBe('hit')
    expect(bike.verdictLabel).toBe('Bate no teto por 40 cm!')
  })

  it('marks tight clearance between 40 and 149 mm', () => {
    // 1800 + 120 = 1920; ceiling 2000 → 80 mm → tight
    const result = evaluateRoofClearance(tallSuv, 2000, 'bars')
    expect(result.clearanceMm).toBe(80)
    expect(result.status).toBe('tight')
    expect(result.verdictLabel).toBe('Passa apertado (8 cm)')
  })

  it('marks danger clearance between 0 and 39 mm', () => {
    // 1800 + 0 = 1800; ceiling 1830 → 30 mm → danger
    const result = evaluateRoofClearance(tallSuv, 1830, 'none')
    expect(result.clearanceMm).toBe(30)
    expect(result.status).toBe('danger')
    expect(result.verdictLabel).toBe('Passa raspando (3 cm)')
  })

  it('marks exact zero clearance as danger (passes scraping)', () => {
    const result = evaluateRoofClearance(tallSuv, 1800, 'none')
    expect(result.clearanceMm).toBe(0)
    expect(result.status).toBe('danger')
    expect(result.verdictLabel).toBe('Passa raspando (0 cm)')
  })

  it('works with catalog cars and ceiling presets', () => {
    const car = carSpecFromModel(dolphinMini)
    const shopping = CEILING_PRESET_BY_ID['shopping-padrao'].heightMm
    const result = evaluateRoofClearance(car, shopping, 'none')

    expect(result.carHeightMm).toBe(dolphinMini.dimensions.heightMm)
    expect(result.totalHeightMm).toBe(dolphinMini.dimensions.heightMm)
    expect(result.clearanceMm).toBe(
      shopping - dolphinMini.dimensions.heightMm,
    )
    expect(result.status).toBe('comfortable')
  })

  it('flags tall pickups with a roof box on an old basement ceiling', () => {
    const car = carSpecFromModel(hilux)
    const subsolo = CEILING_PRESET_BY_ID['subsolo-antigo'].heightMm
    const result = evaluateRoofClearance(car, subsolo, 'box')

    expect(result.totalHeightMm).toBe(hilux.dimensions.heightMm + 400)
    expect(result.clearanceMm).toBeLessThan(0)
    expect(result.status).toBe('hit')
  })

  it('keeps a city hatch comfortable under shopping padrão with bars', () => {
    const car = carSpecFromModel(kwid)
    const result = evaluateRoofClearance(car, DEFAULT_CEILING_MM, 'bars')
    expect(result.totalHeightMm).toBe(kwid.dimensions.heightMm + 120)
    expect(result.clearanceMm).toBeGreaterThanOrEqual(
      ROOF_CLEARANCE_THRESHOLDS.comfortableMm,
    )
    expect(result.status).toBe('comfortable')
  })
})

describe('clampCeilingMm', () => {
  it('clamps and rounds ceiling values into the supported range', () => {
    expect(clampCeilingMm(1500)).toBe(1600)
    expect(clampCeilingMm(2700)).toBe(2600)
    expect(clampCeilingMm(2000.4)).toBe(2000)
    expect(clampCeilingMm(2000.6)).toBe(2001)
  })
})
