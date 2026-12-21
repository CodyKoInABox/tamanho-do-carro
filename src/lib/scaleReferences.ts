import type { CarView } from './carGraphic'

/** Typical Brazilian speed-bump height used as a clearance gauge. */
export const BR_SPEED_BUMP_HEIGHT_MM = 100

/** Compact height presets for the legacy human silhouette selector / export. */
export const HUMAN_HEIGHT_OPTIONS = [
  { mm: 1600, label: '1,60 m' },
  { mm: 1750, label: '1,75 m' },
  { mm: 1900, label: '1,90 m' },
] as const

export type HumanHeightMm = (typeof HUMAN_HEIGHT_OPTIONS)[number]['mm']

/** Default adult height used by the “Pessoa” scale reference (1,75 m). */
export const DEFAULT_HUMAN_HEIGHT_MM: HumanHeightMm = 1750

/** Design viewBox for the legacy human silhouette path (width × height). */
export const HUMAN_SILHOUETTE_VIEWBOX = {
  width: 280,
  height: 1000,
} as const

/**
 * Minimal standing human silhouette in `HUMAN_SILHOUETTE_VIEWBOX` units.
 * Feet sit on y = height; head near the top.
 */
export const HUMAN_SILHOUETTE_PATH =
  'M140 18 ' +
  'C175 18 202 48 202 88 ' +
  'C202 128 175 158 140 158 ' +
  'C105 158 78 128 78 88 ' +
  'C78 48 105 18 140 18 Z ' +
  'M108 168 ' +
  'C108 168 95 175 95 210 ' +
  'L70 390 ' +
  'C66 410 78 422 96 418 ' +
  'L118 408 ' +
  'L118 560 ' +
  'L78 920 ' +
  'C74 942 88 958 108 958 ' +
  'L148 958 ' +
  'L140 560 ' +
  'L172 560 ' +
  'L164 958 ' +
  'L204 958 ' +
  'C224 958 238 942 234 920 ' +
  'L194 560 ' +
  'L194 408 ' +
  'L216 418 ' +
  'C234 422 246 410 242 390 ' +
  'L217 210 ' +
  'C217 175 204 168 204 168 ' +
  'L172 168 ' +
  'L140 200 ' +
  'L108 168 Z'

/** Brazilian meter label for a human height in millimeters (e.g. `1,75 m`). */
export function formatHumanHeightLabel(heightMm: number): string {
  const meters = heightMm / 1000
  return `${meters.toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} m`
}

/** Pixel size of the legacy human silhouette at the shared px/mm scale. */
export function humanSizePx(
  heightMm: number,
  scale: number,
): { widthPx: number; heightPx: number; widthMm: number } {
  const widthMm =
    (HUMAN_SILHOUETTE_VIEWBOX.width / HUMAN_SILHOUETTE_VIEWBOX.height) *
    heightMm
  return {
    widthMm,
    widthPx: widthMm * scale,
    heightPx: heightMm * scale,
  }
}

/** Extra top padding so the height/length label above the silhouette stays unclipped. */
export const HUMAN_LABEL_RESERVE_PX = 22

/** Alias kept for the expanded scale-reference renderer. */
export const SCALE_REFERENCE_LABEL_RESERVE_PX = HUMAN_LABEL_RESERVE_PX

/* -------------------------------------------------------------------------- */
/* Real-scale references (pessoa / moto / bicicleta)                          */
/* -------------------------------------------------------------------------- */

export const SCALE_REFERENCE_OPTIONS = [
  { id: 'none', label: 'Sem ref.' },
  { id: 'person-175', label: 'Pessoa 1,75 m' },
  { id: 'person-160', label: 'Pessoa 1,60 m' },
  { id: 'moto-cg160', label: 'Moto CG 160' },
  { id: 'bicycle', label: 'Bicicleta' },
] as const

export type ScaleReferenceId = (typeof SCALE_REFERENCE_OPTIONS)[number]['id']

export const DEFAULT_SCALE_REFERENCE_ID: ScaleReferenceId = 'none'

export type ScaleReferenceKind = 'none' | 'person' | 'moto' | 'bicycle'

export interface ScaleReferenceViewBox {
  width: number
  height: number
}

export interface ScaleReferencePath {
  viewBox: ScaleReferenceViewBox
  /** SVG path `d` in viewBox units; feet / contact sit on y = viewBox.height. */
  d: string
}

export interface PersonDimensionsMm {
  heightMm: number
  /** Shoulder-to-shoulder (front/rear). */
  widthMm: number
  /** Chest depth / front-to-back (side + top). */
  depthMm: number
}

export interface VehicleDimensionsMm {
  lengthMm: number
  heightMm: number
  widthMm: number
}

export interface ScaleReference {
  id: ScaleReferenceId
  label: string
  kind: ScaleReferenceKind
  /** Compact metric callout drawn above the silhouette (e.g. `1,75 m`). */
  metricLabel: string | null
  dimensions: PersonDimensionsMm | VehicleDimensionsMm | null
  paths: Record<CarView, ScaleReferencePath> | null
}

/** Person side silhouette (design box matches depth×height aspect ≈ 280×1000). */
const PERSON_SIDE_PATH: ScaleReferencePath = {
  viewBox: { width: 280, height: 1000 },
  d: HUMAN_SILHOUETTE_PATH,
}

/** Person front / rear — shoulders wider than depth. */
const PERSON_FRONT_PATH: ScaleReferencePath = {
  viewBox: { width: 460, height: 1000 },
  d:
    'M230 20 ' +
    'C275 20 310 55 310 100 ' +
    'C310 145 275 180 230 180 ' +
    'C185 180 150 145 150 100 ' +
    'C150 55 185 20 230 20 Z ' +
    'M155 195 ' +
    'C120 210 95 250 90 310 ' +
    'L70 470 ' +
    'C65 500 85 515 110 508 ' +
    'L155 495 ' +
    'L155 560 ' +
    'L115 930 ' +
    'C110 955 128 975 155 975 ' +
    'L205 975 ' +
    'L215 560 ' +
    'L245 560 ' +
    'L255 975 ' +
    'L305 975 ' +
    'C332 975 350 955 345 930 ' +
    'L305 560 ' +
    'L305 495 ' +
    'L350 508 ' +
    'C375 515 395 500 390 470 ' +
    'L370 310 ' +
    'C365 250 340 210 305 195 ' +
    'L270 195 ' +
    'L230 235 ' +
    'L190 195 Z',
}

const PERSON_REAR_PATH: ScaleReferencePath = {
  viewBox: { width: 460, height: 1000 },
  d:
    'M230 20 ' +
    'C275 20 310 55 310 100 ' +
    'C310 145 275 180 230 180 ' +
    'C185 180 150 145 150 100 ' +
    'C150 55 185 20 230 20 Z ' +
    'M160 195 ' +
    'C125 208 100 248 95 305 ' +
    'L78 460 ' +
    'C74 488 92 505 116 500 ' +
    'L158 490 ' +
    'L158 555 ' +
    'L120 925 ' +
    'C116 950 132 972 158 972 ' +
    'L208 972 ' +
    'L218 555 ' +
    'L242 555 ' +
    'L252 972 ' +
    'L302 972 ' +
    'C328 972 344 950 340 925 ' +
    'L302 555 ' +
    'L302 490 ' +
    'L344 500 ' +
    'C368 505 386 488 382 460 ' +
    'L365 305 ' +
    'C360 248 335 208 300 195 ' +
    'L268 195 ' +
    'L230 230 ' +
    'L192 195 Z',
}

/** Overhead person footprint: head toward +y (nose up), feet toward y=0. */
const PERSON_TOP_PATH: ScaleReferencePath = {
  viewBox: { width: 280, height: 460 },
  d:
    'M140 28 ' +
    'C175 28 200 55 200 90 ' +
    'C200 125 175 150 140 150 ' +
    'C105 150 80 125 80 90 ' +
    'C80 55 105 28 140 28 Z ' +
    'M70 165 ' +
    'C45 175 35 200 40 230 ' +
    'L55 320 ' +
    'C60 350 85 370 115 365 ' +
    'L140 360 ' +
    'L165 365 ' +
    'C195 370 220 350 225 320 ' +
    'L240 230 ' +
    'C245 200 235 175 210 165 ' +
    'L180 158 ' +
    'L140 175 ' +
    'L100 158 Z ' +
    'M105 375 ' +
    'L95 430 ' +
    'C92 448 105 455 120 452 ' +
    'L140 448 ' +
    'L160 452 ' +
    'C175 455 188 448 185 430 ' +
    'L175 375 ' +
    'L140 382 Z',
}

/**
 * Honda CG 160–class street motorcycle — design box matches length×height
 * (2032 × 1086 mm). Wheels rest on y = 1086.
 */
const MOTO_SIDE_PATH: ScaleReferencePath = {
  viewBox: { width: 2032, height: 1086 },
  d:
    // Rear wheel
    'M380 786 A250 250 0 1 1 380 787 Z ' +
    'M380 786 A140 140 0 1 0 380 787 Z ' +
    // Front wheel
    'M1620 786 A250 250 0 1 1 1620 787 Z ' +
    'M1620 786 A140 140 0 1 0 1620 787 Z ' +
    // Body / tank / seat / fenders
    'M520 720 ' +
    'L480 620 ' +
    'C470 560 520 520 600 515 ' +
    'L820 510 ' +
    'C900 430 1020 390 1180 400 ' +
    'L1320 415 ' +
    'C1420 430 1480 480 1500 560 ' +
    'L1520 620 ' +
    'L1680 640 ' +
    'C1760 650 1800 700 1780 760 ' +
    'L1740 820 ' +
    'L1480 800 ' +
    'L1420 720 ' +
    'L1280 700 ' +
    'L1100 690 ' +
    'L980 720 ' +
    'L860 780 ' +
    'L720 800 ' +
    'L580 790 Z ' +
    // Seat hump
    'M700 515 ' +
    'C760 470 880 455 980 470 ' +
    'L1080 490 ' +
    'L1040 530 ' +
    'L860 545 ' +
    'L720 540 Z ' +
    // Handlebar
    'M1480 420 ' +
    'L1520 340 ' +
    'L1580 320 ' +
    'L1600 360 ' +
    'L1540 390 ' +
    'L1500 480 Z ' +
    // Exhaust
    'M560 780 ' +
    'L420 820 ' +
    'L400 860 ' +
    'L560 840 Z',
}

const MOTO_FRONT_PATH: ScaleReferencePath = {
  viewBox: { width: 739, height: 1086 },
  d:
    // Front wheel (foreshortened)
    'M369.5 836 A200 200 0 1 1 369.5 837 Z ' +
    'M369.5 836 A110 110 0 1 0 369.5 837 Z ' +
    // Fork / headlight / bars / body
    'M300 700 ' +
    'L280 520 ' +
    'L250 400 ' +
    'L220 360 ' +
    'L200 300 ' +
    'L240 280 ' +
    'L300 300 ' +
    'L330 250 ' +
    'L370 220 ' +
    'L410 250 ' +
    'L440 300 ' +
    'L500 280 ' +
    'L540 300 ' +
    'L520 360 ' +
    'L490 400 ' +
    'L460 520 ' +
    'L440 700 ' +
    'L480 780 ' +
    'L460 860 ' +
    'L400 900 ' +
    'L340 900 ' +
    'L280 860 ' +
    'L260 780 Z ' +
    // Headlight
    'M340 340 ' +
    'C360 310 400 310 420 340 ' +
    'C400 370 360 370 340 340 Z ' +
    // Mirrors
    'M200 290 L140 270 L145 250 L215 275 Z ' +
    'M540 290 L600 270 L595 250 L525 275 Z',
}

const MOTO_REAR_PATH: ScaleReferencePath = {
  viewBox: { width: 739, height: 1086 },
  d:
    'M369.5 836 A200 200 0 1 1 369.5 837 Z ' +
    'M369.5 836 A110 110 0 1 0 369.5 837 Z ' +
    'M270 720 ' +
    'L250 560 ' +
    'L240 420 ' +
    'L260 340 ' +
    'L310 300 ' +
    'L370 280 ' +
    'L430 300 ' +
    'L480 340 ' +
    'L500 420 ' +
    'L490 560 ' +
    'L470 720 ' +
    'L500 800 ' +
    'L480 880 ' +
    'L420 920 ' +
    'L320 920 ' +
    'L260 880 ' +
    'L240 800 Z ' +
    // Tail light
    'M320 320 ' +
    'L420 320 ' +
    'L410 360 ' +
    'L330 360 Z ' +
    // Grab rail
    'M250 480 L230 470 L235 450 L260 465 Z ' +
    'M490 480 L510 470 L505 450 L480 465 Z',
}

const MOTO_TOP_PATH: ScaleReferencePath = {
  viewBox: { width: 2032, height: 739 },
  d:
    // Wheels
    'M380 369.5 A210 210 0 1 1 380 370.5 Z ' +
    'M1620 369.5 A210 210 0 1 1 1620 370.5 Z ' +
    // Chassis / tank / seat
    'M560 300 ' +
    'L700 250 ' +
    'L1100 230 ' +
    'L1400 250 ' +
    'L1550 290 ' +
    'L1680 320 ' +
    'L1720 369.5 ' +
    'L1680 420 ' +
    'L1550 450 ' +
    'L1400 490 ' +
    'L1100 510 ' +
    'L700 490 ' +
    'L560 440 ' +
    'L480 400 ' +
    'L460 369.5 ' +
    'L480 340 Z ' +
    // Handlebars
    'M1500 250 L1580 180 L1640 190 L1570 270 Z ' +
    'M1500 490 L1580 560 L1640 550 L1570 470 Z ' +
    // Seat
    'M720 300 L1000 280 L1080 369.5 L1000 460 L720 440 Z',
}

/**
 * Urban bicycle — design box matches length×height (1750 × 1050 mm).
 */
const BICYCLE_SIDE_PATH: ScaleReferencePath = {
  viewBox: { width: 1750, height: 1050 },
  d:
    // Rear wheel
    'M320 730 A270 270 0 1 1 320 731 Z ' +
    'M320 730 A160 160 0 1 0 320 731 Z ' +
    // Front wheel
    'M1430 730 A270 270 0 1 1 1430 731 Z ' +
    'M1430 730 A160 160 0 1 0 1430 731 Z ' +
    // Frame diamond
    'M320 730 ' +
    'L700 420 ' +
    'L1100 420 ' +
    'L1430 730 ' +
    'L900 730 ' +
    'L700 420 ' +
    'M900 730 L700 560 ' +
    'M1100 420 L900 730 ' +
    // Seat tube / saddle
    'M700 420 L680 300 ' +
    'M620 300 L760 290 L750 320 L630 330 Z ' +
    // Handlebar / stem
    'M1100 420 L1180 280 ' +
    'M1120 270 L1280 250 L1285 275 L1130 290 Z ' +
    // Crank
    'M900 730 ' +
    'm -55 0 a 55 55 0 1 0 110 0 a 55 55 0 1 0 -110 0 ' +
    'M900 730 L860 820 L890 830 L920 760 Z',
}

const BICYCLE_FRONT_PATH: ScaleReferencePath = {
  viewBox: { width: 600, height: 1050 },
  d:
    'M300 780 A220 220 0 1 1 300 781 Z ' +
    'M300 780 A130 130 0 1 0 300 781 Z ' +
    // Fork + bars + frame
    'M270 780 ' +
    'L270 420 ' +
    'L240 320 ' +
    'L120 300 ' +
    'L115 270 ' +
    'L300 280 ' +
    'L485 270 ' +
    'L480 300 ' +
    'L360 320 ' +
    'L330 420 ' +
    'L330 780 Z ' +
    // Seat behind
    'M260 360 L300 340 L340 360 L320 400 L280 400 Z',
}

const BICYCLE_REAR_PATH: ScaleReferencePath = {
  viewBox: { width: 600, height: 1050 },
  d:
    'M300 780 A220 220 0 1 1 300 781 Z ' +
    'M300 780 A130 130 0 1 0 300 781 Z ' +
    'M255 780 ' +
    'L250 500 ' +
    'L240 380 ' +
    'L260 320 ' +
    'L300 300 ' +
    'L340 320 ' +
    'L360 380 ' +
    'L350 500 ' +
    'L345 780 Z ' +
    // Saddle
    'M250 310 L300 280 L350 310 L340 345 L260 345 Z ' +
    // Rack hint
    'M230 420 L370 420 L365 445 L235 445 Z',
}

const BICYCLE_TOP_PATH: ScaleReferencePath = {
  viewBox: { width: 1750, height: 600 },
  d:
    'M320 300 A230 230 0 1 1 320 301 Z ' +
    'M1430 300 A230 230 0 1 1 1430 301 Z ' +
    // Frame top tubes
    'M320 300 L700 260 L1100 260 L1430 300 ' +
    'L1100 340 L700 340 Z ' +
    // Handlebars
    'M1100 260 L1250 160 L1320 170 L1180 280 Z ' +
    'M1100 340 L1250 440 L1320 430 L1180 320 Z ' +
    // Saddle
    'M620 250 L780 240 L800 300 L780 360 L620 350 Z',
}

const PERSON_PATHS: Record<CarView, ScaleReferencePath> = {
  side: PERSON_SIDE_PATH,
  front: PERSON_FRONT_PATH,
  rear: PERSON_REAR_PATH,
  top: PERSON_TOP_PATH,
}

const MOTO_PATHS: Record<CarView, ScaleReferencePath> = {
  side: MOTO_SIDE_PATH,
  front: MOTO_FRONT_PATH,
  rear: MOTO_REAR_PATH,
  top: MOTO_TOP_PATH,
}

const BICYCLE_PATHS: Record<CarView, ScaleReferencePath> = {
  side: BICYCLE_SIDE_PATH,
  front: BICYCLE_FRONT_PATH,
  rear: BICYCLE_REAR_PATH,
  top: BICYCLE_TOP_PATH,
}

function formatMetersLabel(mm: number): string {
  return `${(mm / 1000).toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} m`
}

const SCALE_REFERENCES: Record<ScaleReferenceId, ScaleReference> = {
  none: {
    id: 'none',
    label: 'Sem ref.',
    kind: 'none',
    metricLabel: null,
    dimensions: null,
    paths: null,
  },
  'person-175': {
    id: 'person-175',
    label: 'Pessoa 1,75 m',
    kind: 'person',
    metricLabel: formatMetersLabel(1750),
    dimensions: { heightMm: 1750, widthMm: 460, depthMm: 280 },
    paths: PERSON_PATHS,
  },
  'person-160': {
    id: 'person-160',
    label: 'Pessoa 1,60 m',
    kind: 'person',
    metricLabel: formatMetersLabel(1600),
    dimensions: { heightMm: 1600, widthMm: 420, depthMm: 260 },
    paths: PERSON_PATHS,
  },
  'moto-cg160': {
    id: 'moto-cg160',
    label: 'Moto CG 160',
    kind: 'moto',
    metricLabel: formatMetersLabel(2032),
    dimensions: { lengthMm: 2032, heightMm: 1086, widthMm: 739 },
    paths: MOTO_PATHS,
  },
  bicycle: {
    id: 'bicycle',
    label: 'Bicicleta',
    kind: 'bicycle',
    metricLabel: formatMetersLabel(1750),
    dimensions: { lengthMm: 1750, heightMm: 1050, widthMm: 600 },
    paths: BICYCLE_PATHS,
  },
}

/** Lookup a scale reference by id (defaults safely to `none`). */
export function getScaleReference(id: ScaleReferenceId): ScaleReference {
  return SCALE_REFERENCES[id] ?? SCALE_REFERENCES.none
}

function isPersonDimensions(
  dimensions: PersonDimensionsMm | VehicleDimensionsMm,
): dimensions is PersonDimensionsMm {
  return 'depthMm' in dimensions
}

/** Real-world bounding box in millimeters for the requested orthographic view. */
export function scaleReferenceSizeMm(
  reference: ScaleReference,
  view: CarView,
): { widthMm: number; heightMm: number } {
  if (!reference.dimensions) return { widthMm: 0, heightMm: 0 }
  const dimensions = reference.dimensions

  if (isPersonDimensions(dimensions)) {
    if (view === 'side') {
      return { widthMm: dimensions.depthMm, heightMm: dimensions.heightMm }
    }
    if (view === 'top') {
      return { widthMm: dimensions.depthMm, heightMm: dimensions.widthMm }
    }
    return { widthMm: dimensions.widthMm, heightMm: dimensions.heightMm }
  }

  if (view === 'side') {
    return { widthMm: dimensions.lengthMm, heightMm: dimensions.heightMm }
  }
  if (view === 'top') {
    return { widthMm: dimensions.lengthMm, heightMm: dimensions.widthMm }
  }
  return { widthMm: dimensions.widthMm, heightMm: dimensions.heightMm }
}

/** Pixel bounding box at the shared comparison px/mm scale. */
export function scaleReferenceSizePx(
  reference: ScaleReference,
  view: CarView,
  scale: number,
): { widthPx: number; heightPx: number; widthMm: number; heightMm: number } {
  const { widthMm, heightMm } = scaleReferenceSizeMm(reference, view)
  return {
    widthMm,
    heightMm,
    widthPx: widthMm * scale,
    heightPx: heightMm * scale,
  }
}

/** SVG path + viewBox for a reference in a given view, or null when `none`. */
export function getScaleReferencePath(
  reference: ScaleReference,
  view: CarView,
): ScaleReferencePath | null {
  return reference.paths?.[view] ?? null
}

/**
 * Map a scale-reference selection onto the legacy export human overlay flags.
 * Only person references export a human silhouette today.
 */
export function scaleReferenceToExportHuman(id: ScaleReferenceId): {
  showHuman: boolean
  humanHeightMm: HumanHeightMm
} {
  if (id === 'person-160') {
    return { showHuman: true, humanHeightMm: 1600 }
  }
  if (id === 'person-175') {
    return { showHuman: true, humanHeightMm: 1750 }
  }
  return { showHuman: false, humanHeightMm: DEFAULT_HUMAN_HEIGHT_MM }
}
