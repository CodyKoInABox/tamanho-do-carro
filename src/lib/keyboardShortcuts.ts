export interface ShortcutRow {
  keys: string[]
  description: string
}

/** Portuguese copy for the keyboard shortcuts help overlay. */
export const KEYBOARD_SHORTCUTS: ShortcutRow[] = [
  { keys: ['Ctrl', 'K'], description: 'Abrir / fechar a paleta de comandos' },
  { keys: ['1'], description: 'Vista Lateral' },
  { keys: ['2'], description: 'Vista Frontal' },
  { keys: ['3'], description: 'Vista Traseira' },
  { keys: ['4'], description: 'Vista Superior' },
  { keys: ['S'], description: 'Inverter Carro A ↔ Carro B' },
  { keys: ['O'], description: 'Alternar Sobrepor / Lado a lado' },
  { keys: ['R'], description: 'Aleatório (sortear par)' },
  { keys: ['A'], description: 'Abrir seletor do Carro A' },
  { keys: ['B'], description: 'Abrir seletor do Carro B' },
  { keys: ['?'], description: 'Abrir / fechar este painel de atalhos' },
  { keys: ['Esc'], description: 'Fechar o painel de atalhos' },
]
