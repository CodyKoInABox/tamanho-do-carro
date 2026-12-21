import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { getCarById } from '../data/cars'
import { getCarGraphicSizePx } from '../lib/carGraphic'
import { pixelsPerMm } from '../lib/dimensions'
import { formatCmLabel, formatDeltaBadge } from '../lib/format'
import { ComparisonCanvas } from './ComparisonCanvas'

const downloadComparisonImage = vi.hoisted(() =>
  vi.fn(async () => 'png' as const),
)

const renderSocialShareCard = vi.hoisted(() =>
  vi.fn(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 1200
    canvas.height = 675
    canvas.toBlob = ((callback: BlobCallback) => {
      callback(new Blob(['png'], { type: 'image/png' }))
    }) as typeof canvas.toBlob
    return canvas
  }),
)

vi.mock('../lib/exportComparisonImage', async () => {
  const actual = await vi.importActual<
    typeof import('../lib/exportComparisonImage')
  >('../lib/exportComparisonImage')
  return {
    ...actual,
    downloadComparisonImage,
  }
})

vi.mock('../lib/socialShareCard', async () => {
  const actual = await vi.importActual<typeof import('../lib/socialShareCard')>(
    '../lib/socialShareCard',
  )
  return {
    ...actual,
    renderSocialShareCard,
  }
})

const dolphinMini = getCarById('byd-dolphin-mini')!
const kwid = getCarById('renault-kwid')!

describe('format helpers', () => {
  it('formats Brazilian centimeter labels and delta badges', () => {
    expect(formatCmLabel(4075)).toBe('407,5 cm')
    expect(formatDeltaBadge(4075, 3731)).toBe('+34,4 cm')
    expect(formatDeltaBadge(3731, 4075)).toBe('−34,4 cm')
  })
})

describe('ComparisonCanvas', () => {
  beforeEach(() => {
    downloadComparisonImage.mockClear()
    downloadComparisonImage.mockResolvedValue('png')
  })

  it('switches between Lateral, Frontal, Traseira and Superior views', async () => {
    const user = userEvent.setup()
    render(<ComparisonCanvas car1={dolphinMini} car2={kwid} />)

    const stage = screen.getByTestId('comparison-stage')
    expect(stage).toHaveAttribute('data-view', 'side')

    const viewGroup = screen.getByRole('group', { name: 'Vista' })
    await user.click(within(viewGroup).getByRole('button', { name: 'Frontal' }))
    expect(stage).toHaveAttribute('data-view', 'front')

    await user.click(
      within(viewGroup).getByRole('button', { name: 'Traseira' }),
    )
    expect(stage).toHaveAttribute('data-view', 'rear')

    await user.click(
      within(viewGroup).getByRole('button', { name: 'Superior' }),
    )
    expect(stage).toHaveAttribute('data-view', 'top')

    await user.click(within(viewGroup).getByRole('button', { name: 'Lateral' }))
    expect(stage).toHaveAttribute('data-view', 'side')
  })

  it('shows footprint callouts and toggles the Vaga padrão overlay in Superior view', async () => {
    const user = userEvent.setup()
    render(<ComparisonCanvas car1={dolphinMini} car2={kwid} />)

    const parkingToggle = screen.getByTestId('toggle-parking-spot')
    expect(parkingToggle).toBeDisabled()
    expect(screen.queryByTestId('parking-spot-overlay')).not.toBeInTheDocument()

    const viewGroup = screen.getByRole('group', { name: 'Vista' })
    await user.click(
      within(viewGroup).getByRole('button', { name: 'Superior' }),
    )

    const stage = screen.getByTestId('comparison-stage')
    expect(stage).toHaveAttribute('data-view', 'top')
    expect(stage).toHaveAttribute('data-parking', 'false')

    const callouts = screen.getByTestId('dimension-callouts')
    expect(callouts).toHaveAttribute('data-view', 'top')
    expect(callouts).toHaveTextContent('Área ocupada')
    expect(callouts).toHaveTextContent('Largura (sem retrovisores)')
    expect(callouts).toHaveTextContent('Comprimento')

    expect(parkingToggle).not.toBeDisabled()
    await user.click(parkingToggle)
    expect(stage).toHaveAttribute('data-parking', 'true')
    expect(screen.getByTestId('parking-spot-overlay')).toBeInTheDocument()
    expect(parkingToggle).toHaveAttribute('aria-pressed', 'true')

    await user.click(parkingToggle)
    expect(stage).toHaveAttribute('data-parking', 'false')
    expect(screen.queryByTestId('parking-spot-overlay')).not.toBeInTheDocument()
  })


  it('switches between Sobrepor and Lado a lado modes', async () => {
    const user = userEvent.setup()
    render(<ComparisonCanvas car1={dolphinMini} car2={kwid} />)

    const stage = screen.getByTestId('comparison-stage')
    expect(stage).toHaveAttribute('data-mode', 'overlay')
    expect(screen.getByTestId('overlay-layer')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Lado a lado' }))
    expect(stage).toHaveAttribute('data-mode', 'side-by-side')
    expect(screen.getByTestId('side-by-side-layer')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Sobrepor' }))
    expect(stage).toHaveAttribute('data-mode', 'overlay')
  })

  it('switches overlay alignment between Traseira, Frente, Centro and Eixo diant.', async () => {
    const user = userEvent.setup()
    render(<ComparisonCanvas car1={dolphinMini} car2={kwid} />)

    const stage = screen.getByTestId('comparison-stage')
    expect(stage).toHaveAttribute('data-alignment', 'rear')
    expect(screen.getByTestId('overlay-align-toolbar')).toBeInTheDocument()

    // Alignment control uses the same labels as the view switcher for
    // Traseira; scope clicks to the alignment fieldset via aria group.
    const alignGroup = screen.getByRole('group', { name: 'Alinhamento' })
    await user.click(within(alignGroup).getByRole('button', { name: 'Frente' }))
    expect(stage).toHaveAttribute('data-alignment', 'front')
    expect(screen.queryByTestId('overlay-delta-readout')).not.toBeInTheDocument()

    await user.click(within(alignGroup).getByRole('button', { name: 'Centro' }))
    expect(stage).toHaveAttribute('data-alignment', 'center')
    expect(screen.getByTestId('overlay-delta-readout')).toBeInTheDocument()

    await user.click(
      within(alignGroup).getByRole('button', { name: 'Eixo diant.' }),
    )
    expect(stage).toHaveAttribute('data-alignment', 'front-axle')
    expect(screen.getByTestId('overlay-delta-readout')).toBeInTheDocument()

    await user.click(
      within(alignGroup).getByRole('button', { name: 'Traseira' }),
    )
    expect(stage).toHaveAttribute('data-alignment', 'rear')
  })

  it('slides Carro B with Deslizar slider and resets via Zerar', async () => {
    const user = userEvent.setup()
    render(<ComparisonCanvas car1={dolphinMini} car2={kwid} />)

    const stage = screen.getByTestId('comparison-stage')
    expect(stage).toHaveAttribute('data-manual-offset', '0')
    expect(screen.queryByTestId('reset-manual-offset')).not.toBeInTheDocument()

    const slider = screen.getByTestId('manual-offset-slider')
    fireEvent.change(slider, { target: { value: '120' } })

    expect(stage).toHaveAttribute('data-manual-offset', '120')
    expect(screen.getByTestId('overlay-delta-readout')).toBeInTheDocument()

    await user.click(screen.getByTestId('reset-manual-offset'))
    expect(stage).toHaveAttribute('data-manual-offset', '0')
    expect(screen.queryByTestId('reset-manual-offset')).not.toBeInTheDocument()
  })

  it('hides length alignment controls in front/rear overlay views', async () => {
    const user = userEvent.setup()
    render(<ComparisonCanvas car1={dolphinMini} car2={kwid} />)

    expect(screen.getByTestId('overlay-align-toolbar')).toBeInTheDocument()

    const viewGroup = screen.getByRole('group', { name: 'Vista' })
    await user.click(within(viewGroup).getByRole('button', { name: 'Frontal' }))
    expect(screen.queryByTestId('overlay-align-toolbar')).not.toBeInTheDocument()
    expect(screen.getByTestId('comparison-stage')).not.toHaveAttribute(
      'data-alignment',
    )

    await user.click(
      within(viewGroup).getByRole('button', { name: 'Superior' }),
    )
    expect(screen.getByTestId('overlay-align-toolbar')).toBeInTheDocument()
    expect(screen.getByTestId('comparison-stage')).toHaveAttribute(
      'data-alignment',
      'rear',
    )
  })

  it('brings the other car to the front in overlay mode', async () => {
    const user = userEvent.setup()
    render(<ComparisonCanvas car1={dolphinMini} car2={kwid} />)

    expect(screen.getByTestId('overlay-car-2')).toHaveAttribute(
      'data-front',
      'true',
    )
    expect(screen.getByTestId('overlay-car-1')).toHaveAttribute(
      'data-front',
      'false',
    )

    await user.click(
      screen.getByRole('button', { name: 'Trazer Carro 1 para frente' }),
    )

    expect(screen.getByTestId('overlay-car-1')).toHaveAttribute(
      'data-front',
      'true',
    )
    expect(screen.getByTestId('overlay-car-2')).toHaveAttribute(
      'data-front',
      'false',
    )
  })

  it('shows dimension callouts and a 1 m scale bar', () => {
    render(<ComparisonCanvas car1={dolphinMini} car2={kwid} />)

    expect(screen.getByTestId('dimension-callouts')).toBeInTheDocument()
    expect(screen.getByText(/Carro 1 · BYD Dolphin Mini/)).toBeInTheDocument()
    expect(screen.getByText(/Carro 2 · Renault Kwid/)).toBeInTheDocument()
    expect(screen.getByTestId('scale-bar')).toHaveTextContent('1 m')
  })

  it('keeps longer car strictly wider in side view under shared scale', () => {
    const scale = pixelsPerMm([dolphinMini, kwid], 800)
    const a = getCarGraphicSizePx(dolphinMini, 'side', scale)
    const b = getCarGraphicSizePx(kwid, 'side', scale)
    expect(a.widthPx).toBeGreaterThan(b.widthPx)
    expect(a.heightPx).toBeGreaterThan(0)
    expect(b.heightPx).toBeGreaterThan(0)
  })

  it('shows silhouette scale badges by default and photo badges when cutouts exist', () => {
    const silhouetteA = getCarById('byd-yuan-pro')!
    const silhouetteB = getCarById('gwm-haval-h6')!
    const first = render(<ComparisonCanvas car1={silhouetteA} car2={silhouetteB} />)
    const badges = screen.getAllByTestId('scale-source-badge')
    expect(badges).toHaveLength(2)
    expect(badges[0]).toHaveTextContent('Silhueta proporcional em escala')
    expect(badges[1]).toHaveTextContent('Silhueta proporcional em escala')
    first.unmount()

    const carWithPhoto = {
      ...silhouetteB,
      visual: {
        ...silhouetteB.visual,
        sideImageUrl: 'cars/renault-kwid-side.webp',
        photoAttribution: 'Acervo demo',
        photoLicense: 'CC0-1.0',
        photoSourceUrl: 'https://example.com/kwid',
      },
    }
    render(<ComparisonCanvas car1={silhouetteA} car2={carWithPhoto} />)
    const photoBadges = screen
      .getAllByTestId('scale-source-badge')
      .filter((node) => node.getAttribute('data-source') === 'photo')
    expect(photoBadges).toHaveLength(1)
    expect(photoBadges[0]).toHaveTextContent(/Foto real em escala/)
    expect(screen.getByRole('link', { name: 'Acervo demo' })).toHaveAttribute(
      'href',
      'https://example.com/kwid',
    )
  })

  it('toggles Auto / Silhueta when a cutout photo is present and updates attribution', async () => {
    const user = userEvent.setup()
    const carWithPhoto = {
      ...kwid,
      visual: {
        ...kwid.visual,
        sideImageUrl: 'cars/renault-kwid/side.webp',
        photoAttribution: 'Acervo demo',
        photoLicense: 'CC0-1.0',
        photoSourceUrl: 'https://example.com/kwid',
      },
    }
    const { container } = render(
      <ComparisonCanvas car1={dolphinMini} car2={carWithPhoto} />,
    )

    const visualGroup = screen.getByRole('group', { name: 'Visual' })
    expect(screen.getByTestId('comparison-stage')).toHaveAttribute(
      'data-visual',
      'auto',
    )
    expect(container.querySelector('img[data-render-mode="photo"]')).not.toBeNull()
    expect(
      screen
        .getAllByTestId('scale-source-badge')
        .some((node) => node.getAttribute('data-source') === 'photo'),
    ).toBe(true)

    await user.click(within(visualGroup).getByRole('button', { name: 'Silhueta' }))
    expect(screen.getByTestId('comparison-stage')).toHaveAttribute(
      'data-visual',
      'silhouette',
    )
    expect(container.querySelector('img[data-render-mode="photo"]')).toBeNull()
    expect(
      container.querySelector('svg[data-render-mode="silhouette"]'),
    ).not.toBeNull()
    expect(
      screen
        .getAllByTestId('scale-source-badge')
        .every((node) => node.getAttribute('data-source') === 'silhouette'),
    ).toBe(true)

    await user.click(within(visualGroup).getByRole('button', { name: 'Auto' }))
    expect(screen.getByTestId('comparison-stage')).toHaveAttribute(
      'data-visual',
      'auto',
    )
    expect(container.querySelector('img[data-render-mode="photo"]')).not.toBeNull()
  })

  it('hides the Visual toggle when neither car has a photo', () => {
    const silhouetteA = getCarById('byd-yuan-pro')!
    const silhouetteB = getCarById('gwm-haval-h6')!
    render(<ComparisonCanvas car1={silhouetteA} car2={silhouetteB} />)
    expect(screen.queryByRole('group', { name: 'Visual' })).not.toBeInTheDocument()
  })

  it('exposes a Baixar PNG control that exports the comparison image', async () => {
    const user = userEvent.setup()
    render(<ComparisonCanvas car1={dolphinMini} car2={kwid} />)

    const button = screen.getByTestId('download-comparison')
    expect(button).toHaveTextContent('Baixar PNG')
    await user.click(button)

    expect(downloadComparisonImage).toHaveBeenCalledTimes(1)
    expect(downloadComparisonImage).toHaveBeenCalledWith(
      expect.objectContaining({
        car1: dolphinMini,
        car2: kwid,
        view: 'side',
        mode: 'overlay',
        showHuman: false,
        humanHeightMm: 1750,
        showWheelbaseClearance: false,
      }),
    )
  })

  it('exposes a Card WhatsApp control that opens the social share modal', async () => {
    const user = userEvent.setup()
    render(<ComparisonCanvas car1={dolphinMini} car2={kwid} />)

    const button = screen.getByTestId('open-social-share')
    expect(button).toHaveTextContent('Card WhatsApp')
    expect(screen.getByTestId('social-share-modal')).not.toHaveAttribute('open')

    await user.click(button)
    expect(screen.getByTestId('social-share-modal')).toHaveAttribute('open')
    expect(
      screen.getByRole('dialog', { name: 'Card WhatsApp / Stories' }),
    ).toBeInTheDocument()
  })

  it('defaults Referência to Sem ref. and switches person / moto / bike silhouettes', async () => {
    const user = userEvent.setup()
    render(<ComparisonCanvas car1={dolphinMini} car2={kwid} />)

    expect(screen.getByTestId('scale-reference-toolbar')).toBeInTheDocument()
    expect(screen.queryByTestId('scale-reference-graphic')).not.toBeInTheDocument()

    const referenceGroup = screen.getByRole('group', {
      name: 'Referência em escala',
    })
    expect(
      within(referenceGroup).getByRole('button', { name: 'Sem ref.' }),
    ).toHaveAttribute('aria-pressed', 'true')

    await user.click(
      within(referenceGroup).getByRole('button', { name: 'Pessoa 1,75 m' }),
    )
    const graphic = screen.getByTestId('scale-reference-graphic')
    expect(graphic).toHaveAttribute('data-reference-id', 'person-175')
    expect(graphic).toHaveAttribute('data-view', 'side')
    expect(screen.getByTestId('scale-reference-label')).toHaveTextContent(
      '1,75 m',
    )
    expect(screen.getByTestId('scale-reference-height-guide')).toBeInTheDocument()

    await user.click(
      within(referenceGroup).getByRole('button', { name: 'Pessoa 1,60 m' }),
    )
    expect(graphic).toHaveAttribute('data-reference-id', 'person-160')
    expect(screen.getByTestId('scale-reference-label')).toHaveTextContent(
      '1,60 m',
    )

    await user.click(
      within(referenceGroup).getByRole('button', { name: 'Moto CG 160' }),
    )
    expect(graphic).toHaveAttribute('data-reference-id', 'moto-cg160')
    expect(screen.getByTestId('scale-reference-label')).toHaveTextContent(
      '2,03 m',
    )

    await user.click(
      within(referenceGroup).getByRole('button', { name: 'Bicicleta' }),
    )
    expect(graphic).toHaveAttribute('data-reference-id', 'bicycle')
    expect(screen.getByTestId('scale-reference-label')).toHaveTextContent(
      '1,75 m',
    )

    await user.click(
      within(referenceGroup).getByRole('button', { name: 'Sem ref.' }),
    )
    expect(screen.queryByTestId('scale-reference-graphic')).not.toBeInTheDocument()
  })

  it('keeps the scale reference in Frontal, Traseira, Superior and Lado a lado', async () => {
    const user = userEvent.setup()
    render(<ComparisonCanvas car1={dolphinMini} car2={kwid} />)

    const referenceGroup = screen.getByRole('group', {
      name: 'Referência em escala',
    })
    await user.click(
      within(referenceGroup).getByRole('button', { name: 'Pessoa 1,75 m' }),
    )
    expect(screen.getByTestId('scale-reference-graphic')).toHaveAttribute(
      'data-view',
      'side',
    )

    const viewGroup = screen.getByRole('group', { name: 'Vista' })
    await user.click(within(viewGroup).getByRole('button', { name: 'Frontal' }))
    expect(screen.getByTestId('scale-reference-graphic')).toHaveAttribute(
      'data-view',
      'front',
    )

    await user.click(
      within(viewGroup).getByRole('button', { name: 'Traseira' }),
    )
    expect(screen.getByTestId('scale-reference-graphic')).toHaveAttribute(
      'data-view',
      'rear',
    )

    await user.click(
      within(viewGroup).getByRole('button', { name: 'Superior' }),
    )
    const topGraphic = screen.getByTestId('scale-reference-graphic')
    expect(topGraphic).toHaveAttribute('data-view', 'top')
    expect(
      screen.queryByTestId('scale-reference-height-guide'),
    ).not.toBeInTheDocument()

    await user.click(within(viewGroup).getByRole('button', { name: 'Lateral' }))
    await user.click(screen.getByRole('button', { name: 'Lado a lado' }))
    const sideBySide = screen.getByTestId('side-by-side-layer')
    expect(sideBySide).toBeInTheDocument()
    expect(
      within(sideBySide).getByTestId('scale-reference-graphic'),
    ).toBeInTheDocument()
    // Reference leads on the left so it stays visible at the default scroll origin.
    expect(sideBySide.children).toHaveLength(3)
    expect(sideBySide.children[0]).toHaveAttribute(
      'data-testid',
      'scale-reference-graphic',
    )
  })

  it('toggles wheelbase and ground-clearance overlays in Lateral view only', async () => {
    const user = userEvent.setup()
    render(<ComparisonCanvas car1={dolphinMini} car2={kwid} />)

    const overlayToggle = screen.getByTestId('toggle-wheelbase-clearance')
    expect(overlayToggle).not.toBeDisabled()
    expect(
      screen.queryByTestId('wheelbase-clearance-overlay'),
    ).not.toBeInTheDocument()

    await user.click(overlayToggle)
    expect(overlayToggle).toHaveAttribute('aria-pressed', 'true')
    const overlays = screen.getAllByTestId('wheelbase-clearance-overlay')
    expect(overlays).toHaveLength(2)
    expect(screen.getAllByTestId('wheelbase-callout')).toHaveLength(2)
    expect(screen.getAllByTestId('ground-clearance-callout')).toHaveLength(2)
    // One shared lombada gauge in overlay mode to avoid stacked labels.
    expect(screen.getAllByTestId('speed-bump-reference')).toHaveLength(1)

    const viewGroup = screen.getByRole('group', { name: 'Vista' })
    await user.click(within(viewGroup).getByRole('button', { name: 'Frontal' }))
    expect(overlayToggle).toBeDisabled()
    expect(
      screen.queryByTestId('wheelbase-clearance-overlay'),
    ).not.toBeInTheDocument()

    await user.click(within(viewGroup).getByRole('button', { name: 'Lateral' }))
    expect(overlayToggle).not.toBeDisabled()
    expect(screen.getAllByTestId('wheelbase-clearance-overlay')).toHaveLength(2)
  })

  it('exports the person overlay when Pessoa 1,60 m and Entre-eixos are on', async () => {
    const user = userEvent.setup()
    render(<ComparisonCanvas car1={dolphinMini} car2={kwid} />)

    const referenceGroup = screen.getByRole('group', {
      name: 'Referência em escala',
    })
    await user.click(
      within(referenceGroup).getByRole('button', { name: 'Pessoa 1,60 m' }),
    )
    await user.click(screen.getByTestId('toggle-wheelbase-clearance'))
    await user.click(screen.getByTestId('download-comparison'))

    expect(downloadComparisonImage).toHaveBeenCalledWith(
      expect.objectContaining({
        showHuman: true,
        humanHeightMm: 1600,
        showWheelbaseClearance: true,
        view: 'side',
      }),
    )
  })

  it('does not export a human silhouette for moto or bicycle references', async () => {
    const user = userEvent.setup()
    render(<ComparisonCanvas car1={dolphinMini} car2={kwid} />)

    const referenceGroup = screen.getByRole('group', {
      name: 'Referência em escala',
    })
    await user.click(
      within(referenceGroup).getByRole('button', { name: 'Moto CG 160' }),
    )
    await user.click(screen.getByTestId('download-comparison'))

    expect(downloadComparisonImage).toHaveBeenCalledWith(
      expect.objectContaining({
        showHuman: false,
        humanHeightMm: 1750,
      }),
    )
  })
})
