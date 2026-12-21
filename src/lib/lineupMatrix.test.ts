import { describe, expect, it, vi } from 'vitest'
import { getCarById } from '../data/cars'
import {
  buildLineupMatrix,
  carDisplayName,
  downloadLineupCsv,
  escapeCsvField,
  formatLineupCsv,
  formatLineupWhatsAppText,
  formatMatrixCell,
  formatMatrixDelta,
  lineupFootprintM2,
  uniqueExtremeIndex,
  valueDelta,
  type CarSpec,
} from './lineupMatrix'

const dolphinMini = getCarById('byd-dolphin-mini')!
const kwid = getCarById('renault-kwid')!
const hilux = getCarById('toyota-hilux')!
const haval = getCarById('gwm-haval-h6')!

describe('lineupFootprintM2', () => {
  it('computes lengthMm × widthMm / 1_000_000', () => {
    expect(lineupFootprintM2(dolphinMini)).toBeCloseTo(
      (4075 * 1775) / 1_000_000,
      10,
    )
  })
})

describe('uniqueExtremeIndex / valueDelta', () => {
  it('returns the unique max and min indexes', () => {
    expect(uniqueExtremeIndex([10, 40, 20], 'max')).toBe(1)
    expect(uniqueExtremeIndex([10, 40, 20], 'min')).toBe(0)
  })

  it('returns null on ties so ties are not unique winners', () => {
    expect(uniqueExtremeIndex([40, 40, 10], 'max')).toBeNull()
    expect(uniqueExtremeIndex([10, 5, 5], 'min')).toBeNull()
    expect(uniqueExtremeIndex([undefined, undefined], 'max')).toBeNull()
  })

  it('ignores undefined when finding extremes', () => {
    expect(uniqueExtremeIndex([undefined, 30, 10], 'max')).toBe(1)
    expect(uniqueExtremeIndex([undefined, 30, 10], 'min')).toBe(2)
  })

  it('computes delta only when at least two values are defined', () => {
    expect(valueDelta([10, 40, 20])).toBe(30)
    expect(valueDelta([undefined, 40])).toBeNull()
    expect(valueDelta([undefined, undefined])).toBeNull()
  })
})

describe('buildLineupMatrix', () => {
  it('builds structured rows for 2–4 cars with max/min/delta', () => {
    const cars: CarSpec[] = [dolphinMini, kwid, hilux]
    const matrix = buildLineupMatrix(cars)

    const length = matrix.find((row) => row.id === 'length')!
    expect(length.label).toBe('Comprimento')
    expect(length.values).toEqual([4075, 3731, 5325])
    expect(length.maxIndex).toBe(2)
    expect(length.minIndex).toBe(1)
    expect(length.delta).toBe(5325 - 3731)

    const width = matrix.find((row) => row.id === 'width')!
    expect(width.label).toBe('Largura sem espelhos')

    const mirrors = matrix.find((row) => row.id === 'width-mirrors')!
    expect(mirrors.label).toBe('Largura com espelhos')
    expect(mirrors.values[0]).toBe(2015)

    const trunk = matrix.find((row) => row.id === 'trunk')!
    expect(trunk.label).toBe('Porta-malas / Caçamba')
    // Hilux has no trunkLiters in the catalog.
    expect(trunk.values[2]).toBeUndefined()
    expect(trunk.maxIndex).toBe(0) // 330 > 290
    expect(trunk.minIndex).toBe(1)

    const weight = matrix.find((row) => row.id === 'weight')!
    expect(weight.label).toBe('Peso em ordem de marcha')
    expect(weight.values[0]).toBe(1400)

    const footprint = matrix.find((row) => row.id === 'footprint')!
    expect(footprint.label).toBe('Área no chão / footprint')
    expect(footprint.values[0]).toBeCloseTo(lineupFootprintM2(dolphinMini), 10)
  })

  it('leaves maxIndex/minIndex null when every car shares the same value', () => {
    const twinA: CarSpec = {
      ...dolphinMini,
      id: 'twin-a',
      dimensions: { ...dolphinMini.dimensions, heightMm: 1600 },
    }
    const twinB: CarSpec = {
      ...kwid,
      id: 'twin-b',
      dimensions: { ...kwid.dimensions, heightMm: 1600 },
    }
    const height = buildLineupMatrix([twinA, twinB]).find(
      (row) => row.id === 'height',
    )!
    expect(height.maxIndex).toBeNull()
    expect(height.minIndex).toBeNull()
    expect(height.delta).toBe(0)
  })

  it('includes all nine expected row ids', () => {
    const ids = buildLineupMatrix([dolphinMini, haval]).map((row) => row.id)
    expect(ids).toEqual([
      'length',
      'width',
      'width-mirrors',
      'height',
      'wheelbase',
      'ground-clearance',
      'trunk',
      'weight',
      'footprint',
    ])
  })
})

describe('formatMatrixCell / formatMatrixDelta', () => {
  it('formats linear, liters, kg, and area cells', () => {
    expect(formatMatrixCell(4075, 'linear', 'mm')).toBe('4075 mm')
    expect(formatMatrixCell(4075, 'linear', 'm')).toBe('4,075 m')
    expect(formatMatrixCell(330, 'liters')).toBe('330 L')
    expect(formatMatrixCell(1400, 'kg')).toBe('1.400 kg')
    expect(formatMatrixCell(undefined, 'linear')).toBe('—')
    expect(formatMatrixCell(7.233125, 'area')).toMatch(/m²/)
  })

  it('formats delta with the matching unit', () => {
    expect(formatMatrixDelta(344, 'linear', 'mm')).toBe('344 mm')
    expect(formatMatrixDelta(null, 'linear')).toBe('—')
    expect(formatMatrixDelta(40, 'liters')).toBe('40 L')
  })
})

describe('formatLineupWhatsAppText', () => {
  it('builds a Portuguese WhatsApp summary with names, dims, and site link', () => {
    const text = formatLineupWhatsAppText([dolphinMini, kwid])
    expect(text).toContain('*Linha — Tamanho do Carro*')
    expect(text).toContain(`1. ${carDisplayName(dolphinMini)}`)
    expect(text).toContain(`2. ${carDisplayName(kwid)}`)
    expect(text).toContain('*Comprimento*')
    expect(text).toContain('4075 mm')
    expect(text).toContain('3731 mm')
    expect(text).toContain('Δ ')
    expect(text).toContain(
      'https://codykoinabox.github.io/tamanho-do-carro/',
    )
  })
})

describe('formatLineupCsv / escapeCsvField', () => {
  it('escapes quotes, commas, and newlines', () => {
    expect(escapeCsvField('ok')).toBe('ok')
    expect(escapeCsvField('a,b')).toBe('"a,b"')
    expect(escapeCsvField('say "hi"')).toBe('"say ""hi"""')
  })

  it('emits a BOM + Portuguese headers + car columns + delta', () => {
    const csv = formatLineupCsv([dolphinMini, kwid], 'mm')
    expect(csv.startsWith('\uFEFF')).toBe(true)
    expect(csv).toContain('Medida')
    expect(csv).toContain(carDisplayName(dolphinMini))
    expect(csv).toContain(carDisplayName(kwid))
    expect(csv).toContain('Diferença (Δ)')
    expect(csv).toContain('Comprimento (mm)')
    expect(csv).toContain('Largura sem espelhos (mm)')
    expect(csv).toContain('Área no chão / footprint (m²)')
    expect(csv).toContain('4075 mm')
    expect(csv).toContain('3731 mm')
  })
})

describe('downloadLineupCsv', () => {
  it('creates a Blob download named linha-tamanho-do-carro.csv', () => {
    const createObjectURL = vi.fn().mockReturnValue('blob:csv')
    const revokeObjectURL = vi.fn()
    vi.stubGlobal('URL', {
      createObjectURL,
      revokeObjectURL,
    })

    const anchors: HTMLAnchorElement[] = []
    const realCreateElement = document.createElement.bind(document)
    const createElement = vi
      .spyOn(document, 'createElement')
      .mockImplementation(((tagName: string, options?: ElementCreationOptions) => {
        const el = realCreateElement(tagName, options)
        if (tagName === 'a') {
          vi.spyOn(el, 'click').mockImplementation(() => undefined)
          anchors.push(el as HTMLAnchorElement)
        }
        return el
      }) as typeof document.createElement)

    downloadLineupCsv([dolphinMini, kwid])

    expect(createObjectURL).toHaveBeenCalled()
    const blob = createObjectURL.mock.calls[0]![0] as Blob
    expect(blob.type).toContain('text/csv')
    expect(anchors).toHaveLength(1)
    expect(anchors[0]!.download).toBe('linha-tamanho-do-carro.csv')
    expect(anchors[0]!.click).toHaveBeenCalled()

    createElement.mockRestore()
    vi.unstubAllGlobals()
  })
})
