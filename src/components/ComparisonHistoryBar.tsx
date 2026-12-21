import { DatabaseBackup, Star, Trash2 } from 'lucide-react'
import { useState } from 'react'
import {
  HISTORY_BAR_RECENT_LIMIT,
  isFavoritePair,
  pairKey,
  type ComparisonPair,
} from '../lib/comparisonHistory'
import type { CarModel } from '../types/car'
import { DataBackupModal } from './DataBackupModal'

export interface ComparisonHistoryBarProps {
  carAId: string
  carBId: string
  history: ComparisonPair[]
  favorites: ComparisonPair[]
  resolveCar: (id: string) => CarModel | undefined
  onSelectPair: (carAId: string, carBId: string) => void
  onToggleFavorite: () => void
  onClearHistory: () => void
  /** Optional refresh after a successful backup import. */
  onBackupImported?: () => void
  className?: string
}

function shortLabel(car: CarModel): string {
  return car.model
}

function pairLabel(carA: CarModel, carB: CarModel): string {
  return `${shortLabel(carA)} vs ${shortLabel(carB)}`
}

interface ResolvedPill {
  key: string
  carAId: string
  carBId: string
  label: string
  favorite: boolean
}

function resolvePill(
  pair: ComparisonPair,
  resolveCar: (id: string) => CarModel | undefined,
  favorite: boolean,
): ResolvedPill | null {
  const carA = resolveCar(pair.carAId)
  const carB = resolveCar(pair.carBId)
  if (!carA || !carB) return null
  return {
    key: pairKey(pair.carAId, pair.carBId),
    carAId: pair.carAId,
    carBId: pair.carBId,
    label: pairLabel(carA, carB),
    favorite,
  }
}

/**
 * Compact recent + starred comparison strip for the Compare tab.
 * Renders nothing when there is no active pair and no stored pills.
 */
export function ComparisonHistoryBar({
  carAId,
  carBId,
  history,
  favorites,
  resolveCar,
  onSelectPair,
  onToggleFavorite,
  onClearHistory,
  onBackupImported,
  className,
}: ComparisonHistoryBarProps) {
  const [backupOpen, setBackupOpen] = useState(false)

  const canFavorite = Boolean(
    carAId &&
      carBId &&
      carAId !== carBId &&
      resolveCar(carAId) &&
      resolveCar(carBId),
  )
  const favorited = canFavorite && isFavoritePair(favorites, carAId, carBId)

  const favoritePills = favorites
    .map((pair) => resolvePill(pair, resolveCar, true))
    .filter((pill): pill is ResolvedPill => pill !== null)

  const favoriteKeys = new Set(favoritePills.map((pill) => pill.key))

  const recentPills = history
    .map((pair) => resolvePill(pair, resolveCar, false))
    .filter((pill): pill is ResolvedPill => pill !== null)
    .filter((pill) => !favoriteKeys.has(pill.key))
    .slice(0, HISTORY_BAR_RECENT_LIMIT)

  const pills = [...favoritePills, ...recentPills]
  const showClear = history.length > 1

  if (!canFavorite && pills.length === 0) {
    return null
  }

  return (
    <>
      <div
        className={
          className ??
          'flex flex-col gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2.5'
        }
        data-testid="comparison-history-bar"
        aria-label="Recentes e favoritos"
      >
        <div className="flex items-center gap-2">
          {canFavorite ? (
            <button
              type="button"
              onClick={onToggleFavorite}
              aria-label={favorited ? 'Favoritada' : 'Favoritar'}
              aria-pressed={favorited}
              title={favorited ? 'Favoritada' : 'Favoritar'}
              data-testid="comparison-favorite-toggle"
              data-favorited={favorited ? 'true' : 'false'}
              className={
                favorited
                  ? 'inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[color-mix(in_oklab,#ca8a04_16%,transparent)] px-2.5 py-1.5 text-xs font-semibold text-[#ca8a04] transition hover:bg-[color-mix(in_oklab,#ca8a04_24%,transparent)]'
                  : 'inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] px-2.5 py-1.5 text-xs font-semibold text-[var(--color-muted)] transition hover:border-[var(--color-accent)] hover:text-[var(--color-ink)]'
              }
            >
              <Star
                className="size-3.5"
                aria-hidden="true"
                strokeWidth={2.25}
                fill={favorited ? 'currentColor' : 'none'}
              />
              {favorited ? 'Favoritada' : 'Favoritar'}
            </button>
          ) : null}

          {pills.length > 0 ? (
            <p className="min-w-0 truncate text-xs font-medium text-[var(--color-muted)]">
              Recentes e favoritos
            </p>
          ) : (
            <p className="min-w-0 truncate text-xs text-[var(--color-muted)]">
              Favorite este par para acesso rápido
            </p>
          )}

          <div className="ml-auto flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setBackupOpen(true)}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-semibold text-[var(--color-muted)] transition hover:bg-[var(--color-accent-soft)] hover:text-[var(--color-accent)]"
              aria-label="Backup: exportar e importar dados"
              title="Backup"
              data-testid="comparison-backup-open"
            >
              <DatabaseBackup
                className="size-3.5"
                aria-hidden="true"
                strokeWidth={2.25}
              />
              Backup
            </button>

            {showClear ? (
              <button
                type="button"
                onClick={onClearHistory}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--color-muted)] transition hover:text-[#c2410c]"
                aria-label="Limpar recentes"
                data-testid="comparison-clear-recent"
              >
                <Trash2 className="size-3" aria-hidden="true" />
                Limpar recentes
              </button>
            ) : null}
          </div>
        </div>

        {pills.length > 0 ? (
          <div
            className="flex gap-2 overflow-x-auto pb-0.5"
            role="list"
            aria-label="Pares recentes e favoritos"
            data-testid="comparison-history-pills"
          >
            {pills.map((pill) => {
              const active =
                pairKey(pill.carAId, pill.carBId) === pairKey(carAId, carBId)
              return (
                <button
                  key={`${pill.favorite ? 'fav' : 'recent'}-${pill.key}`}
                  type="button"
                  role="listitem"
                  onClick={() => onSelectPair(pill.carAId, pill.carBId)}
                  aria-label={
                    pill.favorite
                      ? `Favorito: ${pill.label}`
                      : `Recente: ${pill.label}`
                  }
                  aria-current={active ? 'true' : undefined}
                  data-testid={
                    pill.favorite
                      ? `comparison-fav-${pill.carAId}-${pill.carBId}`
                      : `comparison-recent-${pill.carAId}-${pill.carBId}`
                  }
                  data-favorite={pill.favorite ? 'true' : 'false'}
                  className={
                    active
                      ? 'inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[var(--color-accent)] px-3 py-1.5 text-xs font-semibold text-[var(--color-on-accent)]'
                      : 'inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-1.5 text-xs font-medium text-[var(--color-ink)] transition hover:border-[var(--color-accent)]'
                  }
                >
                  {pill.favorite ? (
                    <Star
                      className="size-3 text-[#ca8a04]"
                      aria-hidden="true"
                      strokeWidth={2.25}
                      fill="currentColor"
                    />
                  ) : null}
                  <span className="whitespace-nowrap">{pill.label}</span>
                </button>
              )
            })}
          </div>
        ) : null}
      </div>

      <DataBackupModal
        open={backupOpen}
        onClose={() => setBackupOpen(false)}
        onImported={onBackupImported}
      />
    </>
  )
}
