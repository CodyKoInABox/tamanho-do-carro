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
      <CarGraphic car={dolphinMini} view="side" scale={scale} preferSilhouette />,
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

  it('uses length × width-with-mirrors for the top-down footprint view', () => {
    const scale = 0.05
    const top = getCarGraphicSizePx(dolphinMini, 'top', scale)
    expect(top.widthPx).toBeCloseTo(dolphinMini.dimensions.lengthMm * scale, 8)
    expect(top.heightPx).toBeCloseTo(
      (dolphinMini.dimensions.widthWithMirrorsMm ??
        dolphinMini.dimensions.widthMm) * scale,
      8,
    )
  })

  it('renders a true-to-scale top-down silhouette with mirrors and lights', () => {
    const { container } = render(
      <CarGraphic car={dolphinMini} view="top" scale={0.06} />,
    )
    const svg = container.querySelector('svg')
    expect(svg).toHaveAttribute('data-view', 'top')
    const top = container.querySelector('[data-testid="top-silhouette"]')
    expect(top).not.toBeNull()
    expect(top).toHaveAttribute(
      'data-length-mm',
      String(dolphinMini.dimensions.lengthMm),
    )
    expect(top).toHaveAttribute(
      'data-body-width-mm',
      String(dolphinMini.dimensions.widthMm),
    )
    expect(top).toHaveAttribute(
      'data-span-mm',
      String(dolphinMini.dimensions.widthWithMirrorsMm),
    )
    expect(container.querySelector('[data-testid="top-mirrors"]')).not.toBeNull()
    expect(
      container.querySelector('[data-testid="top-windshield"]'),
    ).not.toBeNull()
    expect(
      container.querySelector('[data-testid="top-headlight-left"]'),
    ).not.toBeNull()
    expect(
      container.querySelector('[data-testid="top-taillight-right"]'),
    ).not.toBeNull()
  })

  it('shows pickup bed and rear spare tire on top-down archetypes', () => {
    const tank = getCarById('gwm-tank-300')!
    const { container: pickupContainer } = render(
      <CarGraphic car={shark} view="top" scale={0.04} />,
    )
    expect(
      pickupContainer.querySelector('[data-testid="top-pickup-bed"]'),
    ).not.toBeNull()
    expect(
      pickupContainer.querySelector('[data-testid="top-silhouette"]'),
    ).toHaveAttribute('data-pickup-bed', 'true')

    const { container: spareContainer } = render(
      <CarGraphic car={tank} view="top" scale={0.04} />,
    )
    expect(
      spareContainer.querySelector('[data-testid="top-spare-tire"]'),
    ).not.toBeNull()
    expect(
      spareContainer.querySelector('[data-testid="top-silhouette"]'),
    ).toHaveAttribute('data-spare-tire', 'true')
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

  it('positions side wheels from wheelbaseMm and rocker from groundClearanceMm', () => {
    const tank = getCarById('gwm-tank-300')!
    const { container } = render(
      <CarGraphic car={tank} view="side" scale={0.05} />,
    )
    const side = container.querySelector('[data-testid="side-silhouette"]')
    expect(side).not.toBeNull()
    expect(side).toHaveAttribute(
      'data-wheelbase-mm',
      String(tank.dimensions.wheelbaseMm),
    )
    expect(side).toHaveAttribute(
      'data-clearance-mm',
      String(tank.dimensions.groundClearanceMm),
    )
    const expectedRocker =
      tank.dimensions.heightMm - tank.dimensions.groundClearanceMm!
    expect(Number(side!.getAttribute('data-rocker-y'))).toBe(expectedRocker)
    expect(
      Number(side!.getAttribute('data-rear-axle')) -
        Number(side!.getAttribute('data-front-axle')),
    ).toBe(tank.dimensions.wheelbaseMm)
  })

  it('renders off-road SUV spare tire, roof rails and squared arches', () => {
    const tank = getCarById('gwm-tank-300')!
    const { container } = render(
      <CarGraphic car={tank} view="side" scale={0.05} />,
    )
    const svg = container.querySelector('svg')
    expect(svg).toHaveAttribute('data-profile-style', 'suv-offroad')
    expect(
      container.querySelector('[data-testid="rear-spare-tire"]'),
    ).not.toBeNull()
    expect(container.querySelector('[data-testid="roof-rails"]')).not.toBeNull()
    expect(
      container.querySelectorAll('[data-arch="squared"]').length,
    ).toBeGreaterThan(0)
  })

  it('renders coupe-SUV sloping profile without a spare tire', () => {
    const fastback = getCarById('fiat-fastback')!
    const { container } = render(
      <CarGraphic car={fastback} view="side" scale={0.06} preferSilhouette />,
    )
    expect(container.querySelector('svg')).toHaveAttribute(
      'data-profile-style',
      'suv-coupe',
    )
    expect(
      container.querySelector('[data-testid="rear-spare-tire"]'),
    ).toBeNull()
    expect(container.querySelector('[data-testid="greenhouse"]')).not.toBeNull()
    expect(container.querySelector('[data-testid="pillar-a"]')).not.toBeNull()
  })

  it('renders pickup bed details for midsize pickups', () => {
    const { container } = render(
      <CarGraphic car={shark} view="side" scale={0.05} />,
    )
    expect(container.querySelector('svg')).toHaveAttribute(
      'data-profile-style',
      'pickup-midsize',
    )
    expect(container.querySelector('[data-testid="pickup-bed"]')).not.toBeNull()
  })

  it('renders a closed EV grille on the front view for electric cars', () => {
    const { container } = render(
      <CarGraphic car={dolphinMini} view="front" scale={0.08} />,
    )
    const ortho = container.querySelector('[data-testid="ortho-silhouette"]')
    expect(ortho).toHaveAttribute('data-grille', 'ev')
    expect(container.querySelector('[data-testid="ev-grille"]')).not.toBeNull()
    expect(
      container.querySelector('[data-testid="combustion-grille"]'),
    ).toBeNull()
    expect(ortho).toHaveAttribute(
      'data-span-mm',
      String(
        dolphinMini.dimensions.widthWithMirrorsMm ??
          dolphinMini.dimensions.widthMm,
      ),
    )
  })

  it('renders a combustion grille for non-EV cars', () => {
    const { container } = render(
      <CarGraphic car={kwid} view="front" scale={0.1} />,
    )
    expect(
      container.querySelector('[data-testid="ortho-silhouette"]'),
    ).toHaveAttribute('data-grille', 'combustion')
    expect(
      container.querySelector('[data-testid="combustion-grille"]'),
    ).not.toBeNull()
  })

  it('forces the SVG silhouette when preferSilhouette is set', () => {
    const carWithPhoto = {
      ...kwid,
      visual: {
        ...kwid.visual,
        sideImageUrl: 'https://example.com/kwid-side.png',
      },
    }
    const { container } = render(
      <CarGraphic
        car={carWithPhoto}
        view="side"
        scale={0.12}
        preferSilhouette
      />,
    )
    expect(container.querySelector('img')).toBeNull()
    expect(container.querySelector('svg')).toHaveAttribute(
      'data-render-mode',
      'silhouette',
    )
  })
})
