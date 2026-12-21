import type {
  BodyType,
  CarModel,
  Powertrain,
  ProfileStyle,
} from '../types/car'
import {
  axleLayout,
  defaultTireDiameterMm,
  resolveGroundClearanceMm,
} from './axleLayout'

/** Curated Brazilian models that read as boxy off-road SUVs. */
const SUV_OFFROAD_IDS = new Set([
  'gwm-tank-300',
  'jetour-t2',
  'jeep-renegade',
  'ford-ecosport',
  'jeep-commander',
])

/** Coupe-SUV / sloping-crossover silhouettes common in BR. */
const SUV_COUPE_IDS = new Set([
  'fiat-fastback',
  'vw-nivus',
  'citroen-basalt',
  'renault-boreal',
  'byd-song-plus',
  'byd-sealion-7',
  'omoda-5',
  'omoda-e5',
  'gac-hyptec-ht',
  'gwm-haval-h6-gt',
  'gwm-wey-07',
])

/** Short-overhang urban / city EV (and Kwid-class city cars). */
const CITY_EV_IDS = new Set([
  'byd-dolphin-mini',
  'renault-kwid',
  'fiat-mobi',
  'gwm-ora-03',
  'neta-aya',
  'caoa-chery-icar',
  'chevrolet-spark-euv',
])

/** Compact double-cab pickups. */
const PICKUP_COMPACT_IDS = new Set([
  'fiat-strada-cd',
  'vw-saveiro-cd',
  'chevrolet-montana',
  'fiat-toro',
  'ford-maverick',
])

/** Midsize / rugged double-cab pickups. */
const PICKUP_MIDSIZE_IDS = new Set([
  'toyota-hilux',
  'ford-ranger',
  'chevrolet-s10',
  'byd-shark',
  'gwm-poer',
  'fiat-titano',
  'ram-rampage',
  'vw-amarok',
  'nissan-frontier',
  'mitsubishi-triton',
])

/** Sleek sedan / fastback three-box profiles. */
const SEDAN_FASTBACK_IDS = new Set([
  'byd-seal',
  'byd-king',
  'honda-civic-hibrido',
  'toyota-corolla',
  'caoa-chery-arrizo-6',
  'honda-city',
  'vw-virtus',
])

/**
 * Models that typically carry a rear-mounted spare tire in the Brazilian
 * market (Tank / T2 / EcoSport and similar boxy off-roaders).
 */
const REAR_SPARE_TIRE_IDS = new Set([
  'gwm-tank-300',
  'jetour-t2',
  'ford-ecosport',
  'jeep-renegade',
])

export function isElectricPowertrain(powertrain: Powertrain): boolean {
  return powertrain === 'eletrico'
}

export function isClosedAeroGrille(car: CarModel): boolean {
  return (
    isElectricPowertrain(car.powertrain) ||
    car.powertrain === 'hibrido-plug-in'
  )
}

/**
 * Resolve the visual sub-archetype for proportional SVG rendering.
 * Explicit `visual.profileStyle` always wins; otherwise infer from body,
 * segment, ratios, and curated Brazilian model IDs.
 */
export function resolveProfileStyle(car: CarModel): ProfileStyle | null {
  if (car.visual.profileStyle) return car.visual.profileStyle

  if (car.bodyType === 'pickup') {
    if (PICKUP_MIDSIZE_IDS.has(car.id)) return 'pickup-midsize'
    if (PICKUP_COMPACT_IDS.has(car.id)) return 'pickup-compact'
    const segment = car.segment.toLowerCase()
    if (
      segment.includes('média') ||
      segment.includes('media') ||
      segment.includes('mid') ||
      car.dimensions.lengthMm >= 5200
    ) {
      return 'pickup-midsize'
    }
    return 'pickup-compact'
  }

  if (SUV_OFFROAD_IDS.has(car.id) || car.segment.toLowerCase() === 'off-road') {
    return 'suv-offroad'
  }

  if (SUV_COUPE_IDS.has(car.id)) return 'suv-coupe'
  if (CITY_EV_IDS.has(car.id)) return 'city-ev'
  if (SEDAN_FASTBACK_IDS.has(car.id)) return 'sedan-fastback'

  if (car.bodyType === 'suv' && car.visual.roofSlope >= 0.4) {
    return 'suv-coupe'
  }

  if (
    (car.bodyType === 'hatch' || car.bodyType === 'suv') &&
    isElectricPowertrain(car.powertrain) &&
    car.dimensions.lengthMm <= 4200
  ) {
    return 'city-ev'
  }

  if (car.bodyType === 'sedan' && car.visual.roofSlope >= 0.4) {
    return 'sedan-fastback'
  }

  return null
}

/** Side-view geometry derived from official mm specs (wheelbase + clearance). */
export interface SideProfileGeometry {
  lengthMm: number
  heightMm: number
  groundY: number
  clearanceMm: number
  /** Rocker / underbody Y (top of ground clearance band). */
  rockerY: number
  frontX: number
  rearX: number
  tireR: number
  hoodEnd: number
  cabinEnd: number
  trunkStart: number
  roofSlope: number
}

/**
 * Exact side-view layout: axle centers from `wheelbaseMm`, rocker height from
 * `groundClearanceMm` (with the same defaults as `axleLayout`).
 */
export function sideProfileGeometry(car: CarModel): SideProfileGeometry {
  const lengthMm = car.dimensions.lengthMm
  const heightMm = car.dimensions.heightMm
  const clearanceMm = resolveGroundClearanceMm(car)
  const { frontX, rearX, tireR } = axleLayout(car)
  const { hoodRatio, cabinRatio, roofSlope } = car.visual
  const hoodEnd = lengthMm * hoodRatio
  const cabinEnd = hoodEnd + lengthMm * cabinRatio

  return {
    lengthMm,
    heightMm,
    groundY: heightMm,
    clearanceMm,
    rockerY: heightMm - clearanceMm,
    frontX,
    rearX,
    tireR,
    hoodEnd,
    cabinEnd,
    trunkStart: cabinEnd,
    roofSlope,
  }
}

export interface SideProfileFeatures {
  style: ProfileStyle | null
  bodyType: BodyType
  /** Boxy upright roof (off-road SUV / tall wagon). */
  uprightRoof: boolean
  /** Squared wheel arches (off-road / rugged pickups). */
  squaredWheelArches: boolean
  /** Roof rails on SUVs / off-roaders. */
  roofRails: boolean
  /** Rear-mounted spare tire (Tank 300, Jetour T2, EcoSport…). */
  rearSpareTire: boolean
  /** Sloping coupe-SUV / sedan-fastback roof. */
  slopingRoof: boolean
  /** Double-cab + cargo bed silhouette. */
  pickupBed: boolean
  /** Midsize pickup ride height / rugged wells. */
  ruggedPickup: boolean
  /** Short overhangs / upright urban stance. */
  shortOverhangs: boolean
  /** Three-box or fastback sedan deck. */
  sedanDeck: boolean
}

export function sideProfileFeatures(car: CarModel): SideProfileFeatures {
  const style = resolveProfileStyle(car)
  const bodyType = car.bodyType
  const pickupBed = bodyType === 'pickup'
  const uprightRoof =
    style === 'suv-offroad' ||
    style === 'city-ev' ||
    bodyType === 'minivan' ||
    (bodyType === 'suv' && style !== 'suv-coupe')
  const slopingRoof =
    style === 'suv-coupe' ||
    style === 'sedan-fastback' ||
    bodyType === 'coupe' ||
    car.visual.roofSlope >= 0.45
  const squaredWheelArches =
    style === 'suv-offroad' || style === 'pickup-midsize'
  const roofRails =
    style === 'suv-offroad' ||
    (bodyType === 'suv' && style !== 'suv-coupe') ||
    bodyType === 'wagon'
  const rearSpareTire =
    style === 'suv-offroad' && REAR_SPARE_TIRE_IDS.has(car.id)
  const ruggedPickup = style === 'pickup-midsize'
  const shortOverhangs = style === 'city-ev'
  const sedanDeck =
    style === 'sedan-fastback' || bodyType === 'sedan'

  return {
    style,
    bodyType,
    uprightRoof,
    squaredWheelArches,
    roofRails,
    rearSpareTire,
    slopingRoof,
    pickupBed,
    ruggedPickup,
    shortOverhangs,
    sedanDeck,
  }
}

export interface OrthoProfileGeometry {
  spanMm: number
  bodyWidthMm: number
  heightMm: number
  groundY: number
  clearanceMm: number
  rockerY: number
  bodyLeft: number
  bodyRight: number
  mirrorSpan: number
  tireR: number
  track: number
  wheelLeft: number
  wheelRight: number
  tallStance: boolean
  closedGrille: boolean
}

/** Front/rear geometry using width-with-mirrors span and ground clearance. */
export function orthoProfileGeometry(car: CarModel): OrthoProfileGeometry {
  const bodyWidthMm = car.dimensions.widthMm
  const spanMm = car.dimensions.widthWithMirrorsMm ?? bodyWidthMm
  const heightMm = car.dimensions.heightMm
  const clearanceMm = resolveGroundClearanceMm(car)
  const tireR = defaultTireDiameterMm(car) / 2
  const bodyLeft = (spanMm - bodyWidthMm) / 2
  const bodyRight = bodyLeft + bodyWidthMm
  const mirrorSpan = (spanMm - bodyWidthMm) / 2
  const track = bodyWidthMm * 0.78
  const style = resolveProfileStyle(car)
  const tallStance =
    car.bodyType === 'suv' ||
    car.bodyType === 'pickup' ||
    car.bodyType === 'minivan' ||
    style === 'suv-offroad' ||
    style === 'pickup-midsize'

  return {
    spanMm,
    bodyWidthMm,
    heightMm,
    groundY: heightMm,
    clearanceMm,
    rockerY: heightMm - clearanceMm,
    bodyLeft,
    bodyRight,
    mirrorSpan,
    tireR,
    track,
    wheelLeft: spanMm / 2 - track / 2,
    wheelRight: spanMm / 2 + track / 2,
    tallStance,
    closedGrille: isClosedAeroGrille(car),
  }
}

/** Shade a hex color by ±amount (RGB channel clamp). */
export function shadeHex(hex: string, amount: number): string {
  const normalized = hex.replace('#', '')
  if (normalized.length !== 6) return hex
  const num = Number.parseInt(normalized, 16)
  const r = Math.min(255, Math.max(0, ((num >> 16) & 0xff) + amount))
  const g = Math.min(255, Math.max(0, ((num >> 8) & 0xff) + amount))
  const b = Math.min(255, Math.max(0, (num & 0xff) + amount))
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`
}

export interface SideBodyPaths {
  bodyPath: string
  windowPath: string
  beltLinePath: string
  bodyCreasePath: string
  cabinRoofY: number
  hoodY: number
  trunkY: number
  windshieldX: number
  rearGlassX: number
}

/**
 * Build side-view SVG path strings for the resolved archetype.
 * Coordinates are millimeters in the car's length × height box (nose at x=0).
 */
export function buildSideBodyPaths(
  car: CarModel,
  geometry: SideProfileGeometry = sideProfileGeometry(car),
  features: SideProfileFeatures = sideProfileFeatures(car),
): SideBodyPaths {
  const {
    lengthMm: L,
    heightMm: H,
    rockerY,
    hoodEnd,
    cabinEnd,
    trunkStart,
    roofSlope,
  } = geometry
  const { bodyType, style, uprightRoof, slopingRoof, pickupBed, shortOverhangs } =
    features

  const roofDrop = roofSlope * H * (slopingRoof ? 0.26 : 0.16)
  const cabinRoofY = uprightRoof
    ? H * 0.06
    : H * (bodyType === 'coupe' || style === 'sedan-fastback' ? 0.14 : 0.1)
  const hoodY =
    rockerY -
    H *
      (style === 'city-ev'
        ? 0.4
        : bodyType === 'coupe' || style === 'sedan-fastback'
          ? 0.36
          : 0.42)
  const trunkY = pickupBed
    ? rockerY - H * (style === 'pickup-midsize' ? 0.32 : 0.28)
    : rockerY -
      H *
        (bodyType === 'hatch' || bodyType === 'wagon'
          ? 0.48
          : style === 'suv-coupe'
            ? 0.36
            : 0.4)

  const windshieldX = shortOverhangs ? hoodEnd * 0.78 : hoodEnd * 0.92
  const rearGlassX = pickupBed ? trunkStart : cabinEnd - L * 0.04
  const aPillarTopX = windshieldX + L * (shortOverhangs ? 0.03 : 0.04)
  const cPillarTopX = rearGlassX - L * 0.02

  const noseY = rockerY - H * (style === 'suv-offroad' ? 0.28 : 0.22)
  const bumperLip = rockerY - H * 0.08
  const rearBumper = rockerY - H * (style === 'suv-offroad' ? 0.14 : 0.1)

  let bodyPath: string

  if (pickupBed) {
    const cabinRear = trunkStart
    const bedFloor = rockerY - H * (style === 'pickup-midsize' ? 0.26 : 0.22)
    const bedRail = rockerY - H * (style === 'pickup-midsize' ? 0.38 : 0.34)
    bodyPath = [
      `M 0 ${bumperLip}`,
      `L 0 ${noseY}`,
      `Q ${L * 0.04} ${hoodY} ${windshieldX * 0.85} ${hoodY}`,
      `L ${aPillarTopX} ${cabinRoofY}`,
      `L ${cabinRear - L * 0.02} ${cabinRoofY + roofDrop * 0.25}`,
      `L ${cabinRear} ${bedRail}`,
      `L ${L - L * 0.02} ${bedRail}`,
      `L ${L} ${bedFloor}`,
      `L ${L} ${rearBumper}`,
      `L ${L * 0.98} ${rockerY}`,
      `L ${L * 0.02} ${rockerY}`,
      'Z',
    ].join(' ')
  } else if (style === 'suv-offroad') {
    const rearRoof = cabinRoofY + H * 0.02
    bodyPath = [
      `M 0 ${bumperLip}`,
      `L 0 ${noseY}`,
      `L ${L * 0.06} ${hoodY}`,
      `L ${windshieldX} ${hoodY}`,
      `L ${aPillarTopX} ${cabinRoofY}`,
      `L ${cPillarTopX} ${rearRoof}`,
      `L ${cabinEnd + L * 0.04} ${trunkY}`,
      `L ${L} ${rearBumper}`,
      `L ${L * 0.98} ${rockerY}`,
      `L ${L * 0.02} ${rockerY}`,
      'Z',
    ].join(' ')
  } else if (style === 'suv-coupe') {
    bodyPath = [
      `M 0 ${bumperLip}`,
      `L 0 ${noseY}`,
      `Q ${L * 0.05} ${hoodY} ${windshieldX} ${hoodY}`,
      `L ${aPillarTopX} ${cabinRoofY}`,
      `Q ${(hoodEnd + cabinEnd) / 2} ${cabinRoofY} ${cPillarTopX} ${cabinRoofY + roofDrop * 0.55}`,
      `L ${trunkStart + L * 0.06} ${trunkY + H * 0.04}`,
      `Q ${L * 0.94} ${trunkY + H * 0.08} ${L} ${rearBumper}`,
      `L ${L * 0.98} ${rockerY}`,
      `L ${L * 0.02} ${rockerY}`,
      'Z',
    ].join(' ')
  } else if (style === 'sedan-fastback' || bodyType === 'coupe') {
    bodyPath = [
      `M 0 ${bumperLip}`,
      `L 0 ${noseY}`,
      `Q ${L * 0.06} ${hoodY + H * 0.02} ${windshieldX} ${hoodY}`,
      `Q ${aPillarTopX} ${cabinRoofY + roofDrop * 0.35} ${(hoodEnd + cabinEnd) / 2} ${cabinRoofY}`,
      `Q ${cPillarTopX} ${cabinRoofY + roofDrop * 0.7} ${trunkStart + L * 0.05} ${trunkY}`,
      `L ${L * 0.96} ${trunkY}`,
      `Q ${L * 0.99} ${trunkY + H * 0.04} ${L} ${rearBumper}`,
      `L ${L * 0.98} ${rockerY}`,
      `L ${L * 0.02} ${rockerY}`,
      'Z',
    ].join(' ')
  } else if (
    bodyType === 'suv' ||
    bodyType === 'minivan' ||
    bodyType === 'wagon'
  ) {
    const rearRoof = cabinRoofY + roofDrop * (bodyType === 'wagon' ? 0.2 : 0.35)
    bodyPath = [
      `M 0 ${bumperLip}`,
      `L 0 ${noseY}`,
      `Q ${L * 0.05} ${hoodY} ${windshieldX} ${hoodY}`,
      `L ${aPillarTopX} ${cabinRoofY}`,
      `L ${cPillarTopX} ${rearRoof}`,
      `L ${cabinEnd + L * 0.02} ${trunkY}`,
      `L ${L} ${rearBumper}`,
      `L ${L * 0.98} ${rockerY}`,
      `L ${L * 0.02} ${rockerY}`,
      'Z',
    ].join(' ')
  } else {
    // hatch / city-ev / default sedan
    const bootY =
      bodyType === 'sedan'
        ? trunkY
        : cabinRoofY + H * (style === 'city-ev' ? 0.18 : 0.22) + roofDrop * 0.4
    bodyPath = [
      `M 0 ${bumperLip}`,
      `L 0 ${noseY}`,
      `Q ${L * 0.05} ${hoodY} ${windshieldX} ${hoodY}`,
      `L ${aPillarTopX} ${cabinRoofY}`,
      `L ${cPillarTopX} ${cabinRoofY + roofDrop * (style === 'city-ev' ? 0.25 : 0.5)}`,
      bodyType === 'sedan'
        ? `L ${trunkStart + L * 0.02} ${bootY} L ${L * 0.96} ${bootY} L ${L} ${rearBumper}`
        : `L ${L * 0.94} ${bootY} L ${L} ${rearBumper}`,
      `L ${L * 0.98} ${rockerY}`,
      `L ${L * 0.02} ${rockerY}`,
      'Z',
    ].join(' ')
  }

  const windowTop = cabinRoofY + H * 0.04
  const windowBottom = hoodY + H * 0.02
  const windowPath = pickupBed
    ? [
        `M ${aPillarTopX + L * 0.01} ${windowTop}`,
        `L ${trunkStart - L * 0.04} ${windowTop + roofDrop * 0.2}`,
        `L ${trunkStart - L * 0.02} ${windowBottom}`,
        `L ${windshieldX + L * 0.02} ${windowBottom}`,
        'Z',
      ].join(' ')
    : [
        `M ${aPillarTopX + L * 0.01} ${windowTop}`,
        `L ${cPillarTopX - L * 0.01} ${windowTop + roofDrop * (slopingRoof ? 0.65 : 0.35)}`,
        `L ${rearGlassX - L * 0.01} ${windowBottom + H * 0.02}`,
        `L ${windshieldX + L * 0.02} ${windowBottom}`,
        'Z',
      ].join(' ')

  const beltLinePath = `M ${L * 0.08} ${hoodY + H * 0.04} L ${L * 0.9} ${hoodY + H * 0.06}`
  const bodyCreasePath = `M ${(hoodEnd + cabinEnd) / 2} ${cabinRoofY + H * 0.08} L ${(hoodEnd + cabinEnd) / 2} ${rockerY - H * 0.04}`

  return {
    bodyPath,
    windowPath,
    beltLinePath,
    bodyCreasePath,
    cabinRoofY,
    hoodY,
    trunkY,
    windshieldX,
    rearGlassX,
  }
}
