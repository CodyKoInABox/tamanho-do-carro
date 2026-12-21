import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getCarById } from '../data/cars'
import {
  CATALOG_GARAGE_BOUNDS_STORAGE_KEY,
  CATALOG_GARAGE_PRESETS,
  DEFAULT_BR_BUILDING_BAY,
  GARAGE_FILTER_COMFORT_THRESHOLDS,
  defaultBrazilianParkingBounds,
  evaluateCarGarageFit,
  filterCarsByGarage,
  formatGarageFitBadge,
  readSavedGarageBounds,
  resolveGarageFilterCarDims,
  saveGarageBounds,
  type GarageFilterBounds,
} from './catalogGarageFilter'

const dolphinMini = getCarById('byd-dolphin-mini')!
const hilux = getCarById('toyota-hilux')!

beforeEach(() => {
  window.localStorage.clear()
})

afterEach(() => {
  window.localStorage.clear()
  vi.restoreAllMocks()
})

describe('defaultBrazilianParkingBounds / presets', () => {
  it('uses the Brazilian building-bay default 4800 × 2300 mm', () => {
    expect(defaultBrazilianParkingBounds()).toEqual({
      lengthMm: 4800,
      widthMm: 2300,
      minMarginMm: 0,
    })
    expect(DEFAULT_BR_BUILDING_BAY).toEqual({
      lengthMm: 4800,
      widthMm: 2300,
    })
  })

  it('exposes Compacta / Padrão / Ampla presets', () => {
    expect(CATALOG_GARAGE_PRESETS.map((p) => p.id)).toEqual([
      'compacta',
      'padrao',
      'ampla',
    ])
    expect(CATALOG_GARAGE_PRESETS[0]).toMatchObject({
      lengthMm: 4500,
      widthMm: 2200,
    })
    expect(CATALOG_GARAGE_PRESETS[1]).toMatchObject({
      lengthMm: 4800,
      widthMm: 2300,
    })
    expect(CATALOG_GARAGE_PRESETS[2]).toMatchObject({
      lengthMm: 5200,
      widthMm: 2500,
    })
  })
})

describe('readSavedGarageBounds / saveGarageBounds', () => {
  it('returns null when nothing is saved', () => {
    expect(readSavedGarageBounds()).toBeNull()
  })

  it('round-trips valid bounds through localStorage', () => {
    const bounds: GarageFilterBounds = {
      lengthMm: 5200,
      widthMm: 2500,
      heightMm: 2100,
      minMarginMm: 50,
    }
    expect(saveGarageBounds(bounds)).toBe(true)
    expect(readSavedGarageBounds()).toEqual(bounds)
    expect(
      JSON.parse(
        window.localStorage.getItem(CATALOG_GARAGE_BOUNDS_STORAGE_KEY)!,
      ),
    ).toEqual(bounds)
  })

  it('rejects invalid / incomplete payloads on save and load', () => {
    expect(
      saveGarageBounds({ lengthMm: 0, widthMm: 2300 } as GarageFilterBounds),
    ).toBe(false)
    expect(readSavedGarageBounds()).toBeNull()

    window.localStorage.setItem(
      CATALOG_GARAGE_BOUNDS_STORAGE_KEY,
      JSON.stringify({ lengthMm: 4800 }),
    )
    expect(readSavedGarageBounds()).toBeNull()

    window.localStorage.setItem(
      CATALOG_GARAGE_BOUNDS_STORAGE_KEY,
      JSON.stringify({ lengthMm: -1, widthMm: 2300 }),
    )
    expect(readSavedGarageBounds()).toBeNull()
  })

  it('survives corrupted JSON and non-object payloads', () => {
    window.localStorage.setItem(CATALOG_GARAGE_BOUNDS_STORAGE_KEY, '{not-json')
    expect(readSavedGarageBounds()).toBeNull()

    window.localStorage.setItem(
      CATALOG_GARAGE_BOUNDS_STORAGE_KEY,
      JSON.stringify([4800, 2300]),
    )
    expect(readSavedGarageBounds()).toBeNull()

    window.localStorage.setItem(
      CATALOG_GARAGE_BOUNDS_STORAGE_KEY,
      JSON.stringify('oops'),
    )
    expect(readSavedGarageBounds()).toBeNull()
  })

  it('does not throw when localStorage is unavailable (private mode)', () => {
    const getItem = vi
      .spyOn(Storage.prototype, 'getItem')
      .mockImplementation(() => {
        throw new Error('blocked')
      })
    const setItem = vi
      .spyOn(Storage.prototype, 'setItem')
      .mockImplementation(() => {
        throw new Error('blocked')
      })

    expect(readSavedGarageBounds()).toBeNull()
    expect(
      saveGarageBounds({
        lengthMm: 4800,
        widthMm: 2300,
      }),
    ).toBe(false)

    getItem.mockRestore()
    setItem.mockRestore()
  })
})

describe('resolveGarageFilterCarDims', () => {
  it('reads nested CarModel dimensions and flat dims', () => {
    expect(resolveGarageFilterCarDims(dolphinMini)).toEqual({
      lengthMm: dolphinMini.dimensions.lengthMm,
      widthMm: dolphinMini.dimensions.widthMm,
      heightMm: dolphinMini.dimensions.heightMm,
    })
    expect(
      resolveGarageFilterCarDims({
        lengthMm: 4000,
        widthMm: 1800,
        heightMm: 1500,
      }),
    ).toEqual({ lengthMm: 4000, widthMm: 1800, heightMm: 1500 })
  })
})

describe('evaluateCarGarageFit', () => {
  const bay: GarageFilterBounds = {
    lengthMm: 4800,
    widthMm: 2300,
  }

  it('marks comfortable when both margins meet thresholds', () => {
    const car = {
      lengthMm: bay.lengthMm - GARAGE_FILTER_COMFORT_THRESHOLDS.lengthMarginMm,
      widthMm: bay.widthMm - GARAGE_FILTER_COMFORT_THRESHOLDS.widthMarginMm,
    }
    const result = evaluateCarGarageFit(car, bay)
    expect(result.fits).toBe(true)
    expect(result.status).toBe('comfortable')
    expect(result.lengthMarginMm).toBe(
      GARAGE_FILTER_COMFORT_THRESHOLDS.lengthMarginMm,
    )
    expect(result.widthMarginMm).toBe(
      GARAGE_FILTER_COMFORT_THRESHOLDS.widthMarginMm,
    )
  })

  it('marks tight when the car fits but margins are below comfort', () => {
    const car = {
      lengthMm: bay.lengthMm - 100,
      widthMm: bay.widthMm - 100,
    }
    const result = evaluateCarGarageFit(car, bay)
    expect(result.fits).toBe(true)
    expect(result.status).toBe('tight')
    expect(result.lengthMarginMm).toBe(100)
    expect(result.widthMarginMm).toBe(100)
  })

  it('is tight when only one comfort threshold fails', () => {
    const lengthOk = evaluateCarGarageFit(
      {
        lengthMm: bay.lengthMm - 300,
        widthMm: bay.widthMm - 200,
      },
      bay,
    )
    expect(lengthOk.status).toBe('tight')

    const widthOk = evaluateCarGarageFit(
      {
        lengthMm: bay.lengthMm - 100,
        widthMm: bay.widthMm - 400,
      },
      bay,
    )
    expect(widthOk.status).toBe('tight')
  })

  it('marks no-fit when length or width overflows', () => {
    expect(
      evaluateCarGarageFit(
        { lengthMm: bay.lengthMm + 1, widthMm: 1800 },
        bay,
      ),
    ).toMatchObject({ fits: false, status: 'no-fit' })

    expect(
      evaluateCarGarageFit(
        { lengthMm: 4000, widthMm: bay.widthMm + 1 },
        bay,
      ),
    ).toMatchObject({ fits: false, status: 'no-fit' })
  })

  it('checks height only when bounds.heightMm is set', () => {
    const tall = { lengthMm: 4000, widthMm: 1800, heightMm: 1800 }

    expect(evaluateCarGarageFit(tall, bay).fits).toBe(true)

    expect(
      evaluateCarGarageFit(tall, { ...bay, heightMm: 1700 }),
    ).toMatchObject({
      fits: false,
      status: 'no-fit',
      heightMarginMm: -100,
    })

    expect(
      evaluateCarGarageFit(tall, { ...bay, heightMm: 1900 }),
    ).toMatchObject({
      fits: true,
      heightMarginMm: 100,
    })
  })

  it('honors minMarginMm as an extra required clearance', () => {
    const car = { lengthMm: bay.lengthMm - 40, widthMm: bay.widthMm - 40 }
    expect(evaluateCarGarageFit(car, bay).fits).toBe(true)
    expect(
      evaluateCarGarageFit(car, { ...bay, minMarginMm: 50 }),
    ).toMatchObject({ fits: false, status: 'no-fit' })
    expect(
      evaluateCarGarageFit(car, { ...bay, minMarginMm: 40 }),
    ).toMatchObject({ fits: true })
  })

  it('works with real catalog cars', () => {
    const mini = evaluateCarGarageFit(dolphinMini, bay)
    expect(mini.fits).toBe(true)
    expect(mini.lengthMarginMm).toBe(
      bay.lengthMm - dolphinMini.dimensions.lengthMm,
    )
    expect(mini.widthMarginMm).toBe(
      bay.widthMm - dolphinMini.dimensions.widthMm,
    )

    const truck = evaluateCarGarageFit(hilux, {
      lengthMm: 4500,
      widthMm: 2200,
    })
    expect(truck.fits).toBe(false)
    expect(truck.status).toBe('no-fit')
  })
})

describe('filterCarsByGarage', () => {
  const bounds: GarageFilterBounds = {
    lengthMm: 4800,
    widthMm: 2300,
  }

  const cars = [
    { id: 'comfy', lengthMm: 4500, widthMm: 1900 }, // +300 / +400 → comfortable
    { id: 'tight', lengthMm: 4700, widthMm: 2200 }, // +100 / +100 → tight
    { id: 'long', lengthMm: 5000, widthMm: 1800 }, // no-fit length
    { id: 'wide', lengthMm: 4000, widthMm: 2400 }, // no-fit width
  ]

  it('returns all cars for mode "all"', () => {
    expect(filterCarsByGarage(cars, bounds, 'all')).toEqual(cars)
  })

  it('keeps fits + comfortable for mode "fits"', () => {
    expect(filterCarsByGarage(cars, bounds, 'fits').map((c) => c.id)).toEqual([
      'comfy',
      'tight',
    ])
  })

  it('keeps only comfortable for mode "comfortable"', () => {
    expect(
      filterCarsByGarage(cars, bounds, 'comfortable').map((c) => c.id),
    ).toEqual(['comfy'])
  })

  it('filters a real catalog list', () => {
    const list = [dolphinMini, hilux]
    const fits = filterCarsByGarage(list, bounds, 'fits')
    expect(fits.map((c) => c.id)).toContain('byd-dolphin-mini')
    expect(fits.every((c) => evaluateCarGarageFit(c, bounds).fits)).toBe(true)
  })
})

describe('formatGarageFitBadge', () => {
  it('formats comfortable / tight / no-fit labels', () => {
    expect(
      formatGarageFitBadge({
        fits: true,
        status: 'comfortable',
        lengthMarginMm: 420,
        widthMarginMm: 500,
        heightMarginMm: null,
      }),
    ).toBe('Folga +42 cm')

    expect(
      formatGarageFitBadge({
        fits: true,
        status: 'tight',
        lengthMarginMm: 100,
        widthMarginMm: 80,
        heightMarginMm: null,
      }),
    ).toBe('Apertado')

    expect(
      formatGarageFitBadge({
        fits: false,
        status: 'no-fit',
        lengthMarginMm: -50,
        widthMarginMm: 100,
        heightMarginMm: null,
      }),
    ).toBe('Não cabe')
  })
})
