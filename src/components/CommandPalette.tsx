import { ArrowLeftRight, CarFront, Dices, Moon, Search, Sun } from 'lucide-react'
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from 'react'
import { matchesSmartSearch } from '../lib/catalogSearch'
import { formatProportionalDims } from '../lib/format'
import type { CarModel } from '../types/car'

export type CommandNavTarget =
  | 'comparar'
  | 'linha'
  | 'garagem'
  | 'catalogo'
  | 'rankings'

export interface CommandPaletteProps {
  open: boolean
  onClose: () => void
  catalog: readonly CarModel[]
  /** Sets Carro A and switches to Comparar. */
  onSelectCarA: (carId: string) => void
  /** Sets Carro B and switches to Comparar. */
  onSelectCarB: (carId: string) => void
  /** Adds to Multi-Car Lineup and switches to Linha. */
  onAddToLineup: (carId: string) => void
  onNavigate: (target: CommandNavTarget) => void
  onSwap: () => void
  onRandom: () => void
  onToggleTheme: () => void
  /** Current theme — used for the theme action label/icon. */
  theme?: 'light' | 'dark'
  /** Max car results shown (default 8). */
  maxCarResults?: number
}

type PaletteItem =
  | {
      kind: 'nav'
      id: string
      target: CommandNavTarget
      label: string
      keywords: string[]
    }
  | {
      kind: 'action'
      id: string
      label: string
      keywords: string[]
      run: () => void
    }
  | {
      kind: 'car'
      id: string
      car: CarModel
    }

const MAX_CAR_RESULTS_DEFAULT = 8

function carLabel(car: CarModel): string {
  return `${car.brand} ${car.model}`
}

function matchesKeywords(query: string, keywords: readonly string[]): boolean {
  const trimmed = query.trim().toLowerCase()
  if (!trimmed) return true
  const tokens = trimmed.split(/\s+/).filter(Boolean)
  const haystack = keywords.join(' ').toLowerCase()
  return tokens.every((token) =>
    keywords.some(
      (keyword) =>
        keyword.toLowerCase().includes(token) || haystack.includes(token),
    ),
  )
}

/**
 * Global command palette: smart catalog search + quick navigation/actions.
 * Opens via Cmd/Ctrl+K or the header trigger; closes on Escape / backdrop.
 *
 * Mount fresh when opening (parent should unmount while closed) so query and
 * highlight start clean without reset effects.
 */
export function CommandPalette({
  open,
  onClose,
  catalog,
  onSelectCarA,
  onSelectCarB,
  onAddToLineup,
  onNavigate,
  onSwap,
  onRandom,
  onToggleTheme,
  theme = 'light',
  maxCarResults = MAX_CAR_RESULTS_DEFAULT,
}: CommandPaletteProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const titleId = useId()
  const listboxId = useId()
  const [query, setQuery] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)

  const navItems = useMemo<Extract<PaletteItem, { kind: 'nav' }>[]>(
    () => [
      {
        kind: 'nav',
        id: 'nav-comparar',
        target: 'comparar',
        label: 'Comparar',
        keywords: ['comparar', 'comparação', 'compare', 'tab'],
      },
      {
        kind: 'nav',
        id: 'nav-linha',
        target: 'linha',
        label: 'Linha (até 4)',
        keywords: ['linha', 'lineup', 'até 4', 'multi'],
      },
      {
        kind: 'nav',
        id: 'nav-garagem',
        target: 'garagem',
        label: 'Garagem',
        keywords: ['garagem', 'vaga', 'fit', 'cabe'],
      },
      {
        kind: 'nav',
        id: 'nav-catalogo',
        target: 'catalogo',
        label: 'Catálogo',
        keywords: ['catálogo', 'catalogo', 'explorar', 'buscar'],
      },
      {
        kind: 'nav',
        id: 'nav-rankings',
        target: 'rankings',
        label: 'Rankings',
        keywords: ['rankings', 'ranking', 'top', 'brasil'],
      },
    ],
    [],
  )

  const actionItems = useMemo<Extract<PaletteItem, { kind: 'action' }>[]>(
    () => [
      {
        kind: 'action',
        id: 'action-swap',
        label: 'Inverter A ↔ B',
        keywords: ['inverter', 'swap', 'trocar', 'a', 'b'],
        run: () => {
          onSwap()
          onClose()
        },
      },
      {
        kind: 'action',
        id: 'action-random',
        label: 'Carro aleatório',
        keywords: ['aleatório', 'aleatorio', 'random', 'sortear'],
        run: () => {
          onRandom()
          onClose()
        },
      },
      {
        kind: 'action',
        id: 'action-theme',
        label: 'Alternar tema claro/escuro',
        keywords: ['tema', 'theme', 'claro', 'escuro', 'dark', 'light'],
        run: () => {
          onToggleTheme()
          onClose()
        },
      },
    ],
    [onClose, onRandom, onSwap, onToggleTheme],
  )

  const items = useMemo<PaletteItem[]>(() => {
    const trimmed = query.trim()

    const quick: PaletteItem[] = []
    if (!trimmed) {
      quick.push(...navItems, ...actionItems)
    } else {
      for (const item of navItems) {
        if (matchesKeywords(trimmed, [...item.keywords, item.label])) {
          quick.push(item)
        }
      }
      for (const item of actionItems) {
        if (matchesKeywords(trimmed, [...item.keywords, item.label])) {
          quick.push(item)
        }
      }
    }

    const cars: PaletteItem[] = trimmed
      ? catalog
          .filter((car) => matchesSmartSearch(car, trimmed))
          .slice(0, maxCarResults)
          .map((car) => ({ kind: 'car' as const, id: `car-${car.id}`, car }))
      : []

    return [...quick, ...cars]
  }, [actionItems, catalog, maxCarResults, navItems, query])

  const clampedIndex =
    items.length === 0 ? 0 : Math.min(activeIndex, items.length - 1)

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return

    if (open) {
      if (!dialog.open) dialog.showModal()
      const frame = window.requestAnimationFrame(() => {
        inputRef.current?.focus()
        inputRef.current?.select()
      })
      return () => window.cancelAnimationFrame(frame)
    }

    if (dialog.open) dialog.close()
  }, [open])

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return

    const handleClose = () => {
      onClose()
    }

    dialog.addEventListener('close', handleClose)
    return () => dialog.removeEventListener('close', handleClose)
  }, [onClose])

  // Light-dismiss fallback when `closedby` is unsupported (jsdom / older browsers).
  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog || !open) return
    if ('closedBy' in HTMLDialogElement.prototype) return

    let pressedOutside = false
    const outside = (event: PointerEvent) => {
      const rect = dialog.getBoundingClientRect()
      return (
        event.clientX < rect.left ||
        event.clientX > rect.right ||
        event.clientY < rect.top ||
        event.clientY > rect.bottom
      )
    }

    const onPointerDown = (event: PointerEvent) => {
      pressedOutside = outside(event)
    }
    const onPointerUp = (event: PointerEvent) => {
      if (pressedOutside && outside(event)) dialog.close()
    }

    dialog.addEventListener('pointerdown', onPointerDown)
    dialog.addEventListener('pointerup', onPointerUp)
    return () => {
      dialog.removeEventListener('pointerdown', onPointerDown)
      dialog.removeEventListener('pointerup', onPointerUp)
    }
  }, [open])

  useEffect(() => {
    const active = listRef.current?.querySelector<HTMLElement>(
      `[data-palette-index="${clampedIndex}"]`,
    )
    if (active && typeof active.scrollIntoView === 'function') {
      active.scrollIntoView({ block: 'nearest' })
    }
  }, [clampedIndex, items])

  function runItem(item: PaletteItem) {
    if (item.kind === 'nav') {
      onNavigate(item.target)
      onClose()
      return
    }
    if (item.kind === 'action') {
      item.run()
      return
    }
    onSelectCarA(item.car.id)
    onClose()
  }

  function handleKeyDown(event: ReactKeyboardEvent<HTMLElement>) {
    if (event.key === 'Escape' || event.key === 'Esc') {
      event.preventDefault()
      event.stopPropagation()
      dialogRef.current?.close()
      return
    }

    if (items.length === 0) return

    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setActiveIndex((current) => {
        const base = Math.min(current, items.length - 1)
        return (base + 1) % items.length
      })
      return
    }

    if (event.key === 'ArrowUp') {
      event.preventDefault()
      setActiveIndex((current) => {
        const base = Math.min(current, items.length - 1)
        return base <= 0 ? items.length - 1 : base - 1
      })
      return
    }

    if (event.key === 'Enter') {
      event.preventDefault()
      const item = items[clampedIndex]
      if (item) runItem(item)
    }
  }

  const activeItem = items[clampedIndex]
  const activeOptionId = activeItem ? `${listboxId}-${activeItem.id}` : undefined

  return (
    <dialog
      ref={dialogRef}
      closedby="any"
      className="car-picker-dialog m-auto w-[min(100%,36rem)] max-w-[calc(100vw-2rem)] rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-0 text-[var(--color-ink)] shadow-xl"
      aria-labelledby={titleId}
      aria-modal="true"
      data-testid="command-palette"
      onKeyDown={handleKeyDown}
    >
      <div className="border-b border-[var(--color-border)] px-4 pt-4 pb-3">
        <h2 id={titleId} className="sr-only">
          Paleta de comandos
        </h2>
        <label className="relative block">
          <span className="sr-only">Buscar carros e ações</span>
          <Search
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[var(--color-muted)]"
            aria-hidden="true"
          />
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value)
              setActiveIndex(0)
            }}
            placeholder="Buscar carro, aba ou ação…"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            role="combobox"
            aria-expanded="true"
            aria-controls={listboxId}
            aria-autocomplete="list"
            aria-activedescendant={activeOptionId}
            className="w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] py-2.5 pr-3 pl-10 text-sm outline-none transition focus:border-[var(--color-accent)]"
            data-testid="command-palette-input"
          />
        </label>
        <p className="mt-2 text-xs text-[var(--color-muted)]">
          ↑↓ navegar · Enter confirmar · Esc fechar
        </p>
      </div>

      <div
        ref={listRef}
        id={listboxId}
        role="listbox"
        aria-label="Resultados da paleta de comandos"
        className="max-h-[min(70vh,28rem)] overflow-y-auto px-2 py-2"
        data-testid="command-palette-list"
      >
        {items.length === 0 ? (
          <p
            className="px-3 py-8 text-center text-sm text-[var(--color-muted)]"
            data-testid="command-palette-empty"
          >
            Nenhum resultado para “{query.trim()}”.
          </p>
        ) : (
          <ul className="flex flex-col gap-0.5">
            {items.map((item, index) => {
              const selected = index === clampedIndex
              const optionId = `${listboxId}-${item.id}`

              if (item.kind === 'car') {
                const dims = formatProportionalDims(item.car.dimensions)
                const maxLength = Math.max(
                  ...catalog.map((car) => car.dimensions.lengthMm),
                  1,
                )
                const barWidth = Math.max(
                  12,
                  Math.round(
                    (item.car.dimensions.lengthMm / maxLength) * 100,
                  ),
                )

                return (
                  <li key={item.id} role="presentation">
                    <div
                      id={optionId}
                      role="option"
                      aria-selected={selected}
                      data-palette-index={index}
                      data-testid={`command-palette-car-${item.car.id}`}
                      className={
                        selected
                          ? 'rounded-xl bg-[var(--color-accent-soft)] px-3 py-2.5'
                          : 'rounded-xl px-3 py-2.5'
                      }
                      onMouseEnter={() => setActiveIndex(index)}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <button
                          type="button"
                          className="min-w-0 flex-1 text-left"
                          onClick={() => {
                            onSelectCarA(item.car.id)
                            onClose()
                          }}
                          data-testid={`command-palette-car-a-${item.car.id}`}
                        >
                          <span className="flex items-center gap-2">
                            <CarFront
                              className="size-4 shrink-0 text-[var(--color-accent)]"
                              aria-hidden="true"
                              strokeWidth={2.25}
                            />
                            <span className="truncate text-sm font-semibold text-[var(--color-ink)]">
                              {carLabel(item.car)}
                            </span>
                          </span>
                          <span className="mt-1 block text-xs text-[var(--color-muted)]">
                            {dims}
                          </span>
                          <span
                            className="mt-1.5 block h-1 rounded-full bg-[var(--color-border)]"
                            aria-hidden="true"
                          >
                            <span
                              className="block h-1 rounded-full bg-[var(--color-accent)]"
                              style={{ width: `${barWidth}%` }}
                            />
                          </span>
                        </button>
                        <div className="flex shrink-0 flex-col gap-1 sm:flex-row">
                          <button
                            type="button"
                            className="rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] px-2 py-1 text-xs font-medium text-[var(--color-ink)] transition hover:border-[var(--color-accent)] hover:text-[var(--color-accent)]"
                            onClick={() => {
                              onSelectCarB(item.car.id)
                              onClose()
                            }}
                            data-testid={`command-palette-car-b-${item.car.id}`}
                          >
                            Carro B
                          </button>
                          <button
                            type="button"
                            className="rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] px-2 py-1 text-xs font-medium text-[var(--color-ink)] transition hover:border-[var(--color-accent)] hover:text-[var(--color-accent)]"
                            onClick={() => {
                              onAddToLineup(item.car.id)
                              onClose()
                            }}
                            data-testid={`command-palette-lineup-${item.car.id}`}
                          >
                            + Linha
                          </button>
                        </div>
                      </div>
                    </div>
                  </li>
                )
              }

              const Icon =
                item.kind === 'action' && item.id === 'action-swap'
                  ? ArrowLeftRight
                  : item.kind === 'action' && item.id === 'action-random'
                    ? Dices
                    : item.kind === 'action' && item.id === 'action-theme'
                      ? theme === 'dark'
                        ? Sun
                        : Moon
                      : null

              return (
                <li key={item.id} role="presentation">
                  <button
                    type="button"
                    id={optionId}
                    role="option"
                    aria-selected={selected}
                    data-palette-index={index}
                    data-testid={`command-palette-item-${item.id}`}
                    className={
                      selected
                        ? 'flex w-full items-center gap-2.5 rounded-xl bg-[var(--color-accent-soft)] px-3 py-2.5 text-left text-sm font-medium text-[var(--color-ink)]'
                        : 'flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-[var(--color-ink)] transition hover:bg-[color-mix(in_oklab,var(--color-accent-soft)_55%,transparent)]'
                    }
                    onMouseEnter={() => setActiveIndex(index)}
                    onClick={() => runItem(item)}
                  >
                    {Icon ? (
                      <Icon
                        className="size-4 shrink-0 text-[var(--color-accent)]"
                        aria-hidden="true"
                        strokeWidth={2.25}
                      />
                    ) : (
                      <span
                        className="flex size-4 shrink-0 items-center justify-center rounded-md bg-[var(--color-accent-soft)] text-[10px] font-bold text-[var(--color-accent)]"
                        aria-hidden="true"
                      >
                        →
                      </span>
                    )}
                    <span>{item.label}</span>
                    {item.kind === 'nav' ? (
                      <span className="ml-auto text-xs font-normal text-[var(--color-muted)]">
                        Ir para
                      </span>
                    ) : null}
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </dialog>
  )
}
