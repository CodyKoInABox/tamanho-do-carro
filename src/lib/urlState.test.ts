import { afterEach, describe, expect, it, vi } from 'vitest'
import { comparisonPresets } from '../data/presets'
import {
  buildShareableUrl,
  getDefaultComparisonState,
  parseComparisonState,
  pickRandomCarPair,
  serializeComparisonState,
  syncComparisonUrl,
} from './urlState'

const defaultPair = comparisonPresets[0].carIds

describe('getDefaultComparisonState', () => {
  it('uses the first curated preset with side/overlay defaults', () => {
    expect(getDefaultComparisonState()).toEqual({
      car1Id: defaultPair[0],
      car2Id: defaultPair[1],
      view: 'side',
      mode: 'overlay',
    })
  })
})

describe('parseComparisonState', () => {
  it('parses valid c1, c2, view, and mode params', () => {
    const state = parseComparisonState(
      '?c1=toyota-hilux&c2=byd-shark&view=front&mode=side-by-side',
    )
    expect(state).toEqual({
      car1Id: 'toyota-hilux',
      car2Id: 'byd-shark',
      view: 'front',
      mode: 'side-by-side',
    })
  })

  it('falls back to the default preset when car ids are missing or invalid', () => {
    expect(parseComparisonState('')).toEqual(getDefaultComparisonState())
    expect(parseComparisonState('?c1=nao-existe&c2=byd-shark')).toEqual(
      getDefaultComparisonState(),
    )
    expect(parseComparisonState('?c1=toyota-hilux&c2=fantasma')).toEqual(
      getDefaultComparisonState(),
    )
  })

  it('falls back when both slots point at the same car', () => {
    expect(parseComparisonState('?c1=toyota-hilux&c2=toyota-hilux')).toEqual(
      getDefaultComparisonState(),
    )
  })

  it('falls back invalid view/mode while keeping valid cars', () => {
    const state = parseComparisonState(
      '?c1=jeep-compass&c2=jetour-t2&view=diagonal&mode=stack',
    )
    expect(state).toEqual({
      car1Id: 'jeep-compass',
      car2Id: 'jetour-t2',
      view: 'side',
      mode: 'overlay',
    })
  })

  it('accepts URLSearchParams instances', () => {
    const params = new URLSearchParams({
      c1: 'fiat-strada-cd',
      c2: 'fiat-toro',
      view: 'rear',
      mode: 'overlay',
    })
    expect(parseComparisonState(params)).toEqual({
      car1Id: 'fiat-strada-cd',
      car2Id: 'fiat-toro',
      view: 'rear',
      mode: 'overlay',
    })
  })
})

describe('serializeComparisonState', () => {
  it('writes c1, c2, view, and mode without a leading ?', () => {
    const query = serializeComparisonState({
      car1Id: 'byd-dolphin-mini',
      car2Id: 'renault-kwid',
      view: 'side',
      mode: 'overlay',
    })
    expect(query.startsWith('?')).toBe(false)
    const params = new URLSearchParams(query)
    expect(params.get('c1')).toBe('byd-dolphin-mini')
    expect(params.get('c2')).toBe('renault-kwid')
    expect(params.get('view')).toBe('side')
    expect(params.get('mode')).toBe('overlay')
  })

  it('round-trips with parseComparisonState', () => {
    const original = {
      car1Id: 'gwm-haval-h6',
      car2Id: 'toyota-corolla-cross',
      view: 'front' as const,
      mode: 'side-by-side' as const,
    }
    expect(parseComparisonState(serializeComparisonState(original))).toEqual(
      original,
    )
  })
})

describe('buildShareableUrl', () => {
  it('joins origin, pathname, and serialized query', () => {
    const url = buildShareableUrl(
      {
        car1Id: 'byd-dolphin-mini',
        car2Id: 'renault-kwid',
        view: 'side',
        mode: 'overlay',
      },
      'https://example.com',
      '/app/',
    )
    expect(url).toBe(
      'https://example.com/app/?c1=byd-dolphin-mini&c2=renault-kwid&view=side&mode=overlay',
    )
  })
})

describe('syncComparisonUrl', () => {
  afterEach(() => {
    window.history.replaceState(null, '', '/')
  })

  it('updates location.search via replaceState', () => {
    const replaceState = vi.spyOn(window.history, 'replaceState')

    syncComparisonUrl({
      car1Id: 'byd-song-plus',
      car2Id: 'jeep-commander',
      view: 'rear',
      mode: 'side-by-side',
    })

    expect(window.location.search).toBe(
      '?c1=byd-song-plus&c2=jeep-commander&view=rear&mode=side-by-side',
    )
    expect(replaceState).toHaveBeenCalled()
    replaceState.mockRestore()
  })

  it('skips replaceState when the URL is already in sync', () => {
    window.history.replaceState(
      null,
      '',
      '/?c1=byd-dolphin-mini&c2=renault-kwid&view=side&mode=overlay',
    )
    const replaceState = vi.spyOn(window.history, 'replaceState')

    syncComparisonUrl({
      car1Id: 'byd-dolphin-mini',
      car2Id: 'renault-kwid',
      view: 'side',
      mode: 'overlay',
    })

    expect(replaceState).not.toHaveBeenCalled()
    replaceState.mockRestore()
  })
})

describe('pickRandomCarPair', () => {
  it('returns two distinct catalog ids', () => {
    const catalog = [{ id: 'a' }, { id: 'b' }, { id: 'c' }]
    for (let i = 0; i < 20; i += 1) {
      const [first, second] = pickRandomCarPair(catalog)
      expect(first).not.toBe(second)
      expect(catalog.map((car) => car.id)).toEqual(
        expect.arrayContaining([first, second]),
      )
    }
  })
})
