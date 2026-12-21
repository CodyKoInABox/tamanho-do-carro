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
    expect(
      screen.getAllByText(/BYD Dolphin Mini vs Renault Kwid/).length,
    ).toBeGreaterThan(0)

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

  it('copies the WhatsApp summary and shows Copiado! feedback', async () => {
    const user = userEvent.setup()
    const writeText = vi.fn().mockResolvedValue(undefined)
    vi.stubGlobal('navigator', {
      ...navigator,
      clipboard: { writeText },
    })

    render(
      <SocialShareModal
        open
        onClose={vi.fn()}
        carA={dolphinMini}
        carB={kwid}
      />,
    )

    const button = screen.getByTestId('social-share-whatsapp-copy')
    expect(button).toHaveTextContent('Copiar resumo (WhatsApp)')

    await user.click(button)

    expect(writeText).toHaveBeenCalledTimes(1)
    const copied = String(writeText.mock.calls[0]![0])
    expect(copied).toContain(
      '*BYD Dolphin Mini vs Renault Kwid* — Tamanho do Carro',
    )
    expect(copied).toContain('🔗 Veja lado a lado:')
    expect(button).toHaveTextContent('Copiado!')
  })

  it('exposes an Abrir no WhatsApp link to wa.me with encoded text', () => {
    render(
      <SocialShareModal
        open
        onClose={vi.fn()}
        carA={dolphinMini}
        carB={kwid}
      />,
    )

    const link = screen.getByTestId('social-share-whatsapp-open')
    expect(link).toHaveAttribute('target', '_blank')
    expect(link).toHaveAttribute('rel', 'noopener noreferrer')
    expect(link).toHaveAttribute('href')
    const href = link.getAttribute('href') ?? ''
    expect(href.startsWith('https://wa.me/?text=')).toBe(true)
    expect(decodeURIComponent(href.slice('https://wa.me/?text='.length))).toContain(
      'BYD Dolphin Mini vs Renault Kwid',
    )
  })

  it('shows a collapsible WhatsApp message preview', () => {
    render(
      <SocialShareModal
        open
        onClose={vi.fn()}
        carA={dolphinMini}
        carB={kwid}
      />,
    )

    expect(screen.getByTestId('social-share-whatsapp-preview')).toBeInTheDocument()
    expect(screen.getByTestId('social-share-whatsapp-text')).toHaveTextContent(
      /Largura \(c\/ retrovisores\)/,
    )
  })

  it('exposes a collapsible Abrir no celular QR section with SVG and actions', async () => {
    const user = userEvent.setup()
    const writeText = vi.fn().mockResolvedValue(undefined)
    vi.stubGlobal('navigator', {
      ...navigator,
      clipboard: { writeText },
    })

    render(
      <SocialShareModal
        open
        onClose={vi.fn()}
        carA={dolphinMini}
        carB={kwid}
      />,
    )

    expect(screen.getByTestId('social-share-qr')).toBeInTheDocument()
    expect(screen.getByText('Abrir no celular (QR Code)')).toBeInTheDocument()
    expect(
      screen.getByText(
        /Aponte a câmera do celular para abrir esta comparação na garagem ou concessionária/,
      ),
    ).toBeInTheDocument()

    const qrSvg = screen.getByTestId('social-share-qr-svg')
    expect(qrSvg.innerHTML).toContain('<svg xmlns="http://www.w3.org/2000/svg"')
    expect(qrSvg.innerHTML).toContain('fill="#000000"')
    expect(qrSvg.innerHTML).toContain('fill="#ffffff"')
    expect(qrSvg.innerHTML).toContain('shape-rendering="crispEdges"')

    await user.click(screen.getByTestId('social-share-qr-copy-link'))
    expect(writeText).toHaveBeenCalled()
    expect(String(writeText.mock.calls[0]![0])).toMatch(/^https?:\/\//)
    expect(await screen.findByTestId('social-share-feedback')).toHaveTextContent(
      /Link da comparação copiado/,
    )
  })
})
