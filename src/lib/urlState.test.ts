import { afterEach, describe, expect, it, vi } from 'vitest'
import { comparisonPresets, DEFAULT_LINEUP_CAR_IDS } from '../data/presets'
import { DEFAULT_BR_PARKING_SPOT } from './dimensions'
import {
  appModeToTab,
  appTabToMode,
  buildGarageShareableUrl,
  buildLineupShareableUrl,
  buildShareableUrl,
  GARAGE_URL_BOUNDS,
  getDefaultAppState,
  getDefaultComparisonState,
  getDefaultGarageState,
  getDefaultLineupState,
  lineupLayoutFromParam,
  lineupLayoutToParam,
  parseAppState,
  parseComparisonState,
  parseGarageState,
  parseLineupCarIds,
  parseLineupState,
  pickRandomCarPair,
  serializeAppState,
  serializeComparisonState,
  serializeGarageState,
  serializeLineupState,
  syncAppUrl,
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

  it('parses and keeps view=top for the Superior footprint view', () => {
    expect(
      parseComparisonState(
        '?c1=toyota-hilux&c2=byd-shark&view=top&mode=overlay',
      ),
    ).toEqual({
      car1Id: 'toyota-hilux',
      car2Id: 'byd-shark',
      view: 'top',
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

  it('serializes view=top', () => {
    const query = serializeComparisonState({
      car1Id: 'byd-dolphin-mini',
      car2Id: 'renault-kwid',
      view: 'top',
      mode: 'side-by-side',
    })
    expect(new URLSearchParams(query).get('view')).toBe('top')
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

describe('parseLineupCarIds / parseLineupState', () => {
  it('parses 2–4 unique valid catalog ids', () => {
    expect(
      parseLineupCarIds(
        'byd-dolphin-mini,renault-kwid,gwm-haval-h6,jetour-t2',
      ),
    ).toEqual([
      'byd-dolphin-mini',
      'renault-kwid',
      'gwm-haval-h6',
      'jetour-t2',
    ])
    expect(parseLineupCarIds('toyota-hilux,byd-shark')).toEqual([
      'toyota-hilux',
      'byd-shark',
    ])
  })

  it('drops invalid and duplicate ids, caps at 4', () => {
    expect(
      parseLineupCarIds(
        'byd-dolphin-mini,fantasma,byd-dolphin-mini,renault-kwid,gwm-haval-h6,jetour-t2,toyota-hilux',
      ),
    ).toEqual([
      'byd-dolphin-mini',
      'renault-kwid',
      'gwm-haval-h6',
      'jetour-t2',
    ])
  })

  it('falls back when fewer than 2 valid ids remain', () => {
    expect(parseLineupCarIds('')).toEqual([...DEFAULT_LINEUP_CAR_IDS])
    expect(parseLineupCarIds('nao-existe')).toEqual([...DEFAULT_LINEUP_CAR_IDS])
    expect(parseLineupCarIds('byd-dolphin-mini')).toEqual([
      ...DEFAULT_LINEUP_CAR_IDS,
    ])
    expect(parseLineupCarIds('a,a,fantasma')).toEqual([
      ...DEFAULT_LINEUP_CAR_IDS,
    ])
  })

  it('parses lview and llayout with safe defaults', () => {
    expect(
      parseLineupState(
        '?cars=toyota-hilux,byd-shark,jeep-compass&lview=front&llayout=stacked',
      ),
    ).toEqual({
      carIds: ['toyota-hilux', 'byd-shark', 'jeep-compass'],
      view: 'front',
      layout: 'stacked',
    })
    expect(parseLineupState('?cars=toyota-hilux,byd-shark&lview=diag&llayout=grid')).toEqual({
      carIds: ['toyota-hilux', 'byd-shark'],
      view: 'side',
      layout: 'row',
    })
  })

  it('parses and serializes lview=top', () => {
    expect(
      parseLineupState(
        '?cars=byd-dolphin-mini,renault-kwid&lview=top&llayout=row',
      ),
    ).toEqual({
      carIds: ['byd-dolphin-mini', 'renault-kwid'],
      view: 'top',
      layout: 'row',
    })
    const query = serializeLineupState({
      carIds: ['toyota-hilux', 'byd-shark'],
      view: 'top',
      layout: 'stacked',
    })
    expect(new URLSearchParams(query).get('lview')).toBe('top')
  })
})

describe('serializeLineupState / buildLineupShareableUrl', () => {
  it('writes cars, lview, and llayout without a leading ?', () => {
    const query = serializeLineupState({
      carIds: ['byd-dolphin-mini', 'renault-kwid', 'gwm-haval-h6'],
      view: 'rear',
      layout: 'stacked',
    })
    expect(query.startsWith('?')).toBe(false)
    const params = new URLSearchParams(query)
    expect(params.get('cars')).toBe(
      'byd-dolphin-mini,renault-kwid,gwm-haval-h6',
    )
    expect(params.get('lview')).toBe('rear')
    expect(params.get('llayout')).toBe('stacked')
  })

  it('round-trips with parseLineupState', () => {
    const original = {
      carIds: ['fiat-strada-cd', 'fiat-toro', 'ford-maverick'],
      view: 'front' as const,
      layout: 'row' as const,
    }
    expect(parseLineupState(serializeLineupState(original))).toEqual(original)
  })

  it('builds an absolute lineup URL with tab=linha', () => {
    const url = buildLineupShareableUrl(
      {
        carIds: ['byd-dolphin-mini', 'renault-kwid'],
        view: 'side',
        layout: 'row',
      },
      'https://example.com',
      '/app/',
    )
    expect(url).toBe(
      'https://example.com/app/?tab=linha&cars=byd-dolphin-mini%2Crenault-kwid&lview=side&llayout=row',
    )
  })
})

describe('parseAppState / serializeAppState', () => {
  it('defaults tab to comparar and omits tab when serializing comparar', () => {
    const parsed = parseAppState(
      '?c1=toyota-hilux&c2=byd-shark&view=front&mode=side-by-side',
    )
    expect(parsed.tab).toBe('comparar')
    expect(parsed.comparison).toEqual({
      car1Id: 'toyota-hilux',
      car2Id: 'byd-shark',
      view: 'front',
      mode: 'side-by-side',
    })
    expect(parsed.lineup).toEqual(getDefaultLineupState())

    const query = serializeAppState(parsed)
    expect(query).not.toContain('tab=')
    expect(query).toContain('c1=toyota-hilux')
    expect(query).toContain('c2=byd-shark')
  })

  it('parses and serializes tab=linha with cars/lview/llayout', () => {
    const parsed = parseAppState(
      '?tab=linha&cars=byd-dolphin-mini,renault-kwid,gwm-haval-h6&lview=rear&llayout=stacked',
    )
    expect(parsed.tab).toBe('linha')
    expect(parsed.lineup).toEqual({
      carIds: ['byd-dolphin-mini', 'renault-kwid', 'gwm-haval-h6'],
      view: 'rear',
      layout: 'stacked',
    })

    const query = serializeAppState(parsed)
    const params = new URLSearchParams(query)
    expect(params.get('tab')).toBe('linha')
    expect(params.get('cars')).toBe(
      'byd-dolphin-mini,renault-kwid,gwm-haval-h6',
    )
    expect(params.get('lview')).toBe('rear')
    expect(params.get('llayout')).toBe('stacked')
    expect(params.get('c1')).toBeNull()
  })

  it('parses tab=catalogo and keeps comparison params when serializing', () => {
    const parsed = parseAppState(
      '?tab=catalogo&c1=jeep-compass&c2=jetour-t2&view=side&mode=overlay',
    )
    expect(parsed.tab).toBe('catalogo')
    expect(parsed.comparison.car1Id).toBe('jeep-compass')

    const query = serializeAppState(parsed)
    expect(query).toContain('tab=catalogo')
    expect(query).toContain('c1=jeep-compass')
    expect(query).toContain('c2=jetour-t2')
  })

  it('falls back invalid tab to comparar', () => {
    expect(parseAppState('?tab=foobar').tab).toBe('comparar')
    expect(getDefaultAppState().tab).toBe('comparar')
  })

  it('preserves legacy 2-car URLs with no tab or lineup params', () => {
    const legacy =
      '?c1=byd-dolphin-mini&c2=renault-kwid&view=side&mode=overlay'
    expect(parseComparisonState(legacy)).toEqual(parseAppState(legacy).comparison)
    expect(serializeAppState(parseAppState(legacy))).toBe(
      serializeComparisonState(parseComparisonState(legacy)),
    )
  })
})

describe('syncAppUrl', () => {
  afterEach(() => {
    window.history.replaceState(null, '', '/')
  })

  it('writes lineup query when tab is linha', () => {
    syncAppUrl({
      tab: 'linha',
      comparison: getDefaultComparisonState(),
      lineup: {
        carIds: ['toyota-hilux', 'byd-shark'],
        view: 'front',
        layout: 'row',
      },
      garage: getDefaultGarageState(),
    })
    expect(window.location.search).toBe(
      '?tab=linha&cars=toyota-hilux%2Cbyd-shark&lview=front&llayout=row',
    )
  })

  it('keeps 2-car URLs free of tab when on comparar', () => {
    syncAppUrl({
      tab: 'comparar',
      comparison: {
        car1Id: 'byd-dolphin-mini',
        car2Id: 'renault-kwid',
        view: 'side',
        mode: 'overlay',
      },
      lineup: getDefaultLineupState(),
      garage: getDefaultGarageState(),
    })
    expect(window.location.search).toBe(
      '?c1=byd-dolphin-mini&c2=renault-kwid&view=side&mode=overlay',
    )
    expect(window.location.search).not.toContain('tab=')
  })
})

describe('parseGarageState / serializeGarageState', () => {
  it('defaults to the Brazilian vaga padrão with mirrors open', () => {
    expect(getDefaultGarageState()).toEqual({
      lengthMm: DEFAULT_BR_PARKING_SPOT.lengthMm,
      widthMm: DEFAULT_BR_PARKING_SPOT.widthMm,
      heightMm: DEFAULT_BR_PARKING_SPOT.heightMm,
      foldMirrors: false,
    })
    expect(parseGarageState('')).toEqual(getDefaultGarageState())
  })

  it('parses gl/gw/gh/fold query params', () => {
    expect(parseGarageState('?gl=4500&gw=2200&gh=2100&fold=1')).toEqual({
      lengthMm: 4500,
      widthMm: 2200,
      heightMm: 2100,
      foldMirrors: true,
    })
  })

  it('rejects out-of-bounds and non-integer garage dimensions', () => {
    const defaults = getDefaultGarageState()
    expect(
      parseGarageState(
        `?gl=${GARAGE_URL_BOUNDS.lengthMm.min - 1}&gw=${GARAGE_URL_BOUNDS.widthMm.max + 1}&gh=abc`,
      ),
    ).toEqual(defaults)
    expect(parseGarageState('?gl=4500.5&gw=2200.2')).toEqual({
      ...defaults,
      // invalid floats fall back; valid siblings still apply when in range —
      // but both invalid here ⇒ defaults for length/width
      lengthMm: defaults.lengthMm,
      widthMm: defaults.widthMm,
    })
    expect(parseGarageState('?gl=5500&gw=99999')).toEqual({
      ...defaults,
      lengthMm: 5500,
    })
  })

  it('treats gh=0 as height disabled (null)', () => {
    expect(parseGarageState('?gl=5000&gw=2500&gh=0').heightMm).toBeNull()
    expect(parseGarageState('?gh=').heightMm).toBeNull()
  })

  it('round-trips garage state through serialize/parse', () => {
    const original = {
      lengthMm: 4800,
      widthMm: 2350,
      heightMm: 2150,
      foldMirrors: true,
    }
    expect(parseGarageState(serializeGarageState(original))).toEqual(original)

    const noHeight = {
      lengthMm: 5000,
      widthMm: 2500,
      heightMm: null,
      foldMirrors: false,
    }
    const serialized = serializeGarageState(noHeight)
    expect(serialized).toContain('gh=0')
    expect(serialized).not.toContain('fold=')
    expect(parseGarageState(serialized)).toEqual(noHeight)
  })

  it('parses and serializes tab=garagem with garage + comparison params', () => {
    const parsed = parseAppState(
      '?tab=garagem&c1=byd-dolphin-mini&c2=renault-kwid&view=side&mode=overlay&gl=4500&gw=2200&gh=2100&fold=1',
    )
    expect(parsed.tab).toBe('garagem')
    expect(parsed.garage).toEqual({
      lengthMm: 4500,
      widthMm: 2200,
      heightMm: 2100,
      foldMirrors: true,
    })
    expect(parsed.comparison.car1Id).toBe('byd-dolphin-mini')

    const query = serializeAppState(parsed)
    const params = new URLSearchParams(query)
    expect(params.get('tab')).toBe('garagem')
    expect(params.get('gl')).toBe('4500')
    expect(params.get('gw')).toBe('2200')
    expect(params.get('gh')).toBe('2100')
    expect(params.get('fold')).toBe('1')
    expect(params.get('c1')).toBe('byd-dolphin-mini')
    expect(params.get('c2')).toBe('renault-kwid')
  })

  it('builds an absolute garage share URL', () => {
    const url = buildGarageShareableUrl(
      {
        lengthMm: 4500,
        widthMm: 2200,
        heightMm: 2100,
        foldMirrors: true,
      },
      {
        car1Id: 'byd-dolphin-mini',
        car2Id: 'renault-kwid',
        view: 'side',
        mode: 'overlay',
      },
      'https://example.com',
      '/app/',
    )
    expect(url).toContain('tab=garagem')
    expect(url).toContain('gl=4500')
    expect(url).toContain('gw=2200')
    expect(url).toContain('gh=2100')
    expect(url).toContain('fold=1')
    expect(url).toContain('c1=byd-dolphin-mini')
  })

  it('does not leak garage params into comparar serialization', () => {
    const query = serializeAppState({
      tab: 'comparar',
      comparison: getDefaultComparisonState(),
      lineup: getDefaultLineupState(),
      garage: {
        lengthMm: 4500,
        widthMm: 2200,
        heightMm: 2100,
        foldMirrors: true,
      },
    })
    expect(query).not.toContain('gl=')
    expect(query).not.toContain('fold=')
    expect(query).not.toContain('tab=')
  })
})

describe('layout / tab helpers', () => {
  it('maps lineup layout params both ways', () => {
    expect(lineupLayoutFromParam('row')).toBe('side-by-side')
    expect(lineupLayoutFromParam('stacked')).toBe('stacked-rear')
    expect(lineupLayoutToParam('side-by-side')).toBe('row')
    expect(lineupLayoutToParam('stacked-rear')).toBe('stacked')
  })

  it('maps app tabs to shell modes', () => {
    expect(appTabToMode('comparar')).toBe('compare')
    expect(appTabToMode('linha')).toBe('lineup')
    expect(appTabToMode('catalogo')).toBe('explore')
    expect(appTabToMode('garagem')).toBe('compare')
    expect(appModeToTab('compare')).toBe('comparar')
    expect(appModeToTab('lineup')).toBe('linha')
    expect(appModeToTab('explore')).toBe('catalogo')
  })
})
