/** Body styles commonly sold in the Brazilian market. */
export type BodyType =
  | 'hatch'
  | 'sedan'
  | 'suv'
  | 'pickup'
  | 'coupe'
  | 'wagon'
  | 'minivan'

/** Powertrain labels used in Brazilian marketing and catalog filters. */
export type Powertrain =
  | 'flex'
  | 'gasolina'
  | 'diesel'
  | 'hibrido'
  | 'hibrido-plug-in'
  | 'eletrico'

/**
 * Physical dimensions in millimeters / liters / kilograms.
 * Values should come from official Brazilian market spec sheets.
 */
export interface CarDimensions {
  lengthMm: number
  widthMm: number
  widthWithMirrorsMm?: number
  heightMm: number
  wheelbaseMm: number
  groundClearanceMm?: number
  trunkLiters?: number
  curbWeightKg?: number
  tireDiameterMm?: number
  /**
   * Official kerb-to-kerb turning circle diameter in meters, when published.
   * When omitted, street-maneuver UX estimates from wheelbase.
   */
  turningCircleM?: number
}

/**
 * Optional silhouette sub-archetype override.
 * When omitted, the renderer infers a style from `bodyType`, segment, ratios,
 * powertrain, and a curated set of Brazilian model IDs.
 */
export type ProfileStyle =
  | 'suv-coupe'
  | 'suv-offroad'
  | 'city-ev'
  | 'pickup-compact'
  | 'pickup-midsize'
  | 'sedan-fastback'

/**
 * Visual metadata for true-to-scale silhouettes and optional real photos.
 * Ratios describe the side-profile split (hood / cabin / trunk) and roof slope.
 */
export interface CarVisualMeta {
  sideImageUrl?: string
  frontImageUrl?: string
  rearImageUrl?: string
  /**
   * When true, the side cutout photo is mirrored horizontally so the nose
   * faces the shared left-facing convention used by SVG silhouettes.
   */
  flipSideHorizontal?: boolean
  /** Credit line for the cutout photo (author / source name). */
  photoAttribution?: string
  /** SPDX or short license label (e.g. `CC-BY-4.0`, `CC0-1.0`). */
  photoLicense?: string
  /** Canonical URL of the original photo or license page. */
  photoSourceUrl?: string
  /**
   * Optional silhouette sub-archetype. Prefer leaving unset so inference
   * covers the catalog; set only for models that need an explicit look.
   */
  profileStyle?: ProfileStyle
  /** Fraction of side length devoted to the hood / front overhang region (0–1). */
  hoodRatio: number
  /** Fraction of side length devoted to the cabin / greenhouse (0–1). */
  cabinRatio: number
  /** Fraction of side length devoted to the trunk / rear overhang (0–1). */
  trunkRatio: number
  /** How sloping the roofline is (0 = boxy, 1 = fastback / coupe-like). */
  roofSlope: number
  /** Default silhouette fill color (CSS color). */
  defaultColor: string
}

/**
 * A curated Brazilian-market car entry.
 * `id` is a stable URL-safe slug (e.g. `byd-dolphin-mini`).
 */
export interface CarModel {
  id: string
  brand: string
  model: string
  generation: string
  yearStart: number
  yearEnd: number | null
  bodyType: BodyType
  segment: string
  powertrain: Powertrain
  popularInBrazil: boolean
  /**
   * True when the model is sold in Brazil but missing or rare on carsized.com
   * (typically Chinese / recent BR-exclusive variants).
   */
  missingOnCarsized: boolean
  dimensions: CarDimensions
  visual: CarVisualMeta
}

/** Curated side-by-side comparison preset. */
export interface ComparisonPreset {
  id: string
  title: string
  description: string
  /** Exactly two catalog car IDs. */
  carIds: [string, string]
}

/** Curated multi-car lineup preset (2–4 cars on a shared true-to-scale stage). */
export interface LineupPreset {
  id: string
  title: string
  description: string
  /** Two to four catalog car IDs, left → right order. */
  carIds: [string, string, ...string[]]
}
