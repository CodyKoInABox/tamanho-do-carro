import { describe, expect, it } from 'vitest'
import manifestRaw from '../../public/manifest.webmanifest?raw'

describe('manifest.webmanifest', () => {
  it('é JSON válido com os campos PWA esperados', () => {
    const manifest = JSON.parse(manifestRaw) as Record<string, unknown>

    expect(manifest.name).toBe('Tamanho do Carro')
    expect(manifest.short_name).toBe('TamanhoCarro')
    expect(manifest.description).toBe(
      'Compare o tamanho dos carros brasileiros visualmente em escala real.',
    )
    expect(manifest.start_url).toBe('./')
    expect(manifest.scope).toBe('./')
    expect(manifest.display).toBe('standalone')
    expect(manifest.theme_color).toBe('#0f172a')
    expect(manifest.background_color).toBe('#0f172a')

    const icons = manifest.icons as Array<Record<string, string>>
    expect(icons).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          src: './icon.svg',
          type: 'image/svg+xml',
          purpose: 'any',
        }),
        expect.objectContaining({
          src: './icon-maskable.svg',
          type: 'image/svg+xml',
          purpose: 'maskable',
        }),
      ]),
    )
  })
})
