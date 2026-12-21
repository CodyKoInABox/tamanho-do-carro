import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { KEYBOARD_SHORTCUTS } from '../lib/keyboardShortcuts'
import { KeyboardShortcutsModal } from './KeyboardShortcutsModal'

describe('KeyboardShortcutsModal', () => {
  it('lista todos os atalhos em português quando aberto', () => {
    render(<KeyboardShortcutsModal open onClose={vi.fn()} />)

    expect(screen.getByTestId('keyboard-shortcuts-modal')).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'Atalhos de teclado' }),
    ).toBeInTheDocument()

    for (const row of KEYBOARD_SHORTCUTS) {
      expect(screen.getByText(row.description)).toBeInTheDocument()
      for (const key of row.keys) {
        expect(screen.getByText(key, { selector: 'kbd' })).toBeInTheDocument()
      }
    }
  })

  it('chama onClose ao clicar no botão fechar', async () => {
    const user = userEvent.setup()
    const onClose = vi.fn()
    render(<KeyboardShortcutsModal open onClose={onClose} />)

    await user.click(screen.getByTestId('keyboard-shortcuts-close'))
    expect(onClose).toHaveBeenCalled()
  })
})
