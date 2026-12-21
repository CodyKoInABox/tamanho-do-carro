import { describe, expect, it } from 'vitest'
import { getCarById } from '../data/cars'
import type { CarModel } from '../types/car'
import { ESTIMATED_MIRROR_OVERHANG_MM } from './streetManeuver'
import {
  TRANSITION_LABELS,
  computeUpgradeImpact,
  flipUpgradeDirection,
  formatMetricDisplay,
  resolveWidthWithMirrorsMm,
  upgradeFootprintM2,
} from './upgradeImpact'

const dolphinMini = getCarById('byd-dolphin-mini')!
const kwid = getCarById('renault-kwid')!
const compass = getCarById('jeep-compass')!
const hilux = getCarById('toyota-hilux')!
const shark = getCarById('byd-shark')!

function cloneCar(
  car: CarModel,
  dims: Partial<CarModel['dimensions']>,
): CarModel {
  return {
    ...car,
    dimensions: { ...car.dimensions, ...dims },
  }
}

describe('resolveWidthWithMirrorsMm', () => {
  it('uses catalog widthWithMirrorsMm when present', () => {
    const result = resolveWidthWithMirrorsMm(dolphinMini)
    expect(result.mm).toBe(2015)
    expect(result.exact).toBe(true)
  })

  it('estimates mirror span when catalog value is missing', () => {
    const noMirrors = cloneCar(dolphinMini, {
      widthWithMirrorsMm: undefined,
    })
    const result = resolveWidthWithMirrorsMm(noMirrors)
    expect(result.mm).toBe(1775 + ESTIMATED_MIRROR_OVERHANG_MM)
    expect(result.exact).toBe(false)
  })
})

describe('upgradeFootprintM2', () => {
  it('uses length × width with mirrors', () => {
    expect(upgradeFootprintM2(dolphinMini)).toBeCloseTo(
      (4075 * 2015) / 1_000_000,
      10,
    )
  })
})

describe('formatMetricDisplay', () => {
  it('formats linear cm with percent in pt-BR', () => {
    expect(formatMetricDisplay(24, 'cm', 5.8, true)).toBe('+24 cm / +5,8%')
    expect(formatMetricDisplay(8, 'cm', 4.1, true)).toBe('+8 cm / +4,1%')
    expect(formatMetricDisplay(4.5, 'cm', null, false)).toBe('+4,5 cm')
  })

  it('formats liters and kg with integer percent by default', () => {
    expect(formatMetricDisplay(110, 'L', 34, true)).toBe('+110 L / +34%')
    expect(formatMetricDisplay(180, 'kg', 16, true)).toBe('+180 kg / +16%')
  })

  it('formats turning-circle meters without percent', () => {
    expect(formatMetricDisplay(0.6, 'm', null, false)).toBe('+0,6 m')
    expect(formatMetricDisplay(-0.4, 'm', null, false)).toBe('−0,4 m')
  })
})

describe('flipUpgradeDirection', () => {
  it('toggles a-to-b ↔ b-to-a', () => {
    expect(flipUpgradeDirection('a-to-b')).toBe('b-to-a')
    expect(flipUpgradeDirection('b-to-a')).toBe('a-to-b')
  })
})

describe('computeUpgradeImpact', () => {
  it('defaults to Car A → Car B (current=A, next=B)', () => {
    const impact = computeUpgradeImpact(kwid, dolphinMini)

    expect(impact.direction).toBe('a-to-b')
    expect(impact.currentCar.id).toBe('renault-kwid')
    expect(impact.nextCar.id).toBe('byd-dolphin-mini')
    expect(impact.directionToggleLabel).toBe('Trocando do A → B')
    expect(impact.directionSentence).toMatch(
      /Saindo do Renault Kwid → Indo para o BYD Dolphin Mini/,
    )
  })

  it('flips current/next when direction is b-to-a', () => {
    const impact = computeUpgradeImpact(kwid, dolphinMini, 'b-to-a')

    expect(impact.currentCar.id).toBe('byd-dolphin-mini')
    expect(impact.nextCar.id).toBe('renault-kwid')
    expect(impact.directionToggleLabel).toBe('Trocando do B → A')
  })

  it('computes exact length / width / height / trunk / weight deltas for upgrade', () => {
    // Kwid → Dolphin Mini: clear size upgrade on length/width/trunk/weight.
    const impact = computeUpgradeImpact(kwid, dolphinMini, 'a-to-b')

    const length = impact.metrics.find((m) => m.id === 'length')!
    // 4075 − 3731 = 344 mm = +34,4 cm; (344/3731)*100 ≈ +9,2%
    expect(length.delta).toBeCloseTo(34.4, 5)
    expect(length.percent).toBeCloseTo((344 / 3731) * 100, 5)
    expect(length.display).toMatch(/\+34,4 cm/)
    expect(length.display).toMatch(/\+9,2%/)
    expect(length.tone).toBe('caution')

    const width = impact.metrics.find((m) => m.id === 'width-mirrors')!
    // 2015 − 1819 = 196 mm = +19,6 cm
    expect(width.delta).toBeCloseTo(19.6, 5)
    expect(width.percent).toBeCloseTo((196 / 1819) * 100, 5)
    expect(width.display).toMatch(/\+19,6 cm/)

    const height = impact.metrics.find((m) => m.id === 'height')!
    // 1570 − 1474 = 96 mm = +9,6 cm
    expect(height.delta).toBeCloseTo(9.6, 5)
    expect(height.tone).toBe('positive')

    const trunk = impact.metrics.find((m) => m.id === 'trunk')!
    expect(trunk.delta).toBe(40)
    expect(trunk.percent).toBeCloseTo((40 / 290) * 100, 5)
    expect(trunk.display).toMatch(/\+40 L/)
    expect(trunk.tone).toBe('positive')

    const weight = impact.metrics.find((m) => m.id === 'weight')!
    expect(weight.delta).toBe(550)
    expect(weight.display).toMatch(/\+550 kg/)
    expect(weight.tone).toBe('caution')
  })

  it('reports ground clearance without percent and flags lombada impact', () => {
    // Compass has more clearance than Corolla-class hatches; use Kwid (180) → Compass (210).
    const impact = computeUpgradeImpact(kwid, compass, 'a-to-b')
    const clearance = impact.metrics.find((m) => m.id === 'ground-clearance')!

    // 210 − 180 = 30 mm = +3 cm
    expect(clearance.delta).toBe(3)
    expect(clearance.percent).toBeCloseTo((30 / 180) * 100, 5)
    expect(clearance.display).toBe('+3 cm')
    expect(clearance.display).not.toMatch(/%/)
    expect(clearance.tone).toBe('positive')

    const lombada = impact.callouts.find((c) => c.id === 'lombadas')
    expect(lombada).toBeDefined()
    expect(lombada!.text).toMatch(/vão livre/)
    expect(lombada!.text).toMatch(/lombada|valeta/i)
  })

  it('includes turning-circle delta in meters', () => {
    const impact = computeUpgradeImpact(kwid, hilux, 'a-to-b')
    const turning = impact.metrics.find((m) => m.id === 'turning-circle')!

    expect(turning.available).toBe(true)
    expect(turning.unit).toBe('m')
    expect(turning.delta).not.toBeNull()
    expect(turning.display).toMatch(/m$/)
    expect(turning.estimated).toBe(true)
    // Hilux wheelbase is much longer → larger turning circle → caution.
    expect(turning.delta!).toBeGreaterThan(0)
    expect(turning.tone).toBe('caution')
  })

  it('labels a clear size jump as Upgrade de porte', () => {
    const impact = computeUpgradeImpact(kwid, hilux, 'a-to-b')
    expect(impact.transition).toBe('upgrade')
    expect(impact.transitionLabel).toBe(TRANSITION_LABELS.upgrade)
  })

  it('labels the reverse as Downsize mais ágil', () => {
    const impact = computeUpgradeImpact(kwid, hilux, 'b-to-a')
    expect(impact.transition).toBe('downsize')
    expect(impact.transitionLabel).toBe(TRANSITION_LABELS.downsize)
  })

  it('labels near-identical cars as Troca equivalente', () => {
    const twin = cloneCar(dolphinMini, {})
    const impact = computeUpgradeImpact(dolphinMini, twin, 'a-to-b')
    expect(impact.transition).toBe('equivalent')
    expect(impact.transitionLabel).toBe(TRANSITION_LABELS.equivalent)
    expect(impact.callouts[0]?.id).toBe('equivalent')
  })

  it('builds practical baliza / vaga / trunk callouts in pt-BR', () => {
    const impact = computeUpgradeImpact(kwid, dolphinMini, 'a-to-b')

    expect(impact.callouts.length).toBeGreaterThanOrEqual(2)
    expect(impact.callouts.length).toBeLessThanOrEqual(4)

    const baliza = impact.callouts.find((c) => c.id === 'baliza')
    expect(baliza).toBeDefined()
    expect(baliza!.title).toBe('Baliza na rua')
    expect(baliza!.text).toMatch(/cm a mais de espaço/)

    const vaga = impact.callouts.find((c) => c.id === 'vaga')
    expect(vaga).toBeDefined()
    expect(vaga!.text).toMatch(/largura com retrovisores/)
    expect(vaga!.text).toMatch(/portas/)

    const trunk = impact.callouts.find((c) => c.id === 'trunk')
    expect(trunk).toBeDefined()
    expect(trunk!.text).toMatch(/porta-malas/i)
  })

  it('inverts callout polarity when downsizing', () => {
    const impact = computeUpgradeImpact(dolphinMini, kwid, 'a-to-b')
    const baliza = impact.callouts.find((c) => c.id === 'baliza')
    expect(baliza?.tone).toBe('positive')
    expect(baliza?.text).toMatch(/mais fáceis|Zona Azul/)

    const trunk = impact.callouts.find((c) => c.id === 'trunk')
    expect(trunk?.tone).toBe('caution')
  })

  it('returns unavailable metrics as em dash when optional dims are missing', () => {
    const impact = computeUpgradeImpact(hilux, shark, 'a-to-b')
    const trunk = impact.metrics.find((m) => m.id === 'trunk')!
    expect(trunk.available).toBe(false)
    expect(trunk.display).toBe('—')
    expect(trunk.delta).toBeNull()
  })

  it('exposes all seven metric ids in stable order', () => {
    const impact = computeUpgradeImpact(kwid, compass)
    expect(impact.metrics.map((m) => m.id)).toEqual([
      'length',
      'width-mirrors',
      'height',
      'trunk',
      'ground-clearance',
      'weight',
      'turning-circle',
    ])
  })
})
