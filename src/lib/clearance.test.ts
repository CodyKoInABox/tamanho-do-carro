import { describe, expect, it } from 'vitest'
import { getCarById } from '../data/cars'
import {
  CAUTION_MARGIN_MM,
  CLEARANCE_PRESETS,
  CLEARANCE_PRESET_BY_ID,
  CUSTOM_GRADE_MAX,
  CUSTOM_GRADE_MIN,
  CUSTOM_HEIGHT_CM_MAX,
  CUSTOM_HEIGHT_CM_MIN,
  DEFAULT_ESTIMATED_CLEARANCE_MM,
  LOADED_CLEARANCE_PENALTY_MM,
  SAFE_MARGIN_MM,
  VERDICT_LABELS,
  approachAngleDeg,
  breakoverAngleDeg,
  bumpCrestUnderWheelbaseMm,
  carSpecFromModel,
  classifyClearanceVerdict,
  clearancePracticalTip,
  compareClearance,
  effectiveClearanceMm,
  estimateClearance,
  estimateGroundClearanceMm,
  frontOverhangMm,
  obstacleFromPreset,
  rampEquivalentCrestMm,
  resolveObstacleHeightMm,
  type CarSpec,
  type ClearanceSideSummary,
} from './clearance'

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

describe('CLEARANCE_PRESETS', () => {
  it('exposes the five Brazilian scenarios with expected geometry', () => {
    expect(CLEARANCE_PRESETS).toHaveLength(5)
    expect(CLEARANCE_PRESET_BY_ID['lombada-contran']).toMatchObject({
      heightMm: 80,
      baseMm: 1500,
      kind: 'bump',
    })
    expect(CLEARANCE_PRESET_BY_ID['lombada-alta']).toMatchObject({
      heightMm: 120,
      baseMm: 1200,
      kind: 'bump',
    })
    expect(CLEARANCE_PRESET_BY_ID['rampa-suave']).toMatchObject({
      gradePercent: 12,
      kind: 'ramp',
    })
    expect(CLEARANCE_PRESET_BY_ID['rampa-ingreme']).toMatchObject({
      gradePercent: 20,
      kind: 'ramp',
    })
    expect(CLEARANCE_PRESET_BY_ID.valeta).toMatchObject({
      heightMm: 100,
      kind: 'dip',
    })
  })

  it('documents custom slider bounds', () => {
    expect(CUSTOM_HEIGHT_CM_MIN).toBe(4)
    expect(CUSTOM_HEIGHT_CM_MAX).toBe(18)
    expect(CUSTOM_GRADE_MIN).toBe(5)
    expect(CUSTOM_GRADE_MAX).toBe(28)
  })
})

describe('estimateGroundClearanceMm / effectiveClearanceMm', () => {
  it('uses catalog clearance when present', () => {
    const result = estimateGroundClearanceMm(sedanSpec)
    expect(result).toEqual({ clearanceMm: 140, estimated: false })
  })

  it('estimates ~10% of height when clearance is missing', () => {
    const result = estimateGroundClearanceMm({
      wheelbaseMm: 2500,
      lengthMm: 4000,
      heightMm: 1520,
    })
    expect(result.estimated).toBe(true)
    expect(result.clearanceMm).toBe(Math.round(1520 * 0.1))
  })

  it('falls back to a default estimate when height is also missing', () => {
    const result = estimateGroundClearanceMm({
      wheelbaseMm: 2500,
      lengthMm: 4000,
    })
    expect(result).toEqual({
      clearanceMm: DEFAULT_ESTIMATED_CLEARANCE_MM,
      estimated: true,
    })
  })

  it('reduces effective clearance by 20 mm when loaded', () => {
    expect(LOADED_CLEARANCE_PENALTY_MM).toBe(20)
    expect(effectiveClearanceMm(140, 'empty')).toBe(140)
    expect(effectiveClearanceMm(140, 'loaded')).toBe(120)
    expect(effectiveClearanceMm(15, 'loaded')).toBe(0)
  })
})

describe('breakoverAngleDeg / frontOverhangMm / approachAngleDeg', () => {
  it('computes breakover as 2 * atan((2 * clearance) / wheelbase) in degrees', () => {
    const clearance = 140
    const wheelbase = 2700
    const expected =
      (2 * Math.atan((2 * clearance) / wheelbase) * 180) / Math.PI
    expect(breakoverAngleDeg(clearance, wheelbase)).toBeCloseTo(expected, 10)
  })

  it('returns 0 breakover for non-positive wheelbase', () => {
    expect(breakoverAngleDeg(140, 0)).toBe(0)
  })

  it('estimates front overhang as 48% of total overhang', () => {
    expect(frontOverhangMm(4600, 2700)).toBeCloseTo((4600 - 2700) * 0.48, 10)
    expect(frontOverhangMm(2500, 2500)).toBe(0)
  })

  it('computes approach angle from clearance and overhang', () => {
    const overhang = frontOverhangMm(4600, 2700)
    const expected = (Math.atan(140 / overhang) * 180) / Math.PI
    expect(approachAngleDeg(140, overhang)).toBeCloseTo(expected, 10)
    expect(approachAngleDeg(140, 0)).toBe(90)
  })
})

describe('rampEquivalentCrestMm / bumpCrestUnderWheelbaseMm', () => {
  it('uses (WB/2) * tan(θ/2) for ramp crest equivalence', () => {
    const wb = 2700
    const grade = 20
    const theta = Math.atan(grade / 100)
    const expected = (wb / 2) * Math.tan(theta / 2)
    expect(rampEquivalentCrestMm(wb, grade)).toBeCloseTo(expected, 10)
  })

  it('uses full bump height when wheelbase spans the base', () => {
    expect(bumpCrestUnderWheelbaseMm(80, 1500, 2700)).toBe(80)
  })

  it('scales bump crest when wheelbase is shorter than the base', () => {
    expect(bumpCrestUnderWheelbaseMm(80, 1500, 750)).toBeCloseTo(40, 10)
  })

  it('uses full height when base is omitted', () => {
    expect(bumpCrestUnderWheelbaseMm(100, undefined, 2500)).toBe(100)
  })
})

describe('classifyClearanceVerdict', () => {
  it('maps margin thresholds to safe / caution / risk labels', () => {
    expect(SAFE_MARGIN_MM).toBe(30)
    expect(CAUTION_MARGIN_MM).toBe(0)
    expect(classifyClearanceVerdict(30)).toBe('safe')
    expect(classifyClearanceVerdict(29)).toBe('caution')
    expect(classifyClearanceVerdict(0)).toBe('caution')
    expect(classifyClearanceVerdict(-1)).toBe('risk')
    expect(VERDICT_LABELS.safe).toMatch(/Passa tranquilo/)
    expect(VERDICT_LABELS.caution).toMatch(/devagar\/diagonal/)
    expect(VERDICT_LABELS.risk).toMatch(/Alto risco/)
  })
})

describe('estimateClearance', () => {
  it('marks estimated clearance and applies load penalty', () => {
    const empty = estimateClearance(
      { wheelbaseMm: 2500, lengthMm: 4000, heightMm: 1500 },
      obstacleFromPreset('lombada-contran'),
      'empty',
    )
    expect(empty.clearanceEstimated).toBe(true)
    expect(empty.effectiveClearanceMm).toBe(150)
    expect(empty.catalogClearanceMm).toBe(150)

    const loaded = estimateClearance(
      { wheelbaseMm: 2500, lengthMm: 4000, heightMm: 1500 },
      obstacleFromPreset('lombada-contran'),
      'loaded',
    )
    expect(loaded.effectiveClearanceMm).toBe(130)
    expect(loaded.load).toBe('loaded')
  })

  it('gives an SUV more margin than a low sedan on a tall lombada', () => {
    const obstacle = obstacleFromPreset('lombada-alta')
    const sedan = estimateClearance(sedanSpec, obstacle, 'empty')
    const suv = estimateClearance(suvSpec, obstacle, 'empty')
    expect(suv.marginMm).toBeGreaterThan(sedan.marginMm)
    expect(sedan.obstacleHeightMm).toBe(120)
    expect(sedan.marginMm).toBeCloseTo(140 - 120, 5)
    expect(suv.verdict).toBe('safe')
  })

  it('includes breakover, overhang, and approach fields', () => {
    const result = estimateClearance(
      sedanSpec,
      obstacleFromPreset('valeta'),
      'empty',
    )
    expect(result.breakoverAngleDeg).toBeGreaterThan(0)
    expect(result.frontOverhangMm).toBeCloseTo((4600 - 2700) * 0.48, 5)
    expect(result.approachAngleDeg).toBeGreaterThan(0)
    expect(typeof result.approachClearanceMm).toBe('number')
    expect(result.verdictLabel).toBe(VERDICT_LABELS[result.verdict])
  })

  it('treats steep ramps as harder (smaller margin) than soft ramps', () => {
    const soft = estimateClearance(
      sedanSpec,
      obstacleFromPreset('rampa-suave'),
      'empty',
    )
    const steep = estimateClearance(
      sedanSpec,
      obstacleFromPreset('rampa-ingreme'),
      'empty',
    )
    expect(steep.obstacleHeightMm).toBeGreaterThan(soft.obstacleHeightMm)
    expect(steep.marginMm).toBeLessThan(soft.marginMm)
  })

  it('supports custom height and grade obstacles', () => {
    const customBump = estimateClearance(
      sedanSpec,
      { kind: 'bump', heightMm: 160, baseMm: 1000 },
      'empty',
    )
    expect(customBump.obstacleHeightMm).toBe(160)
    expect(customBump.marginMm).toBeCloseTo(140 - 160, 5)
    expect(customBump.verdict).toBe('risk')

    const customRampHeight = resolveObstacleHeightMm(
      { kind: 'ramp', gradePercent: 28 },
      sedanSpec.wheelbaseMm,
    )
    expect(customRampHeight).toBeCloseTo(
      rampEquivalentCrestMm(sedanSpec.wheelbaseMm, 28),
      10,
    )
  })
})

describe('compareClearance / practical tip', () => {
  it('compares two catalog cars on a CONTRAN lombada', () => {
    const comparison = compareClearance(
      carSpecFromModel(dolphinMini),
      carSpecFromModel(corolla),
      obstacleFromPreset('lombada-contran'),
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

  it('flags the higher-clearance car as the advantage on a tall bump', () => {
    const comparison = compareClearance(
      sedanSpec,
      suvSpec,
      obstacleFromPreset('lombada-alta'),
      'empty',
    )
    expect(comparison.advantage).toBe('b')
    expect(comparison.deltaMarginMm).toBeLessThan(0)
    expect(comparison.practicalTip).toMatch(/SUV/i)
  })

  it('returns null tip when margins are close and verdicts match', () => {
    const twin: CarSpec = { ...sedanSpec, id: 'twin', model: 'Twin' }
    const comparison = compareClearance(
      sedanSpec,
      twin,
      obstacleFromPreset('lombada-contran'),
      'empty',
    )
    expect(comparison.advantage).toBe('tie')
    expect(comparison.practicalTip).toBeNull()
  })

  it('clearancePracticalTip requires a clear margin gap', () => {
    const a = {
      brand: 'A',
      model: 'One',
      marginMm: 40,
      verdict: 'safe' as const,
    } as ClearanceSideSummary
    const b = {
      brand: 'B',
      model: 'Two',
      marginMm: 35,
      verdict: 'safe' as const,
    } as ClearanceSideSummary
    expect(clearancePracticalTip(a, b)).toBeNull()
  })

  it('loaded condition lowers both margins equally', () => {
    const empty = compareClearance(
      carSpecFromModel(kwid),
      carSpecFromModel(hilux),
      obstacleFromPreset('valeta'),
      'empty',
    )
    const loaded = compareClearance(
      carSpecFromModel(kwid),
      carSpecFromModel(hilux),
      obstacleFromPreset('valeta'),
      'loaded',
    )
    expect(loaded.a.effectiveClearanceMm).toBe(
      empty.a.effectiveClearanceMm - LOADED_CLEARANCE_PENALTY_MM,
    )
    expect(loaded.b.effectiveClearanceMm).toBe(
      empty.b.effectiveClearanceMm - LOADED_CLEARANCE_PENALTY_MM,
    )
  })
})

describe('carSpecFromModel', () => {
  it('maps catalog dimensions into CarSpec', () => {
    const spec = carSpecFromModel(dolphinMini)
    expect(spec).toMatchObject({
      id: dolphinMini.id,
      brand: dolphinMini.brand,
      model: dolphinMini.model,
      groundClearanceMm: dolphinMini.dimensions.groundClearanceMm,
      wheelbaseMm: dolphinMini.dimensions.wheelbaseMm,
      lengthMm: dolphinMini.dimensions.lengthMm,
      heightMm: dolphinMini.dimensions.heightMm,
    })
  })
})
