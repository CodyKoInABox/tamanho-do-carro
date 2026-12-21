import { describe, expect, it } from 'vitest'
import { getCarById } from '../data/cars'
import {
  approachAngleDeg,
  breakoverAngleDeg,
  frontOverhangMm,
  rampEquivalentCrestMm,
} from './clearance'
import {
  GARAGE_CAUTION_MARGIN_MM,
  GARAGE_GRADE_MAX,
  GARAGE_GRADE_MIN,
  GARAGE_RAMP_PRESETS,
  GARAGE_RAMP_PRESET_BY_ID,
  GARAGE_SAFE_MARGIN_MM,
  GARAGE_VALETA_VERDICT_LABELS,
  STREET_VALETA_PRESETS,
  STREET_VALETA_PRESET_BY_ID,
  angleSpareToMarginMm,
  carSpecFromModel,
  classifyGarageValetaVerdict,
  compareGarageValeta,
  departureAngleDeg,
  estimateGarageValeta,
  garageRampFromPreset,
  garageValetaPracticalTip,
  gradeAngleDeg,
  rearOverhangMm,
  scrapePointLabel,
  streetValetaFromPreset,
  type CarSpec,
  type GarageValetaSideSummary,
} from './garageRampValeta'

const dolphinMini = getCarById('byd-dolphin-mini')!
const corolla = getCarById('toyota-corolla')!
const hilux = getCarById('toyota-hilux')!
const kwid = getCarById('renault-kwid')!

const sedanSpec: CarSpec = {
  id: 'test-sedan',
  brand: 'Test',
  model: 'Sedan',
  groundClearanceMm: 140,
  wheelbaseMm: 2700,
  lengthMm: 4600,
  heightMm: 1450,
}

const suvSpec: CarSpec = {
  id: 'test-suv',
  brand: 'Test',
  model: 'SUV',
  groundClearanceMm: 200,
  wheelbaseMm: 2700,
  lengthMm: 4600,
  heightMm: 1700,
}

describe('garage ramp / valeta presets', () => {
  it('exposes four Brazilian garage-ramp grades from 18% to 32%', () => {
    expect(GARAGE_RAMP_PRESETS).toHaveLength(4)
    expect(GARAGE_RAMP_PRESET_BY_ID['condominio-novo-18']).toMatchObject({
      gradePercent: 18,
    })
    expect(GARAGE_RAMP_PRESET_BY_ID['predio-padrao-22']).toMatchObject({
      gradePercent: 22,
    })
    expect(GARAGE_RAMP_PRESET_BY_ID['subsolo-antigo-28']).toMatchObject({
      gradePercent: 28,
    })
    expect(GARAGE_RAMP_PRESET_BY_ID['rampa-critica-32']).toMatchObject({
      gradePercent: 32,
    })
  })

  it('exposes three street-valeta depths (8 / 12 / 16 cm)', () => {
    expect(STREET_VALETA_PRESETS).toHaveLength(3)
    expect(STREET_VALETA_PRESET_BY_ID['valeta-leve-8']).toMatchObject({
      depthMm: 80,
    })
    expect(STREET_VALETA_PRESET_BY_ID['valeta-padrao-sp-12']).toMatchObject({
      depthMm: 120,
    })
    expect(STREET_VALETA_PRESET_BY_ID['valeta-funda-16']).toMatchObject({
      depthMm: 160,
    })
  })

  it('documents garage grade slider bounds at 10–35%', () => {
    expect(GARAGE_GRADE_MIN).toBe(10)
    expect(GARAGE_GRADE_MAX).toBe(35)
  })

  it('resolves presets into typed obstacle inputs', () => {
    expect(garageRampFromPreset('predio-padrao-22')).toEqual({
      kind: 'garage-ramp',
      gradePercent: 22,
    })
    expect(streetValetaFromPreset('valeta-padrao-sp-12')).toEqual({
      kind: 'street-valeta',
      depthMm: 120,
      spanMm: STREET_VALETA_PRESET_BY_ID['valeta-padrao-sp-12'].spanMm,
    })
  })
})

describe('rearOverhangMm / departureAngleDeg / gradeAngleDeg', () => {
  it('estimates rear overhang as 52% of total overhang', () => {
    expect(rearOverhangMm(4600, 2700)).toBeCloseTo((4600 - 2700) * 0.52, 10)
    expect(rearOverhangMm(2500, 2500)).toBe(0)
  })

  it('pairs front + rear overhang to total overhang', () => {
    const front = frontOverhangMm(4600, 2700)
    const rear = rearOverhangMm(4600, 2700)
    expect(front + rear).toBeCloseTo(4600 - 2700, 10)
  })

  it('computes departure angle from clearance and rear overhang', () => {
    const rear = rearOverhangMm(4600, 2700)
    const expected = (Math.atan(140 / rear) * 180) / Math.PI
    expect(departureAngleDeg(140, rear)).toBeCloseTo(expected, 10)
    expect(departureAngleDeg(140, 0)).toBe(90)
  })

  it('converts grade percent to inclination degrees via atan', () => {
    expect(gradeAngleDeg(0)).toBe(0)
    expect(gradeAngleDeg(100)).toBeCloseTo(45, 10)
    expect(gradeAngleDeg(22)).toBeCloseTo(
      (Math.atan(0.22) * 180) / Math.PI,
      10,
    )
  })
})

describe('classifyGarageValetaVerdict / labels', () => {
  it('maps margins to Passa reto / Passar na diagonal / Alto risco…', () => {
    expect(GARAGE_SAFE_MARGIN_MM).toBe(30)
    expect(GARAGE_CAUTION_MARGIN_MM).toBe(0)
    expect(classifyGarageValetaVerdict(30)).toBe('safe')
    expect(classifyGarageValetaVerdict(29)).toBe('caution')
    expect(classifyGarageValetaVerdict(0)).toBe('caution')
    expect(classifyGarageValetaVerdict(-1)).toBe('risk')
    expect(GARAGE_VALETA_VERDICT_LABELS.safe).toBe('Passa reto')
    expect(GARAGE_VALETA_VERDICT_LABELS.caution).toBe('Passar na diagonal')
    expect(GARAGE_VALETA_VERDICT_LABELS.risk).toMatch(/Alto risco de raspar/)
  })
})

describe('angleSpareToMarginMm', () => {
  it('returns positive margin when vehicle angle exceeds obstacle', () => {
    const overhang = 900
    const spare = angleSpareToMarginMm(18, 12, overhang)
    const expected = overhang * Math.tan(((18 - 12) * Math.PI) / 180)
    expect(spare).toBeCloseTo(expected, 10)
    expect(spare).toBeGreaterThan(0)
  })

  it('returns negative margin when obstacle is steeper than the vehicle', () => {
    const spare = angleSpareToMarginMm(10, 20, 900)
    expect(spare).toBeLessThan(0)
  })
})

describe('estimateGarageValeta — garage ramp', () => {
  it('includes approach, breakover, and departure checks', () => {
    const result = estimateGarageValeta(
      sedanSpec,
      garageRampFromPreset('predio-padrao-22'),
      'empty',
    )
    expect(result.approachAngleDeg).toBeCloseTo(
      approachAngleDeg(
        result.effectiveClearanceMm,
        result.frontOverhangMm,
      ),
      10,
    )
    expect(result.departureAngleDeg).toBeCloseTo(
      departureAngleDeg(
        result.effectiveClearanceMm,
        result.rearOverhangMm,
      ),
      10,
    )
    expect(result.breakoverAngleDeg).toBeCloseTo(
      breakoverAngleDeg(
        result.effectiveClearanceMm,
        sedanSpec.wheelbaseMm,
      ),
      10,
    )
    expect(result.obstacleAngleDeg).toBeCloseTo(gradeAngleDeg(22), 10)
    expect(result.obstacleHeightMm).toBeCloseTo(
      rampEquivalentCrestMm(sedanSpec.wheelbaseMm, 22),
      10,
    )
    expect(result.verdictLabel).toBe(
      GARAGE_VALETA_VERDICT_LABELS[result.verdict],
    )
    expect(['approach', 'breakover', 'departure', 'none']).toContain(
      result.scrapePoint,
    )
  })

  it('treats steeper garage ramps as harder than gentler ones', () => {
    const soft = estimateGarageValeta(
      sedanSpec,
      garageRampFromPreset('condominio-novo-18'),
      'empty',
    )
    const steep = estimateGarageValeta(
      sedanSpec,
      garageRampFromPreset('rampa-critica-32'),
      'empty',
    )
    expect(steep.obstacleHeightMm).toBeGreaterThan(soft.obstacleHeightMm)
    expect(steep.obstacleAngleDeg).toBeGreaterThan(soft.obstacleAngleDeg)
    expect(steep.marginMm).toBeLessThan(soft.marginMm)
  })

  it('gives an SUV more margin than a low sedan on the same ramp', () => {
    const obstacle = garageRampFromPreset('subsolo-antigo-28')
    const sedan = estimateGarageValeta(sedanSpec, obstacle, 'empty')
    const suv = estimateGarageValeta(suvSpec, obstacle, 'empty')
    expect(suv.marginMm).toBeGreaterThan(sedan.marginMm)
    expect(suv.effectiveClearanceMm).toBeGreaterThan(sedan.effectiveClearanceMm)
  })

  it('clamps grade to 10–35% for crest and angle math', () => {
    const low = estimateGarageValeta(
      sedanSpec,
      { kind: 'garage-ramp', gradePercent: 1 },
      'empty',
    )
    const high = estimateGarageValeta(
      sedanSpec,
      { kind: 'garage-ramp', gradePercent: 80 },
      'empty',
    )
    expect(low.obstacleAngleDeg).toBeCloseTo(gradeAngleDeg(GARAGE_GRADE_MIN), 10)
    expect(high.obstacleAngleDeg).toBeCloseTo(
      gradeAngleDeg(GARAGE_GRADE_MAX),
      10,
    )
  })

  it('marks the critical scrape point when a check is below safe', () => {
    const result = estimateGarageValeta(
      sedanSpec,
      garageRampFromPreset('rampa-critica-32'),
      'loaded',
    )
    if (result.verdict === 'safe') {
      expect(result.scrapePoint).toBe('none')
      expect(result.approach.isCritical).toBe(false)
      expect(result.breakover.isCritical).toBe(false)
      expect(result.departure.isCritical).toBe(false)
    } else {
      expect(result.scrapePoint).not.toBe('none')
      const criticalCount = [
        result.approach.isCritical,
        result.breakover.isCritical,
        result.departure.isCritical,
      ].filter(Boolean).length
      expect(criticalCount).toBe(1)
      const critical =
        result.scrapePoint === 'approach'
          ? result.approach
          : result.scrapePoint === 'breakover'
            ? result.breakover
            : result.departure
      expect(critical.isCritical).toBe(true)
      expect(result.marginMm).toBe(critical.marginMm)
    }
  })

  it('applies loaded clearance penalty', () => {
    const empty = estimateGarageValeta(
      sedanSpec,
      garageRampFromPreset('predio-padrao-22'),
      'empty',
    )
    const loaded = estimateGarageValeta(
      sedanSpec,
      garageRampFromPreset('predio-padrao-22'),
      'loaded',
    )
    expect(loaded.effectiveClearanceMm).toBe(empty.effectiveClearanceMm - 20)
    expect(loaded.load).toBe('loaded')
  })
})

describe('estimateGarageValeta — street valeta', () => {
  it('uses full dip depth as ventral obstacle height', () => {
    const result = estimateGarageValeta(
      sedanSpec,
      streetValetaFromPreset('valeta-padrao-sp-12'),
      'empty',
    )
    expect(result.obstacleHeightMm).toBe(120)
    expect(result.breakover.marginMm).toBeCloseTo(
      result.effectiveClearanceMm - 120,
      5,
    )
  })

  it('flags deeper valetas as higher risk than light ones', () => {
    const light = estimateGarageValeta(
      sedanSpec,
      streetValetaFromPreset('valeta-leve-8'),
      'empty',
    )
    const deep = estimateGarageValeta(
      sedanSpec,
      streetValetaFromPreset('valeta-funda-16'),
      'empty',
    )
    expect(deep.marginMm).toBeLessThan(light.marginMm)
    expect(deep.verdict).toBe('risk')
    expect(light.verdict).not.toBe('risk')
  })

  it('emits the exact pt-BR verdict strings', () => {
    const deep = estimateGarageValeta(
      sedanSpec,
      streetValetaFromPreset('valeta-funda-16'),
      'empty',
    )
    expect(deep.verdictLabel).toBe(
      'Alto risco de raspar o para-choque/assoalho',
    )

    const suvLight = estimateGarageValeta(
      suvSpec,
      streetValetaFromPreset('valeta-leve-8'),
      'empty',
    )
    // 200 − 80 = 120 mm ventral margin → Passa reto if approach/departure also clear.
    expect(suvLight.breakover.marginMm).toBeCloseTo(120, 5)
    expect(suvLight.verdictLabel).toBe('Passa reto')
  })
})

describe('compareGarageValeta / practical tip', () => {
  it('compares two catalog cars on a prédio-padrão ramp', () => {
    const comparison = compareGarageValeta(
      carSpecFromModel(dolphinMini),
      carSpecFromModel(corolla),
      garageRampFromPreset('predio-padrao-22'),
      'empty',
    )
    expect(comparison.a.carId).toBe(dolphinMini.id)
    expect(comparison.b.carId).toBe(corolla.id)
    expect(comparison.deltaMarginMm).toBeCloseTo(
      comparison.a.marginMm - comparison.b.marginMm,
      10,
    )
    expect(['a', 'b', 'tie']).toContain(comparison.advantage)
  })

  it('flags the higher-clearance car as the advantage on a deep valeta', () => {
    const comparison = compareGarageValeta(
      sedanSpec,
      suvSpec,
      streetValetaFromPreset('valeta-funda-16'),
      'empty',
    )
    expect(comparison.advantage).toBe('b')
    expect(comparison.deltaMarginMm).toBeLessThan(0)
    expect(comparison.practicalTip).toMatch(/SUV/i)
  })

  it('returns null tip when margins are close and verdicts match', () => {
    const twin: CarSpec = { ...sedanSpec, id: 'twin', model: 'Twin' }
    const comparison = compareGarageValeta(
      sedanSpec,
      twin,
      garageRampFromPreset('condominio-novo-18'),
      'empty',
    )
    expect(comparison.advantage).toBe('tie')
    expect(comparison.practicalTip).toBeNull()
  })

  it('garageValetaPracticalTip requires a clear margin gap', () => {
    const a = {
      brand: 'A',
      model: 'One',
      marginMm: 40,
      verdict: 'safe' as const,
    } as GarageValetaSideSummary
    const b = {
      brand: 'B',
      model: 'Two',
      marginMm: 35,
      verdict: 'safe' as const,
    } as GarageValetaSideSummary
    expect(garageValetaPracticalTip(a, b)).toBeNull()
  })

  it('loaded condition lowers both margins on a valeta', () => {
    const empty = compareGarageValeta(
      carSpecFromModel(kwid),
      carSpecFromModel(hilux),
      streetValetaFromPreset('valeta-padrao-sp-12'),
      'empty',
    )
    const loaded = compareGarageValeta(
      carSpecFromModel(kwid),
      carSpecFromModel(hilux),
      streetValetaFromPreset('valeta-padrao-sp-12'),
      'loaded',
    )
    expect(loaded.a.effectiveClearanceMm).toBe(
      empty.a.effectiveClearanceMm - 20,
    )
    expect(loaded.b.effectiveClearanceMm).toBe(
      empty.b.effectiveClearanceMm - 20,
    )
  })
})

describe('scrapePointLabel', () => {
  it('returns Portuguese labels for each scrape point', () => {
    expect(scrapePointLabel('approach')).toMatch(/dianteiro/i)
    expect(scrapePointLabel('breakover')).toMatch(/barriga|assoalho/i)
    expect(scrapePointLabel('departure')).toMatch(/traseiro/i)
    expect(scrapePointLabel('none')).toMatch(/Sem ponto/i)
  })
})
