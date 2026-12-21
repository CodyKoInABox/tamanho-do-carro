import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import {
  CATALOG_GARAGE_BOUNDS_STORAGE_KEY,
  readSavedGarageBounds,
  saveGarageBounds,
} from './catalogGarageFilter'
import {
  COMPARISON_FAVORITES_STORAGE_KEY,
  COMPARISON_HISTORY_STORAGE_KEY,
  loadFavorites,
  loadHistory,
  saveFavorites,
  saveHistory,
  type ComparisonPair,
} from './comparisonHistory'
import {
  CUSTOM_CARS_STORAGE_KEY,
  createCustomCar,
  loadCustomCars,
  writeCustomCars,
} from './customCars'
import { BEST_STREAK_STORAGE_KEY, loadBestStreak } from './sizeQuiz'
import {
  USER_DATA_BACKUP_APP,
  USER_DATA_BACKUP_VERSION,
  UserDataBackupError,
  backupDownloadFilename,
  exportUserData,
  getStoredUserDataCounts,
  importUserData,
  parseAndValidateBackup,
  serializeUserDataBackup,
  type UserDataBackup,
} from './userDataBackup'

const PAIR_A: ComparisonPair = {
  carAId: 'chevrolet-onix',
  carBId: 'vw-polo',
  timestamp: 1_700_000_000_000,
}

const PAIR_B: ComparisonPair = {
  carAId: 'toyota-corolla',
  carBId: 'toyota-hilux',
  timestamp: 1_700_000_100_000,
}

const PAIR_C: ComparisonPair = {
  carAId: 'byd-dolphin-mini',
  carBId: 'renault-kwid',
  timestamp: 1_700_000_200_000,
}

function sampleCustomCar(suffix = 'alpha') {
  return createCustomCar({
    brand: 'Fictícia',
    model: `Urbano ${suffix}`,
    year: 2024,
    bodyType: 'hatch',
    powertrain: 'flex',
    lengthMm: 3900,
    widthMm: 1700,
    heightMm: 1500,
    id: `custom-ficticia-urbano-${suffix}`,
  })
}

function makeBackup(
  overrides: Partial<UserDataBackup['data']> = {},
): UserDataBackup {
  return {
    version: USER_DATA_BACKUP_VERSION,
    exportedAt: '2026-12-21T12:00:00.000Z',
    app: USER_DATA_BACKUP_APP,
    data: {
      customCars: [],
      favorites: [],
      history: [],
      garageBounds: null,
      quizBestStreak: null,
      ...overrides,
    },
  }
}

beforeEach(() => {
  window.localStorage.clear()
})

afterEach(() => {
  window.localStorage.clear()
})

describe('exportUserData / getStoredUserDataCounts', () => {
  it('exports an empty versioned payload when nothing is saved', () => {
    const backup = exportUserData(new Date('2026-12-21T15:30:00.000Z'))
    expect(backup).toEqual({
      version: 1,
      exportedAt: '2026-12-21T15:30:00.000Z',
      app: 'tamanho-do-carro',
      data: {
        customCars: [],
        favorites: [],
        history: [],
        garageBounds: null,
        quizBestStreak: null,
      },
    })
    expect(getStoredUserDataCounts()).toEqual({
      customCars: 0,
      favorites: 0,
      history: 0,
      hasGarageBounds: false,
      quizBestStreak: null,
    })
  })

  it('collects custom cars, favorites, history, garage dims, and quiz streak', () => {
    const car = sampleCustomCar()
    writeCustomCars([car])
    saveFavorites([PAIR_A])
    saveHistory([PAIR_B, PAIR_A])
    saveGarageBounds({ lengthMm: 4800, widthMm: 2300 })
    window.localStorage.setItem(BEST_STREAK_STORAGE_KEY, '7')

    const backup = exportUserData(new Date('2026-06-01T08:00:00.000Z'))
    expect(backup.version).toBe(1)
    expect(backup.app).toBe('tamanho-do-carro')
    expect(backup.exportedAt).toBe('2026-06-01T08:00:00.000Z')
    expect(backup.data.customCars).toEqual([car])
    expect(backup.data.favorites).toEqual([PAIR_A])
    expect(backup.data.history).toEqual([PAIR_B, PAIR_A])
    expect(backup.data.garageBounds).toEqual({
      lengthMm: 4800,
      widthMm: 2300,
    })
    expect(backup.data.quizBestStreak).toBe(7)

    expect(getStoredUserDataCounts()).toEqual({
      customCars: 1,
      favorites: 1,
      history: 2,
      hasGarageBounds: true,
      quizBestStreak: 7,
    })
  })

  it('serializes pretty JSON and builds dated filenames', () => {
    const backup = exportUserData(new Date('2026-03-05T10:00:00.000Z'))
    const json = serializeUserDataBackup(backup)
    expect(json.startsWith('{\n')).toBe(true)
    expect(json).toContain('"app": "tamanho-do-carro"')
    expect(backupDownloadFilename(new Date('2026-03-05T10:00:00.000Z'))).toBe(
      'tamanho-do-carro-backup-2026-03-05.json',
    )
  })
})

describe('parseAndValidateBackup', () => {
  it('accepts a well-formed backup', () => {
    const car = sampleCustomCar()
    const raw = JSON.stringify(
      makeBackup({
        customCars: [car],
        favorites: [PAIR_A],
        history: [PAIR_B],
        garageBounds: { lengthMm: 5000, widthMm: 2400, heightMm: 2100 },
        quizBestStreak: 3,
      }),
    )
    const parsed = parseAndValidateBackup(raw)
    expect(parsed.data.customCars).toHaveLength(1)
    expect(parsed.data.favorites).toEqual([PAIR_A])
    expect(parsed.data.history).toEqual([PAIR_B])
    expect(parsed.data.garageBounds).toEqual({
      lengthMm: 5000,
      widthMm: 2400,
      heightMm: 2100,
    })
    expect(parsed.data.quizBestStreak).toBe(3)
  })

  it('rejects invalid JSON with a pt-BR message', () => {
    expect(() => parseAndValidateBackup('{not-json')).toThrow(
      UserDataBackupError,
    )
    try {
      parseAndValidateBackup('{not-json')
    } catch (error) {
      expect(error).toBeInstanceOf(UserDataBackupError)
      expect((error as UserDataBackupError).message).toMatch(/JSON/i)
    }
  })

  it('rejects wrong app / version / missing data', () => {
    expect(() =>
      parseAndValidateBackup(
        JSON.stringify({ ...makeBackup(), version: 99 }),
      ),
    ).toThrow(/Versão/)

    expect(() =>
      parseAndValidateBackup(
        JSON.stringify({ ...makeBackup(), app: 'outro-app' }),
      ),
    ).toThrow(/Tamanho do Carro/)

    expect(() =>
      parseAndValidateBackup(
        JSON.stringify({
          version: 1,
          exportedAt: '2026-01-01T00:00:00.000Z',
          app: 'tamanho-do-carro',
        }),
      ),
    ).toThrow(/data/)
  })

  it('rejects malformed custom cars, favorites, history, and garage', () => {
    expect(() =>
      parseAndValidateBackup(
        JSON.stringify(
          makeBackup({
            customCars: [{ id: 'not-custom', brand: 'X' }] as never,
          }),
        ),
      ),
    ).toThrow(/Carro customizado inválido/)

    expect(() =>
      parseAndValidateBackup(
        JSON.stringify(
          makeBackup({
            favorites: [{ carAId: 'a', carBId: 'a', timestamp: 1 }],
          }),
        ),
      ),
    ).toThrow(/Favorito inválido/)

    expect(() =>
      parseAndValidateBackup(
        JSON.stringify(
          makeBackup({
            history: [{ carAId: 'a', carBId: 'b' }] as never,
          }),
        ),
      ),
    ).toThrow(/histórico inválida/i)

    expect(() =>
      parseAndValidateBackup(
        JSON.stringify(
          makeBackup({
            garageBounds: { lengthMm: -1, widthMm: 2000 } as never,
          }),
        ),
      ),
    ).toThrow(/garagem/i)

    expect(() =>
      parseAndValidateBackup(
        JSON.stringify(makeBackup({ quizBestStreak: -2 })),
      ),
    ).toThrow(/quiz/i)
  })

  it('rejects empty input', () => {
    expect(() => parseAndValidateBackup('')).toThrow(/vazio/i)
    expect(() => parseAndValidateBackup('   ')).toThrow(/vazio/i)
  })
})

describe('importUserData', () => {
  it('replace mode overwrites local data from the backup', () => {
    writeCustomCars([sampleCustomCar('old')])
    saveFavorites([PAIR_C])
    saveHistory([PAIR_C])
    saveGarageBounds({ lengthMm: 4000, widthMm: 2000 })
    window.localStorage.setItem(BEST_STREAK_STORAGE_KEY, '2')

    const car = sampleCustomCar('new')
    const summary = importUserData(
      makeBackup({
        customCars: [car],
        favorites: [PAIR_A],
        history: [PAIR_B],
        garageBounds: { lengthMm: 5200, widthMm: 2500 },
        quizBestStreak: 9,
      }),
      'replace',
    )

    expect(loadCustomCars()).toEqual([car])
    expect(loadFavorites()).toEqual([PAIR_A])
    expect(loadHistory()).toEqual([PAIR_B])
    expect(readSavedGarageBounds()).toEqual({
      lengthMm: 5200,
      widthMm: 2500,
    })
    expect(loadBestStreak()).toBe(9)
    expect(summary.customCars).toBe(1)
    expect(summary.favorites).toBe(1)
    expect(summary.history).toBe(1)
    expect(summary.garageBounds).toBe(true)
    expect(summary.quizBestStreak).toBe(true)
    expect(summary.message).toMatch(/Substituído/)
    expect(summary.message).toMatch(/1 carro customizado/)
  })

  it('replace mode clears local entries when backup sections are empty', () => {
    writeCustomCars([sampleCustomCar()])
    saveFavorites([PAIR_A])
    saveHistory([PAIR_B])
    saveGarageBounds({ lengthMm: 4800, widthMm: 2300 })
    window.localStorage.setItem(BEST_STREAK_STORAGE_KEY, '4')

    const summary = importUserData(makeBackup(), 'replace')

    expect(loadCustomCars()).toEqual([])
    expect(loadFavorites()).toEqual([])
    expect(loadHistory()).toEqual([])
    expect(readSavedGarageBounds()).toBeNull()
    expect(window.localStorage.getItem(BEST_STREAK_STORAGE_KEY)).toBeNull()
    expect(summary.message).toMatch(/nenhum item/i)
  })

  it('merge mode deduplicates by id/key and keeps backup-first order', () => {
    const carOld = sampleCustomCar('shared')
    const carLocalOnly = sampleCustomCar('local')
    writeCustomCars([carOld, carLocalOnly])
    saveFavorites([PAIR_A, PAIR_C])
    saveHistory([PAIR_A])
    saveGarageBounds({ lengthMm: 4500, widthMm: 2200 })
    window.localStorage.setItem(BEST_STREAK_STORAGE_KEY, '5')

    const carIncoming = {
      ...sampleCustomCar('shared'),
      brand: 'Atualizado',
    }
    const carBackupOnly = sampleCustomCar('backup')

    const summary = importUserData(
      makeBackup({
        customCars: [carIncoming, carBackupOnly],
        favorites: [PAIR_B, PAIR_A],
        history: [PAIR_B, PAIR_A],
        garageBounds: { lengthMm: 5100, widthMm: 2450 },
        quizBestStreak: 3,
      }),
      'merge',
    )

    const cars = loadCustomCars()
    expect(cars.map((c) => c.id)).toEqual([
      carIncoming.id,
      carBackupOnly.id,
      carLocalOnly.id,
    ])
    expect(cars[0]?.brand).toBe('Atualizado')

    expect(loadFavorites().map((p) => `${p.carAId}|${p.carBId}`)).toEqual([
      `${PAIR_B.carAId}|${PAIR_B.carBId}`,
      `${PAIR_A.carAId}|${PAIR_A.carBId}`,
      `${PAIR_C.carAId}|${PAIR_C.carBId}`,
    ])
    expect(loadHistory().map((p) => `${p.carAId}|${p.carBId}`)).toEqual([
      `${PAIR_B.carAId}|${PAIR_B.carBId}`,
      `${PAIR_A.carAId}|${PAIR_A.carBId}`,
    ])
    expect(readSavedGarageBounds()).toEqual({
      lengthMm: 5100,
      widthMm: 2450,
    })
    // Merge keeps the higher quiz streak.
    expect(loadBestStreak()).toBe(5)
    expect(summary.mode).toBe('merge')
    expect(summary.message).toMatch(/Restaurado/)
  })

  it('merge keeps existing garage/quiz when backup omits them', () => {
    saveGarageBounds({ lengthMm: 4800, widthMm: 2300 })
    window.localStorage.setItem(BEST_STREAK_STORAGE_KEY, '8')

    importUserData(
      makeBackup({
        favorites: [PAIR_A],
        garageBounds: null,
        quizBestStreak: null,
      }),
      'merge',
    )

    expect(readSavedGarageBounds()).toEqual({
      lengthMm: 4800,
      widthMm: 2300,
    })
    expect(loadBestStreak()).toBe(8)
    expect(loadFavorites()).toEqual([PAIR_A])
  })

  it('round-trips export → parse → import', () => {
    const car = sampleCustomCar('round')
    writeCustomCars([car])
    saveFavorites([PAIR_A])
    saveHistory([PAIR_B])
    saveGarageBounds({ lengthMm: 4900, widthMm: 2350, minMarginMm: 50 })
    window.localStorage.setItem(BEST_STREAK_STORAGE_KEY, '11')

    const exported = exportUserData(new Date('2026-12-21T00:00:00.000Z'))
    const json = serializeUserDataBackup(exported)

    window.localStorage.clear()
    expect(loadCustomCars()).toEqual([])

    const parsed = parseAndValidateBackup(json)
    importUserData(parsed, 'replace')

    expect(loadCustomCars()).toEqual([car])
    expect(loadFavorites()).toEqual([PAIR_A])
    expect(loadHistory()).toEqual([PAIR_B])
    expect(readSavedGarageBounds()).toEqual({
      lengthMm: 4900,
      widthMm: 2350,
      minMarginMm: 50,
    })
    expect(loadBestStreak()).toBe(11)
    expect(window.localStorage.getItem(CUSTOM_CARS_STORAGE_KEY)).toBeTruthy()
    expect(
      window.localStorage.getItem(COMPARISON_FAVORITES_STORAGE_KEY),
    ).toBeTruthy()
    expect(
      window.localStorage.getItem(COMPARISON_HISTORY_STORAGE_KEY),
    ).toBeTruthy()
    expect(
      window.localStorage.getItem(CATALOG_GARAGE_BOUNDS_STORAGE_KEY),
    ).toBeTruthy()
  })
})
