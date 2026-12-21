import { describe, expect, it } from 'vitest'
import { cars, getCarById } from './cars'
import { comparisonPresets } from './presets'

const BODY_TYPES = new Set([
  'hatch',
  'sedan',
  'suv',
  'pickup',
  'coupe',
  'wagon',
  'minivan',
])

const POWERTRAINS = new Set([
  'flex',
  'gasolina',
  'diesel',
  'hibrido',
  'hibrido-plug-in',
  'eletrico',
])

describe('Brazilian car catalog integrity', () => {
  it('contains at least 200 unique Brazilian market models', () => {
    expect(cars.length).toBeGreaterThanOrEqual(200)
    const ids = cars.map((car) => car.id)
    expect(new Set(ids).size).toBe(ids.length)
    expect(new Set(ids).size).toBeGreaterThanOrEqual(200)
  })

  it('has unique slug ids', () => {
    const ids = cars.map((car) => car.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('uses URL-safe slug ids', () => {
    for (const car of cars) {
      expect(car.id).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
    }
  })

  it('has valid enum fields and required metadata', () => {
    for (const car of cars) {
      expect(car.brand.length).toBeGreaterThan(0)
      expect(car.model.length).toBeGreaterThan(0)
      expect(car.generation.length).toBeGreaterThan(0)
      expect(car.segment.length).toBeGreaterThan(0)
      expect(BODY_TYPES.has(car.bodyType)).toBe(true)
      expect(POWERTRAINS.has(car.powertrain)).toBe(true)
      expect(typeof car.popularInBrazil).toBe('boolean')
      expect(typeof car.missingOnCarsized).toBe('boolean')
      expect(car.yearStart).toBeGreaterThanOrEqual(1970)
      expect(
        car.yearEnd === null || car.yearEnd >= car.yearStart,
      ).toBe(true)
    }
  })

  it('keeps dimensions within realistic passenger-car / pickup bounds', () => {
    for (const car of cars) {
      const d = car.dimensions
      expect(d.lengthMm).toBeGreaterThanOrEqual(3000)
      expect(d.lengthMm).toBeLessThanOrEqual(6000)
      expect(d.widthMm).toBeGreaterThanOrEqual(1400)
      // Large furgões (Ducato Cargo) exceed 2200 mm body width.
      expect(d.widthMm).toBeLessThanOrEqual(2300)
      expect(d.heightMm).toBeGreaterThanOrEqual(1200)
      // Tall utilitários (Master L1H1 / Ducato Cargo) exceed 2200 mm.
      expect(d.heightMm).toBeLessThanOrEqual(2600)
      expect(d.wheelbaseMm).toBeGreaterThanOrEqual(2000)
      // Full-size pickups (F-150 SuperCrew, etc.) exceed 3600 mm.
      expect(d.wheelbaseMm).toBeLessThanOrEqual(3750)

      if (d.widthWithMirrorsMm !== undefined) {
        expect(d.widthWithMirrorsMm).toBeGreaterThan(d.widthMm)
      }
      if (d.trunkLiters !== undefined) {
        expect(d.trunkLiters).toBeGreaterThan(0)
        // Cargo vans publish baú volume well above passenger trunks.
        expect(d.trunkLiters).toBeLessThanOrEqual(12000)
      }
      if (d.curbWeightKg !== undefined) {
        expect(d.curbWeightKg).toBeGreaterThanOrEqual(700)
        expect(d.curbWeightKg).toBeLessThanOrEqual(3500)
      }
      if (d.groundClearanceMm !== undefined) {
        expect(d.groundClearanceMm).toBeGreaterThanOrEqual(100)
        expect(d.groundClearanceMm).toBeLessThanOrEqual(350)
      }
    }
  })

  it('ensures wheelbase is shorter than overall length', () => {
    for (const car of cars) {
      expect(car.dimensions.wheelbaseMm).toBeLessThan(
        car.dimensions.lengthMm,
      )
    }
  })

  it('has silhouette visual ratios that sum to ~1', () => {
    for (const car of cars) {
      const { hoodRatio, cabinRatio, trunkRatio, roofSlope, defaultColor } =
        car.visual
      const sum = hoodRatio + cabinRatio + trunkRatio
      expect(sum).toBeGreaterThan(0.95)
      expect(sum).toBeLessThan(1.05)
      expect(roofSlope).toBeGreaterThanOrEqual(0)
      expect(roofSlope).toBeLessThanOrEqual(1)
      expect(defaultColor.length).toBeGreaterThan(0)
    }
  })

  it('includes the required Chinese and top-selling Brazilian models', () => {
    const requiredIds = [
      'byd-dolphin-mini',
      'byd-dolphin',
      'byd-yuan-pro',
      'byd-yuan-plus',
      'byd-song-pro',
      'byd-song-plus',
      'byd-king',
      'byd-seal',
      'byd-shark',
      'gwm-ora-03',
      'gwm-haval-h6',
      'gwm-haval-h6-gt',
      'gwm-tank-300',
      'jetour-t2',
      'jetour-dashing',
      'jetour-x70-plus',
      'caoa-chery-tiggo-5x',
      'caoa-chery-tiggo-7',
      'caoa-chery-tiggo-8',
      'omoda-5',
      'jaecoo-7',
      'fiat-mobi',
      'fiat-argo',
      'fiat-pulse',
      'fiat-fastback',
      'fiat-strada-cd',
      'fiat-toro',
      'vw-polo',
      'vw-virtus',
      'vw-nivus',
      'vw-t-cross',
      'vw-saveiro-cd',
      'chevrolet-onix',
      'chevrolet-tracker',
      'chevrolet-montana',
      'chevrolet-s10',
      'hyundai-hb20',
      'hyundai-creta',
      'toyota-corolla',
      'toyota-corolla-cross',
      'toyota-hilux',
      'honda-city',
      'honda-hr-v',
      'jeep-renegade',
      'jeep-compass',
      'jeep-commander',
      'renault-kwid',
      'renault-kardian',
      'ford-ranger',
      'ram-rampage',
      'byd-tan',
      'byd-han',
      'gwm-poer',
      'leapmotor-c10',
      'zeekr-x',
      'volvo-ex30',
      'geely-ex5',
      'caoa-chery-icar',
      'caoa-chery-arrizo-6',
      'vw-tera',
      'vw-taos',
      'vw-amarok',
      'toyota-yaris-cross',
      'toyota-sw4',
      'peugeot-208',
      'peugeot-2008',
      'citroen-c3',
      'citroen-basalt',
      'nissan-kicks',
      'nissan-frontier',
      'mitsubishi-triton',
      'chevrolet-spin',
      'fiat-titano',
      'honda-zr-v',
      'honda-civic-hibrido',
      'renault-duster',
      'ford-maverick',
      'ford-territory',
      'byd-sealion-7',
      'gwm-wey-07',
      'omoda-e5',
      'omoda-7',
      'jaecoo-5',
      'jaecoo-8',
      'kia-ev5',
      'kia-niro',
      'kia-sportage',
      'chevrolet-equinox-ev',
      'chevrolet-blazer-ev',
      'chevrolet-spark-euv',
      'renault-boreal',
      'gac-aion-y',
      'gac-hyptec-ht',
      'neta-aya',
      'neta-x',
      'vw-gol-g6',
      'vw-gol-g8',
      'vw-fox',
      'fiat-uno-vivace',
      'fiat-palio',
      'honda-fit',
      'ford-ecosport',
      'ford-ka',
      'toyota-etios-hatch',
      'chevrolet-celta',
      'hyundai-hb20-gen1',
      'volvo-ex40',
      'volvo-xc60',
      'toyota-rav4',
      'honda-wr-v',
      'honda-cr-v',
      'hyundai-kona',
      'renault-megane-e-tech',
      'ford-bronco-sport',
      'bmw-x1',
      'bmw-320i',
      'audi-q3',
      'mercedes-gla',
      'mini-cooper',
      'fiat-punto',
      'renault-sandero',
      'vw-jetta',
      'chevrolet-prisma',
      'chevrolet-onix-plus',
      'fiat-cronos',
      'nissan-versa',
      'hyundai-tucson',
      'vw-tiguan',
      'peugeot-3008',
      'toyota-yaris',
      'nissan-sentra',
      'audi-a3',
      'bmw-x3',
      'vw-voyage',
      'vw-fusca',
      'vw-kombi',
      'vw-gol-quadrado',
      'vw-santana',
      'chevrolet-opala',
      'chevrolet-chevette',
      'chevrolet-monza',
      'chevrolet-corsa-wind',
      'fiat-uno-mille',
      'fiat-palio-gen1',
      'ford-escort-xr3',
      'ford-ka-bolinha',
      'honda-civic-gen6',
      'toyota-corolla-gen9',
      'volvo-ex90',
      'suzuki-jimny-sierra',
      'mitsubishi-pajero-sport',
      'mitsubishi-eclipse-cross',
      'subaru-forester',
      'ford-f-150',
      'ram-1500',
      'jeep-wrangler',
      'kia-sorento',
      'hyundai-ioniq-5',
      'citroen-c4-cactus',
      'vw-id4',
      'gwm-tank-500',
      'audi-q5',
      'hyundai-hb20s',
      'renault-oroch',
      'citroen-c3-aircross',
      'fiat-fastback-abarth',
      'fiat-pulse-abarth',
      'caoa-chery-tiggo-7-sport',
      'caoa-chery-tiggo-8-pro',
      'byd-seal-u',
      'honda-city-hatchback',
      'vw-polo-track',
      'renault-captur',
      'chevrolet-equinox',
      'geely-ex2',
      'gac-gs4',
      'kia-carnival',
      'vw-brasilia',
      'vw-parati-g3',
      'chevrolet-kadett',
      'chevrolet-d20',
      'ford-del-rey',
      'fiat-tempra',
      'fiat-marea-weekend',
      'chevrolet-vectra-b',
      'vw-golf-gti-mk8',
      'ford-mustang-gt-s650',
      'porsche-911-carrera-992',
      'chevrolet-omega',
      'ford-corcel-ii',
      'vw-gol-gti',
      'alfa-romeo-2300',
      'fiat-fiorino',
      'renault-master',
      'fiat-ducato',
      'peugeot-expert',
      'land-rover-defender-110',
      'chevrolet-trailblazer',
      'land-rover-range-rover-evoque',
      'mazda-cx-30',
      'bmw-ix1',
      'mercedes-eqa',
      'porsche-macan',
      'toyota-camry',
    ]

    for (const id of requiredIds) {
      expect(getCarById(id), `missing ${id}`).toBeDefined()
    }
  })

  it('keeps newly added 2024–26 BR demand models within dimension bounds', () => {
    const newDemandIds = [
      'hyundai-hb20s',
      'renault-oroch',
      'citroen-c3-aircross',
      'fiat-fastback-abarth',
      'fiat-pulse-abarth',
      'caoa-chery-tiggo-7-sport',
      'caoa-chery-tiggo-8-pro',
      'byd-seal-u',
      'honda-city-hatchback',
      'vw-polo-track',
      'renault-captur',
      'chevrolet-equinox',
      'geely-ex2',
      'gac-gs4',
      'kia-carnival',
    ]

    for (const id of newDemandIds) {
      const car = getCarById(id)
      expect(car, `missing ${id}`).toBeDefined()
      const d = car!.dimensions
      expect(d.lengthMm).toBeGreaterThanOrEqual(3000)
      expect(d.lengthMm).toBeLessThanOrEqual(6000)
      expect(d.widthMm).toBeGreaterThanOrEqual(1400)
      expect(d.widthMm).toBeLessThanOrEqual(2200)
      expect(d.widthWithMirrorsMm).toBeGreaterThan(d.widthMm)
      expect(d.wheelbaseMm).toBeLessThan(d.lengthMm)
      expect(d.curbWeightKg).toBeGreaterThanOrEqual(700)
      expect(d.curbWeightKg).toBeLessThanOrEqual(3500)
      if (d.turningCircleM !== undefined) {
        expect(d.turningCircleM).toBeGreaterThanOrEqual(8)
        expect(d.turningCircleM).toBeLessThanOrEqual(15)
      }
    }
  })

  it('keeps newly added utilitários / premium BR models within dimension bounds', () => {
    const milestoneIds = [
      'fiat-fiorino',
      'renault-master',
      'fiat-ducato',
      'peugeot-expert',
      'land-rover-defender-110',
      'chevrolet-trailblazer',
      'land-rover-range-rover-evoque',
      'mazda-cx-30',
      'bmw-ix1',
      'mercedes-eqa',
      'porsche-macan',
      'toyota-camry',
    ]

    for (const id of milestoneIds) {
      const car = getCarById(id)
      expect(car, `missing ${id}`).toBeDefined()
      const d = car!.dimensions
      expect(d.lengthMm).toBeGreaterThanOrEqual(3000)
      expect(d.lengthMm).toBeLessThanOrEqual(6000)
      expect(d.widthMm).toBeGreaterThanOrEqual(1400)
      expect(d.widthMm).toBeLessThanOrEqual(2300)
      expect(d.heightMm).toBeGreaterThanOrEqual(1200)
      expect(d.heightMm).toBeLessThanOrEqual(2600)
      expect(d.widthWithMirrorsMm).toBeGreaterThan(d.widthMm!)
      expect(d.wheelbaseMm).toBeLessThan(d.lengthMm)
      expect(d.curbWeightKg).toBeGreaterThanOrEqual(700)
      expect(d.curbWeightKg).toBeLessThanOrEqual(3500)
      if (d.trunkLiters !== undefined) {
        expect(d.trunkLiters).toBeGreaterThan(0)
        expect(d.trunkLiters).toBeLessThanOrEqual(12000)
      }
      if (d.turningCircleM !== undefined) {
        expect(d.turningCircleM).toBeGreaterThanOrEqual(8)
        expect(d.turningCircleM).toBeLessThanOrEqual(15)
      }
    }
  })

  it('keeps newly added BR classics and enthusiast models within dimension bounds', () => {
    const classicIds = [
      'vw-brasilia',
      'vw-parati-g3',
      'chevrolet-kadett',
      'chevrolet-d20',
      'ford-del-rey',
      'fiat-tempra',
      'fiat-marea-weekend',
      'chevrolet-vectra-b',
      'vw-golf-gti-mk8',
      'ford-mustang-gt-s650',
      'porsche-911-carrera-992',
      'chevrolet-omega',
      'ford-corcel-ii',
      'vw-gol-gti',
      'alfa-romeo-2300',
    ]

    for (const id of classicIds) {
      const car = getCarById(id)
      expect(car, `missing ${id}`).toBeDefined()
      const d = car!.dimensions
      expect(d.lengthMm).toBeGreaterThanOrEqual(3000)
      expect(d.lengthMm).toBeLessThanOrEqual(6000)
      expect(d.widthMm).toBeGreaterThanOrEqual(1400)
      expect(d.widthMm).toBeLessThanOrEqual(2200)
      expect(d.widthWithMirrorsMm).toBeGreaterThan(d.widthMm!)
      expect(d.wheelbaseMm).toBeLessThan(d.lengthMm)
      expect(d.curbWeightKg).toBeGreaterThanOrEqual(700)
      expect(d.curbWeightKg).toBeLessThanOrEqual(3500)
      if (d.trunkLiters !== undefined) {
        expect(d.trunkLiters).toBeGreaterThan(0)
        expect(d.trunkLiters).toBeLessThanOrEqual(1200)
      }
      if (d.turningCircleM !== undefined) {
        expect(d.turningCircleM).toBeGreaterThanOrEqual(8)
        expect(d.turningCircleM).toBeLessThanOrEqual(15)
      }
    }
  })

  it('marks Chinese / recent BR-exclusive models as missingOnCarsized', () => {
    expect(getCarById('byd-dolphin-mini')?.missingOnCarsized).toBe(true)
    expect(getCarById('gwm-haval-h6')?.missingOnCarsized).toBe(true)
    expect(getCarById('jetour-t2')?.missingOnCarsized).toBe(true)
    expect(getCarById('toyota-corolla')?.missingOnCarsized).toBe(false)
  })
})

describe('comparison presets', () => {
  it('references car ids that exist in the catalog', () => {
    const catalogIds = new Set(cars.map((car) => car.id))

    for (const preset of comparisonPresets) {
      expect(preset.carIds).toHaveLength(2)
      for (const carId of preset.carIds) {
        expect(catalogIds.has(carId), `unknown id ${carId}`).toBe(true)
      }
    }
  })

  it('has unique preset ids and titles', () => {
    const ids = comparisonPresets.map((preset) => preset.id)
    expect(new Set(ids).size).toBe(ids.length)
    const titles = comparisonPresets.map((preset) => preset.title)
    expect(new Set(titles).size).toBe(titles.length)
  })

  it('includes Brazilian trade-in and Chinese SUV comparison presets', () => {
    const ids = comparisonPresets.map((preset) => preset.id)
    expect(ids).toEqual(
      expect.arrayContaining([
        'gol-g8-vs-dolphin-mini',
        'suvs-chineses-br',
        'ecosport-vs-omoda-e5',
      ]),
    )
  })
})
