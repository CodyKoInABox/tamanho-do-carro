import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { getCarById } from '../data/cars'
import { SocialShareModal } from './SocialShareModal'

const dolphinMini = getCarById('byd-dolphin-mini')!
const kwid = getCarById('renault-kwid')!

const {
  downloadSocialShareCard,
  shareSocialShareCard,
  renderSocialShareCard,
} = vi.hoisted(() => {
  const downloadSocialShareCard = vi.fn()
  const shareSocialShareCard = vi.fn()
  const renderSocialShareCard = vi.fn(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 1200
    canvas.height = 675
    canvas.toBlob = ((callback: BlobCallback) => {
      callback(new Blob(['png'], { type: 'image/png' }))
    }) as typeof canvas.toBlob
    return canvas
  })
  return {
    downloadSocialShareCard,
    shareSocialShareCard,
    renderSocialShareCard,
  }
})

vi.mock('../lib/socialShareCard', async () => {
  const actual = await vi.importActual<typeof import('../lib/socialShareCard')>(
    '../lib/socialShareCard',
  )
  return {
    ...actual,
    downloadSocialShareCard,
    shareSocialShareCard,
    renderSocialShareCard,
  }
})

describe('SocialShareModal', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.stubGlobal('URL', {
      ...URL,
      createObjectURL: vi.fn(() => 'blob:preview'),
      revokeObjectURL: vi.fn(),
    })
    downloadSocialShareCard.mockResolvedValue(
      'tamanho-do-carro-byd-dolphin-mini-vs-renault-kwid-landscape.png',
    )
    shareSocialShareCard.mockResolvedValue('shared')
    renderSocialShareCard.mockImplementation(() => {
      const canvas = document.createElement('canvas')
      canvas.width = 1200
      canvas.height = 675
      canvas.toBlob = ((callback: BlobCallback) => {
        callback(new Blob(['png'], { type: 'image/png' }))
      }) as typeof canvas.toBlob
      return canvas
    })
  })

  it('exposes an accessible dialog when open', async () => {
    render(
      <SocialShareModal
        open
        onClose={vi.fn()}
        carA={dolphinMini}
        carB={kwid}
      />,
    )

    const dialog = screen.getByRole('dialog', {
      name: 'Card WhatsApp / Stories',
    })
    expect(dialog).toBeInTheDocument()
    expect(screen.getByTestId('social-share-modal')).toHaveAttribute('open')
    expect(screen.getByText(/BYD Dolphin Mini vs Renault Kwid/)).toBeInTheDocument()

    await waitFor(() => {
      expect(screen.getByAltText(/Prévia do card/)).toBeInTheDocument()
    })
  })

  it('toggles format and theme pills', async () => {
    const user = userEvent.setup()
    render(
      <SocialShareModal
        open
        onClose={vi.fn()}
        carA={dolphinMini}
        carB={kwid}
      />,
    )

    const stories = screen.getByTestId('social-share-format-stories')
    const light = screen.getByTestId('social-share-theme-light')

    expect(screen.getByTestId('social-share-format-landscape')).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(screen.getByTestId('social-share-theme-dark')).toHaveAttribute(
      'aria-pressed',
      'true',
    )

    await user.click(stories)
    expect(stories).toHaveAttribute('aria-pressed', 'true')

    await user.click(light)
    expect(light).toHaveAttribute('aria-pressed', 'true')

    await waitFor(() => {
      expect(renderSocialShareCard).toHaveBeenCalledWith(
        expect.objectContaining({
          format: 'stories',
          theme: 'light',
          carA: dolphinMini,
          carB: kwid,
        }),
      )
    })
  })

  it('downloads PNG and shows feedback', async () => {
    const user = userEvent.setup()
    render(
      <SocialShareModal
        open
        onClose={vi.fn()}
        carA={dolphinMini}
        carB={kwid}
      />,
    )

    await user.click(screen.getByTestId('social-share-download'))

    await waitFor(() => {
      expect(downloadSocialShareCard).toHaveBeenCalledWith(
        expect.objectContaining({
          format: 'landscape',
          theme: 'dark',
          carA: dolphinMini,
          carB: kwid,
        }),
      )
    })

    expect(await screen.findByTestId('social-share-feedback')).toHaveTextContent(
      /Baixado:/,
    )
  })

  it('shares via Web Share helper and surfaces unsupported feedback', async () => {
    const user = userEvent.setup()
    shareSocialShareCard.mockResolvedValueOnce('unsupported')

    render(
      <SocialShareModal
        open
        onClose={vi.fn()}
        carA={dolphinMini}
        carB={kwid}
      />,
    )

    await user.click(screen.getByTestId('social-share-share'))

    expect(await screen.findByTestId('social-share-feedback')).toHaveTextContent(
      /Compartilhamento nativo indisponível/,
    )
  })

  it('calls onClose when the close button is clicked', async () => {
    const user = userEvent.setup()
    const onClose = vi.fn()
    render(
      <SocialShareModal
        open
        onClose={onClose}
        carA={dolphinMini}
        carB={kwid}
      />,
    )

    await user.click(screen.getByTestId('social-share-close'))
    expect(onClose).toHaveBeenCalled()
  })
})
