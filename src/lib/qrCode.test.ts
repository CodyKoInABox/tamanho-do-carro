import { describe, expect, it } from 'vitest'
import {
  FINDER_PATTERN_REFERENCE,
  generateQrMatrix,
  generateQrSvg,
  getFinderPattern,
  qrMatrixToSvg,
} from './qrCode'

const SHORT_URL =
  'https://codykoinabox.github.io/tamanho-do-carro/?c1=byd-dolphin-mini&c2=renault-kwid'

const LONG_URL =
  'https://codykoinabox.github.io/tamanho-do-carro/?c1=toyota-hilux&c2=ford-maverick&view=side&mode=side-by-side&tab=comparar&gl=5000&gw=2500&gh=2100&fold=1&extra=padding-to-exercise-higher-qr-version-capacity-abcdefghijklmnopqrstuvwxyz0123456789'

function assertQuietZoneEmpty(matrix: ReturnType<typeof generateQrMatrix>): void {
  const q = matrix.quietZone
  for (let y = 0; y < matrix.size; y++) {
    for (let x = 0; x < matrix.size; x++) {
      const inQuiet =
        x < q ||
        y < q ||
        x >= matrix.size - q ||
        y >= matrix.size - q
      if (inQuiet) {
        expect(
          matrix.modules[y]![x],
          `quiet zone dark at (${x},${y})`,
        ).toBe(false)
      }
    }
  }
}

describe('generateQrMatrix', () => {
  it('builds a square matrix with default quiet zone of 4', () => {
    const matrix = generateQrMatrix(SHORT_URL)

    expect(matrix.quietZone).toBe(4)
    expect(matrix.size).toBe(matrix.coreSize + 8)
    expect(matrix.modules).toHaveLength(matrix.size)
    expect(matrix.modules.every((row) => row.length === matrix.size)).toBe(true)
    expect(matrix.version).toBeGreaterThanOrEqual(1)
    expect(matrix.version).toBeLessThanOrEqual(16)
    expect(matrix.mask).toBeGreaterThanOrEqual(0)
    expect(matrix.mask).toBeLessThanOrEqual(7)
    expect(['L', 'M', 'Q', 'H']).toContain(matrix.ecc)
    expect(matrix.coreSize).toBe(17 + 4 * matrix.version)
  })

  it('keeps the quiet zone fully light (scannable margin)', () => {
    assertQuietZoneEmpty(generateQrMatrix(SHORT_URL))
    assertQuietZoneEmpty(generateQrMatrix(LONG_URL, { quietZone: 4 }))
  })

  it('places valid finder patterns in all three corners', () => {
    const matrix = generateQrMatrix(SHORT_URL)

    for (const corner of ['tl', 'tr', 'bl'] as const) {
      expect(getFinderPattern(matrix, corner)).toEqual(
        FINDER_PATTERN_REFERENCE.map((row) => [...row]),
      )
    }
  })

  it('draws alternating timing patterns between finders', () => {
    const matrix = generateQrMatrix(SHORT_URL)
    const q = matrix.quietZone
    const core = matrix.coreSize

    for (let i = 8; i < core - 8; i++) {
      expect(matrix.modules[q + 6]![q + i]).toBe(i % 2 === 0)
      expect(matrix.modules[q + i]![q + 6]).toBe(i % 2 === 0)
    }
  })

  it('encodes short and long comparison URLs without throwing', () => {
    const short = generateQrMatrix(SHORT_URL)
    const long = generateQrMatrix(LONG_URL)

    expect(short.size).toBeGreaterThan(0)
    expect(long.version).toBeGreaterThanOrEqual(short.version)

    // Long payload should still leave a scannable quiet zone.
    assertQuietZoneEmpty(long)
    for (const corner of ['tl', 'tr', 'bl'] as const) {
      expect(getFinderPattern(long, corner)).toEqual(
        FINDER_PATTERN_REFERENCE.map((row) => [...row]),
      )
    }
  })

  it('honors a custom quiet zone size', () => {
    const matrix = generateQrMatrix('hi', { quietZone: 2 })
    expect(matrix.quietZone).toBe(2)
    expect(matrix.size).toBe(matrix.coreSize + 4)
    assertQuietZoneEmpty(matrix)
  })

  it('rejects negative quiet zones', () => {
    expect(() => generateQrMatrix('x', { quietZone: -1 })).toThrow(/quietZone/)
  })

  it('contains both dark and light modules in the core', () => {
    const matrix = generateQrMatrix(SHORT_URL)
    const q = matrix.quietZone
    let dark = 0
    let light = 0
    for (let y = q; y < matrix.size - q; y++) {
      for (let x = q; x < matrix.size - q; x++) {
        if (matrix.modules[y]![x]) dark++
        else light++
      }
    }
    expect(dark).toBeGreaterThan(0)
    expect(light).toBeGreaterThan(0)
  })

  it('is deterministic for the same input and forced mask', () => {
    const a = generateQrMatrix(SHORT_URL, { mask: 0, ecc: 'M' })
    const b = generateQrMatrix(SHORT_URL, { mask: 0, ecc: 'M' })
    expect(a.modules).toEqual(b.modules)
    expect(a.version).toBe(b.version)
    expect(a.mask).toBe(0)
  })
})

describe('qrMatrixToSvg / generateQrSvg', () => {
  it('emits a crisp SVG with dark modules on a white quiet-zone background', () => {
    const svg = generateQrSvg(SHORT_URL, { moduleSize: 4 })

    expect(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"')).toBe(true)
    expect(svg).toContain('shape-rendering="crispEdges"')
    expect(svg).toContain('fill="#ffffff"')
    expect(svg).toContain('fill="#000000"')
    expect(svg).toContain('viewBox="0 0 ')
    expect(svg.endsWith('</svg>')).toBe(true)

    const matrix = generateQrMatrix(SHORT_URL)
    const dim = matrix.size * 4
    expect(svg).toContain(`viewBox="0 0 ${dim} ${dim}"`)
    expect(svg).toContain(`width="${dim}"`)
    expect(svg).toContain(`height="${dim}"`)
  })

  it('renders one dark rect per dark module', () => {
    const matrix = generateQrMatrix('qr')
    const svg = qrMatrixToSvg(matrix, { moduleSize: 2 })
    const darkCount = matrix.modules.flat().filter(Boolean).length
    const rectMatches = svg.match(/fill="#000000"/g) ?? []
    expect(rectMatches).toHaveLength(darkCount)
  })

  it('produces distinct SVGs for short vs long comparison URLs', () => {
    const shortSvg = generateQrSvg(SHORT_URL)
    const longSvg = generateQrSvg(LONG_URL)
    expect(shortSvg).not.toEqual(longSvg)
    expect(longSvg.length).toBeGreaterThan(shortSvg.length)
  })

  it('allows custom module colors while defaulting to high-contrast black/white', () => {
    const custom = generateQrSvg('x', {
      darkColor: '#111111',
      lightColor: '#fefefe',
      moduleSize: 3,
    })
    expect(custom).toContain('fill="#fefefe"')
    expect(custom).toContain('fill="#111111"')
  })
})
