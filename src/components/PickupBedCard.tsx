import { useMemo, useState } from 'react'
import { getCarById } from '../data/cars'
import {
  CARGO_PRESETS,
  DEFAULT_CARGO_PRESET_ID,
  PICKUP_BED_DEMO_IDS,
  PICKUP_BED_DISCLAIMER,
  carSpecFromModel,
  comparePickupBedFit,
  formatBedLeftoverCm,
  isPickup,
  type CargoPresetId,
  type PickupBedFitResult,
  type PickupBedFitStatus,
} from '../lib/pickupBedFit'
import type { CarModel } from '../types/car'
import { CAR1_COLOR, CAR2_COLOR } from './ComparisonCanvas'

export interface PickupBedCardProps {
  car1: CarModel
  car2: CarModel
  className?: string
}

const STATUS_STYLES: Record<PickupBedFitStatus, string> = {
  fits_closed:
    'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 ring-1 ring-emerald-500/30',
  fits_open:
    'bg-amber-500/15 text-amber-800 dark:text-amber-200 ring-1 ring-amber-500/30',
  tight_or_no:
    'bg-red-500/15 text-red-700 dark:text-red-300 ring-1 ring-red-500/30',
}

const CARGO_FILL = 'color-mix(in oklab, #0d9488 72%, var(--color-ink))'
const OVERHANG_FILL = 'color-mix(in oklab, #f59e0b 55%, transparent)'

function formatCmFromMm(mm: number): string {
  const cm = Math.round(mm / 10)
  return `${cm.toLocaleString('pt-BR')} cm`
}

function StatusBadge({
  status,
  label,
  testId,
}: {
  status: PickupBedFitStatus
  label: string
  testId: string
}) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${STATUS_STYLES[status]}`}
      data-testid={testId}
    >
      {label}
    </span>
  )
}

/**
 * Top-down proportional SVG of a pickup bed with cargo to scale.
 * Length runs vertically (cabin at top, tailgate at bottom).
 */
function BedDiagram({
  result,
  slot,
  color,
}: {
  result: PickupBedFitResult
  slot: 'a' | 'b'
  color: string
}) {
  const viewW = 280
  const pad = 18
  const cabinH = 22
  const labelH = 28

  const bed = result.bed
  const cargo = result.cargo

  // Scale so the open bed (closed + tailgate) fits the view.
  const maxBedLength = bed.lengthOpenMm
  const maxBedWidth = bed.widthMaxMm
  const bedAreaH = 168
  const bedAreaW = viewW - pad * 2
  const scale = Math.min(bedAreaW / maxBedWidth, bedAreaH / maxBedLength)

  const closedH = bed.lengthMm * scale
  const openExtraH = bed.tailgateExtensionMm * scale
  const bedW = bed.widthMaxMm * scale
  const betweenW = bed.widthBetweenWheelhousesMm * scale
  const bedX = (viewW - bedW) / 2
  const bedY = pad + cabinH

  const cargoLen = result.rotated ? cargo.widthMm : cargo.lengthMm
  const cargoWid = result.rotated ? cargo.lengthMm : cargo.widthMm
  const cargoDrawLen = Math.min(cargoLen, result.usableLengthMm) * scale
  const cargoDrawWid = Math.min(cargoWid, result.usableWidthMm) * scale

  // Place cargo centered; overhang past closed bed when open-tailgate fit.
  const closedOverflowMm = Math.max(0, cargoLen - bed.lengthMm)
  const overhangH =
    result.usesOpenTailgate && closedOverflowMm > 0
      ? Math.min(openExtraH, closedOverflowMm * scale)
      : 0
  const cargoInClosedH = cargoDrawLen - overhangH

  const cargoX = bedX + (bedW - cargoDrawWid) / 2
  const cargoY = bedY + Math.max(4, (closedH - cargoInClosedH) / 2)

  const wheelhouseInset = (bedW - betweenW) / 2
  const viewH = bedY + closedH + openExtraH + labelH + 8

  const showPieces =
    cargo.pieces &&
    cargo.pieces.length > 0 &&
    result.status !== 'tight_or_no'

  return (
    <svg
      viewBox={`0 0 ${viewW} ${viewH}`}
      className="h-auto w-full"
      role="img"
      aria-label={`Vista superior da caçamba — Carro ${slot === 'a' ? 'A' : 'B'}`}
      data-testid={`pickup-bed-diagram-${slot}`}
    >
      {/* Cabin stub */}
      <rect
        x={bedX + 8}
        y={pad}
        width={bedW - 16}
        height={cabinH}
        rx={4}
        fill="color-mix(in oklab, var(--color-muted) 28%, transparent)"
        stroke="var(--color-border)"
        strokeWidth={1}
      />
      <rect
        x={bedX + 8}
        y={pad + cabinH - 3}
        width={bedW - 16}
        height={3}
        fill={color}
        opacity={0.9}
      />

      {/* Closed bed floor */}
      <rect
        x={bedX}
        y={bedY}
        width={bedW}
        height={closedH}
        rx={5}
        fill="color-mix(in oklab, var(--color-grid) 70%, transparent)"
        stroke="var(--color-border)"
        strokeWidth={1.4}
      />

      {/* Wheelhouse cutouts */}
      <rect
        x={bedX}
        y={bedY + closedH * 0.28}
        width={wheelhouseInset}
        height={closedH * 0.38}
        rx={3}
        fill="color-mix(in oklab, var(--color-muted) 40%, transparent)"
      />
      <rect
        x={bedX + bedW - wheelhouseInset}
        y={bedY + closedH * 0.28}
        width={wheelhouseInset}
        height={closedH * 0.38}
        rx={3}
        fill="color-mix(in oklab, var(--color-muted) 40%, transparent)"
      />

      {/* Open tailgate extension */}
      <rect
        x={bedX}
        y={bedY + closedH}
        width={bedW}
        height={openExtraH}
        rx={0}
        fill={
          result.usesOpenTailgate
            ? OVERHANG_FILL
            : 'color-mix(in oklab, var(--color-grid) 35%, transparent)'
        }
        stroke="var(--color-border)"
        strokeWidth={1}
        strokeDasharray={result.usesOpenTailgate ? undefined : '4 3'}
        data-testid={`pickup-bed-tailgate-${slot}`}
      />
      <line
        x1={bedX}
        y1={bedY + closedH}
        x2={bedX + bedW}
        y2={bedY + closedH}
        stroke="var(--color-muted)"
        strokeWidth={1}
        strokeDasharray="3 2"
        opacity={0.7}
      />

      {/* Cargo */}
      {result.status === 'tight_or_no' ? (
        <g data-testid={`pickup-bed-cargo-${slot}`} opacity={0.55}>
          <rect
            x={cargoX}
            y={cargoY}
            width={cargoDrawWid}
            height={Math.min(cargoDrawLen, closedH + openExtraH - 8)}
            rx={4}
            fill="color-mix(in oklab, #ef4444 55%, var(--color-ink))"
            stroke="color-mix(in oklab, #ef4444 80%, transparent)"
            strokeWidth={1.5}
            strokeDasharray="5 3"
          />
          <text
            x={viewW / 2}
            y={cargoY + 16}
            textAnchor="middle"
            fill="var(--color-bg)"
            fontSize={10}
            fontWeight={700}
            fontFamily="var(--font-body)"
          >
            Excede
          </text>
        </g>
      ) : showPieces ? (
        <g data-testid={`pickup-bed-cargo-${slot}`}>
          {layoutKitPieces(
            cargo.pieces!,
            bedX + wheelhouseInset + 4,
            bedY + 8,
            betweenW - 8,
            closedH - 16,
            scale,
          )}
        </g>
      ) : (
        <g data-testid={`pickup-bed-cargo-${slot}`}>
          <rect
            x={cargoX}
            y={cargoY}
            width={cargoDrawWid}
            height={cargoInClosedH}
            rx={5}
            fill={CARGO_FILL}
            opacity={0.88}
            stroke="color-mix(in oklab, var(--color-bg) 35%, transparent)"
            strokeWidth={1}
          />
          {overhangH > 1 && (
            <rect
              x={cargoX}
              y={bedY + closedH}
              width={cargoDrawWid}
              height={overhangH}
              rx={3}
              fill={CARGO_FILL}
              opacity={0.7}
              stroke="color-mix(in oklab, #f59e0b 60%, transparent)"
              strokeWidth={1.25}
              data-testid={`pickup-bed-overhang-${slot}`}
            />
          )}
          <text
            x={viewW / 2}
            y={cargoY + Math.min(cargoInClosedH / 2 + 4, cargoInClosedH - 4)}
            textAnchor="middle"
            fill="var(--color-bg)"
            fontSize={10}
            fontWeight={700}
            fontFamily="var(--font-body)"
          >
            {cargo.label}
          </text>
        </g>
      )}

      <text
        x={viewW / 2}
        y={viewH - 8}
        textAnchor="middle"
        fill="var(--color-muted)"
        fontSize={10}
        fontFamily="var(--font-body)"
        data-testid={`pickup-bed-dim-label-${slot}`}
      >
        Caçamba ≈ {formatCmFromMm(bed.lengthMm)} ×{' '}
        {formatCmFromMm(bed.widthBetweenWheelhousesMm)}
        {result.usesOpenTailgate ? ' · tampa aberta' : ''}
      </text>
    </svg>
  )
}

function layoutKitPieces(
  pieces: readonly { label: string; lengthMm: number; widthMm: number }[],
  originX: number,
  originY: number,
  areaW: number,
  areaH: number,
  scale: number,
) {
  let cursorX = originX
  let cursorY = originY
  let rowH = 0
  const gap = 4
  const nodes = []

  for (let i = 0; i < pieces.length; i++) {
    const piece = pieces[i]!
    const w = piece.widthMm * scale
    const h = piece.lengthMm * scale * 0.55
    if (cursorX + w > originX + areaW && cursorX > originX) {
      cursorX = originX
      cursorY += rowH + gap
      rowH = 0
    }
    if (cursorY + h > originY + areaH) break
    nodes.push(
      <g key={`${piece.label}-${i}`}>
        <rect
          x={cursorX}
          y={cursorY}
          width={w}
          height={h}
          rx={3}
          fill={CARGO_FILL}
          opacity={0.82 - i * 0.04}
        />
        <text
          x={cursorX + w / 2}
          y={cursorY + h / 2 + 3}
          textAnchor="middle"
          fill="var(--color-bg)"
          fontSize={8}
          fontWeight={600}
          fontFamily="var(--font-body)"
        >
          {piece.label}
        </text>
      </g>,
    )
    cursorX += w + gap
    rowH = Math.max(rowH, h)
  }

  return nodes
}

function SidePanel({
  label,
  slot,
  car,
  color,
  result,
}: {
  label: string
  slot: 'a' | 'b'
  car: CarModel
  color: string
  result: PickupBedFitResult | null
}) {
  if (!result) {
    return (
      <article
        className="rounded-xl border border-dashed border-[var(--color-border)] bg-[var(--color-bg)] p-3.5 sm:p-4"
        data-testid={`pickup-bed-side-${slot}`}
      >
        <p className="text-xs font-medium uppercase tracking-wide text-[var(--color-muted)]">
          {label}
        </p>
        <p className="mt-0.5 font-display text-base font-semibold text-[var(--color-ink)]">
          <span
            className="mr-2 inline-block size-2.5 rounded-full align-middle"
            style={{ backgroundColor: color }}
            aria-hidden="true"
          />
          {car.brand} {car.model}
        </p>
        <p
          className="mt-4 text-sm text-[var(--color-muted)]"
          data-testid={`pickup-bed-not-pickup-${slot}`}
        >
          Não é picape — sem caçamba para estimar.
        </p>
      </article>
    )
  }

  return (
    <article
      className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-3.5 sm:p-4"
      data-testid={`pickup-bed-side-${slot}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-[var(--color-muted)]">
            {label}
          </p>
          <p className="mt-0.5 font-display text-base font-semibold text-[var(--color-ink)]">
            <span
              className="mr-2 inline-block size-2.5 rounded-full align-middle"
              style={{ backgroundColor: color }}
              aria-hidden="true"
            />
            {car.brand} {car.model}
          </p>
        </div>
        <StatusBadge
          status={result.status}
          label={result.statusLabel}
          testId={`pickup-bed-status-${slot}`}
        />
      </div>

      <div className="mt-3">
        <BedDiagram result={result} slot={slot} color={color} />
      </div>

      <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-[var(--color-muted)]">Folga / déficit</dt>
          <dd
            className="tabular-nums font-semibold text-[var(--color-ink)]"
            data-testid={`pickup-bed-leftover-${slot}`}
          >
            {formatBedLeftoverCm(result.leftoverCm)}
          </dd>
        </div>
        <div>
          <dt className="text-[var(--color-muted)]">Segmento caçamba</dt>
          <dd
            className="font-medium capitalize text-[var(--color-ink)]"
            data-testid={`pickup-bed-segment-${slot}`}
          >
            {result.bed.segment === 'intermediaria'
              ? 'Intermediária'
              : result.bed.segment === 'media'
                ? 'Média'
                : result.bed.segment === 'grande'
                  ? 'Grande'
                  : 'Compacta'}
          </dd>
        </div>
      </dl>

      <p
        className="mt-3 text-sm leading-relaxed text-[var(--color-ink)]"
        data-testid={`pickup-bed-explanation-${slot}`}
      >
        {result.explanation}
      </p>
    </article>
  )
}

/**
 * Interactive “O que cabe na caçamba?” visualizer — cargo presets + top-down
 * bed SVG for compared pickups (or a subtle Strada × Hilux demo).
 */
export function PickupBedCard({
  car1,
  car2,
  className,
}: PickupBedCardProps) {
  const [cargoId, setCargoId] = useState<CargoPresetId>(DEFAULT_CARGO_PRESET_ID)
  const [demoOpen, setDemoOpen] = useState(false)

  const anyPickup = isPickup(car1) || isPickup(car2)

  const demoStrada = getCarById(PICKUP_BED_DEMO_IDS.compact)
  const demoHilux = getCarById(PICKUP_BED_DEMO_IDS.midsize)
  const usingDemo = !anyPickup && demoOpen && !!demoStrada && !!demoHilux

  const activeCar1 = usingDemo ? demoStrada! : car1
  const activeCar2 = usingDemo ? demoHilux! : car2

  const comparison = useMemo(
    () =>
      comparePickupBedFit(
        carSpecFromModel(activeCar1),
        carSpecFromModel(activeCar2),
        cargoId,
      ),
    [activeCar1, activeCar2, cargoId],
  )

  const activePreset =
    CARGO_PRESETS.find((preset) => preset.id === cargoId) ?? CARGO_PRESETS[0]!

  // Hidden by default when neither car is a pickup and demo is closed.
  if (!anyPickup && !demoOpen) {
    return (
      <div
        className={['text-center', className].filter(Boolean).join(' ')}
        data-testid="pickup-bed-subtle-prompt"
      >
        <button
          type="button"
          data-testid="pickup-bed-demo-button"
          onClick={() => setDemoOpen(true)}
          className="text-xs text-[var(--color-muted)] underline-offset-2 transition hover:text-[var(--color-ink)] hover:underline"
        >
          O que cabe na caçamba? Comparar Strada × Hilux
        </button>
      </div>
    )
  }

  if (!anyPickup && demoOpen && (!demoStrada || !demoHilux)) {
    return null
  }

  const comparisonLine = (() => {
    if (comparison.advantage === null) {
      return 'Nenhuma picape nesta comparação.'
    }
    if (comparison.advantage === 'tie') {
      return 'Empate — mesma folga estimada na caçamba para este item.'
    }
    const winner = comparison.advantage === 'a' ? 'Carro A' : 'Carro B'
    return `${winner} leva vantagem com este item na caçamba.`
  })()

  const rootClass = [
    'rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 sm:p-5',
    className,
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <section
      className={rootClass}
      data-testid="pickup-bed-card"
      aria-labelledby="pickup-bed-title"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2
            id="pickup-bed-title"
            className="font-display text-xl font-bold tracking-tight text-[var(--color-ink)] sm:text-2xl"
          >
            O que cabe na caçamba?
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-[var(--color-muted)]">
            Vista de cima da caçamba com itens típicos do dia a dia brasileiro —
            moto, bike, prancha, geladeira e mais.
          </p>
          {usingDemo && (
            <p
              className="mt-2 text-xs text-[var(--color-muted)]"
              data-testid="pickup-bed-demo-note"
            >
              Demonstração: Fiat Strada × Toyota Hilux.{' '}
              <button
                type="button"
                className="underline underline-offset-2 hover:text-[var(--color-ink)]"
                onClick={() => setDemoOpen(false)}
                data-testid="pickup-bed-demo-close"
              >
                Fechar
              </button>
            </p>
          )}
        </div>
      </div>

      <div
        className="mt-4 flex flex-wrap gap-2"
        role="group"
        aria-label="Itens de carga"
        data-testid="pickup-bed-cargo-pills"
      >
        {CARGO_PRESETS.map((preset) => {
          const active = cargoId === preset.id
          return (
            <button
              key={preset.id}
              type="button"
              aria-pressed={active}
              data-testid={`pickup-bed-cargo-${preset.id}`}
              onClick={() => setCargoId(preset.id)}
              className={
                active
                  ? 'rounded-lg bg-[var(--color-accent)] px-3 py-1.5 text-sm font-semibold text-[var(--color-on-accent)]'
                  : 'rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-1.5 text-sm font-medium text-[var(--color-muted)] transition hover:border-[var(--color-accent)] hover:text-[var(--color-ink)]'
              }
            >
              {preset.label}
            </button>
          )
        })}
      </div>

      <p
        className="mt-3 text-xs text-[var(--color-muted)]"
        data-testid="pickup-bed-cargo-hint"
      >
        {activePreset.description}
      </p>

      <p
        className="mt-4 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] px-3.5 py-2.5 text-sm font-medium text-[var(--color-ink)]"
        data-testid="pickup-bed-comparison-verdict"
      >
        {comparisonLine}
      </p>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <SidePanel
          label={usingDemo ? 'Demo A' : 'Carro A'}
          slot="a"
          car={activeCar1}
          color={CAR1_COLOR}
          result={comparison.a}
        />
        <SidePanel
          label={usingDemo ? 'Demo B' : 'Carro B'}
          slot="b"
          car={activeCar2}
          color={CAR2_COLOR}
          result={comparison.b}
        />
      </div>

      <p
        className="mt-3 text-xs text-[var(--color-muted)]"
        data-testid="pickup-bed-disclaimer"
      >
        {PICKUP_BED_DISCLAIMER}
      </p>
    </section>
  )
}
