import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  QUICK_GUIDE_SEEN_STORAGE_KEY,
  QUICK_GUIDE_STEPS,
} from '../lib/quickGuide'
import { QuickGuideModal } from './QuickGuideModal'

beforeEach(() => {
  window.localStorage.clear()
})

afterEach(() => {
  window.localStorage.clear()
  vi.restoreAllMocks()
})

describe('QuickGuideModal', () => {
  it('mostra o primeiro passo em português quando aberto', () => {
    render(<QuickGuideModal open onClose={vi.fn()} />)

    expect(screen.getByTestId('quick-guide-modal')).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'Guia rápido' }),
    ).toBeInTheDocument()
    expect(screen.getByText(/passo 1 de 4/i)).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: QUICK_GUIDE_STEPS[0]!.title }),
    ).toBeInTheDocument()
    expect(screen.getByText(QUICK_GUIDE_STEPS[0]!.body)).toBeInTheDocument()
    expect(screen.getByTestId('quick-guide-prev')).toBeDisabled()
  })

  it('navega entre passos com Próximo, Anterior e os dots', async () => {
    const user = userEvent.setup()
    render(<QuickGuideModal open onClose={vi.fn()} />)

    await user.click(screen.getByTestId('quick-guide-next'))
    expect(
      screen.getByRole('heading', { name: QUICK_GUIDE_STEPS[1]!.title }),
    ).toBeInTheDocument()
    expect(screen.getByText(/passo 2 de 4/i)).toBeInTheDocument()

    await user.click(screen.getByTestId('quick-guide-dot-3'))
    expect(
      screen.getByRole('heading', { name: QUICK_GUIDE_STEPS[3]!.title }),
    ).toBeInTheDocument()
    expect(screen.getByTestId('quick-guide-finish')).toBeInTheDocument()
    expect(screen.queryByTestId('quick-guide-next')).not.toBeInTheDocument()

    await user.click(screen.getByTestId('quick-guide-prev'))
    expect(
      screen.getByRole('heading', { name: QUICK_GUIDE_STEPS[2]!.title }),
    ).toBeInTheDocument()
  })

  it('marca o guia como visto e chama onClose ao pular', async () => {
    const user = userEvent.setup()
    const onClose = vi.fn()
    render(<QuickGuideModal open onClose={onClose} />)

    await user.click(screen.getByTestId('quick-guide-skip'))
    expect(window.localStorage.getItem(QUICK_GUIDE_SEEN_STORAGE_KEY)).toBe('1')
    expect(onClose).toHaveBeenCalled()
  })

  it('dispara onAction e fecha ao clicar em Testar agora', async () => {
    const user = userEvent.setup()
    const onClose = vi.fn()
    const onAction = vi.fn()
    render(
      <QuickGuideModal open onClose={onClose} onAction={onAction} />,
    )

    await user.click(screen.getByTestId('quick-guide-action'))
    expect(onAction).toHaveBeenCalledWith('overlay')
    expect(window.localStorage.getItem(QUICK_GUIDE_SEEN_STORAGE_KEY)).toBe('1')
    expect(onClose).toHaveBeenCalled()
  })

  it('chama onClose ao clicar no botão fechar', async () => {
    const user = userEvent.setup()
    const onClose = vi.fn()
    render(<QuickGuideModal open onClose={onClose} />)

    await user.click(screen.getByTestId('quick-guide-close'))
    expect(onClose).toHaveBeenCalled()
    expect(window.localStorage.getItem(QUICK_GUIDE_SEEN_STORAGE_KEY)).toBe('1')
  })
})
