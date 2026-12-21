import { describe, expect, it } from 'vitest'
import {
  DEFAULT_HUMAN_HEIGHT_MM,
  DEFAULT_SCALE_REFERENCE_ID,
  formatHumanHeightLabel,
  getScaleReference,
  getScaleReferencePath,
  HUMAN_HEIGHT_OPTIONS,
  humanSizePx,
  SCALE_REFERENCE_OPTIONS,
  scaleReferenceSizeMm,
  scaleReferenceSizePx,
  scaleReferenceToExportHuman,
} from './scaleReferences'

describe('scaleReferences', () => {
  it('defaults to 1,75 m and exposes the three height presets', () => {
    expect(DEFAULT_HUMAN_HEIGHT_MM).toBe(1750)
    expect(HUMAN_HEIGHT_OPTIONS.map((option) => option.label)).toEqual([
      '1,60 m',
      '1,75 m',
      '1,90 m',
    ])
  })

  it('formats Brazilian human height labels', () => {
    expect(formatHumanHeightLabel(1600)).toBe('1,60 m')
    expect(formatHumanHeightLabel(1750)).toBe('1,75 m')
    expect(formatHumanHeightLabel(1900)).toBe('1,90 m')
  })

  it('scales the human silhouette true-to-size', () => {
    const scale = 0.1
    const size = humanSizePx(1750, scale)
    expect(size.heightPx).toBeCloseTo(175)
    expect(size.widthPx).toBeGreaterThan(0)
    expect(size.widthPx).toBeLessThan(size.heightPx)
  })

  it('exposes the Referência options with Sem ref. as the default', () => {
    expect(DEFAULT_SCALE_REFERENCE_ID).toBe('none')
    expect(SCALE_REFERENCE_OPTIONS.map((option) => option.id)).toEqual([
      'none',
      'person-175',
      'person-160',
      'moto-cg160',
      'bicycle',
    ])
    expect(SCALE_REFERENCE_OPTIONS.map((option) => option.label)).toEqual([
      'Sem ref.',
      'Pessoa 1,75 m',
      'Pessoa 1,60 m',
      'Moto CG 160',
      'Bicicleta',
    ])
  })

  it('returns accurate Brazilian real-world dimensions in millimeters', () => {
    expect(getScaleReference('person-175').dimensions).toEqual({
      heightMm: 1750,
      widthMm: 460,
      depthMm: 280,
    })
    expect(getScaleReference('person-160').dimensions).toEqual({
      heightMm: 1600,
      widthMm: 420,
      depthMm: 260,
    })
    expect(getScaleReference('moto-cg160').dimensions).toEqual({
      lengthMm: 2032,
      heightMm: 1086,
      widthMm: 739,
    })
    expect(getScaleReference('bicycle').dimensions).toEqual({
      lengthMm: 1750,
      heightMm: 1050,
      widthMm: 600,
    })
    expect(getScaleReference('none').dimensions).toBeNull()
  })

  it('sizes person / moto / bike silhouettes true-to-scale per view', () => {
    const person = getScaleReference('person-175')
    expect(scaleReferenceSizeMm(person, 'side')).toEqual({
      widthMm: 280,
      heightMm: 1750,
    })
    expect(scaleReferenceSizeMm(person, 'front')).toEqual({
      widthMm: 460,
      heightMm: 1750,
    })
    expect(scaleReferenceSizeMm(person, 'rear')).toEqual({
      widthMm: 460,
      heightMm: 1750,
    })
    expect(scaleReferenceSizeMm(person, 'top')).toEqual({
      widthMm: 280,
      heightMm: 460,
    })

    const moto = getScaleReference('moto-cg160')
    expect(scaleReferenceSizeMm(moto, 'side')).toEqual({
      widthMm: 2032,
      heightMm: 1086,
    })
    expect(scaleReferenceSizeMm(moto, 'front')).toEqual({
      widthMm: 739,
      heightMm: 1086,
    })
    expect(scaleReferenceSizeMm(moto, 'top')).toEqual({
      widthMm: 2032,
      heightMm: 739,
    })

    const bike = getScaleReference('bicycle')
    const scale = 0.05
    const bikeSide = scaleReferenceSizePx(bike, 'side', scale)
    expect(bikeSide.widthPx).toBeCloseTo(1750 * scale)
    expect(bikeSide.heightPx).toBeCloseTo(1050 * scale)
  })

  it('provides SVG path data for every active reference and view', () => {
    for (const id of ['person-175', 'person-160', 'moto-cg160', 'bicycle'] as const) {
      const reference = getScaleReference(id)
      for (const view of ['side', 'front', 'rear', 'top'] as const) {
        const path = getScaleReferencePath(reference, view)
        expect(path, `${id}/${view}`).not.toBeNull()
        const segments = typeof path!.d === 'string' ? [path!.d] : path!.d
        expect(segments.length).toBeGreaterThan(0)
        for (const segment of segments) {
          expect(segment.length).toBeGreaterThan(20)
        }
        expect(path!.viewBox.width).toBeGreaterThan(0)
        expect(path!.viewBox.height).toBeGreaterThan(0)
      }
    }
    expect(getScaleReferencePath(getScaleReference('none'), 'side')).toBeNull()
  })

  it('maps person references onto the legacy export human flags', () => {
    expect(scaleReferenceToExportHuman('none')).toEqual({
      showHuman: false,
      humanHeightMm: 1750,
    })
    expect(scaleReferenceToExportHuman('person-175')).toEqual({
      showHuman: true,
      humanHeightMm: 1750,
    })
    expect(scaleReferenceToExportHuman('person-160')).toEqual({
      showHuman: true,
      humanHeightMm: 1600,
    })
    expect(scaleReferenceToExportHuman('moto-cg160').showHuman).toBe(false)
    expect(scaleReferenceToExportHuman('bicycle').showHuman).toBe(false)
  })
})
