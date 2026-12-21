import { CarFront, CircleHelp, Keyboard, Moon, Search, Sun, X } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { CarSelectorBar } from './components/CarSelectorBar'
import { CatalogExplorer } from './components/CatalogExplorer'
import { ClearanceSimulatorCard } from './components/ClearanceSimulatorCard'
import {
  CommandPalette,
  type CommandNavTarget,
} from './components/CommandPalette'
import {
  ComparisonCanvas,
  type ComparisonMode,
} from './components/ComparisonCanvas'
import { ComparisonHistoryBar } from './components/ComparisonHistoryBar'
import { GarageFitChecker } from './components/GarageFitChecker'
import { KeyboardShortcutsModal } from './components/KeyboardShortcutsModal'
import { QuickGuideModal } from './components/QuickGuideModal'
import { MinhaGaragem } from './components/MinhaGaragem'
import {
  MultiCarLineup,
  type LineupLayout,
} from './components/MultiCarLineup'
import { PhotoCalibrationModal } from './components/PhotoCalibrationModal'
import { ReferencePhotoStrip } from './components/ReferencePhotoStrip'
import { SimilarCarsSection } from './components/SimilarCarsSection'
import { SpecsTable } from './components/SpecsTable'
import { TrunkAndAgilityCard } from './components/TrunkAndAgilityCard'
import { comparisonPresets } from './data/presets'
import { useCustomCars } from './hooks/useCustomCars'
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts'
import type { CarView } from './lib/carGraphic'
import {
  hasCustomPhoto,
  loadAllCustomPhotos,
  mergeCarWithCustomPhotos,
  toCustomPhotoView,
} from './lib/customPhotoStorage'
import {
  clearHistory,
  loadFavorites,
  loadHistory,
  recordComparison,
  saveFavorites,
  saveHistory,
  toggleFavoritePair,
  type ComparisonPair,
} from './lib/comparisonHistory'
import {
  clearRecentComparisons,
  loadRecentComparisons,
  loadSavedCarIds,
  recordRecentComparison,
  removeSavedCarId,
  toggleSavedCarId,
  type RecentComparison,
} from './lib/garageStorage'
import {
  hasSeenQuickGuide,
  markQuickGuideSeen,
  type QuickGuideActionId,
} from './lib/quickGuide'
import { initTheme, toggleTheme, type Theme } from './lib/theme'
import {
  appModeToTab,
  appTabToMode,
  buildLineupShareableUrl,
  buildShareableUrl,
  lineupLayoutFromParam,
  lineupLayoutToParam,
  parseAppState,
  pickRandomCarPair,
  syncAppUrl,
  type AppUrlState,
  type GarageUrlState,
} from './lib/urlState'
import type { CarModel } from './types/car'

type AppMode = 'compare' | 'lineup' | 'explore'

function resolvePair(
  car1Id: string,
  car2Id: string,
  resolveCar: (id: string) => CarModel | undefined,
): [CarModel, CarModel] | null {
  const a = resolveCar(car1Id)
  const b = resolveCar(car2Id)
  if (!a || !b) return null
  return [a, b]
}

function matchingPresetId(car1Id: string, car2Id: string): string | null {
  const match = comparisonPresets.find(
    (preset) =>
      (preset.carIds[0] === car1Id && preset.carIds[1] === car2Id) ||
      (preset.carIds[0] === car2Id && preset.carIds[1] === car1Id),
  )
  return match?.id ?? null
}

function readInitialState(): AppUrlState {
  if (typeof window === 'undefined') {
    return parseAppState('')
  }
  return parseAppState(window.location.search)
}

function App() {
  const initial = useMemo(() => readInitialState(), [])
  const [car1Id, setCar1Id] = useState(initial.comparison.car1Id)
  const [car2Id, setCar2Id] = useState(initial.comparison.car2Id)
  const [view, setView] = useState<CarView>(initial.comparison.view)
  const [mode, setMode] = useState<ComparisonMode>(initial.comparison.mode)
  const [appMode, setAppMode] = useState<AppMode>(() =>
    appTabToMode(initial.tab),
  )
  const [lineupCarIds, setLineupCarIds] = useState<string[]>(
    () => initial.lineup.carIds,
  )
  const [lineupView, setLineupView] = useState<CarView>(initial.lineup.view)
  const [lineupLayout, setLineupLayout] = useState<LineupLayout>(() =>
    lineupLayoutFromParam(initial.lineup.layout),
  )
  const [theme, setThemeState] = useState<Theme>(() => initTheme())
  const [savedCarIds, setSavedCarIds] = useState<string[]>(() =>
    loadSavedCarIds(),
  )
  const [recentComparisons, setRecentComparisons] = useState<
    RecentComparison[]
  >(() => loadRecentComparisons())
  const [comparisonHistory, setComparisonHistory] = useState<ComparisonPair[]>(
    () => loadHistory(),
  )
  const [comparisonFavorites, setComparisonFavorites] = useState<
    ComparisonPair[]
  >(() => loadFavorites())
  const [customPhotoRevision, setCustomPhotoRevision] = useState(0)
  const [calibrateCarId, setCalibrateCarId] = useState<string | null>(null)
  const [shortcutsOpen, setShortcutsOpen] = useState(false)
  const [quickGuideOpen, setQuickGuideOpen] = useState(false)
  const [welcomeChipVisible, setWelcomeChipVisible] = useState(
    () => !hasSeenQuickGuide(),
  )
  const [guideScrollTarget, setGuideScrollTarget] = useState<string | null>(
    null,
  )
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false)
  const [pickerSlot, setPickerSlot] = useState<1 | 2 | null>(null)
  const [garageFocus, setGarageFocus] = useState(initial.tab === 'garagem')
  const [exploreAnchor, setExploreAnchor] = useState<
    'catalogo' | 'rankings' | null
  >(null)
  const [garageUrlState, setGarageUrlState] = useState<GarageUrlState>(
    initial.garage,
  )

  const { allCars, upsertCar, deleteCustomCar, getById } = useCustomCars()

  useEffect(() => {
    if (!garageFocus) return
    const frame = window.requestAnimationFrame(() => {
      document
        .getElementById('garage-fit-checker')
        ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    })
    return () => window.cancelAnimationFrame(frame)
  }, [garageFocus])

  useEffect(() => {
    if (!guideScrollTarget || appMode !== 'compare') return
    const frame = window.requestAnimationFrame(() => {
      document
        .querySelector(`[data-testid="${guideScrollTarget}"]`)
        ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      setGuideScrollTarget(null)
    })
    return () => window.cancelAnimationFrame(frame)
  }, [guideScrollTarget, appMode])

  useEffect(() => {
    if (!exploreAnchor || appMode !== 'explore') return
    const targetId =
      exploreAnchor === 'rankings' ? 'rankings-titulo' : 'catalogo-titulo'
    const frame = window.requestAnimationFrame(() => {
      document
        .getElementById(targetId)
        ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      setExploreAnchor(null)
    })
    return () => window.cancelAnimationFrame(frame)
  }, [exploreAnchor, appMode])

  // Cmd/Ctrl+K toggles the global command palette (ignored by letter shortcuts).
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey)) return
      if (event.key.toLowerCase() !== 'k') return
      event.preventDefault()
      setCommandPaletteOpen((open) => !open)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const pair = useMemo(() => {
    const resolved = resolvePair(car1Id, car2Id, getById)
    if (!resolved) return null
    return [
      mergeCarWithCustomPhotos(resolved[0]),
      mergeCarWithCustomPhotos(resolved[1]),
    ] as [CarModel, CarModel]
    // customPhotoRevision forces re-merge after local photo apply/remove.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- revision bump
  }, [car1Id, car2Id, customPhotoRevision, getById])

  const localPhotoCarIds = useMemo(() => {
    const ids: string[] = []
    for (const id of [car1Id, car2Id, ...lineupCarIds]) {
      if (
        hasCustomPhoto(id, 'side') ||
        hasCustomPhoto(id, 'front') ||
        hasCustomPhoto(id, 'rear')
      ) {
        if (!ids.includes(id)) ids.push(id)
      }
    }
    for (const key of Object.keys(loadAllCustomPhotos())) {
      const id = key.split(':')[0]
      if (id && !ids.includes(id)) ids.push(id)
    }
    return ids
    // eslint-disable-next-line react-hooks/exhaustive-deps -- revision bump
  }, [car1Id, car2Id, lineupCarIds, customPhotoRevision])

  const calibrateCar = useMemo(() => {
    if (!calibrateCarId) return null
    const fromPair = pair?.find((car) => car.id === calibrateCarId)
    if (fromPair) return fromPair
    const fromCatalog = getById(calibrateCarId)
    return fromCatalog ? mergeCarWithCustomPhotos(fromCatalog) : null
    // eslint-disable-next-line react-hooks/exhaustive-deps -- revision bump
  }, [calibrateCarId, pair, customPhotoRevision, getById])

  function handlePersistCustomCar(car: CarModel) {
    upsertCar(car)
  }

  function handleDeleteCustomCar(carId: string) {
    deleteCustomCar(carId)
    if (car1Id === carId || car2Id === carId) {
      const fallback = allCars.find((car) => car.id !== carId)
      if (car1Id === carId && fallback) setCar1Id(fallback.id)
      if (car2Id === carId && fallback) {
        const other =
          allCars.find((car) => car.id !== carId && car.id !== fallback.id) ??
          fallback
        setCar2Id(other.id)
      }
    }
    setLineupCarIds((ids) => ids.filter((id) => id !== carId))
  }

  const activePresetId = matchingPresetId(car1Id, car2Id)
  const activePreset = comparisonPresets.find((p) => p.id === activePresetId)

  function bumpCustomPhotos() {
    setCustomPhotoRevision((tick) => tick + 1)
  }

  useEffect(() => {
    const tab =
      garageFocus && appMode === 'compare'
        ? ('garagem' as const)
        : appModeToTab(appMode)
    syncAppUrl({
      tab,
      comparison: { car1Id, car2Id, view, mode },
      lineup: {
        carIds: lineupCarIds,
        view: lineupView,
        layout: lineupLayoutToParam(lineupLayout),
      },
      garage: garageUrlState,
    })
  }, [
    appMode,
    car1Id,
    car2Id,
    view,
    mode,
    lineupCarIds,
    lineupView,
    lineupLayout,
    garageFocus,
    garageUrlState,
  ])

  function validCarIds(): string[] {
    return allCars.map((car) => car.id)
  }

  function rememberComparison(next1: string, next2: string) {
    if (!getById(next1) || !getById(next2) || next1 === next2) return
    setRecentComparisons(recordRecentComparison(next1, next2))
    setComparisonHistory((prev) => {
      const next = recordComparison(prev, next1, next2)
      return saveHistory(next, validCarIds())
    })
  }

  function handleToggleFavoritePair() {
    if (!getById(car1Id) || !getById(car2Id) || car1Id === car2Id) return
    setComparisonFavorites((prev) => {
      const next = toggleFavoritePair(prev, car1Id, car2Id)
      return saveFavorites(next, validCarIds())
    })
  }

  function handleSelectHistoryPair(nextA: string, nextB: string) {
    setCar1Id(nextA)
    setCar2Id(nextB)
    rememberComparison(nextA, nextB)
    setAppMode('compare')
  }

  function handleClearComparisonHistory() {
    setComparisonHistory(clearHistory())
  }

  function handleToggleTheme() {
    setThemeState(toggleTheme())
  }

  function handleToggleSaved(carId: string) {
    setSavedCarIds(toggleSavedCarId(carId).ids)
  }

  function handleRemoveSaved(carId: string) {
    setSavedCarIds(removeSavedCarId(carId))
  }

  function handleRestoreComparison(recent: RecentComparison) {
    setCar1Id(recent.car1Id)
    setCar2Id(recent.car2Id)
    rememberComparison(recent.car1Id, recent.car2Id)
    setAppMode('compare')
  }

  function handleClearRecent() {
    setRecentComparisons(clearRecentComparisons())
  }

  function changeCar1(nextId: string) {
    setCar1Id(nextId)
    rememberComparison(nextId, car2Id)
  }

  function changeCar2(nextId: string) {
    setCar2Id(nextId)
    rememberComparison(car1Id, nextId)
  }

  function applyPreset(presetId: string) {
    const preset = comparisonPresets.find((p) => p.id === presetId)
    if (!preset) return
    setCar1Id(preset.carIds[0])
    setCar2Id(preset.carIds[1])
    rememberComparison(preset.carIds[0], preset.carIds[1])
  }

  function swapCars() {
    setCar1Id(car2Id)
    setCar2Id(car1Id)
    rememberComparison(car2Id, car1Id)
  }

  function pickRandom() {
    const [next1, next2] = pickRandomCarPair()
    setCar1Id(next1)
    setCar2Id(next2)
    rememberComparison(next1, next2)
  }

  function useAsCar1(nextId: string) {
    setCar1Id(nextId)
    rememberComparison(nextId, car2Id)
    setAppMode('compare')
  }

  function useAsCar2(nextId: string) {
    setCar2Id(nextId)
    rememberComparison(car1Id, nextId)
    setAppMode('compare')
  }

  async function copyShareLink() {
    const url = buildShareableUrl({ car1Id, car2Id, view, mode })
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(url)
      return
    }
    // Fallback for environments without the Clipboard API.
    window.prompt('Copie o link da comparação:', url)
  }

  async function copyLineupShareLink() {
    const url = buildLineupShareableUrl({
      carIds: lineupCarIds,
      view: lineupView,
      layout: lineupLayoutToParam(lineupLayout),
    })
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(url)
      return
    }
    window.prompt('Copie o link da linha:', url)
  }

  function compareLineupFirstTwo(next1: string, next2: string) {
    setCar1Id(next1)
    setCar2Id(next2)
    rememberComparison(next1, next2)
    setAppMode('compare')
  }

  function addCarToLineup(carId: string) {
    setLineupCarIds((current) => {
      if (current.includes(carId)) return current
      if (current.length < 4) return [...current, carId]
      return [...current.slice(0, -1), carId]
    })
    setGarageFocus(false)
    setAppMode('lineup')
  }

  function handleCommandNavigate(target: CommandNavTarget) {
    if (target === 'comparar') {
      setGarageFocus(false)
      setAppMode('compare')
      return
    }
    if (target === 'linha') {
      setGarageFocus(false)
      setAppMode('lineup')
      return
    }
    if (target === 'garagem') {
      setAppMode('compare')
      setGarageFocus(true)
      return
    }
    if (target === 'catalogo') {
      setGarageFocus(false)
      setExploreAnchor('catalogo')
      setAppMode('explore')
      return
    }
    setGarageFocus(false)
    setExploreAnchor('rankings')
    setAppMode('explore')
  }

  function handlePaletteSelectCarA(carId: string) {
    setGarageFocus(false)
    setCar1Id(carId)
    rememberComparison(carId, car2Id)
    setAppMode('compare')
  }

  function handlePaletteSelectCarB(carId: string) {
    setGarageFocus(false)
    setCar2Id(carId)
    rememberComparison(car1Id, carId)
    setAppMode('compare')
  }

  function handlePaletteSwap() {
    setGarageFocus(false)
    setAppMode('compare')
    swapCars()
  }

  function openQuickGuide() {
    setWelcomeChipVisible(false)
    setQuickGuideOpen(true)
  }

  function dismissWelcomeChip() {
    markQuickGuideSeen()
    setWelcomeChipVisible(false)
  }

  function handleQuickGuideAction(actionId: QuickGuideActionId) {
    setQuickGuideOpen(false)
    setWelcomeChipVisible(false)

    if (actionId === 'overlay') {
      setGarageFocus(false)
      setAppMode('compare')
      setMode('overlay')
      setGuideScrollTarget('comparison-canvas')
      return
    }

    if (actionId === 'garage-tools') {
      setAppMode('compare')
      setGarageFocus(true)
      return
    }

    if (actionId === 'cargo-seats') {
      setGarageFocus(false)
      setAppMode('compare')
      setGuideScrollTarget('trunk-and-agility-card')
      return
    }

    // shortcuts-share — open global search (Ctrl+K) after a tick so the tour
    // dialog can finish closing first.
    setGarageFocus(false)
    setAppMode('lineup')
    window.setTimeout(() => setCommandPaletteOpen(true), 0)
  }

  function handlePaletteRandom() {
    setGarageFocus(false)
    setAppMode('compare')
    pickRandom()
  }

  useKeyboardShortcuts({
    helpOpen: shortcutsOpen,
    otherModalOpen:
      pickerSlot !== null || calibrateCarId !== null || commandPaletteOpen,
    handlers: {
      onViewSide: () => {
        if (appMode === 'lineup') setLineupView('side')
        else {
          setAppMode('compare')
          setView('side')
        }
      },
      onViewFront: () => {
        if (appMode === 'lineup') setLineupView('front')
        else {
          setAppMode('compare')
          setView('front')
        }
      },
      onViewRear: () => {
        if (appMode === 'lineup') setLineupView('rear')
        else {
          setAppMode('compare')
          setView('rear')
        }
      },
      onViewTop: () => {
        if (appMode === 'lineup') setLineupView('top')
        else {
          setAppMode('compare')
          setView('top')
        }
      },
      onSwap: () => {
        if (appMode !== 'compare') setAppMode('compare')
        swapCars()
      },
      onToggleOverlay: () => {
        if (appMode !== 'compare') setAppMode('compare')
        setMode((current) =>
          current === 'overlay' ? 'side-by-side' : 'overlay',
        )
      },
      onRandom: () => {
        if (appMode !== 'compare') setAppMode('compare')
        pickRandom()
      },
      onOpenCarA: () => {
        if (appMode !== 'compare') setAppMode('compare')
        setPickerSlot(1)
      },
      onOpenCarB: () => {
        if (appMode !== 'compare') setAppMode('compare')
        setPickerSlot(2)
      },
      onToggleHelp: () => setShortcutsOpen((open) => !open),
      onCloseHelp: () => setShortcutsOpen(false),
    },
  })

  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-[var(--color-border)] bg-[color-mix(in_oklab,var(--color-surface)_82%,transparent)] backdrop-blur-md">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-5 py-4 sm:px-8">
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <span
                className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[var(--color-accent-soft)] text-[var(--color-accent)]"
                aria-hidden="true"
              >
                <CarFront className="size-5" strokeWidth={2.25} />
              </span>
              <div className="animate-fade-up min-w-0">
                <p className="font-display text-lg font-bold tracking-tight text-[var(--color-ink)] sm:text-xl">
                  Tamanho do Carro
                </p>
                <p className="text-sm text-[var(--color-muted)]">
                  Compare o tamanho dos carros brasileiros visualmente
                </p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={() => setCommandPaletteOpen(true)}
                aria-label="Abrir paleta de comandos"
                title="Buscar (Ctrl+K)"
                data-testid="command-palette-trigger"
                className="inline-flex h-10 max-w-full items-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 text-sm text-[var(--color-muted)] transition hover:bg-[var(--color-accent-soft)] hover:text-[var(--color-accent)] sm:px-3"
              >
                <Search
                  className="size-4 shrink-0"
                  aria-hidden="true"
                  strokeWidth={2.25}
                />
                <span className="hidden truncate sm:inline">
                  Buscar (Ctrl+K)
                </span>
                <kbd className="inline-flex items-center rounded-md border border-[var(--color-border)] bg-[var(--color-bg)] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[var(--color-ink)] sm:hidden">
                  ⌘K
                </kbd>
              </button>
              <button
                type="button"
                onClick={openQuickGuide}
                aria-label="Guia rápido"
                title="Guia rápido"
                data-testid="quick-guide-button"
                className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-ink)] transition hover:bg-[var(--color-accent-soft)] hover:text-[var(--color-accent)]"
              >
                <CircleHelp
                  className="size-5"
                  aria-hidden="true"
                  strokeWidth={2.25}
                />
              </button>
              <button
                type="button"
                onClick={() => setShortcutsOpen(true)}
                aria-label="Atalhos de teclado"
                title="Atalhos de teclado (?)"
                data-testid="keyboard-shortcuts-button"
                className="hidden size-10 items-center justify-center rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-ink)] transition hover:bg-[var(--color-accent-soft)] hover:text-[var(--color-accent)] sm:inline-flex"
              >
                <Keyboard
                  className="size-5"
                  aria-hidden="true"
                  strokeWidth={2.25}
                />
              </button>
              <button
                type="button"
                onClick={handleToggleTheme}
                aria-label="Alternar tema claro/escuro"
                aria-pressed={theme === 'dark'}
                title={theme === 'dark' ? 'Tema escuro' : 'Tema claro'}
                data-testid="theme-toggle"
                className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-ink)] transition hover:bg-[var(--color-accent-soft)] hover:text-[var(--color-accent)]"
              >
                {theme === 'dark' ? (
                  <Sun
                    className="size-5"
                    aria-hidden="true"
                    strokeWidth={2.25}
                  />
                ) : (
                  <Moon
                    className="size-5"
                    aria-hidden="true"
                    strokeWidth={2.25}
                  />
                )}
              </button>
            </div>
          </div>

          <nav
            className="flex gap-1 overflow-x-auto rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-1"
            aria-label="Modo principal"
            data-testid="app-mode-tabs"
          >
            <ModeTab
              active={appMode === 'compare'}
              onClick={() => {
                setGarageFocus(false)
                setAppMode('compare')
              }}
              label="Comparar"
              testId="tab-compare"
            />
            <ModeTab
              active={appMode === 'lineup'}
              onClick={() => {
                setGarageFocus(false)
                setAppMode('lineup')
              }}
              label="Linha (até 4)"
              testId="tab-lineup"
            />
            <ModeTab
              active={appMode === 'explore'}
              onClick={() => {
                setGarageFocus(false)
                setAppMode('explore')
              }}
              label="Explorar catálogo"
              testId="tab-explore"
            />
          </nav>
        </div>
      </header>

      {welcomeChipVisible ? (
        <div
          className="border-b border-[var(--color-border)] bg-[color-mix(in_oklab,var(--color-accent-soft)_70%,var(--color-surface))]"
          data-testid="quick-guide-welcome-chip"
        >
          <div className="mx-auto flex w-full max-w-6xl items-center gap-3 px-5 py-2 sm:px-8">
            <p className="min-w-0 flex-1 truncate text-sm text-[var(--color-ink)]">
              Novo por aqui? Veja o{' '}
              <button
                type="button"
                onClick={openQuickGuide}
                className="font-semibold text-[var(--color-accent)] underline-offset-2 hover:underline"
                data-testid="quick-guide-welcome-open"
              >
                guia rápido
              </button>{' '}
              das ferramentas.
            </p>
            <button
              type="button"
              onClick={dismissWelcomeChip}
              className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg text-[var(--color-muted)] transition hover:bg-[var(--color-surface)] hover:text-[var(--color-accent)]"
              aria-label="Dispensar dica de boas-vindas"
              data-testid="quick-guide-welcome-dismiss"
            >
              <X className="size-4" aria-hidden="true" strokeWidth={2.25} />
            </button>
          </div>
        </div>
      ) : null}

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-5 py-10 sm:px-8 sm:py-14">
        {appMode === 'explore' ? (
          <CatalogExplorer
            catalog={allCars}
            onUseAsCar1={useAsCar1}
            onUseAsCar2={useAsCar2}
            onComparePair={compareLineupFirstTwo}
            onOpenLineup={(carIds) => {
              setLineupCarIds(carIds.slice(0, 4))
              setGarageFocus(false)
              setAppMode('lineup')
            }}
            onAddToLineup={addCarToLineup}
            savedCarIds={savedCarIds}
            onToggleSaved={handleToggleSaved}
          />
        ) : appMode === 'lineup' ? (
          <div className="animate-fade-up-delay flex flex-1 flex-col">
            <MultiCarLineup
              carIds={lineupCarIds}
              onCarIdsChange={setLineupCarIds}
              view={lineupView}
              onViewChange={setLineupView}
              layout={lineupLayout}
              onLayoutChange={setLineupLayout}
              onCopyLink={copyLineupShareLink}
              onCompareFirstTwo={compareLineupFirstTwo}
              customPhotoRevision={customPhotoRevision}
              onCustomPhotosChange={bumpCustomPhotos}
              catalog={allCars}
              resolveCar={getById}
              onPersistCustomCar={handlePersistCustomCar}
              onDeleteCustomCar={handleDeleteCustomCar}
            />
          </div>
        ) : (
          <section
            aria-labelledby="comparacao-titulo"
            className="animate-fade-up-delay flex flex-1 flex-col gap-6"
          >
            <div>
              <h1
                id="comparacao-titulo"
                className="font-display text-3xl font-bold tracking-tight text-[var(--color-ink)] sm:text-4xl"
              >
                Comparação visual
              </h1>
              <p className="mt-3 max-w-2xl text-base text-[var(--color-muted)] sm:text-lg">
                Sobreponha ou coloque lado a lado em escala real — comprimento,
                largura e altura fiéis aos milímetros oficiais do mercado
                brasileiro.
              </p>
            </div>

            <div>
              <p className="mb-2 text-sm font-medium text-[var(--color-muted)]">
                Comparações populares
              </p>
              <div
                className="flex gap-2 overflow-x-auto pb-1"
                role="group"
                aria-label="Presets de comparação"
              >
                {comparisonPresets.map((preset) => {
                  const active = preset.id === activePresetId
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => applyPreset(preset.id)}
                      aria-pressed={active}
                      className={
                        active
                          ? 'shrink-0 rounded-full bg-[var(--color-accent)] px-3.5 py-1.5 text-sm font-semibold text-[var(--color-on-accent)]'
                          : 'shrink-0 rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-1.5 text-sm font-medium text-[var(--color-muted)] transition hover:border-[var(--color-accent)] hover:text-[var(--color-ink)]'
                      }
                    >
                      {preset.title}
                    </button>
                  )
                })}
              </div>
              {activePreset && (
                <p className="mt-2 text-sm text-[var(--color-muted)]">
                  {activePreset.description}
                </p>
              )}
            </div>

            {pair ? (
              <>
                <CarSelectorBar
                  car1={pair[0]}
                  car2={pair[1]}
                  onChangeCar1={changeCar1}
                  onChangeCar2={changeCar2}
                  onSwap={swapCars}
                  onRandom={pickRandom}
                  onCopyLink={copyShareLink}
                  savedCarIds={savedCarIds}
                  onToggleSaved={handleToggleSaved}
                  onCalibratePhoto={setCalibrateCarId}
                  localPhotoCarIds={localPhotoCarIds}
                  pickerSlot={pickerSlot}
                  onPickerSlotChange={setPickerSlot}
                  catalog={allCars}
                  onPersistCustomCar={handlePersistCustomCar}
                  onDeleteCustomCar={handleDeleteCustomCar}
                />
                <ComparisonHistoryBar
                  carAId={car1Id}
                  carBId={car2Id}
                  history={comparisonHistory}
                  favorites={comparisonFavorites}
                  resolveCar={getById}
                  onSelectPair={handleSelectHistoryPair}
                  onToggleFavorite={handleToggleFavoritePair}
                  onClearHistory={handleClearComparisonHistory}
                />
                <MinhaGaragem
                  savedCarIds={savedCarIds}
                  recentComparisons={recentComparisons}
                  onUseAsCar1={useAsCar1}
                  onUseAsCar2={useAsCar2}
                  onRemoveSaved={handleRemoveSaved}
                  onRestoreComparison={handleRestoreComparison}
                  onClearRecent={handleClearRecent}
                  resolveCar={getById}
                />
                <ComparisonCanvas
                  car1={pair[0]}
                  car2={pair[1]}
                  view={view}
                  onViewChange={setView}
                  mode={mode}
                  onModeChange={setMode}
                />
                <ReferencePhotoStrip
                  car1={pair[0]}
                  car2={pair[1]}
                  onCalibratePhoto={setCalibrateCarId}
                />
                <div className="mt-2 flex flex-col gap-8">
                  <SpecsTable car1={pair[0]} car2={pair[1]} />
                  <TrunkAndAgilityCard car1={pair[0]} car2={pair[1]} />
                  <ClearanceSimulatorCard car1={pair[0]} car2={pair[1]} />
                  <SimilarCarsSection
                    car1={pair[0]}
                    car2={pair[1]}
                    catalog={allCars}
                    onCompareWithCar1={useAsCar1}
                    onCompareWithCar2={useAsCar2}
                  />
                  <GarageFitChecker
                    car1={pair[0]}
                    car2={pair[1]}
                    initialGarage={initial.garage}
                    comparisonUrl={{ car1Id, car2Id, view, mode }}
                    onGarageChange={setGarageUrlState}
                  />
                </div>
              </>
            ) : (
              <p className="rounded-2xl border border-dashed border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-8 text-center text-sm text-[var(--color-muted)]">
                Não foi possível carregar os modelos selecionados.
              </p>
            )}
          </section>
        )}
      </main>

      {calibrateCar && (
        <PhotoCalibrationModal
          key={`compare-photo-${calibrateCar.id}-${toCustomPhotoView(
            appMode === 'lineup' ? lineupView : view,
          )}`}
          open
          car={calibrateCar}
          initialView={toCustomPhotoView(
            appMode === 'lineup' ? lineupView : view,
          )}
          onClose={() => setCalibrateCarId(null)}
          onApplied={() => bumpCustomPhotos()}
        />
      )}

      <KeyboardShortcutsModal
        open={shortcutsOpen}
        onClose={() => setShortcutsOpen(false)}
      />

      {quickGuideOpen ? (
        <QuickGuideModal
          open
          onClose={() => setQuickGuideOpen(false)}
          onAction={handleQuickGuideAction}
        />
      ) : null}

      {commandPaletteOpen ? (
        <CommandPalette
          open
          onClose={() => setCommandPaletteOpen(false)}
          catalog={allCars}
          theme={theme}
          onSelectCarA={handlePaletteSelectCarA}
          onSelectCarB={handlePaletteSelectCarB}
          onAddToLineup={addCarToLineup}
          onNavigate={handleCommandNavigate}
          onSwap={handlePaletteSwap}
          onRandom={handlePaletteRandom}
          onToggleTheme={handleToggleTheme}
        />
      ) : null}
    </div>
  )
}

function ModeTab({
  active,
  onClick,
  label,
  testId,
}: {
  active: boolean
  onClick: () => void
  label: string
  testId: string
}) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onClick}
      data-testid={testId}
      className={
        active
          ? 'flex-1 whitespace-nowrap rounded-lg bg-[var(--color-accent)] px-3 py-2 text-sm font-semibold text-[var(--color-on-accent)]'
          : 'flex-1 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium text-[var(--color-muted)] transition hover:text-[var(--color-ink)]'
      }
    >
      {label}
    </button>
  )
}

export default App
