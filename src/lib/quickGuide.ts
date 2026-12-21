/**
 * Quick Guide / Feature Tour — copy, step model, and localStorage helpers.
 * Keeps the modal dumb: pure data + persistence live here for easy testing.
 */

/** Persisted flag so the guide never auto-pops after the first visit. */
export const QUICK_GUIDE_SEEN_STORAGE_KEY =
  'tamanho-do-carro:quick-guide-seen-v1'

export type QuickGuideActionId =
  | 'overlay'
  | 'garage-tools'
  | 'cargo-seats'
  | 'shortcuts-share'

export interface QuickGuideStep {
  id: string
  title: string
  body: string
  /** Optional primary CTA label shown on the step. */
  actionLabel?: string
  /** Action id App can map to navigation / scroll. */
  actionId?: QuickGuideActionId
}

/** Compact 4-step tour covering the standout tools (pt-BR). */
export const QUICK_GUIDE_STEPS: readonly QuickGuideStep[] = [
  {
    id: 'overlay',
    title: 'Sobreposição em escala real',
    body: 'Alterne vistas (lateral, frente, traseira, topo), deslize livremente, use silhuetas de referência (pessoa, moto, bike) e o Estúdio de Foto.',
    actionLabel: 'Testar agora',
    actionId: 'overlay',
  },
  {
    id: 'garage-tools',
    title: 'Garagem, Shopping 90°, Baliza & Rampas',
    body: 'Teste folgas de porta, colunas de shopping, altura de subsolo/bagageiro e ângulo de lombadas.',
    actionLabel: 'Testar agora',
    actionId: 'garage-tools',
  },
  {
    id: 'cargo-seats',
    title: 'Porta-malas, Caçamba & Cadeirinhas',
    body: 'Simule malas, carga na caçamba e 3 cadeirinhas ISOFIX no banco traseiro.',
    actionLabel: 'Testar agora',
    actionId: 'cargo-seats',
  },
  {
    id: 'shortcuts-share',
    title: 'Atalhos, Fila & Compartilhamento',
    body: 'Use Ctrl+K (busca global), monte fila com até 4 carros, gere card PNG / resumo WhatsApp ou salve PDF.',
    actionLabel: 'Testar agora',
    actionId: 'shortcuts-share',
  },
] as const

export const QUICK_GUIDE_STEP_COUNT = QUICK_GUIDE_STEPS.length

function isBrowser(): boolean {
  return typeof window !== 'undefined'
}

/**
 * Whether the visitor has already dismissed or completed the guide.
 * Fail-open to “seen” when storage is unavailable so we never nag.
 */
export function hasSeenQuickGuide(): boolean {
  if (!isBrowser()) return true
  try {
    return window.localStorage.getItem(QUICK_GUIDE_SEEN_STORAGE_KEY) === '1'
  } catch {
    return true
  }
}

/** Persist that the guide (or welcome chip) was seen / dismissed. */
export function markQuickGuideSeen(): void {
  if (!isBrowser()) return
  try {
    window.localStorage.setItem(QUICK_GUIDE_SEEN_STORAGE_KEY, '1')
  } catch {
    // private mode / quota — ignore
  }
}

/** Clamp a 0-based step index into the tour range. */
export function clampQuickGuideStep(index: number): number {
  if (!Number.isFinite(index)) return 0
  const max = QUICK_GUIDE_STEP_COUNT - 1
  if (index < 0) return 0
  if (index > max) return max
  return Math.trunc(index)
}

export function getQuickGuideStep(index: number): QuickGuideStep {
  return QUICK_GUIDE_STEPS[clampQuickGuideStep(index)]!
}
