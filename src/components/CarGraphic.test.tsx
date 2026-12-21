import { fireEvent, render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { getCarById } from '../data/cars'
import { getCarGraphicSizePx } from '../lib/carGraphic'
import { pixelsPerMm } from '../lib/dimensions'
import { CarGraphic } from './CarGraphic'

const dolphinMini = getCarById('byd-dolphin-mini')!
const kwid = getCarById('renault-kwid')!
const shark = getCarById('byd-shark')!

describe('CarGraphic', () => {
  it('renders an SVG silhouette with exact pixel size from the shared scale', () => {
    const scale = pixelsPerMm([dolphinMini, kwid], 800)
    const { container } = render(
      <CarGraphic car={dolphinMini} view="side" scale={scale} />,
    )
    const svg = container.querySelector('svg')
    expect(svg).not.toBeNull()
    expect(svg).toHaveAttribute('data-car-id', 'byd-dolphin-mini')
    expect(svg).toHaveAttribute('data-view', 'side')

    const expected = getCarGraphicSizePx(dolphinMini, 'side', scale)
    expect(Number(svg!.getAttribute('width'))).toBeCloseTo(expected.widthPx, 5)
    expect(Number(svg!.getAttribute('height'))).toBeCloseTo(expected.heightPx, 5)
    expect(Number(svg!.getAttribute('data-width-px'))).toBeCloseTo(
      dolphinMini.dimensions.lengthMm * scale,
      5,
    )
    expect(Number(svg!.getAttribute('data-height-px'))).toBeCloseTo(
      dolphinMini.dimensions.heightMm * scale,
      5,
    )
  })

  it('makes a longer car strictly wider than a shorter car at the same scale', () => {
    const scale = pixelsPerMm([dolphinMini, kwid], 900)
    expect(dolphinMini.dimensions.lengthMm).toBeGreaterThan(kwid.dimensions.lengthMm)

    const larger = getCarGraphicSizePx(dolphinMini, 'side', scale)
    const smaller = getCarGraphicSizePx(kwid, 'side', scale)
    expect(larger.widthPx).toBeGreaterThan(smaller.widthPx)
    expect(larger.widthPx / smaller.widthPx).toBeCloseTo(
      dolphinMini.dimensions.lengthMm / kwid.dimensions.lengthMm,
      8,
    )
  })

  it('makes a taller car strictly taller in pixels under the shared scale', () => {
    const scale = pixelsPerMm([shark, kwid], 900)
    expect(shark.dimensions.heightMm).toBeGreaterThan(kwid.dimensions.heightMm)

    const taller = getCarGraphicSizePx(shark, 'side', scale)
    const shorter = getCarGraphicSizePx(kwid, 'side', scale)
    expect(taller.heightPx).toBeGreaterThan(shorter.heightPx)
  })

  it('uses width-with-mirrors for front and rear views', () => {
    const scale = 0.1
    const front = getCarGraphicSizePx(dolphinMini, 'front', scale)
    const rear = getCarGraphicSizePx(dolphinMini, 'rear', scale)
    const expectedWidth =
      (dolphinMini.dimensions.widthWithMirrorsMm ?? dolphinMini.dimensions.widthMm) *
      scale

    expect(front.widthPx).toBeCloseTo(expectedWidth, 8)
    expect(rear.widthPx).toBeCloseTo(expectedWidth, 8)
  })

  it('renders a photo when the view image URL is present', () => {
    const carWithPhoto = {
      ...kwid,
      visual: {
        ...kwid.visual,
        sideImageUrl: 'https://example.com/kwid-side.png',
      },
    }
    const { container } = render(
      <CarGraphic car={carWithPhoto} view="side" scale={0.12} />,
    )
    const img = container.querySelector('img')
    expect(img).not.toBeNull()
    expect(img).toHaveAttribute('src', 'https://example.com/kwid-side.png')
    expect(img).toHaveAttribute('data-view', 'side')
    expect(img).toHaveAttribute('data-render-mode', 'photo')
  })

  it('resolves local cutout paths with BASE_URL and flips side photos', () => {
    const carWithLocalPhoto = {
      ...kwid,
      visual: {
        ...kwid.visual,
        sideImageUrl: 'cars/renault-kwid/side.webp',
        flipSideHorizontal: true,
      },
    }
    const { container } = render(
      <CarGraphic car={carWithLocalPhoto} view="side" scale={0.1} />,
    )
    const img = container.querySelector('img')
    expect(img).not.toBeNull()
    expect(img!.getAttribute('src')).toMatch(/\/cars\/renault-kwid\/side\.webp$/)
    expect(img).toHaveAttribute('data-flip', 'true')
    expect(img!.style.transform).toContain('scaleX(-1)')
  })

  it('falls back to the SVG silhouette when the photo fails to load', () => {
    const carWithBrokenPhoto = {
      ...kwid,
      visual: {
        ...kwid.visual,
        sideImageUrl: 'https://example.com/missing-cutout.webp',
      },
    }
    const { container } = render(
      <CarGraphic car={carWithBrokenPhoto} view="side" scale={0.12} />,
    )
    const img = container.querySelector('img')
    expect(img).not.toBeNull()
    fireEvent.error(img!)

    expect(container.querySelector('img')).toBeNull()
    const svg = container.querySelector('svg')
    expect(svg).not.toBeNull()
    expect(svg).toHaveAttribute('data-render-mode', 'silhouette')
    expect(svg).toHaveAttribute('data-car-id', 'renault-kwid')
  })

  it('tags pickup body type on the SVG for bed-aware silhouettes', () => {
    const { container } = render(
      <CarGraphic car={shark} view="side" scale={0.08} />,
    )
    expect(container.querySelector('svg')).toHaveAttribute(
      'data-body-type',
      'pickup',
    )
  })
})
