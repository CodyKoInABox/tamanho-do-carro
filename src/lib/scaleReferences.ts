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
  /**
   * One or more SVG path `d` strings in viewBox units.
   * Feet / tire contact sit on y = viewBox.height. Multiple parts let wheels
   * and body read as clean filled silhouettes without wireframe gaps.
   */
  d: string | readonly string[]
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

/** Tire ring helper: outer circle minus inner hole (evenodd). */
function wheelRing(cx: number, cy: number, outerR: number, innerR: number): string {
  return (
    `M${cx} ${cy - outerR} ` +
    `A${outerR} ${outerR} 0 1 1 ${cx} ${cy + outerR} ` +
    `A${outerR} ${outerR} 0 1 1 ${cx} ${cy - outerR} Z ` +
    `M${cx} ${cy - innerR} ` +
    `A${innerR} ${innerR} 0 1 0 ${cx} ${cy + innerR} ` +
    `A${innerR} ${innerR} 0 1 0 ${cx} ${cy - innerR} Z`
  )
}

/**
 * Honda CG 160–class street motorcycle — design box matches length×height
 * (2032 × 1086 mm). Wheels rest on y = 1086.
 */
const MOTO_SIDE_PATH: ScaleReferencePath = {
  viewBox: { width: 2032, height: 1086 },
  d: [
    wheelRing(420, 836, 250, 145),
    wheelRing(1620, 836, 250, 145),
    // One continuous street-bike outline (tank → seat → tail → engine → fork)
    'M580 780 ' +
      'L520 700 ' +
      'C500 620 540 560 620 545 ' +
      'L820 530 ' +
      'C900 470 1040 430 1200 445 ' +
      'L1380 470 ' +
      'C1460 485 1520 540 1535 610 ' +
      'L1550 680 ' +
      'L1520 700 ' +
      'L1480 740 ' +
      'L1360 720 ' +
      'L1180 705 ' +
      'L1000 730 ' +
      'L860 790 ' +
      'L720 810 ' +
      'L620 800 Z ' +
      // Seat hump connected into tank
      'M780 545 ' +
      'C860 495 1000 485 1120 505 ' +
      'L1160 545 ' +
      'L1000 565 ' +
      'L820 565 Z ' +
      // Steering stem + bar (attached to fork crown)
      'M1520 610 ' +
      'L1545 480 ' +
      'L1510 455 ' +
      'L1580 430 ' +
      'L1660 445 ' +
      'L1650 485 ' +
      'L1580 475 ' +
      'L1565 620 Z ' +
      // Front fender hint attached near fork
      'M1545 700 ' +
      'L1680 720 ' +
      'L1690 770 ' +
      'L1560 755 Z ' +
      // Exhaust under engine, attached to rocker
      'M620 800 ' +
      'L430 850 ' +
      'L420 890 ' +
      'L640 850 Z',
  ],
}

const MOTO_FRONT_PATH: ScaleReferencePath = {
  viewBox: { width: 739, height: 1086 },
  d: [
    wheelRing(369.5, 886, 200, 115),
    // Body / fork / bars
    'M300 760 ' +
      'L275 560 ' +
      'L245 420 ' +
      'L210 360 ' +
      'L185 300 ' +
      'L240 275 ' +
      'L300 295 ' +
      'L330 240 ' +
      'L369.5 210 ' +
      'L410 240 ' +
      'L440 295 ' +
      'L500 275 ' +
      'L555 300 ' +
      'L530 360 ' +
      'L495 420 ' +
      'L465 560 ' +
      'L440 760 ' +
      'L490 840 ' +
      'L460 920 ' +
      'L400 955 ' +
      'L340 955 ' +
      'L280 920 ' +
      'L250 840 Z ' +
      // Headlight
      'M330 330 C360 295 410 295 440 330 C410 365 360 365 330 330 Z ' +
      // Mirrors
      'M185 285 L120 255 L130 230 L210 270 Z ' +
      'M555 285 L620 255 L610 230 L530 270 Z',
  ],
}

const MOTO_REAR_PATH: ScaleReferencePath = {
  viewBox: { width: 739, height: 1086 },
  d: [
    wheelRing(369.5, 886, 200, 115),
    'M265 760 ' +
      'L245 560 ' +
      'L235 420 ' +
      'L260 330 ' +
      'L320 290 ' +
      'L369.5 270 ' +
      'L420 290 ' +
      'L480 330 ' +
      'L505 420 ' +
      'L495 560 ' +
      'L475 760 ' +
      'L510 840 ' +
      'L480 930 ' +
      'L420 965 ' +
      'L320 965 ' +
      'L260 930 ' +
      'L230 840 Z ' +
      // Tail light
      'M315 315 L425 315 L415 360 L325 360 Z ' +
      // Grab rails
      'M240 470 L215 455 L225 430 L255 450 Z ' +
      'M500 470 L525 455 L515 430 L485 450 Z',
  ],
}

const MOTO_TOP_PATH: ScaleReferencePath = {
  viewBox: { width: 2032, height: 739 },
  d: [
    wheelRing(420, 369.5, 210, 120),
    wheelRing(1620, 369.5, 210, 120),
    'M560 300 ' +
      'L720 245 ' +
      'L1120 225 ' +
      'L1420 245 ' +
      'L1560 290 ' +
      'L1700 325 ' +
      'L1740 369.5 ' +
      'L1700 415 ' +
      'L1560 450 ' +
      'L1420 495 ' +
      'L1120 515 ' +
      'L720 495 ' +
      'L560 440 ' +
      'L470 400 ' +
      'L450 369.5 ' +
      'L470 340 Z ' +
      // Handlebars
      'M1520 250 L1620 165 L1685 180 L1585 275 Z ' +
      'M1520 490 L1620 575 L1685 560 L1585 465 Z ' +
      // Seat
      'M740 295 L1020 275 L1100 369.5 L1020 465 L740 445 Z',
  ],
}

/**
 * Urban bicycle — design box matches length×height (1750 × 1050 mm).
 * Frame tubes are thick filled polygons so the silhouette stays readable.
 */
const BICYCLE_SIDE_PATH: ScaleReferencePath = {
  viewBox: { width: 1750, height: 1050 },
  d: [
    wheelRing(340, 780, 270, 175),
    wheelRing(1410, 780, 270, 175),
    // Thick diamond frame tubes that meet cleanly at hubs / BB / joints
    'M340 780 L390 745 L720 430 L760 470 L390 815 Z ' + // seat stay / chainstay band
      'M720 450 L760 415 L1140 415 L1180 450 L760 485 Z ' + // top tube
      'M1140 450 L1180 415 L1410 745 L1370 780 L1140 485 Z ' + // fork / head tube band
      'M720 450 L760 485 L940 745 L900 780 L700 485 Z ' + // seat tube
      'M900 780 L1140 450 L1180 485 L960 815 Z ' + // down tube
      // Seat post + saddle attached to seat tube top
      'M720 320 L760 450 L700 450 L680 340 Z ' +
      'M600 295 L800 275 L815 320 L620 345 Z ' +
      // Stem + flat bar attached to head tube
      'M1140 415 L1200 285 L1240 300 L1180 450 Z ' +
      'M1160 265 L1360 245 L1375 290 L1180 305 Z ' +
      // Bottom bracket + crank
      'M900 780 m-55 0 a55 55 0 1 0 110 0 a55 55 0 1 0 -110 0 ' +
      'M900 780 L850 880 L900 895 L940 810 Z',
  ],
}

const BICYCLE_FRONT_PATH: ScaleReferencePath = {
  viewBox: { width: 600, height: 1050 },
  d: [
    wheelRing(300, 830, 220, 140),
    'M270 830 ' +
      'L265 450 ' +
      'L230 330 ' +
      'L95 305 ' +
      'L90 270 ' +
      'L300 280 ' +
      'L510 270 ' +
      'L505 305 ' +
      'L370 330 ' +
      'L335 450 ' +
      'L330 830 Z ' +
      // Saddle behind stem
      'M250 355 L300 330 L350 355 L335 400 L265 400 Z',
  ],
}

const BICYCLE_REAR_PATH: ScaleReferencePath = {
  viewBox: { width: 600, height: 1050 },
  d: [
    wheelRing(300, 830, 220, 140),
    'M250 830 ' +
      'L245 520 ' +
      'L235 390 ' +
      'L260 320 ' +
      'L300 295 ' +
      'L340 320 ' +
      'L365 390 ' +
      'L355 520 ' +
      'L350 830 Z ' +
      'M245 305 L300 270 L355 305 L345 345 L255 345 Z ' +
      'M220 425 L380 425 L375 455 L225 455 Z',
  ],
}

const BICYCLE_TOP_PATH: ScaleReferencePath = {
  viewBox: { width: 1750, height: 600 },
  d: [
    wheelRing(340, 300, 230, 145),
    wheelRing(1410, 300, 230, 145),
    'M340 300 L700 250 L1120 250 L1410 300 L1120 350 L700 350 Z ' +
      'M1120 250 L1280 145 L1360 160 L1200 280 Z ' +
      'M1120 350 L1280 455 L1360 440 L1200 320 Z ' +
      'M620 245 L800 230 L825 300 L800 370 L620 355 Z',
  ],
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
