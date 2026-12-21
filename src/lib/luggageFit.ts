/**
 * Brazilian travel luggage volumes and packing-fit math for the
 * "Simulador de Malas no Porta-malas" UX.
 */

export const DEFAULT_PACKING_EFFICIENCY = 0.85

/** Soft cap for +/- steppers so the UI stays usable. */
export const MAX_LUGGAGE_COUNT = 12

export type LuggageItemId =
  | 'mala-p'
  | 'mala-m'
  | 'mala-g'
  | 'mochila'
  | 'carrinho-bebe'
  | 'cooler'
  | 'praia'
  | 'compras'

export type LuggageFitStatus =
  | 'comfortable'
  | 'tight'
  | 'overflow'
  | 'unknown'

export interface LuggageItem {
  id: LuggageItemId
  /** Short label shown on chips (pt-BR). */
  label: string
  /** Longer description for tooltips / aria. */
  description: string
  /** Approximate packed volume in liters. */
  liters: number
  /** Lucide-style icon key consumed by the simulator UI. */
  icon: 'luggage-p' | 'luggage-m' | 'luggage-g' | 'backpack' | 'stroller' | 'cooler' | 'beach' | 'cart'
}

export type LuggageCounts = Record<LuggageItemId, number>

export interface LuggagePreset {
  id: string
  label: string
  description: string
  counts: Partial<LuggageCounts>
}

export interface LuggageFitResult {
  totalItemLiters: number
  /** Rounded usable capacity (trunk × efficiency), or null when unknown. */
  usableLiters: number | null
  /** usable − total (negative = deficit). Null when unknown. */
  remainingLiters: number | null
  /** Display fill 0–100, clamped. Null when unknown. */
  fillPercent: number | null
  /** Unclamped fill percent (may exceed 100). Null when unknown. */
  fillPercentRaw: number | null
  status: LuggageFitStatus
  /** Friendly Portuguese verdict for badges / copy. */
  verdict: string
}

export interface PackingSegment {
  id: LuggageItemId
  label: string
  count: number
  liters: number
  /** Share of usable capacity (can sum over 100% when overflowing). */
  percentOfUsable: number
}

export const LUGGAGE_ITEMS: readonly LuggageItem[] = [
  {
    id: 'mala-p',
    label: 'Mala P',
    description: 'Mala de bordo P',
    liters: 35,
    icon: 'luggage-p',
  },
  {
    id: 'mala-m',
    label: 'Mala M',
    description: 'Mala média M',
    liters: 65,
    icon: 'luggage-m',
  },
  {
    id: 'mala-g',
    label: 'Mala G',
    description: 'Mala grande G',
    liters: 100,
    icon: 'luggage-g',
  },
  {
    id: 'mochila',
    label: 'Mochila',
    description: 'Mochila',
    liters: 25,
    icon: 'backpack',
  },
  {
    id: 'carrinho-bebe',
    label: 'Carrinho',
    description: 'Carrinho de bebê',
    liters: 85,
    icon: 'stroller',
  },
  {
    id: 'cooler',
    label: 'Cooler',
    description: 'Cooler / caixa térmica',
    liters: 40,
    icon: 'cooler',
  },
  {
    id: 'praia',
    label: 'Kit praia',
    description: 'Kit praia (cadeiras + guarda-sol)',
    liters: 30,
    icon: 'beach',
  },
  {
    id: 'compras',
    label: 'Compras',
    description: 'Compras do mês',
    liters: 90,
    icon: 'cart',
  },
] as const

const ITEM_BY_ID: Record<LuggageItemId, LuggageItem> = Object.fromEntries(
  LUGGAGE_ITEMS.map((item) => [item.id, item]),
) as Record<LuggageItemId, LuggageItem>

export const LUGGAGE_ITEM_IDS: readonly LuggageItemId[] = LUGGAGE_ITEMS.map(
  (item) => item.id,
)

export const LUGGAGE_PRESETS: readonly LuggagePreset[] = [
  {
    id: 'fim-de-semana',
    label: 'Fim de semana',
    description: '2× Mala P + 2× Mochila',
    counts: { 'mala-p': 2, mochila: 2 },
  },
  {
    id: 'praia-familia',
    label: 'Praia em família',
    description: '2× Mala M + Cooler + Kit praia + 2× Mochila',
    counts: { 'mala-m': 2, cooler: 1, praia: 1, mochila: 2 },
  },
  {
    id: 'viagem-longa',
    label: 'Viagem longa (4 pessoas)',
    description: '2× Mala G + 2× Mala M + 2× Mochila',
    counts: { 'mala-g': 2, 'mala-m': 2, mochila: 2 },
  },
  {
    id: 'familia-bebe',
    label: 'Família com bebê',
    description: 'Carrinho + 2× Mala M + Mala P + Mochila',
    counts: { 'carrinho-bebe': 1, 'mala-m': 2, 'mala-p': 1, mochila: 1 },
  },
] as const

export type LuggagePresetId = (typeof LUGGAGE_PRESETS)[number]['id']

/** Zeroed count map for every known luggage item. */
export function emptyLuggageCounts(): LuggageCounts {
  return {
    'mala-p': 0,
    'mala-m': 0,
    'mala-g': 0,
    mochila: 0,
    'carrinho-bebe': 0,
    cooler: 0,
    praia: 0,
    compras: 0,
  }
}

export function getLuggageItem(id: LuggageItemId): LuggageItem {
  return ITEM_BY_ID[id]
}

/** Clamp a raw count into the stepper range [0, MAX_LUGGAGE_COUNT]. */
export function clampLuggageCount(value: number): number {
  if (!Number.isFinite(value)) return 0
  return Math.max(0, Math.min(MAX_LUGGAGE_COUNT, Math.round(value)))
}

/** Merge a partial count map onto an empty baseline (clamped). */
export function normalizeLuggageCounts(
  partial: Partial<LuggageCounts> = {},
): LuggageCounts {
  const base = emptyLuggageCounts()
  for (const id of LUGGAGE_ITEM_IDS) {
    const raw = partial[id]
    if (raw !== undefined) base[id] = clampLuggageCount(raw)
  }
  return base
}

export function applyLuggagePreset(presetId: LuggagePresetId): LuggageCounts {
  const preset = LUGGAGE_PRESETS.find((entry) => entry.id === presetId)
  return normalizeLuggageCounts(preset?.counts ?? {})
}

/** Sum of (count × liters) across selected items. */
export function totalLuggageLiters(counts: Partial<LuggageCounts>): number {
  let total = 0
  for (const id of LUGGAGE_ITEM_IDS) {
    const count = counts[id] ?? 0
    if (count <= 0) continue
    total += getLuggageItem(id).liters * count
  }
  return total
}

function hasTrunkVolume(trunkLiters: number | undefined): trunkLiters is number {
  return trunkLiters !== undefined && Number.isFinite(trunkLiters) && trunkLiters > 0
}

/**
 * Evaluate how a luggage load fits into a trunk volume.
 * Usable capacity applies packingEfficiency (default 85% real-world fill).
 */
export function evaluateLuggageFit(
  trunkLiters: number | undefined,
  counts: Partial<LuggageCounts>,
  packingEfficiency = DEFAULT_PACKING_EFFICIENCY,
): LuggageFitResult {
  const totalItemLiters = totalLuggageLiters(counts)

  if (!hasTrunkVolume(trunkLiters)) {
    return {
      totalItemLiters,
      usableLiters: null,
      remainingLiters: null,
      fillPercent: null,
      fillPercentRaw: null,
      status: 'unknown',
      verdict: 'Sem dado de porta-malas',
    }
  }

  const efficiency =
    Number.isFinite(packingEfficiency) && packingEfficiency > 0
      ? packingEfficiency
      : DEFAULT_PACKING_EFFICIENCY

  const usableLiters = Math.round(trunkLiters * efficiency)
  const remainingLiters = usableLiters - totalItemLiters
  const fillPercentRaw =
    usableLiters > 0 ? (totalItemLiters / usableLiters) * 100 : 0
  const fillPercent = Math.max(0, Math.min(100, fillPercentRaw))

  let status: LuggageFitStatus
  let verdict: string

  if (fillPercentRaw > 100) {
    status = 'overflow'
    const deficit = Math.ceil(totalItemLiters - usableLiters)
    verdict = `Faltam ${deficit.toLocaleString('pt-BR')} L`
  } else if (fillPercentRaw > 80) {
    status = 'tight'
    verdict = 'No limite'
  } else {
    status = 'comfortable'
    verdict = 'Cabe com folga'
  }

  return {
    totalItemLiters,
    usableLiters,
    remainingLiters,
    fillPercent,
    fillPercentRaw,
    status,
    verdict,
  }
}

/**
 * Build ordered packing segments for the visual bar.
 * Percentages are relative to usable liters (or total item liters when unknown).
 */
export function packingSegments(
  counts: Partial<LuggageCounts>,
  usableLiters: number | null,
): PackingSegment[] {
  const segments: PackingSegment[] = []
  const denominator =
    usableLiters !== null && usableLiters > 0
      ? usableLiters
      : Math.max(totalLuggageLiters(counts), 1)

  for (const item of LUGGAGE_ITEMS) {
    const count = counts[item.id] ?? 0
    if (count <= 0) continue
    const liters = item.liters * count
    segments.push({
      id: item.id,
      label: item.label,
      count,
      liters,
      percentOfUsable: (liters / denominator) * 100,
    })
  }

  return segments
}

/** Status badge short label (matches evaluateLuggageFit verdicts for known states). */
export function luggageStatusBadgeLabel(result: LuggageFitResult): string {
  return result.verdict
}
