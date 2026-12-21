import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { cars, getCarById } from '../data/cars'
import type { CustomCarInput } from './customCars'
import {
  CUSTOM_CARS_STORAGE_KEY,
  addCustomCar,
  buildCustomCarId,
  clearCustomCars,
  createCustomCar,
  defaultWheelbaseMm,
  deleteCustomCar,
  getCustomCarById,
  isCustomCarId,
  loadCustomCars,
  mergeCatalog,
  resolveCarById,
  slugifyCarName,
  updateCustomCar,
  validateCustomCarInput,
  writeCustomCars,
} from './customCars'

const baseInput: CustomCarInput = {
  brand: 'Fictícia',
  model: 'Urbano X',
  year: 2022,
  bodyType: 'hatch',
  powertrain: 'flex',
  lengthMm: 3900,
  widthMm: 1700,
  heightMm: 1500,
}

beforeEach(() => {
  window.localStorage.clear()
})

afterEach(() => {
  window.localStorage.clear()
})

describe('isCustomCarId / slugify / ids', () => {
  it('detects custom- prefix', () => {
    expect(isCustomCarId('custom-ficticia-urbano-x-ab12cd')).toBe(true)
    expect(isCustomCarId('byd-dolphin-mini')).toBe(false)
  })

  it('slugifies accented names', () => {
    expect(slugifyCarName('Fictícia Urbano')).toBe('ficticia-urbano')
    expect(slugifyCarName('  ')).toBe('carro')
  })

  it('builds custom-<slug>-<shortid> ids', () => {
    const id = buildCustomCarId('BYD', 'Seal')
    expect(id).toMatch(/^custom-byd-seal-[a-z0-9]{4,}$/)
    expect(isCustomCarId(id)).toBe(true)
  })
})

describe('validateCustomCarInput', () => {
  it('accepts a complete valid input', () => {
    expect(validateCustomCarInput(baseInput).ok).toBe(true)
  })

  it('requires brand, model, and core dimensions', () => {
    const result = validateCustomCarInput({
      ...baseInput,
      brand: '  ',
      model: '',
      lengthMm: Number.NaN,
    })
    expect(result.ok).toBe(false)
    const fields = result.issues.map((issue) => issue.field)
    expect(fields).toEqual(
      expect.arrayContaining(['brand', 'model', 'lengthMm']),
    )
  })

  it('enforces dimension bounds', () => {
    const tooLong = validateCustomCarInput({
      ...baseInput,
      lengthMm: 8000,
    })
    expect(tooLong.ok).toBe(false)
    expect(tooLong.issues.some((i) => i.field === 'lengthMm')).toBe(true)

    const tooNarrow = validateCustomCarInput({
      ...baseInput,
      widthMm: 800,
    })
    expect(tooNarrow.ok).toBe(false)
    expect(tooNarrow.issues.some((i) => i.field === 'widthMm')).toBe(true)

    const tooShort = validateCustomCarInput({
      ...baseInput,
      heightMm: 500,
    })
    expect(tooShort.ok).toBe(false)
    expect(tooShort.issues.some((i) => i.field === 'heightMm')).toBe(true)
  })

  it('rejects wheelbase ≥ length and mirrors narrower than width', () => {
    const wheelbase = validateCustomCarInput({
      ...baseInput,
      wheelbaseMm: 4000,
    })
    expect(wheelbase.ok).toBe(false)
    expect(wheelbase.issues.some((i) => i.field === 'wheelbaseMm')).toBe(true)

    const mirrors = validateCustomCarInput({
      ...baseInput,
      widthWithMirrorsMm: 1600,
    })
    expect(mirrors.ok).toBe(false)
    expect(mirrors.issues.some((i) => i.field === 'widthWithMirrorsMm')).toBe(
      true,
    )
  })
})

describe('createCustomCar', () => {
  it('produces a valid CarModel with custom id and defaults', () => {
    const car = createCustomCar({
      brand: '  Marca  ',
      model: ' Modelo Y ',
      bodyType: 'suv',
      powertrain: 'eletrico',
      lengthMm: 4500,
      widthMm: 1850,
      heightMm: 1650,
    })

    expect(isCustomCarId(car.id)).toBe(true)
    expect(car.brand).toBe('Marca')
    expect(car.model).toBe('Modelo Y')
    expect(car.generation).toBe('Personalizado')
    expect(car.yearEnd).toBeNull()
    expect(car.popularInBrazil).toBe(false)
    expect(car.missingOnCarsized).toBe(true)
    expect(car.dimensions.wheelbaseMm).toBe(defaultWheelbaseMm(4500))
    expect(car.dimensions.wheelbaseMm).toBe(Math.round(4500 * 0.6))
    expect(car.visual.hoodRatio).toBeGreaterThan(0)
    expect(car.visual.defaultColor).toMatch(/^#/)
  })

  it('preserves id on edit and optional measures', () => {
    const id = 'custom-edit-me-abc123'
    const car = createCustomCar({
      ...baseInput,
      id,
      wheelbaseMm: 2500,
      widthWithMirrorsMm: 1950,
      groundClearanceMm: 160,
      trunkLiters: 320,
      powertrain: 'hibrido-plug-in',
    })

    expect(car.id).toBe(id)
    expect(car.dimensions.wheelbaseMm).toBe(2500)
    expect(car.dimensions.widthWithMirrorsMm).toBe(1950)
    expect(car.dimensions.groundClearanceMm).toBe(160)
    expect(car.dimensions.trunkLiters).toBe(320)
    expect(car.powertrain).toBe('hibrido-plug-in')
    expect(car.generation).toBe('2022')
    expect(car.yearStart).toBe(2022)
    expect(car.yearEnd).toBe(2022)
  })

  it('throws when validation fails', () => {
    expect(() =>
      createCustomCar({ ...baseInput, lengthMm: 100 }),
    ).toThrow(/comprimento/i)
  })
})

describe('localStorage CRUD', () => {
  it('starts empty and persists add / update / delete', () => {
    expect(loadCustomCars()).toEqual([])

    const created = createCustomCar(baseInput)
    expect(addCustomCar(created)).toEqual([created])
    expect(loadCustomCars()).toEqual([created])
    expect(getCustomCarById(created.id)).toEqual(created)

    const updated = createCustomCar({
      ...baseInput,
      id: created.id,
      model: 'Urbano Z',
      lengthMm: 4000,
    })
    expect(updateCustomCar(updated)[0]?.model).toBe('Urbano Z')
    expect(getCustomCarById(created.id)?.dimensions.lengthMm).toBe(4000)

    expect(deleteCustomCar(created.id)).toEqual([])
    expect(getCustomCarById(created.id)).toBeUndefined()
  })

  it('add replaces same id and keeps newest-first order', () => {
    const a = createCustomCar({ ...baseInput, brand: 'A', model: 'One' })
    const b = createCustomCar({ ...baseInput, brand: 'B', model: 'Two' })
    addCustomCar(a)
    addCustomCar(b)
    expect(loadCustomCars().map((c) => c.id)).toEqual([b.id, a.id])

    const a2 = createCustomCar({
      ...baseInput,
      id: a.id,
      brand: 'A',
      model: 'One Plus',
    })
    addCustomCar(a2)
    expect(loadCustomCars().map((c) => c.id)).toEqual([a.id, b.id])
    expect(loadCustomCars()[0]?.model).toBe('One Plus')
  })

  it('tolerates corrupt JSON and invalid entries', () => {
    window.localStorage.setItem(CUSTOM_CARS_STORAGE_KEY, '{not-json')
    expect(loadCustomCars()).toEqual([])

    window.localStorage.setItem(
      CUSTOM_CARS_STORAGE_KEY,
      JSON.stringify([
        { id: 'not-custom', brand: 'X', model: 'Y' },
        { id: 'custom-ok-zzzz', brand: '', model: 'Y' },
        createCustomCar(baseInput),
      ]),
    )
    const loaded = loadCustomCars()
    expect(loaded).toHaveLength(1)
    expect(isCustomCarId(loaded[0]!.id)).toBe(true)
  })

  it('clearCustomCars removes the storage key', () => {
    addCustomCar(createCustomCar(baseInput))
    clearCustomCars()
    expect(window.localStorage.getItem(CUSTOM_CARS_STORAGE_KEY)).toBeNull()
    expect(loadCustomCars()).toEqual([])
  })

  it('writeCustomCars dedupes and drops invalid rows', () => {
    const valid = createCustomCar(baseInput)
    const cleaned = writeCustomCars([
      valid,
      valid,
      { ...(valid as CarModelLike), id: 'catalog-id' } as never,
    ])
    expect(cleaned).toHaveLength(1)
    expect(cleaned[0]?.id).toBe(valid.id)
  })
})

describe('resolveCarById / mergeCatalog', () => {
  it('resolves custom cars from the provided list and falls back to catalog', () => {
    const custom = createCustomCar(baseInput)
    expect(resolveCarById(custom.id, [custom])).toEqual(custom)
    expect(resolveCarById('byd-dolphin-mini', [custom])?.id).toBe(
      'byd-dolphin-mini',
    )
    expect(resolveCarById('missing', [custom])).toBeUndefined()
  })

  it('resolves custom cars from storage when no list is passed', () => {
    const custom = createCustomCar(baseInput)
    addCustomCar(custom)
    expect(resolveCarById(custom.id)?.id).toBe(custom.id)
    expect(getCarById(custom.id)).toBeUndefined()
  })

  it('merges custom cars ahead of the built-in catalog', () => {
    const custom = createCustomCar(baseInput)
    const merged = mergeCatalog([custom], cars.slice(0, 2))
    expect(merged[0]?.id).toBe(custom.id)
    expect(merged).toHaveLength(3)
  })
})

/** Narrow helper for the invalid write test. */
type CarModelLike = ReturnType<typeof createCustomCar>
