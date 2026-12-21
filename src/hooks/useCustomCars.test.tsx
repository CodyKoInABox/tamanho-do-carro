import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { cars } from '../data/cars'
import {
  CUSTOM_CARS_STORAGE_KEY,
  createCustomCar,
  isCustomCarId,
  loadCustomCars,
  type CustomCarInput,
} from '../lib/customCars'
import { useCustomCars } from './useCustomCars'

const input: CustomCarInput = {
  brand: 'Hook',
  model: 'Test',
  bodyType: 'sedan',
  powertrain: 'gasolina',
  lengthMm: 4600,
  widthMm: 1800,
  heightMm: 1450,
}

beforeEach(() => {
  window.localStorage.clear()
})

afterEach(() => {
  window.localStorage.clear()
})

describe('useCustomCars', () => {
  it('exposes allCars = custom + catalog and CRUD helpers', () => {
    const { result } = renderHook(() => useCustomCars())

    expect(result.current.customCars).toEqual([])
    expect(result.current.allCars.length).toBe(cars.length)

    let createdId = ''
    act(() => {
      const car = result.current.addCustomCar(input)
      createdId = car.id
    })

    expect(isCustomCarId(createdId)).toBe(true)
    expect(result.current.customCars).toHaveLength(1)
    expect(result.current.allCars[0]?.id).toBe(createdId)
    expect(result.current.allCars.length).toBe(cars.length + 1)
    expect(result.current.getById(createdId)?.model).toBe('Test')
    expect(loadCustomCars()).toHaveLength(1)

    act(() => {
      result.current.updateCustomCar({
        ...input,
        id: createdId,
        model: 'Test 2',
      })
    })
    expect(result.current.getById(createdId)?.model).toBe('Test 2')

    act(() => {
      result.current.deleteCustomCar(createdId)
    })
    expect(result.current.customCars).toEqual([])
    expect(window.localStorage.getItem(CUSTOM_CARS_STORAGE_KEY)).toBe('[]')
  })

  it('upserts a ready CarModel without rebuilding a new id', () => {
    const { result } = renderHook(() => useCustomCars())
    const ready = createCustomCar({
      ...input,
      id: 'custom-ready-upsert-cccc33',
      model: 'Upsert',
    })

    act(() => {
      result.current.upsertCar(ready)
    })
    expect(result.current.customCars[0]?.id).toBe(ready.id)

    act(() => {
      result.current.upsertCar({ ...ready, model: 'Upsert 2' })
    })
    expect(result.current.customCars).toHaveLength(1)
    expect(result.current.customCars[0]?.model).toBe('Upsert 2')
  })
})
