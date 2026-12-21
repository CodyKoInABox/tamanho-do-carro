import { describe, expect, it } from 'vitest'
import { getCarById } from '../data/cars'
import type { CarModel } from '../types/car'
import {
  DEFAULT_PARKING_LIFT_HEIGHT_MM,
  DEFAULT_PARKING_LIFT_LENGTH_MM,
  DEFAULT_PARKING_LIFT_MAX_WEIGHT_KG,
  DEFAULT_PARKING_LIFT_PRESET_ID,
  DEFAULT_PARKING_LIFT_WIDTH_MM,
  ESTIMATED_MIRROR_OVERHANG_MM,
  FOLDED_MIRROR_ALLOWANCE_MM,
  PARKING_LIFT_FOLGA_THRESHOLDS,
  PARKING_LIFT_HEIGHT_MAX_MM,
  PARKING_LIFT_HEIGHT_MIN_MM,
  PARKING_LIFT_LENGTH_MAX_MM,
  PARKING_LIFT_LENGTH_MIN_MM,
  PARKING_LIFT_PRESETS,
  PARKING_LIFT_PRESET_BY_ID,
  PARKING_LIFT_STATUS_LABELS,
  PARKING_LIFT_WEIGHT_MAX_KG,
  PARKING_LIFT_WEIGHT_MIN_KG,
  PARKING_LIFT_WIDTH_MAX_MM,
  PARKING_LIFT_WIDTH_MIN_MM,
  buildFailureMessages,
  buildMirrorWarning,
  carSpecFromModel,
  classifyParkingLiftFit,
  clampParkingLiftHeightMm,
  clampParkingLiftLengthMm,
  clampParkingLiftWeightKg,
  clampParkingLiftWidthMm,
  compareParkingLiftFit,
  evaluateParkingLiftFit,
  formatCmNumber,
  formatKgNumber,
  platformFromPreset,
  resolveParkingLiftWidths,
  type ParkingLiftCar,
  type ParkingLiftPlatform,
} from './parkingLiftFit'

const dolphinMini = getCarById('byd-dolphin-mini')!
const kwid = getCarById('renault-kwid')!
const hilux = getCarById('toyota-hilux')!
const shark = getCarById('byd-shark')!
const haval = getCarById('gwm-haval-h6')!

function asSpec(car: CarModel): ParkingLiftCar {
  return carSpecFromModel(car)
}

describe('PARKING_LIFT_PRESETS', () => {
  it('lists realistic Brazilian stacker / monta-autos presets', () => {
    expect(PARKING_LIFT_PRESETS).toHaveLength(4)
    expect(PARKING_LIFT_PRESETS.map((p) => p.id)).toEqual([
      'duplicador-compacto',
      'duplicador-padrao',
      'duplicador-reforcado',
      'elevador-monta-autos',
    ])

    expect(PARKING_LIFT_PRESET_BY_ID['duplicador-compacto']).toMatchObject({
      lengthMm: 4800,
      widthMm: 2000,
      heightMm: 1600,
      maxWeightKg: 2000,
      limitLabel: 'plataforma inferior',
    })
    expect(PARKING_LIFT_PRESET_BY_ID['duplicador-padrao']).toMatchObject({
      lengthMm: 5000,
      widthMm: 2100,
      heightMm: 1850,
      maxWeightKg: 2200,
      limitLabel: 'plataforma superior',
    })
    expect(PARKING_LIFT_PRESET_BY_ID['duplicador-reforcado']).toMatchObject({
      lengthMm: 5200,
      widthMm: 2200,
      heightMm: 1950,
      maxWeightKg: 2600,
    })
    expect(PARKING_LIFT_PRESET_BY_ID['elevador-monta-autos']).toMatchObject({
      lengthMm: 5300,
      widthMm: 2350,
      heightMm: 2100,
      maxWeightKg: 2500,
    })

    expect(DEFAULT_PARKING_LIFT_PRESET_ID).toBe('duplicador-padrao')
    expect(DEFAULT_PARKING_LIFT_LENGTH_MM).toBe(5000)
    expect(DEFAULT_PARKING_LIFT_WIDTH_MM).toBe(2100)
    expect(DEFAULT_PARKING_LIFT_HEIGHT_MM).toBe(1850)
    expect(DEFAULT_PARKING_LIFT_MAX_WEIGHT_KG).toBe(2200)
  })

  it('exposes pt-BR status labels required by the UX', () => {
    expect(PARKING_LIFT_STATUS_LABELS).toEqual({
      folga: 'Aprovado com folga',
      atencao: 'No limite — atenção',
      excede: 'Não cabe / Excede limite',
    })
  })
})

describe('platformFromPreset / clamps', () => {
  it('builds a platform from a preset id', () => {
    expect(platformFromPreset('duplicador-compacto')).toEqual({
      lengthMm: 4800,
      widthMm: 2000,
      heightMm: 1600,
      maxWeightKg: 2000,
      limitLabel: 'plataforma inferior',
    })
  })

  it('clamps custom length / width / height / weight to interactive ranges', () => {
    expect(clampParkingLiftLengthMm(1000)).toBe(PARKING_LIFT_LENGTH_MIN_MM)
    expect(clampParkingLiftLengthMm(9999)).toBe(PARKING_LIFT_LENGTH_MAX_MM)
    expect(clampParkingLiftLengthMm(5033)).toBe(5050)

    expect(clampParkingLiftWidthMm(100)).toBe(PARKING_LIFT_WIDTH_MIN_MM)
    expect(clampParkingLiftWidthMm(9999)).toBe(PARKING_LIFT_WIDTH_MAX_MM)
    expect(clampParkingLiftWidthMm(2124)).toBe(2100)

    expect(clampParkingLiftHeightMm(100)).toBe(PARKING_LIFT_HEIGHT_MIN_MM)
    expect(clampParkingLiftHeightMm(9999)).toBe(PARKING_LIFT_HEIGHT_MAX_MM)
    expect(clampParkingLiftHeightMm(1874)).toBe(1850)

    expect(clampParkingLiftWeightKg(100)).toBe(PARKING_LIFT_WEIGHT_MIN_KG)
    expect(clampParkingLiftWeightKg(9999)).toBe(PARKING_LIFT_WEIGHT_MAX_KG)
    expect(clampParkingLiftWeightKg(2249)).toBe(2250)

    expect(clampParkingLiftLengthMm(Number.NaN)).toBe(
      DEFAULT_PARKING_LIFT_LENGTH_MM,
    )
    expect(clampParkingLiftWeightKg(Number.NaN)).toBe(
      DEFAULT_PARKING_LIFT_MAX_WEIGHT_KG,
    )
  })
})

describe('resolveParkingLiftWidths', () => {
  it('uses body width + 60 mm when mirrors are folded', () => {
    const widths = resolveParkingLiftWidths(asSpec(dolphinMini))
    expect(widths.foldedWidthMm).toBe(
      dolphinMini.dimensions.widthMm + FOLDED_MIRROR_ALLOWANCE_MM,
    )
    expect(widths.bodyWidthMm).toBe(dolphinMini.dimensions.widthMm)
  })

  it('uses catalog widthWithMirrorsMm when mirrors are open', () => {
    const widths = resolveParkingLiftWidths(asSpec(dolphinMini))
    expect(widths.openWidthMm).toBe(dolphinMini.dimensions.widthWithMirrorsMm)
    expect(widths.mirrorWidthExact).toBe(true)
  })

  it('estimates open-mirror width when catalog span is missing', () => {
    const noMirrors: ParkingLiftCar = {
      ...asSpec(kwid),
      widthWithMirrorsMm: undefined,
    }
    const widths = resolveParkingLiftWidths(noMirrors)
    expect(widths.openWidthMm).toBe(
      kwid.dimensions.widthMm + ESTIMATED_MIRROR_OVERHANG_MM,
    )
    expect(widths.mirrorWidthExact).toBe(false)
  })
})

describe('format helpers', () => {
  it('formats cm and kg in pt-BR', () => {
    expect(formatCmNumber(80)).toBe('8')
    expect(formatCmNumber(-1450)).toBe('145')
    expect(formatKgNumber(145)).toBe('145')
    expect(formatKgNumber(2150)).toBe('2.150')
  })
})

describe('buildFailureMessages / buildMirrorWarning', () => {
  const inferior: ParkingLiftPlatform = platformFromPreset(
    'duplicador-compacto',
  )

  it('flags height overflow on the lower deck in pt-BR', () => {
    const messages = buildFailureMessages({
      platform: inferior,
      lengthClearanceMm: 100,
      widthClearanceMm: 50,
      heightClearanceMm: -80,
      weightClearanceKg: 200,
      weightUnknown: false,
    })
    expect(messages).toContain(
      'Altura 8 cm acima do limite da plataforma inferior',
    )
  })

  it('flags weight overflow with exact kilograms', () => {
    const messages = buildFailureMessages({
      platform: platformFromPreset('duplicador-padrao'),
      lengthClearanceMm: 200,
      widthClearanceMm: 100,
      heightClearanceMm: 100,
      weightClearanceKg: -145,
      weightUnknown: false,
    })
    expect(messages).toContain('Excede o peso máximo em 145 kg')
  })

  it('warns when open mirrors fail but folded would pass', () => {
    const warning = buildMirrorWarning({
      mirrorsFolded: false,
      widthClearanceOpenMm: -120,
      widthClearanceFoldedMm: 80,
    })
    expect(warning).toContain('retrovisores abertos')
    expect(warning).toContain('12 cm')
    expect(warning).toContain('rebatidos')
  })

  it('confirms folded mirrors are what cleared the width', () => {
    const warning = buildMirrorWarning({
      mirrorsFolded: true,
      widthClearanceOpenMm: -90,
      widthClearanceFoldedMm: 40,
    })
    expect(warning).toContain('Retrovisores rebatidos')
    expect(warning).toContain('9 cm')
  })
})

describe('classifyParkingLiftFit', () => {
  it('maps clearances to folga / atencao / excede', () => {
    expect(PARKING_LIFT_FOLGA_THRESHOLDS.lengthMm).toBe(200)
    expect(PARKING_LIFT_FOLGA_THRESHOLDS.widthPerSideMm).toBe(50)
    expect(PARKING_LIFT_FOLGA_THRESHOLDS.heightMm).toBe(80)
    expect(PARKING_LIFT_FOLGA_THRESHOLDS.weightKg).toBe(150)

    expect(
      classifyParkingLiftFit({
        fits: false,
        lengthClearanceMm: -10,
        widthClearancePerSideMm: 100,
        heightClearanceMm: 100,
        weightClearanceKg: 200,
        weightUnknown: false,
      }),
    ).toBe('excede')

    expect(
      classifyParkingLiftFit({
        fits: true,
        lengthClearanceMm: 500,
        widthClearancePerSideMm: 120,
        heightClearanceMm: 200,
        weightClearanceKg: 400,
        weightUnknown: false,
      }),
    ).toBe('folga')

    expect(
      classifyParkingLiftFit({
        fits: true,
        lengthClearanceMm: 50,
        widthClearancePerSideMm: 120,
        heightClearanceMm: 200,
        weightClearanceKg: 400,
        weightUnknown: false,
      }),
    ).toBe('atencao')

    expect(
      classifyParkingLiftFit({
        fits: true,
        lengthClearanceMm: 500,
        widthClearancePerSideMm: 120,
        heightClearanceMm: 200,
        weightClearanceKg: 400,
        weightUnknown: true,
      }),
    ).toBe('atencao')
  })
})

describe('evaluateParkingLiftFit', () => {
  it('approves a compact hatch on the standard upper deck with folga', () => {
    const result = evaluateParkingLiftFit(
      asSpec(kwid),
      platformFromPreset('duplicador-padrao'),
      { foldMirrors: true },
    )

    expect(result.fits).toBe(true)
    expect(result.status).toBe('folga')
    expect(result.statusLabel).toBe('Aprovado com folga')
    expect(result.lengthClearanceMm).toBeGreaterThan(
      PARKING_LIFT_FOLGA_THRESHOLDS.lengthMm,
    )
    expect(result.heightClearanceMm).toBeGreaterThan(
      PARKING_LIFT_FOLGA_THRESHOLDS.heightMm,
    )
    expect(result.weightClearanceKg).toBe(2200 - 850)
    expect(result.failedConstraints).toEqual([])
    expect(result.verdict).toContain('Aprovado com folga')
  })

  it('rejects tall cars on the compact lower deck by height', () => {
    const result = evaluateParkingLiftFit(
      asSpec(haval),
      platformFromPreset('duplicador-compacto'),
      { foldMirrors: true },
    )

    expect(result.fitsHeight).toBe(false)
    expect(result.status).toBe('excede')
    expect(result.failedConstraints).toContain('height')
    expect(result.failureMessages.some((m) => m.includes('Altura'))).toBe(true)
    expect(result.failureMessages[0]).toContain('plataforma inferior')
  })

  it('rejects a heavy EV pickup by curb weight on the reinforced stacker', () => {
    const result = evaluateParkingLiftFit(
      asSpec(shark),
      platformFromPreset('duplicador-reforcado'),
      { foldMirrors: true },
    )

    expect(shark.dimensions.curbWeightKg).toBe(2710)
    expect(result.fitsWeight).toBe(false)
    expect(result.weightClearanceKg).toBe(2600 - 2710)
    expect(result.failedConstraints).toContain('weight')
    expect(result.failureMessages).toContain(
      `Excede o peso máximo em ${formatKgNumber(110)} kg`,
    )
    expect(result.statusLabel).toBe('Não cabe / Excede limite')
  })

  it('rejects a long pickup by length on the standard upper deck', () => {
    const result = evaluateParkingLiftFit(
      asSpec(hilux),
      platformFromPreset('duplicador-padrao'),
      { foldMirrors: true },
    )

    expect(result.fitsLength).toBe(false)
    expect(result.lengthClearanceMm).toBe(5000 - hilux.dimensions.lengthMm)
    expect(result.failedConstraints).toContain('length')
    expect(result.status).toBe('excede')
  })

  it('gains width clearance when folding mirrors and surfaces a warning when open', () => {
    const open = evaluateParkingLiftFit(
      asSpec(dolphinMini),
      platformFromPreset('duplicador-compacto'),
      { foldMirrors: false },
    )
    const folded = evaluateParkingLiftFit(
      asSpec(dolphinMini),
      platformFromPreset('duplicador-compacto'),
      { foldMirrors: true },
    )

    expect(folded.widthClearanceMm).toBeGreaterThan(open.widthClearanceMm)
    expect(folded.widthClearanceMm - open.widthClearanceMm).toBe(
      open.openWidthMm - folded.foldedWidthMm,
    )

    // Dolphin Mini open mirrors (2015) exceed compact width (2000).
    expect(open.fitsWidth).toBe(false)
    expect(folded.fitsWidth).toBe(true)
    expect(open.mirrorWarning).toContain('retrovisores abertos')
    expect(folded.mirrorWarning).toContain('Retrovisores rebatidos')
  })

  it('honors custom platform length / width / height / weight overrides', () => {
    const custom: ParkingLiftPlatform = {
      lengthMm: 4500,
      widthMm: 1900,
      heightMm: 1500,
      maxWeightKg: 1800,
      limitLabel: 'plataforma',
    }
    const result = evaluateParkingLiftFit(asSpec(kwid), custom, {
      foldMirrors: true,
    })

    expect(result.platform.maxWeightKg).toBe(1800)
    expect(result.lengthClearanceMm).toBe(4500 - kwid.dimensions.lengthMm)
    expect(result.heightClearanceMm).toBe(1500 - kwid.dimensions.heightMm)
    expect(result.weightClearanceKg).toBe(1800 - 850)
  })

  it('marks unknown curb weight as atenção without failing the fit', () => {
    const noWeight: ParkingLiftCar = {
      ...asSpec(kwid),
      curbWeightKg: undefined,
    }
    const result = evaluateParkingLiftFit(
      noWeight,
      platformFromPreset('duplicador-padrao'),
      { foldMirrors: true },
    )

    expect(result.weightUnknown).toBe(true)
    expect(result.fitsWeight).toBe(true)
    expect(result.fits).toBe(true)
    expect(result.status).toBe('atencao')
    expect(result.failedConstraints).toContain('weight-unknown')
    expect(result.failureMessages[0]).toContain('não informado')
  })

  it('maps carSpecFromModel including curbWeightKg', () => {
    const spec = carSpecFromModel(shark)
    expect(spec).toMatchObject({
      id: shark.id,
      lengthMm: shark.dimensions.lengthMm,
      heightMm: shark.dimensions.heightMm,
      curbWeightKg: 2710,
    })
  })
})

describe('compareParkingLiftFit', () => {
  it('returns per-car results plus clearance deltas (A − B)', () => {
    const comparison = compareParkingLiftFit(
      asSpec(kwid),
      asSpec(hilux),
      platformFromPreset('elevador-monta-autos'),
      { foldMirrors: true },
    )

    expect(comparison.carA.fits).toBe(true)
    expect(comparison.carB.fitsLength).toBe(false)
    expect(comparison.deltaLengthMm).toBe(
      comparison.carA.lengthClearanceMm - comparison.carB.lengthClearanceMm,
    )
    expect(comparison.deltaWidthPerSideMm).toBe(
      comparison.carA.widthClearancePerSideMm -
        comparison.carB.widthClearancePerSideMm,
    )
    expect(comparison.deltaHeightMm).toBe(
      comparison.carA.heightClearanceMm - comparison.carB.heightClearanceMm,
    )
    expect(comparison.deltaWeightKg).toBe(
      (comparison.carA.weightClearanceKg ?? 0) -
        (comparison.carB.weightClearanceKg ?? 0),
    )
    expect(comparison.deltaLengthMm).toBeGreaterThan(0)
    expect(comparison.deltaWeightKg).toBeGreaterThan(0)
  })

  it('returns null weight delta when either curb weight is unknown', () => {
    const noWeight: ParkingLiftCar = {
      ...asSpec(kwid),
      curbWeightKg: undefined,
    }
    const comparison = compareParkingLiftFit(
      noWeight,
      asSpec(dolphinMini),
      platformFromPreset('duplicador-padrao'),
    )
    expect(comparison.deltaWeightKg).toBeNull()
  })

  it('shows a light hatch beating a heavy SUV/EV on weight margin', () => {
    const comparison = compareParkingLiftFit(
      asSpec(kwid),
      asSpec(shark),
      platformFromPreset('duplicador-reforcado'),
      { foldMirrors: true },
    )
    expect(comparison.carA.fitsWeight).toBe(true)
    expect(comparison.carB.fitsWeight).toBe(false)
    expect(comparison.deltaWeightKg).toBeGreaterThan(0)
  })
})
