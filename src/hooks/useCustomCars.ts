import { useCallback, useMemo, useState } from 'react'
import { cars } from '../data/cars'
import {
  addCustomCar as persistAdd,
  createCustomCar,
  deleteCustomCar as persistDelete,
  loadCustomCars,
  mergeCatalog,
  resolveCarById,
  updateCustomCar as persistUpdate,
  type CustomCarInput,
} from '../lib/customCars'
import type { CarModel } from '../types/car'

export interface UseCustomCarsResult {
  /** User-defined cars (newest first). */
  customCars: CarModel[]
  /** Combined catalog: custom cars first, then built-in `cars`. */
  allCars: CarModel[]
  /** Create from form input, persist, and return the new car. */
  addCustomCar: (input: CustomCarInput) => CarModel
  /** Update an existing custom car (input must include `id`). */
  updateCustomCar: (input: CustomCarInput & { id: string }) => CarModel
  /**
   * Persist a ready `CarModel` (add or replace by id) and sync React state.
   * Used by CarPickerModal after CustomCarModal save.
   */
  upsertCar: (car: CarModel) => void
  /** Delete by id and refresh state. */
  deleteCustomCar: (id: string) => void
  /** Resolve against live custom list + built-in catalog. */
  getById: (id: string) => CarModel | undefined
  /** Replace state from storage (e.g. after external writes). */
  reload: () => void
}

/**
 * React state wrapper around custom-car localStorage CRUD.
 * Built-in `cars` stay untouched; consumers use `allCars` / `getById`.
 */
export function useCustomCars(): UseCustomCarsResult {
  const [customCars, setCustomCars] = useState<CarModel[]>(() =>
    loadCustomCars(),
  )

  const allCars = useMemo(
    () => mergeCatalog(customCars, cars),
    [customCars],
  )

  const add = useCallback((input: CustomCarInput) => {
    const car = createCustomCar(input)
    setCustomCars(persistAdd(car))
    return car
  }, [])

  const update = useCallback((input: CustomCarInput & { id: string }) => {
    const car = createCustomCar(input)
    setCustomCars(persistUpdate(car))
    return car
  }, [])

  const upsertCar = useCallback((car: CarModel) => {
    const exists = loadCustomCars().some((existing) => existing.id === car.id)
    setCustomCars(exists ? persistUpdate(car) : persistAdd(car))
  }, [])

  const remove = useCallback((id: string) => {
    setCustomCars(persistDelete(id))
  }, [])

  const getById = useCallback(
    (id: string) => resolveCarById(id, customCars),
    [customCars],
  )

  const reload = useCallback(() => {
    setCustomCars(loadCustomCars())
  }, [])

  return {
    customCars,
    allCars,
    addCustomCar: add,
    updateCustomCar: update,
    upsertCar,
    deleteCustomCar: remove,
    getById,
    reload,
  }
}
