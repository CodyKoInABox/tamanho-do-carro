import { describe, expect, it } from 'vitest'
import { getCarById } from '../data/cars'
import { axleLayout, resolveGroundClearanceMm } from './axleLayout'
import {
  buildSideBodyPaths,
  isClosedAeroGrille,
  orthoProfileGeometry,
  resolveProfileStyle,
  sideProfileFeatures,
  sideProfileGeometry,
} from './carProfiles'

const tank300 = getCarById('gwm-tank-300')!
const jetourT2 = getCarById('jetour-t2')!
const ecosport = getCarById('ford-ecosport')!
const fastback = getCarById('fiat-fastback')!
const nivus = getCarById('vw-nivus')!
const dolphinMini = getCarById('byd-dolphin-mini')!
const kwid = getCarById('renault-kwid')!
const ora03 = getCarById('gwm-ora-03')!
const strada = getCarById('fiat-strada-cd')!
const montana = getCarById('chevrolet-montana')!
const hilux = getCarById('toyota-hilux')!
const shark = getCarById('byd-shark')!
const seal = getCarById('byd-seal')!
const corolla = getCarById('toyota-corolla')!
const civic = getCarById('honda-civic-hibrido')!

describe('resolveProfileStyle', () => {
  it('classifies off-road SUVs including Tank 300, Jetour T2 and EcoSport', () => {
    expect(resolveProfileStyle(tank300)).toBe('suv-offroad')
    expect(resolveProfileStyle(jetourT2)).toBe('suv-offroad')
    expect(resolveProfileStyle(ecosport)).toBe('suv-offroad')
  })

  it('classifies coupe-SUVs like Fastback and Nivus', () => {
    expect(resolveProfileStyle(fastback)).toBe('suv-coupe')
    expect(resolveProfileStyle(nivus)).toBe('suv-coupe')
  })

  it('classifies city-EV / urban short-overhang cars', () => {
    expect(resolveProfileStyle(dolphinMini)).toBe('city-ev')
    expect(resolveProfileStyle(kwid)).toBe('city-ev')
    expect(resolveProfileStyle(ora03)).toBe('city-ev')
  })

  it('splits compact vs midsize pickups', () => {
    expect(resolveProfileStyle(strada)).toBe('pickup-compact')
    expect(resolveProfileStyle(montana)).toBe('pickup-compact')
    expect(resolveProfileStyle(hilux)).toBe('pickup-midsize')
    expect(resolveProfileStyle(shark)).toBe('pickup-midsize')
  })

  it('classifies sedan-fastback profiles', () => {
    expect(resolveProfileStyle(seal)).toBe('sedan-fastback')
    expect(resolveProfileStyle(corolla)).toBe('sedan-fastback')
    expect(resolveProfileStyle(civic)).toBe('sedan-fastback')
  })

  it('honors an explicit visual.profileStyle override', () => {
    const overridden = {
      ...kwid,
      visual: { ...kwid.visual, profileStyle: 'suv-offroad' as const },
    }
    expect(resolveProfileStyle(overridden)).toBe('suv-offroad')
  })
})

describe('sideProfileGeometry', () => {
  it('places axles exactly one wheelbase apart using catalog wheelbaseMm', () => {
    for (const car of [dolphinMini, tank300, hilux, seal]) {
      const geo = sideProfileGeometry(car)
      const axle = axleLayout(car)
      expect(geo.frontX).toBe(axle.frontX)
      expect(geo.rearX).toBe(axle.rearX)
      expect(geo.rearX - geo.frontX).toBe(car.dimensions.wheelbaseMm)
      expect(geo.tireR).toBe(axle.tireR)
    }
  })

  it('sets rockerY from groundClearanceMm so underbody height is exact', () => {
    const geo = sideProfileGeometry(tank300)
    expect(geo.clearanceMm).toBe(tank300.dimensions.groundClearanceMm)
    expect(geo.rockerY).toBe(
      tank300.dimensions.heightMm - tank300.dimensions.groundClearanceMm!,
    )
    expect(geo.groundY - geo.rockerY).toBe(geo.clearanceMm)
  })

  it('falls back to ~10% height when groundClearanceMm is omitted', () => {
    const bare = {
      ...kwid,
      dimensions: { ...kwid.dimensions, groundClearanceMm: undefined },
    }
    const geo = sideProfileGeometry(bare)
    expect(geo.clearanceMm).toBe(resolveGroundClearanceMm(bare))
    expect(geo.rockerY).toBe(bare.dimensions.heightMm - geo.clearanceMm)
  })
})

describe('sideProfileFeatures', () => {
  it('marks off-road SUVs with roof rails, squared arches and spare tire', () => {
    const tank = sideProfileFeatures(tank300)
    expect(tank.style).toBe('suv-offroad')
    expect(tank.roofRails).toBe(true)
    expect(tank.squaredWheelArches).toBe(true)
    expect(tank.rearSpareTire).toBe(true)
    expect(tank.uprightRoof).toBe(true)

    expect(sideProfileFeatures(jetourT2).rearSpareTire).toBe(true)
    expect(sideProfileFeatures(ecosport).rearSpareTire).toBe(true)
  })

  it('marks coupe-SUVs with sloping roof and no spare tire', () => {
    const coupe = sideProfileFeatures(fastback)
    expect(coupe.style).toBe('suv-coupe')
    expect(coupe.slopingRoof).toBe(true)
    expect(coupe.rearSpareTire).toBe(false)
    expect(coupe.pickupBed).toBe(false)
  })

  it('marks pickups with cargo bed and midsize rugged stance', () => {
    expect(sideProfileFeatures(strada).pickupBed).toBe(true)
    expect(sideProfileFeatures(strada).ruggedPickup).toBe(false)
    expect(sideProfileFeatures(hilux).pickupBed).toBe(true)
    expect(sideProfileFeatures(hilux).ruggedPickup).toBe(true)
    expect(sideProfileFeatures(hilux).squaredWheelArches).toBe(true)
  })

  it('marks city-EV short overhangs', () => {
    expect(sideProfileFeatures(dolphinMini).shortOverhangs).toBe(true)
  })
})

describe('orthoProfileGeometry', () => {
  it('uses widthWithMirrorsMm as the front/rear span', () => {
    const ortho = orthoProfileGeometry(dolphinMini)
    expect(ortho.spanMm).toBe(dolphinMini.dimensions.widthWithMirrorsMm)
    expect(ortho.bodyWidthMm).toBe(dolphinMini.dimensions.widthMm)
    expect(ortho.mirrorSpan).toBeGreaterThan(0)
    expect(ortho.bodyLeft + ortho.bodyWidthMm).toBeCloseTo(ortho.bodyRight, 8)
    expect(ortho.rockerY).toBe(
      dolphinMini.dimensions.heightMm -
        dolphinMini.dimensions.groundClearanceMm!,
    )
  })

  it('flags closed aero grille for EVs and tall stance for SUVs/pickups', () => {
    expect(isClosedAeroGrille(dolphinMini)).toBe(true)
    expect(orthoProfileGeometry(dolphinMini).closedGrille).toBe(true)
    expect(isClosedAeroGrille(kwid)).toBe(false)
    expect(orthoProfileGeometry(tank300).tallStance).toBe(true)
    expect(orthoProfileGeometry(hilux).tallStance).toBe(true)
    expect(orthoProfileGeometry(corolla).tallStance).toBe(false)
  })
})

describe('buildSideBodyPaths', () => {
  it('emits distinct path geometry for pickup bed vs off-road SUV', () => {
    const pickup = buildSideBodyPaths(hilux)
    const offroad = buildSideBodyPaths(tank300)
    expect(pickup.bodyPath).not.toEqual(offroad.bodyPath)
    expect(pickup.bodyPath).toContain('Z')
    expect(offroad.windowPath.length).toBeGreaterThan(10)
  })
})
