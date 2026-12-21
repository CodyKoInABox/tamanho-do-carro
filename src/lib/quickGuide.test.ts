import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  QUICK_GUIDE_SEEN_STORAGE_KEY,
  QUICK_GUIDE_STEP_COUNT,
  QUICK_GUIDE_STEPS,
  clampQuickGuideStep,
  getQuickGuideStep,
  hasSeenQuickGuide,
  markQuickGuideSeen,
} from './quickGuide'

beforeEach(() => {
  window.localStorage.clear()
})

afterEach(() => {
  window.localStorage.clear()
  vi.restoreAllMocks()
})

describe('QUICK_GUIDE_STEPS', () => {
  it('tem exatamente 4 passos com títulos e corpos em português', () => {
    expect(QUICK_GUIDE_STEP_COUNT).toBe(4)
    expect(QUICK_GUIDE_STEPS).toHaveLength(4)

    for (const step of QUICK_GUIDE_STEPS) {
      expect(step.id.length).toBeGreaterThan(0)
      expect(step.title.length).toBeGreaterThan(0)
      expect(step.body.length).toBeGreaterThan(0)
      expect(step.actionLabel).toBe('Testar agora')
      expect(step.actionId).toBeTruthy()
    }

    expect(QUICK_GUIDE_STEPS[0]?.title).toMatch(/Sobreposição/i)
    expect(QUICK_GUIDE_STEPS[1]?.title).toMatch(/Garagem/i)
    expect(QUICK_GUIDE_STEPS[2]?.title).toMatch(/Porta-malas/i)
    expect(QUICK_GUIDE_STEPS[3]?.title).toMatch(/Atalhos/i)
    expect(QUICK_GUIDE_STEPS[3]?.body).toMatch(/Ctrl\+K/)
  })
})

describe('clampQuickGuideStep / getQuickGuideStep', () => {
  it('prende o índice nos limites do tour', () => {
    expect(clampQuickGuideStep(-3)).toBe(0)
    expect(clampQuickGuideStep(0)).toBe(0)
    expect(clampQuickGuideStep(3)).toBe(3)
    expect(clampQuickGuideStep(99)).toBe(3)
    expect(clampQuickGuideStep(Number.NaN)).toBe(0)
  })

  it('devolve o passo correspondente ao índice clampado', () => {
    expect(getQuickGuideStep(0).id).toBe('overlay')
    expect(getQuickGuideStep(2).id).toBe('cargo-seats')
    expect(getQuickGuideStep(100).id).toBe('shortcuts-share')
  })
})

describe('hasSeenQuickGuide / markQuickGuideSeen', () => {
  it('começa como não visto e persiste após marcar', () => {
    expect(hasSeenQuickGuide()).toBe(false)
    markQuickGuideSeen()
    expect(hasSeenQuickGuide()).toBe(true)
    expect(window.localStorage.getItem(QUICK_GUIDE_SEEN_STORAGE_KEY)).toBe('1')
  })

  it('trata valor diferente de "1" como não visto', () => {
    window.localStorage.setItem(QUICK_GUIDE_SEEN_STORAGE_KEY, 'yes')
    expect(hasSeenQuickGuide()).toBe(false)
  })

  it('falha aberto (visto) quando localStorage lança', () => {
    const getItem = vi
      .spyOn(Storage.prototype, 'getItem')
      .mockImplementation(() => {
        throw new Error('blocked')
      })
    expect(hasSeenQuickGuide()).toBe(true)
    getItem.mockRestore()

    const setItem = vi
      .spyOn(Storage.prototype, 'setItem')
      .mockImplementation(() => {
        throw new Error('quota')
      })
    expect(() => markQuickGuideSeen()).not.toThrow()
    setItem.mockRestore()
  })
})
