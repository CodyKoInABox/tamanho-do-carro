import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { getCarById } from '../data/cars'
import * as wikiPhoto from '../lib/wikiPhoto'
import { ReferencePhotoStrip } from './ReferencePhotoStrip'

const dolphinMini = getCarById('byd-dolphin-mini')!
const kwid = getCarById('renault-kwid')!

describe('ReferencePhotoStrip', () => {
  beforeEach(() => {
    vi.spyOn(wikiPhoto, 'fetchCarReferencePhoto').mockImplementation(
      async (carId) => {
        if (carId === 'byd-dolphin-mini') {
          return {
            imageUrl: 'https://upload.wikimedia.org/dolphin.jpg',
            pageUrl: 'https://en.wikipedia.org/wiki/BYD_Seagull',
            description: 'City EV',
          }
        }
        if (carId === 'renault-kwid') {
          return {
            imageUrl: 'https://upload.wikimedia.org/kwid.jpg',
            pageUrl: 'https://en.wikipedia.org/wiki/Renault_Kwid',
            description: 'Entry hatch',
          }
        }
        return null
      },
    )
  })

  it('renders both cars with attribution links to Wikipedia', async () => {
    render(<ReferencePhotoStrip car1={dolphinMini} car2={kwid} />)

    expect(screen.getByTestId('reference-photo-strip')).toBeInTheDocument()
    expect(await screen.findByTestId('reference-photo-img-a')).toHaveAttribute(
      'src',
      'https://upload.wikimedia.org/dolphin.jpg',
    )
    expect(screen.getByTestId('reference-photo-img-b')).toHaveAttribute(
      'src',
      'https://upload.wikimedia.org/kwid.jpg',
    )

    const linkA = screen.getByTestId('reference-photo-attribution-a')
    expect(linkA).toHaveTextContent(/Foto: Wikimedia \/ Wikipédia/)
    expect(linkA).toHaveAttribute(
      'href',
      'https://en.wikipedia.org/wiki/BYD_Seagull',
    )
    expect(screen.getByTestId('reference-photo-attribution-b')).toHaveAttribute(
      'href',
      'https://en.wikipedia.org/wiki/Renault_Kwid',
    )
  })

  it('calls onCalibratePhoto when Estúdio button is clicked', async () => {
    const user = userEvent.setup()
    const onCalibratePhoto = vi.fn()
    render(
      <ReferencePhotoStrip
        car1={dolphinMini}
        car2={kwid}
        onCalibratePhoto={onCalibratePhoto}
      />,
    )

    await screen.findByTestId('reference-photo-img-a')
    await user.click(screen.getByTestId('reference-photo-calibrate-a'))
    expect(onCalibratePhoto).toHaveBeenCalledWith('byd-dolphin-mini')
  })

  it('falls back to silhouette when photo data is unavailable', async () => {
    vi.spyOn(wikiPhoto, 'fetchCarReferencePhoto').mockResolvedValue(null)
    render(<ReferencePhotoStrip car1={dolphinMini} car2={kwid} />)

    expect(
      await screen.findByTestId('reference-photo-fallback-a'),
    ).toBeInTheDocument()
    expect(screen.getByTestId('reference-photo-fallback-b')).toBeInTheDocument()
    expect(
      screen.queryByTestId('reference-photo-attribution-a'),
    ).not.toBeInTheDocument()
  })

  it('shows Carro personalizado badge and skips wiki fetch for custom cars', async () => {
    const fetchSpy = vi.spyOn(wikiPhoto, 'fetchCarReferencePhoto')
    const custom = {
      ...kwid,
      id: 'custom-oficina-proto-xyz999',
      brand: 'Oficina',
      model: 'Protótipo',
    }

    render(
      <ReferencePhotoStrip
        car1={custom}
        car2={dolphinMini}
        onCalibratePhoto={() => {}}
      />,
    )

    expect(
      screen.getByTestId('reference-photo-custom-badge-a'),
    ).toHaveTextContent(/carro personalizado/i)
    expect(
      screen.getByTestId('reference-photo-custom-hint-a'),
    ).toHaveTextContent(/estúdio/i)
    expect(screen.getByTestId('reference-photo-calibrate-a')).toBeInTheDocument()
    expect(screen.getByTestId('reference-photo-fallback-a')).toBeInTheDocument()

    expect(
      fetchSpy.mock.calls.every(
        (call) => call[0] !== 'custom-oficina-proto-xyz999',
      ),
    ).toBe(true)
  })
})
