import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getCarById } from '../data/cars'
import {
  CUSTOM_PHOTOS_STORAGE_KEY,
  hasCustomPhoto,
  loadCustomPhoto,
  mergeCarWithCustomPhotos,
  saveCustomPhoto,
} from '../lib/customPhotoStorage'
import { CarGraphic } from './CarGraphic'
import { PhotoCalibrationModal } from './PhotoCalibrationModal'

const TINY_PNG =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='

const kwid = getCarById('renault-kwid')!

vi.mock('../lib/customPhotoStorage', async () => {
  const actual = await vi.importActual<
    typeof import('../lib/customPhotoStorage')
  >('../lib/customPhotoStorage')
  return {
    ...actual,
    bakeCalibratedCrop: vi.fn(() => TINY_PNG),
    downloadDataUrl: vi.fn(),
  }
})

function mockImageLoad() {
  vi.spyOn(window, 'Image').mockImplementation(function MockImage(
    this: HTMLImageElement,
  ) {
    const img = document.createElement('img')
    Object.defineProperty(img, 'naturalWidth', { value: 800 })
    Object.defineProperty(img, 'naturalHeight', { value: 400 })
    Object.defineProperty(img, 'width', { value: 800 })
    Object.defineProperty(img, 'height', { value: 400 })
    queueMicrotask(() => {
      img.onload?.(new Event('load'))
    })
    return img as unknown as HTMLImageElement
  } as unknown as typeof Image)
}

beforeEach(() => {
  window.localStorage.clear()
  mockImageLoad()
})

afterEach(() => {
  window.localStorage.clear()
  vi.restoreAllMocks()
})

describe('PhotoCalibrationModal', () => {
  it('opens the studio dialog with orthographic stage and silhouette guide', () => {
    render(
      <PhotoCalibrationModal open car={kwid} initialView="side" onClose={() => {}} />,
    )

    const dialog = screen.getByTestId('photo-calibration-modal')
    expect(dialog).toHaveAttribute('open')
    expect(
      screen.getByRole('heading', { name: /estúdio de foto em escala/i }),
    ).toBeInTheDocument()
    expect(screen.getByTestId('photo-calibration-stage')).toBeInTheDocument()
    expect(screen.getByTestId('photo-silhouette-guide')).toBeInTheDocument()
    expect(screen.getByTestId('photo-guide-toggle')).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  })

  it('toggles flip and silhouette guide', async () => {
    const user = userEvent.setup()
    saveCustomPhoto(kwid.id, 'side', { dataUrl: TINY_PNG })
    render(
      <PhotoCalibrationModal open car={kwid} initialView="side" onClose={() => {}} />,
    )

    const flip = screen.getByTestId('photo-flip')
    const guide = screen.getByTestId('photo-guide-toggle')

    expect(screen.getByTestId('photo-silhouette-guide')).toBeInTheDocument()

    await user.click(flip)
    expect(flip).toHaveAttribute('aria-pressed', 'true')

    await user.click(guide)
    expect(guide).toHaveAttribute('aria-pressed', 'false')
    expect(
      screen.queryByTestId('photo-silhouette-guide'),
    ).not.toBeInTheDocument()
  })

  it('applies a calibrated photo to localStorage and notifies the parent', async () => {
    const user = userEvent.setup()
    const onApplied = vi.fn()
    saveCustomPhoto(kwid.id, 'side', { dataUrl: TINY_PNG })

    render(
      <PhotoCalibrationModal
        open
        car={kwid}
        initialView="side"
        onClose={() => {}}
        onApplied={onApplied}
      />,
    )

    expect(screen.getByTestId('photo-calibration-image')).toBeInTheDocument()

    await user.click(screen.getByTestId('photo-apply'))

    await waitFor(() => {
      expect(onApplied).toHaveBeenCalledWith(kwid.id, 'side')
    })
    expect(hasCustomPhoto(kwid.id, 'side')).toBe(true)
    expect(loadCustomPhoto(kwid.id, 'side')?.dataUrl).toBe(TINY_PNG)
    expect(screen.getByTestId('photo-status')).toHaveTextContent(
      /aplicada no comparador/i,
    )
  })

  it('removes a local photo and clears storage', async () => {
    const user = userEvent.setup()
    const onApplied = vi.fn()
    saveCustomPhoto(kwid.id, 'side', { dataUrl: TINY_PNG })

    render(
      <PhotoCalibrationModal
        open
        car={kwid}
        initialView="side"
        onClose={() => {}}
        onApplied={onApplied}
      />,
    )

    await user.click(screen.getByTestId('photo-remove-local'))
    expect(hasCustomPhoto(kwid.id, 'side')).toBe(false)
    expect(window.localStorage.getItem(CUSTOM_PHOTOS_STORAGE_KEY)).toBeNull()
    expect(onApplied).toHaveBeenCalledWith(kwid.id, 'side')
  })

  it('loads a file through the file input into the calibration stage', async () => {
    const user = userEvent.setup()
    render(
      <PhotoCalibrationModal open car={kwid} initialView="front" onClose={() => {}} />,
    )

    const file = new File([Uint8Array.from([1, 2, 3])], 'cutout.png', {
      type: 'image/png',
    })
    // FileReader is stubbed via prototype for jsdom
    vi.spyOn(FileReader.prototype, 'readAsDataURL').mockImplementation(
      function (this: FileReader) {
        queueMicrotask(() => {
          Object.defineProperty(this, 'result', { value: TINY_PNG })
          this.onload?.(new ProgressEvent('load') as ProgressEvent<FileReader>)
        })
      },
    )

    const input = screen.getByTestId('photo-file-input')
    await user.upload(input, file)

    await waitFor(() => {
      expect(screen.getByTestId('photo-calibration-image')).toHaveAttribute(
        'src',
        TINY_PNG,
      )
    })
  })
})

describe('CarGraphic + local custom photo', () => {
  it('renders a local data-URL photo after mergeCarWithCustomPhotos', () => {
    saveCustomPhoto(kwid.id, 'side', { dataUrl: TINY_PNG })
    const merged = mergeCarWithCustomPhotos(kwid)
    const { container } = render(
      <CarGraphic car={merged} view="side" scale={0.1} />,
    )
    const img = container.querySelector('img')
    expect(img).not.toBeNull()
    expect(img).toHaveAttribute('src', TINY_PNG)
    expect(img).toHaveAttribute('data-render-mode', 'photo')
    expect(img).toHaveAttribute('data-flip', 'false')
  })

  it('still honors Silhueta preference over a local photo', () => {
    saveCustomPhoto(kwid.id, 'side', { dataUrl: TINY_PNG })
    const merged = mergeCarWithCustomPhotos(kwid)
    const { container } = render(
      <CarGraphic car={merged} view="side" scale={0.1} preferSilhouette />,
    )
    expect(container.querySelector('img')).toBeNull()
    expect(container.querySelector('svg')).toHaveAttribute(
      'data-render-mode',
      'silhouette',
    )
  })
})

describe('Foto real entry points', () => {
  it('exposes Foto real controls from the selector card labels', async () => {
    // Smoke: modal heading is reachable when opened — entry wiring covered in App.
    const { rerender } = render(
      <PhotoCalibrationModal
        open={false}
        car={kwid}
        onClose={() => {}}
      />,
    )
    expect(
      screen.queryByRole('heading', { name: /estúdio de foto em escala/i }),
    ).not.toBeInTheDocument()

    rerender(
      <PhotoCalibrationModal open car={kwid} onClose={() => {}} />,
    )
    const modal = screen.getByTestId('photo-calibration-modal')
    expect(
      within(modal).getByRole('heading', {
        name: /estúdio de foto em escala/i,
      }),
    ).toBeInTheDocument()
  })
})
