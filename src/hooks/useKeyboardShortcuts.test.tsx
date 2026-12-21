import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import {
  useKeyboardShortcuts,
  type KeyboardShortcutHandlers,
} from './useKeyboardShortcuts'

function createHandlers(
  overrides: Partial<KeyboardShortcutHandlers> = {},
): KeyboardShortcutHandlers {
  return {
    onViewSide: vi.fn(),
    onViewFront: vi.fn(),
    onViewRear: vi.fn(),
    onViewTop: vi.fn(),
    onSwap: vi.fn(),
    onToggleOverlay: vi.fn(),
    onRandom: vi.fn(),
    onOpenCarA: vi.fn(),
    onOpenCarB: vi.fn(),
    onToggleHelp: vi.fn(),
    onCloseHelp: vi.fn(),
    ...overrides,
  }
}

function Harness({
  handlers,
  helpOpen = false,
  otherModalOpen = false,
  enabled = true,
}: {
  handlers: KeyboardShortcutHandlers
  helpOpen?: boolean
  otherModalOpen?: boolean
  enabled?: boolean
}) {
  useKeyboardShortcuts({ enabled, helpOpen, otherModalOpen, handlers })
  return (
    <div>
      <input aria-label="campo" data-testid="text-input" />
      <textarea aria-label="area" data-testid="textarea" />
      <select aria-label="lista" data-testid="select">
        <option value="a">A</option>
      </select>
      <div contentEditable data-testid="editable" suppressContentEditableWarning>
        edit
      </div>
      <button type="button" data-testid="plain-button">
        Ok
      </button>
    </div>
  )
}

function HelpToggleHarness({
  handlers,
}: {
  handlers: KeyboardShortcutHandlers
}) {
  const [helpOpen, setHelpOpen] = useState(false)
  const merged: KeyboardShortcutHandlers = {
    ...handlers,
    onToggleHelp: () => {
      handlers.onToggleHelp()
      setHelpOpen((open) => !open)
    },
    onCloseHelp: () => {
      handlers.onCloseHelp()
      setHelpOpen(false)
    },
  }
  useKeyboardShortcuts({ helpOpen, handlers: merged })
  return <div data-testid="help-state">{helpOpen ? 'open' : 'closed'}</div>
}

describe('useKeyboardShortcuts', () => {
  it('dispara os atalhos de vista, inverter, sobrepor, aleatório e seletores', async () => {
    const user = userEvent.setup()
    const handlers = createHandlers()
    render(<Harness handlers={handlers} />)

    await user.keyboard('1')
    expect(handlers.onViewSide).toHaveBeenCalledTimes(1)

    await user.keyboard('2')
    expect(handlers.onViewFront).toHaveBeenCalledTimes(1)

    await user.keyboard('3')
    expect(handlers.onViewRear).toHaveBeenCalledTimes(1)

    await user.keyboard('4')
    expect(handlers.onViewTop).toHaveBeenCalledTimes(1)

    await user.keyboard('s')
    expect(handlers.onSwap).toHaveBeenCalledTimes(1)

    await user.keyboard('O')
    expect(handlers.onToggleOverlay).toHaveBeenCalledTimes(1)

    await user.keyboard('r')
    expect(handlers.onRandom).toHaveBeenCalledTimes(1)

    await user.keyboard('a')
    expect(handlers.onOpenCarA).toHaveBeenCalledTimes(1)

    await user.keyboard('B')
    expect(handlers.onOpenCarB).toHaveBeenCalledTimes(1)

    await user.keyboard('?')
    expect(handlers.onToggleHelp).toHaveBeenCalledTimes(1)
  })

  it('ignora atalhos com foco em input, textarea, select ou contenteditable', async () => {
    const user = userEvent.setup()
    const handlers = createHandlers()
    render(<Harness handlers={handlers} />)

    await user.click(screen.getByTestId('text-input'))
    await user.keyboard('1sora?')
    expect(handlers.onViewSide).not.toHaveBeenCalled()
    expect(handlers.onSwap).not.toHaveBeenCalled()
    expect(handlers.onRandom).not.toHaveBeenCalled()
    expect(handlers.onToggleHelp).not.toHaveBeenCalled()

    await user.click(screen.getByTestId('textarea'))
    await user.keyboard('2')
    expect(handlers.onViewFront).not.toHaveBeenCalled()

    await user.click(screen.getByTestId('select'))
    await user.keyboard('3')
    expect(handlers.onViewRear).not.toHaveBeenCalled()

    await user.click(screen.getByTestId('editable'))
    await user.keyboard('4')
    expect(handlers.onViewTop).not.toHaveBeenCalled()
  })

  it('ignora atalhos quando Ctrl, Meta ou Alt estão pressionados', async () => {
    const user = userEvent.setup()
    const handlers = createHandlers()
    render(<Harness handlers={handlers} />)

    await user.keyboard('{Control>}s{/Control}')
    await user.keyboard('{Meta>}r{/Meta}')
    await user.keyboard('{Alt>}1{/Alt}')

    expect(handlers.onSwap).not.toHaveBeenCalled()
    expect(handlers.onRandom).not.toHaveBeenCalled()
    expect(handlers.onViewSide).not.toHaveBeenCalled()
  })

  it('bloqueia atalhos com outro modal aberto, exceto Escape no modal de ajuda', async () => {
    const user = userEvent.setup()
    const handlers = createHandlers()
    const { rerender } = render(
      <Harness handlers={handlers} otherModalOpen helpOpen={false} />,
    )

    await user.keyboard('1s?')
    expect(handlers.onViewSide).not.toHaveBeenCalled()
    expect(handlers.onSwap).not.toHaveBeenCalled()
    expect(handlers.onToggleHelp).not.toHaveBeenCalled()

    rerender(<Harness handlers={handlers} helpOpen otherModalOpen={false} />)
    await user.keyboard('1')
    expect(handlers.onViewSide).not.toHaveBeenCalled()

    await user.keyboard('{Escape}')
    expect(handlers.onCloseHelp).toHaveBeenCalledTimes(1)
  })

  it('fecha o modal de ajuda com Escape', async () => {
    const user = userEvent.setup()
    const handlers = createHandlers()
    render(<HelpToggleHarness handlers={handlers} />)

    expect(screen.getByTestId('help-state')).toHaveTextContent('closed')
    await user.keyboard('?')
    expect(screen.getByTestId('help-state')).toHaveTextContent('open')
    expect(handlers.onToggleHelp).toHaveBeenCalledTimes(1)

    await user.keyboard('{Escape}')
    expect(screen.getByTestId('help-state')).toHaveTextContent('closed')
    expect(handlers.onCloseHelp).toHaveBeenCalledTimes(1)
  })
})
