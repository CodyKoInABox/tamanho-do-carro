import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  clearWikiPhotoMemoryCache,
  clearWikiPhotoSessionCache,
  fetchCarReferencePhoto,
} from './wikiPhoto'

function mockSummary(overrides: Record<string, unknown> = {}) {
  return {
    thumbnail: {
      source: 'https://upload.wikimedia.org/wikipedia/commons/thumb/a/a1/car.jpg/320px-car.jpg',
    },
    content_urls: {
      desktop: { page: 'https://en.wikipedia.org/wiki/BYD_Seagull' },
    },
    description: 'Battery electric city car',
    ...overrides,
  }
}

describe('fetchCarReferencePhoto', () => {
  beforeEach(() => {
    clearWikiPhotoMemoryCache()
    clearWikiPhotoSessionCache()
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => mockSummary(),
      }),
    )
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    clearWikiPhotoMemoryCache()
    clearWikiPhotoSessionCache()
  })

  it('skips Wikipedia fetch for custom car ids', async () => {
    const photo = await fetchCarReferencePhoto('custom-meu-carro-abc123')
    expect(photo).toBeNull()
    expect(fetch).not.toHaveBeenCalled()
  })

  it('fetches the Wikipedia summary thumbnail for a mapped car', async () => {
    const photo = await fetchCarReferencePhoto('byd-dolphin-mini')
    expect(photo).toEqual({
      imageUrl:
        'https://upload.wikimedia.org/wikipedia/commons/thumb/a/a1/car.jpg/320px-car.jpg',
      pageUrl: 'https://en.wikipedia.org/wiki/BYD_Seagull',
      description: 'Battery electric city car',
    })
    expect(fetch).toHaveBeenCalledWith(
      'https://en.wikipedia.org/api/rest_v1/page/summary/BYD_Seagull',
      expect.objectContaining({ headers: { Accept: 'application/json' } }),
    )
  })

  it('returns null for unknown car ids without calling fetch', async () => {
    const photo = await fetchCarReferencePhoto('not-a-real-car')
    expect(photo).toBeNull()
    expect(fetch).not.toHaveBeenCalled()
  })

  it('caches results in memory so a second call skips the network', async () => {
    await fetchCarReferencePhoto('byd-dolphin-mini')
    await fetchCarReferencePhoto('byd-dolphin-mini')
    expect(fetch).toHaveBeenCalledTimes(1)
  })

  it('deduplicates in-flight requests for the same model', async () => {
    let resolveFetch!: (value: unknown) => void
    const deferred = new Promise((resolve) => {
      resolveFetch = resolve
    })
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(() => deferred),
    )

    const a = fetchCarReferencePhoto('byd-seal')
    const b = fetchCarReferencePhoto('byd-seal')
    resolveFetch({
      ok: true,
      json: async () =>
        mockSummary({
          content_urls: {
            desktop: { page: 'https://en.wikipedia.org/wiki/BYD_Seal' },
          },
        }),
    })
    const [photoA, photoB] = await Promise.all([a, b])
    expect(photoA?.pageUrl).toContain('BYD_Seal')
    expect(photoB).toEqual(photoA)
    expect(fetch).toHaveBeenCalledTimes(1)
  })

  it('persists to sessionStorage and reuses after memory clear', async () => {
    await fetchCarReferencePhoto('gwm-ora-03')
    expect(fetch).toHaveBeenCalledTimes(1)

    clearWikiPhotoMemoryCache()
    const again = await fetchCarReferencePhoto('gwm-ora-03')
    expect(again?.imageUrl).toContain('wikimedia')
    expect(fetch).toHaveBeenCalledTimes(1)
  })

  it('returns null quietly when fetch fails or is rate-limited', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')))
    await expect(fetchCarReferencePhoto('byd-dolphin')).resolves.toBeNull()

    clearWikiPhotoMemoryCache()
    clearWikiPhotoSessionCache()
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({ ok: false, status: 429, json: async () => ({}) }),
    )
    await expect(fetchCarReferencePhoto('byd-dolphin')).resolves.toBeNull()
  })

  it('returns null when the summary has no thumbnail', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () =>
          mockSummary({
            thumbnail: undefined,
            originalimage: undefined,
          }),
      }),
    )
    await expect(fetchCarReferencePhoto('vw-gol-g6')).resolves.toBeNull()
  })

  it('survives sessionStorage errors without throwing', async () => {
    const boom = () => {
      throw new Error('quota')
    }
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(boom)
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(boom)

    await expect(
      fetchCarReferencePhoto('byd-song-plus'),
    ).resolves.toMatchObject({
      pageUrl: expect.stringContaining('wikipedia.org'),
    })
  })
})
