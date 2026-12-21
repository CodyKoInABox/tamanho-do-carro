import { afterEach, describe, expect, it, vi } from 'vitest'
import { assetUrl } from './assetUrl'

describe('assetUrl', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('resolves relative and leading-slash paths under /', () => {
    expect(assetUrl('cars/kwid/side.webp', '/')).toBe('/cars/kwid/side.webp')
    expect(assetUrl('/cars/kwid/side.webp', '/')).toBe('/cars/kwid/side.webp')
    expect(assetUrl('public/cars/kwid/side.webp', '/')).toBe(
      '/cars/kwid/side.webp',
    )
  })

  it('resolves paths under the GitHub Pages base /tamanho-do-carro/', () => {
    expect(assetUrl('cars/kwid/side.webp', '/tamanho-do-carro/')).toBe(
      '/tamanho-do-carro/cars/kwid/side.webp',
    )
    expect(assetUrl('/cars/kwid/front.webp', '/tamanho-do-carro/')).toBe(
      '/tamanho-do-carro/cars/kwid/front.webp',
    )
    expect(assetUrl('public/cars/kwid/rear.webp', '/tamanho-do-carro/')).toBe(
      '/tamanho-do-carro/cars/kwid/rear.webp',
    )
  })

  it('passes through https:// URLs unchanged for any base', () => {
    const remote = 'https://cdn.example.com/cars/kwid-side.webp'
    expect(assetUrl(remote, '/')).toBe(remote)
    expect(assetUrl(remote, '/tamanho-do-carro/')).toBe(remote)
  })

  it('uses import.meta.env.BASE_URL when base is omitted', () => {
    // Vitest/Vite default base is `/` unless VITE_BASE_PATH is set.
    expect(assetUrl('cars/demo/side.webp')).toMatch(/\/cars\/demo\/side\.webp$/)
  })
})
