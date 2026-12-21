import { describe, expect, it, vi } from 'vitest'
import { getCarById } from '../data/cars'
import { computeFootprintM2 } from './specsSummary'
import {
  downloadSpecsCsv,
  escapeCsvField,
  formatSpecsCsv,
  formatSpecsExportDelta,
  formatSpecsExportPercent,
  formatSpecsExportValue,
  formatSpecsMarkdownTable,
  isMeaningfulDifference,
  MEANINGFUL_DIFF_THRESHOLDS,
  type SpecsExportRow,
} from './specsExport'

const dolphinMini = getCarById('byd-dolphin-mini')!
const kwid = getCarById('renault-kwid')!

function sampleRows(): SpecsExportRow[] {
  return [
    {
      id: 'length',
      label: 'Comprimento',
      kind: 'linear',
      a: dolphinMini.dimensions.lengthMm,
      b: kwid.dimensions.lengthMm,
    },
    {
      id: 'trunk',
      label: 'Porta-malas (L)',
      kind: 'liters',
      a: dolphinMini.dimensions.trunkLiters,
      b: kwid.dimensions.trunkLiters,
    },
    {
      id: 'weight',
      label: 'Peso (kg)',
      kind: 'kg',
      a: dolphinMini.dimensions.curbWeightKg,
      b: kwid.dimensions.curbWeightKg,
    },
    {
      id: 'footprint',
      label: 'Área na vaga (m²)',
      kind: 'area',
      a: computeFootprintM2(dolphinMini),
      b: computeFootprintM2(kwid),
    },
  ]
}

describe('isMeaningfulDifference', () => {
  it('rejects missing or identical values', () => {
    expect(isMeaningfulDifference(undefined, 100, 'linear')).toBe(false)
    expect(isMeaningfulDifference(100, undefined, 'kg')).toBe(false)
    expect(isMeaningfulDifference(100, 100, 'liters')).toBe(false)
  })

  it('flags linear rows at ≥ 2 cm even when percent is tiny', () => {
    // 2000 mm vs 2020 mm → 20 mm = 2 cm, but only 1%
    expect(isMeaningfulDifference(2020, 2000, 'linear')).toBe(true)
    expect(isMeaningfulDifference(2019, 2000, 'linear')).toBe(false)
  })

  it('flags linear rows at ≥ 3% even below the 2 cm floor', () => {
    // 500 vs 515 mm → 15 mm (< 20) but 3%
    expect(isMeaningfulDifference(515, 500, 'linear')).toBe(true)
    expect(isMeaningfulDifference(514, 500, 'linear')).toBe(false)
  })

  it('flags liters at ≥ 20 L or ≥ 3%', () => {
    // 700 vs 720 → 20 L (~2,9%) clears the absolute floor only
    expect(isMeaningfulDifference(720, 700, 'liters')).toBe(true)
    expect(isMeaningfulDifference(719, 700, 'liters')).toBe(false)
    // 100 vs 103 → 3 L but exactly 3%
    expect(isMeaningfulDifference(103, 100, 'liters')).toBe(true)
  })

  it('flags kg at ≥ 30 kg or ≥ 3%', () => {
    // 1100 vs 1130 → 30 kg (~2,7%) clears the absolute floor only
    expect(isMeaningfulDifference(1130, 1100, 'kg')).toBe(true)
    expect(isMeaningfulDifference(1129, 1100, 'kg')).toBe(false)
    expect(isMeaningfulDifference(103, 100, 'kg')).toBe(true)
  })

  it('flags area by percent only (≥ 3%)', () => {
    // 7.21/7 floats just under 3%; 7.22 clears the percent floor.
    expect(isMeaningfulDifference(7.22, 7, 'area')).toBe(true)
    expect(isMeaningfulDifference(7.14, 7, 'area')).toBe(false)
  })

  it('exposes the documented thresholds', () => {
    expect(MEANINGFUL_DIFF_THRESHOLDS.percent).toBe(3)
    expect(MEANINGFUL_DIFF_THRESHOLDS.linearMm).toBe(20)
    expect(MEANINGFUL_DIFF_THRESHOLDS.liters).toBe(20)
    expect(MEANINGFUL_DIFF_THRESHOLDS.kg).toBe(30)
  })
})

describe('formatSpecsExportValue / Delta / Percent', () => {
  it('formats linear cells and deltas in the active unit', () => {
    expect(formatSpecsExportValue(4075, 'linear', 'cm')).toBe('407,5 cm')
    expect(formatSpecsExportDelta(4075, 3731, 'linear', 'cm')).toBe('+34,4 cm')
    expect(formatSpecsExportPercent(4075, 3731)).toBe('+9,2%')
  })

  it('formats liters, kg, and area', () => {
    expect(formatSpecsExportValue(330, 'liters', 'cm')).toBe('330 L')
    expect(formatSpecsExportDelta(330, 290, 'liters', 'cm')).toBe('+40 L')
    expect(formatSpecsExportValue(1400, 'kg', 'cm')).toBe('1.400 kg')
    expect(formatSpecsExportDelta(1400, 1000, 'kg', 'cm')).toBe('+400 kg')
    expect(formatSpecsExportValue(7.233125, 'area', 'cm')).toBe('7,23 m²')
    expect(formatSpecsExportDelta(7.5, 7, 'area', 'cm')).toBe('+0,50 m²')
  })

  it('returns em dash when either side is missing', () => {
    expect(formatSpecsExportValue(undefined, 'liters', 'cm')).toBe('—')
    expect(formatSpecsExportDelta(undefined, 10, 'kg', 'cm')).toBe('—')
    expect(formatSpecsExportPercent(10, undefined)).toBe('—')
  })
})

describe('formatSpecsMarkdownTable', () => {
  it('builds a GFM table with Medida / Carro A / Carro B / Diferença / %', () => {
    const md = formatSpecsMarkdownTable(
      'BYD Dolphin Mini',
      'Renault Kwid',
      sampleRows(),
      'cm',
    )

    expect(md).toContain(
      '| Medida | Carro A · BYD Dolphin Mini | Carro B · Renault Kwid | Diferença | % |',
    )
    expect(md).toContain('| --- | --- | --- | --- | --- |')
    expect(md).toContain('| Comprimento | 407,5 cm | 373,1 cm | +34,4 cm | +9,2% |')
    expect(md).toContain('Porta-malas (L)')
    expect(md.endsWith('\n')).toBe(true)
  })

  it('escapes pipe characters inside cells', () => {
    const md = formatSpecsMarkdownTable('A', 'B', [
      {
        id: 'x',
        label: 'Foo|Bar',
        kind: 'kg',
        a: 1,
        b: 2,
      },
    ])
    expect(md).toContain('Foo\\|Bar')
  })
})

describe('formatSpecsCsv / escapeCsvField', () => {
  it('escapes quotes, commas, and newlines (RFC 4180)', () => {
    expect(escapeCsvField('ok')).toBe('ok')
    expect(escapeCsvField('a,b')).toBe('"a,b"')
    expect(escapeCsvField('say "hi"')).toBe('"say ""hi"""')
    expect(escapeCsvField('line\nbreak')).toBe('"line\nbreak"')
  })

  it('emits UTF-8 BOM + CRLF + Portuguese comparison columns', () => {
    const csv = formatSpecsCsv(
      'BYD Dolphin Mini',
      'Renault Kwid',
      sampleRows(),
      'cm',
    )

    expect(csv.startsWith('\uFEFF')).toBe(true)
    expect(csv).toContain(
      'Medida,Carro A · BYD Dolphin Mini,Carro B · Renault Kwid,Diferença,%',
    )
    // pt-BR decimals contain commas, so RFC 4180 quotes those fields.
    expect(csv).toContain(
      'Comprimento,"407,5 cm","373,1 cm","+34,4 cm","+9,2%"',
    )
    expect(csv).toContain('\r\n')
  })
})

describe('downloadSpecsCsv', () => {
  it('creates a Blob download named comparacao-especificacoes.csv', () => {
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

    downloadSpecsCsv('BYD Dolphin Mini', 'Renault Kwid', sampleRows())

    expect(createObjectURL).toHaveBeenCalled()
    const blob = createObjectURL.mock.calls[0]![0] as Blob
    expect(blob.type).toContain('text/csv')
    expect(anchors).toHaveLength(1)
    expect(anchors[0]!.download).toBe('comparacao-especificacoes.csv')
    expect(anchors[0]!.click).toHaveBeenCalled()

    createElement.mockRestore()
    vi.unstubAllGlobals()
  })
})
