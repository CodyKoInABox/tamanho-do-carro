import { describe, expect, it } from 'vitest'
import { getCarById } from '../data/cars'
import type { CarModel } from '../types/car'
import {
  CARGO_PRESETS,
  CARGO_PRESET_BY_ID,
  DEFAULT_CARGO_PRESET_ID,
  PICKUP_BED_DEMO_IDS,
  PICKUP_BED_DISCLAIMER,
  PICKUP_BED_STATUS_LABELS,
  carSpecFromModel,
  classifyPickupBedSegment,
  comparePickupBedFit,
  estimatePickupBed,
  evaluatePickupBedFit,
  formatBedLeftoverCm,
  isPickup,
  type PickupBedCar,
} from './pickupBedFit'

const strada = getCarById('fiat-strada-cd')!
const saveiro = getCarById('vw-saveiro-cd')!
const montana = getCarById('chevrolet-montana')!
const toro = getCarById('fiat-toro')!
const maverick = getCarById('ford-maverick')!
const hilux = getCarById('toyota-hilux')!
const s10 = getCarById('chevrolet-s10')!
const ranger = getCarById('ford-ranger')!
const amarok = getCarById('vw-amarok')!
const f150 = getCarById('ford-f-150')!
const ram1500 = getCarById('ram-1500')!
const dolphinMini = getCarById('byd-dolphin-mini')!
const kwid = getCarById('renault-kwid')!

function asBedCar(car: CarModel): PickupBedCar {
  return carSpecFromModel(car)
}

describe('isPickup / carSpecFromModel', () => {
  it('detects pickup bodyType and ignores hatches', () => {
    expect(isPickup(strada)).toBe(true)
    expect(isPickup(hilux)).toBe(true)
    expect(isPickup(dolphinMini)).toBe(false)
    expect(isPickup({ bodyType: 'picape' })).toBe(true)
  })

  it('maps catalog dimensions into bed inputs', () => {
    const spec = carSpecFromModel(hilux)
    expect(spec.lengthMm).toBe(hilux.dimensions.lengthMm)
    expect(spec.widthMm).toBe(hilux.dimensions.widthMm)
    expect(spec.model).toBe('Hilux')
    expect(spec.trunkRatio).toBe(hilux.visual.trunkRatio)
  })
})

describe('classifyPickupBedSegment', () => {
  it('groups Strada / Saveiro / Montana as compacta', () => {
    expect(classifyPickupBedSegment(asBedCar(strada))).toBe('compacta')
    expect(classifyPickupBedSegment(asBedCar(saveiro))).toBe('compacta')
    expect(classifyPickupBedSegment(asBedCar(montana))).toBe('compacta')
  })

  it('groups Toro / Maverick as intermediária', () => {
    expect(classifyPickupBedSegment(asBedCar(toro))).toBe('intermediaria')
    expect(classifyPickupBedSegment(asBedCar(maverick))).toBe('intermediaria')
  })

  it('groups Hilux / S10 / Ranger / Amarok as média', () => {
    expect(classifyPickupBedSegment(asBedCar(hilux))).toBe('media')
    expect(classifyPickupBedSegment(asBedCar(s10))).toBe('media')
    expect(classifyPickupBedSegment(asBedCar(ranger))).toBe('media')
    expect(classifyPickupBedSegment(asBedCar(amarok))).toBe('media')
  })

  it('groups F-150 / Ram 1500 as grande', () => {
    expect(classifyPickupBedSegment(asBedCar(f150))).toBe('grande')
    expect(classifyPickupBedSegment(asBedCar(ram1500))).toBe('grande')
  })
})

describe('estimatePickupBed', () => {
  it('returns realistic compacta bed dimensions for Strada', () => {
    const bed = estimatePickupBed(asBedCar(strada))
    expect(bed.segment).toBe('compacta')
    expect(bed.lengthMm).toBeGreaterThanOrEqual(1200)
    expect(bed.lengthMm).toBeLessThanOrEqual(1550)
    expect(bed.widthBetweenWheelhousesMm).toBeGreaterThanOrEqual(950)
    expect(bed.widthBetweenWheelhousesMm).toBeLessThan(bed.widthMaxMm)
    expect(bed.lengthOpenMm).toBe(bed.lengthMm + bed.tailgateExtensionMm)
    expect(bed.tailgateExtensionMm).toBeGreaterThanOrEqual(450)
  })

  it('gives midsize trucks a longer bed than compactas', () => {
    const compact = estimatePickupBed(asBedCar(strada))
    const mid = estimatePickupBed(asBedCar(hilux))
    expect(mid.lengthMm).toBeGreaterThan(compact.lengthMm)
    expect(mid.widthBetweenWheelhousesMm).toBeGreaterThanOrEqual(
      compact.widthBetweenWheelhousesMm - 20,
    )
  })

  it('gives full-size trucks the longest / widest beds', () => {
    const mid = estimatePickupBed(asBedCar(hilux))
    const full = estimatePickupBed(asBedCar(f150))
    expect(full.segment).toBe('grande')
    expect(full.lengthMm).toBeGreaterThan(mid.lengthMm)
    expect(full.widthBetweenWheelhousesMm).toBeGreaterThan(
      mid.widthBetweenWheelhousesMm,
    )
  })

  it('keeps intermediária (Toro) shorter than média (Hilux)', () => {
    const toroBed = estimatePickupBed(asBedCar(toro))
    const hiluxBed = estimatePickupBed(asBedCar(hilux))
    expect(toroBed.segment).toBe('intermediaria')
    expect(toroBed.lengthMm).toBeLessThan(hiluxBed.lengthMm)
  })
})

describe('CARGO_PRESETS', () => {
  it('exposes the six Brazilian cargo presets with expected footprints', () => {
    expect(CARGO_PRESETS).toHaveLength(6)
    expect(CARGO_PRESET_BY_ID.moto).toMatchObject({
      lengthMm: 2032,
      widthMm: 745,
    })
    expect(CARGO_PRESET_BY_ID.bicicleta).toMatchObject({
      lengthMm: 1850,
      widthMm: 650,
    })
    expect(CARGO_PRESET_BY_ID.prancha).toMatchObject({
      lengthMm: 2100,
      widthMm: 520,
    })
    expect(CARGO_PRESET_BY_ID.geladeira).toMatchObject({
      lengthMm: 1800,
      widthMm: 700,
    })
    expect(CARGO_PRESET_BY_ID.quadriciclo).toMatchObject({
      lengthMm: 2100,
      widthMm: 1150,
    })
    expect(CARGO_PRESET_BY_ID['kit-praia'].pieces?.length).toBeGreaterThanOrEqual(
      4,
    )
    expect(DEFAULT_CARGO_PRESET_ID).toBe('moto')
  })

  it('keeps pt-BR labels for every preset', () => {
    for (const preset of CARGO_PRESETS) {
      expect(preset.label.length).toBeGreaterThan(2)
      expect(preset.description.length).toBeGreaterThan(8)
    }
  })
})

describe('evaluatePickupBedFit', () => {
  it('fits kit praia closed on a compacta Strada', () => {
    const result = evaluatePickupBedFit(asBedCar(strada), 'kit-praia')
    expect(result.status).toBe('fits_closed')
    expect(result.statusLabel).toBe(PICKUP_BED_STATUS_LABELS.fits_closed)
    expect(result.leftoverCm).toBeGreaterThan(0)
    expect(result.explanation).toMatch(/tampa fechada/i)
    expect(result.usesOpenTailgate).toBe(false)
  })

  it('needs an open tailgate for a moto on Hilux (closed bed ~1,5 m)', () => {
    const result = evaluatePickupBedFit(asBedCar(hilux), 'moto')
    expect(result.status).toBe('fits_open')
    expect(result.usesOpenTailgate).toBe(true)
    expect(result.explanation).toMatch(/tampa aberta/i)
    expect(result.leftoverCm).toBeGreaterThanOrEqual(0)
  })

  it('rejects a wide ATV on a compacta Strada', () => {
    const result = evaluatePickupBedFit(asBedCar(strada), 'quadriciclo')
    expect(result.status).toBe('tight_or_no')
    expect(result.leftoverCm).toBeLessThan(0)
    expect(result.explanation).toMatch(/não cabe/i)
  })

  it('fits an ATV on a full-size F-150 (open or closed)', () => {
    const result = evaluatePickupBedFit(asBedCar(f150), 'quadriciclo')
    expect(['fits_closed', 'fits_open']).toContain(result.status)
    expect(result.bed.widthBetweenWheelhousesMm).toBeGreaterThanOrEqual(1150)
  })

  it('allows a surfboard to use max bed width (wheelhouse overhang)', () => {
    const result = evaluatePickupBedFit(asBedCar(strada), 'prancha')
    expect(result.usableWidthMm).toBe(result.bed.widthMaxMm)
    expect(['fits_closed', 'fits_open']).toContain(result.status)
  })

  it('surfaces crisp leftover formatting helpers', () => {
    expect(formatBedLeftoverCm(12)).toBe('+12 cm')
    expect(formatBedLeftoverCm(-35)).toBe('−35 cm')
    expect(formatBedLeftoverCm(0)).toBe('0 cm')
    expect(PICKUP_BED_DISCLAIMER).toMatch(/estimativa/i)
  })
})

describe('comparePickupBedFit', () => {
  it('compares two pickups and picks the roomier side', () => {
    const comparison = comparePickupBedFit(
      asBedCar(strada),
      asBedCar(hilux),
      'moto',
    )
    expect(comparison.a).not.toBeNull()
    expect(comparison.b).not.toBeNull()
    // Hilux should beat Strada for a long moto (open-tailgate room).
    expect(comparison.advantage).toBe('b')
  })

  it('returns null for a non-pickup side and advantage for the pickup', () => {
    const comparison = comparePickupBedFit(
      asBedCar(dolphinMini),
      asBedCar(hilux),
      'bicicleta',
    )
    expect(comparison.a).toBeNull()
    expect(comparison.b?.status).toBeTruthy()
    expect(comparison.advantage).toBe('b')
  })

  it('returns null advantage when neither car is a pickup', () => {
    const comparison = comparePickupBedFit(
      asBedCar(dolphinMini),
      asBedCar(kwid),
      'moto',
    )
    expect(comparison.a).toBeNull()
    expect(comparison.b).toBeNull()
    expect(comparison.advantage).toBeNull()
  })

  it('exposes demo catalog IDs for Strada × Hilux', () => {
    expect(getCarById(PICKUP_BED_DEMO_IDS.compact)?.model).toBe('Strada')
    expect(getCarById(PICKUP_BED_DEMO_IDS.midsize)?.model).toBe('Hilux')
  })
})
