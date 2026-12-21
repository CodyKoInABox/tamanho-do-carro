import { useEffect, useState } from 'react'
import {
  fetchCarReferencePhoto,
  type CarReferencePhoto,
} from '../lib/wikiPhoto'

export interface UseCarReferencePhotoOptions {
  /**
   * When false, the hook stays idle (no fetch). Used with IntersectionObserver
   * so catalog cards only load photos once scrolled into view.
   */
  enabled?: boolean
}

export interface UseCarReferencePhotoResult {
  photo: CarReferencePhoto | null
  loading: boolean
}

/**
 * Loads a Wikimedia / Wikipedia reference photo for a catalog car id.
 * Quietly returns null when disabled, offline, or unavailable.
 */
export function useCarReferencePhoto(
  carId: string | null | undefined,
  options: UseCarReferencePhotoOptions = {},
): UseCarReferencePhotoResult {
  const enabled = options.enabled ?? true
  const [photo, setPhoto] = useState<CarReferencePhoto | null>(null)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (!enabled || !carId) {
      setPhoto(null)
      setLoading(false)
      return
    }

    let cancelled = false
    setLoading(true)

    void fetchCarReferencePhoto(carId).then((result) => {
      if (cancelled) return
      setPhoto(result)
      setLoading(false)
    })

    return () => {
      cancelled = true
    }
  }, [carId, enabled])

  return { photo, loading }
}
