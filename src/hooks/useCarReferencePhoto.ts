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
  const active = Boolean(enabled && carId)
  const [resolvedId, setResolvedId] = useState<string | null>(null)
  const [photo, setPhoto] = useState<CarReferencePhoto | null>(null)

  useEffect(() => {
    if (!active || !carId) {
      return
    }

    let cancelled = false
    const id = carId

    void fetchCarReferencePhoto(id).then((result) => {
      if (cancelled) return
      setResolvedId(id)
      setPhoto(result)
    })

    return () => {
      cancelled = true
    }
  }, [active, carId])

  if (!active) {
    return { photo: null, loading: false }
  }

  const ready = resolvedId === carId
  return {
    photo: ready ? photo : null,
    loading: !ready,
  }
}
