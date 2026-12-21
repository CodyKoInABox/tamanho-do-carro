/** localStorage key for the comparison silhouette color palette. */
export const OVERLAY_PALETTE_STORAGE_KEY = 'tdc-overlay-palette'

export type OverlayPaletteId =
  | 'classic'
  | 'okabe-ito'
  | 'high-contrast'
  | 'blueprint'

export interface OverlayPalette {
  id: OverlayPaletteId
  /** Short pt-BR label for the switcher. */
  label: string
  /** Longer pt-BR description for accessibility / title. */
  description: string
  /** Car A (Carro 1) silhouette fill. */
  car1: string
  /** Car B (Carro 2) silhouette fill / stroke accent. */
  car2: string
  /**
   * When true, Car B uses a dashed body stroke so shapes stay
   * distinguishable without relying on hue alone.
   */
  car2Dashed: boolean
  /**
   * When true, Car B uses a light fill so the dashed outline reads
   * as a technical trace (blueprint / total colorblindness).
   */
  car2Outline: boolean
}

/**
 * Classic teal vs amber — exact historical defaults used across the app
 * via `CAR1_COLOR` / `CAR2_COLOR` exports from ComparisonCanvas.
 */
export const CLASSIC_CAR1_COLOR = '#0f766e'
export const CLASSIC_CAR2_COLOR = '#c2410c'

export const OVERLAY_PALETTES: Record<OverlayPaletteId, OverlayPalette> = {
  classic: {
    id: 'classic',
    label: 'Padrão',
    description: 'Teal e âmbar clássicos da comparação',
    car1: CLASSIC_CAR1_COLOR,
    car2: CLASSIC_CAR2_COLOR,
    car2Dashed: false,
    car2Outline: false,
  },
  'okabe-ito': {
    id: 'okabe-ito',
    label: 'Daltonismo (Okabe-Ito)',
    description:
      'Azul profundo e vermelhão seguros para daltonismo, com traço tracejado no Carro B',
    car1: '#0072B2',
    car2: '#D55E00',
    car2Dashed: true,
    car2Outline: false,
  },
  'high-contrast': {
    id: 'high-contrast',
    label: 'Alto contraste',
    description: 'Ciano e magenta vivos para sol forte e telas claras',
    car1: '#0284C7',
    car2: '#DB2777',
    car2Dashed: false,
    car2Outline: false,
  },
  blueprint: {
    id: 'blueprint',
    label: 'Técnico (Tracejado)',
    description:
      'Índigo sólido no Carro A e contorno tracejado no Carro B para inspeção técnica',
    car1: '#4338CA',
    car2: '#0EA5E9',
    car2Dashed: true,
    car2Outline: true,
  },
}

export const OVERLAY_PALETTE_IDS = Object.keys(
  OVERLAY_PALETTES,
) as OverlayPaletteId[]

export const DEFAULT_OVERLAY_PALETTE_ID: OverlayPaletteId = 'classic'

export function isOverlayPaletteId(value: unknown): value is OverlayPaletteId {
  return (
    typeof value === 'string' &&
    Object.prototype.hasOwnProperty.call(OVERLAY_PALETTES, value)
  )
}

export function getOverlayPalette(
  id: OverlayPaletteId | null | undefined,
): OverlayPalette {
  if (id && isOverlayPaletteId(id)) return OVERLAY_PALETTES[id]
  return OVERLAY_PALETTES[DEFAULT_OVERLAY_PALETTE_ID]
}

/** Read a stored palette id; returns null when missing, invalid, or unavailable. */
export function readStoredOverlayPaletteId(): OverlayPaletteId | null {
  if (typeof window === 'undefined') return null
  try {
    const value = window.localStorage.getItem(OVERLAY_PALETTE_STORAGE_KEY)
    return isOverlayPaletteId(value) ? value : null
  } catch {
    // localStorage may be unavailable (private mode / blocked).
    return null
  }
}

/** Resolve the effective palette id (stored preference, else classic). */
export function resolveOverlayPaletteId(): OverlayPaletteId {
  return readStoredOverlayPaletteId() ?? DEFAULT_OVERLAY_PALETTE_ID
}

/** Persist a palette preference; ignores quota / privacy errors. */
export function setStoredOverlayPaletteId(id: OverlayPaletteId): void {
  if (typeof window === 'undefined') return
  if (!isOverlayPaletteId(id)) return
  try {
    window.localStorage.setItem(OVERLAY_PALETTE_STORAGE_KEY, id)
  } catch {
    // Ignore quota / privacy errors; UI still updates in memory.
  }
}
