import { useMemo, useState } from 'react'
import {
  BALSA_LANE_RANGE,
  BALSA_LENGTH_CLASS_LABELS,
  DEFAULT_BALSA_LIMITS,
  DEFAULT_GUINCHO_LIMITS,
  DEFAULT_TUNEL_LIMITS,
  EVERYDAY_SCENARIOS,
  EVERYDAY_VERDICT_LABELS,
  GUINCHO_LENGTH_RANGE,
  GUINCHO_WEIGHT_RANGE,
  TUNEL_CLEARANCE_RANGE,
  TUNEL_HEIGHT_RANGE,
  TUNEL_WIDTH_RANGE,
  carSpecFromModel,
  clampBalsaLaneMm,
  clampGuinchoLengthMm,
  clampGuinchoWeightKg,
  clampTunelClearanceMm,
  clampTunelHeightMm,
  clampTunelWidthMm,
  compareEverydayFit,
  type BalsaFitResult,
  type EverydayScenarioId,
  type EverydayVerdict,
  type GuinchoFitResult,
  type TunelFitResult,
} from '../lib/everydayLimits'
import type { CarModel } from '../types/car'
import { CAR1_COLOR, CAR2_COLOR } from './ComparisonCanvas'

export interface EverydayLimitsCardProps {
  car1: CarModel
  car2: CarModel
  className?: string
}

const VERDICT_STYLES: Record<EverydayVerdict, string> = {
  passa:
    'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 ring-1 ring-emerald-500/30',
  atencao:
    'bg-amber-500/15 text-amber-800 dark:text-amber-200 ring-1 ring-amber-500/30',
  'nao-recomendado':
    'bg-red-500/15 text-red-700 dark:text-red-300 ring-1 ring-red-500/30',
}

function formatCmFromMm(mm: number): string {
  const cm = Math.round((mm / 10) * 10) / 10
  return cm.toLocaleString('pt-BR', {
    minimumFractionDigits: Number.isInteger(cm) ? 0 : 1,
    maximumFractionDigits: 1,
  })
}

function formatMarginCm(marginMm: number | null): string {
  if (marginMm === null) return '—'
  const cm = Math.round((marginMm / 10) * 10) / 10
  const abs = Math.abs(cm).toLocaleString('pt-BR', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })
  if (cm > 0) return `+${abs} cm`
  if (cm < 0) return `−${abs} cm`
  return `0,0 cm`
}

function formatMarginKg(marginKg: number | null): string {
  if (marginKg === null) return '—'
  const abs = Math.abs(marginKg).toLocaleString('pt-BR')
  if (marginKg > 0) return `+${abs} kg`
  if (marginKg < 0) return `−${abs} kg`
  return `0 kg`
}

function marginTone(margin: number | null): string {
  if (margin === null) return 'text-[var(--color-muted)]'
  if (margin < 0) return 'text-red-600 dark:text-red-400'
  if (margin < 50) return 'text-amber-700 dark:text-amber-300'
  return 'text-emerald-700 dark:text-emerald-300'
}

function VerdictBadge({
  verdict,
  testId,
}: {
  verdict: EverydayVerdict
  testId: string
}) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${VERDICT_STYLES[verdict]}`}
      data-testid={testId}
    >
      {EVERYDAY_VERDICT_LABELS[verdict]}
    </span>
  )
}

function MarginBadge({
  label,
  value,
  toneClass,
  testId,
}: {
  label: string
  value: string
  toneClass: string
  testId: string
}) {
  return (
    <div
      className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1.5"
      data-testid={testId}
    >
      <p className="text-[10px] font-medium uppercase tracking-wide text-[var(--color-muted)]">
        {label}
      </p>
      <p className={`mt-0.5 tabular-nums text-sm font-semibold ${toneClass}`}>
        {value}
      </p>
    </div>
  )
}

function CarHeader({
  label,
  car,
  color,
  verdict,
  slot,
}: {
  label: string
  car: CarModel
  color: string
  verdict: EverydayVerdict
  slot: 'a' | 'b'
}) {
  return (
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
      <VerdictBadge verdict={verdict} testId={`everyday-verdict-${slot}`} />
    </div>
  )
}

function TunelSide({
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
  result: TunelFitResult
}) {
  return (
    <article
      className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-3.5 sm:p-4"
      data-testid={`everyday-tunel-card-${slot}`}
    >
      <CarHeader
        label={label}
        car={car}
        color={color}
        verdict={result.verdict}
        slot={slot}
      />
      <div className="mt-3 grid grid-cols-3 gap-2">
        <MarginBadge
          label="Largura"
          value={formatMarginCm(result.width.marginMm)}
          toneClass={marginTone(result.width.marginMm)}
          testId={`everyday-tunel-width-${slot}`}
        />
        <MarginBadge
          label="Altura"
          value={formatMarginCm(result.height.marginMm)}
          toneClass={marginTone(result.height.marginMm)}
          testId={`everyday-tunel-height-${slot}`}
        />
        <MarginBadge
          label="Vão livre"
          value={
            result.clearanceUnknown
              ? 'sem dado'
              : formatMarginCm(result.clearance.marginMm)
          }
          toneClass={marginTone(result.clearance.marginMm)}
          testId={`everyday-tunel-clearance-${slot}`}
        />
      </div>
      <p className="mt-2 text-xs text-[var(--color-muted)]">
        Espelhos {formatCmFromMm(result.width.valueMm ?? 0)} cm
        {!result.mirrorWidthExact ? ' (est.)' : ''} · teto{' '}
        {formatCmFromMm(result.height.valueMm ?? 0)} cm
      </p>
    </article>
  )
}

function GuinchoSide({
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
  result: GuinchoFitResult
}) {
  return (
    <article
      className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-3.5 sm:p-4"
      data-testid={`everyday-guincho-card-${slot}`}
    >
      <CarHeader
        label={label}
        car={car}
        color={color}
        verdict={result.verdict}
        slot={slot}
      />
      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
        <MarginBadge
          label="Comprimento"
          value={formatMarginCm(result.length.marginMm)}
          toneClass={marginTone(result.length.marginMm)}
          testId={`everyday-guincho-length-${slot}`}
        />
        <MarginBadge
          label="Peso"
          value={
            result.weightUnknown
              ? 'sem dado'
              : formatMarginKg(result.weight.marginKg)
          }
          toneClass={
            result.weight.marginKg === null
              ? 'text-[var(--color-muted)]'
              : result.weight.marginKg < 0
                ? 'text-red-600 dark:text-red-400'
                : result.weight.marginKg < 100
                  ? 'text-amber-700 dark:text-amber-300'
                  : 'text-emerald-700 dark:text-emerald-300'
          }
          testId={`everyday-guincho-weight-${slot}`}
        />
        <MarginBadge
          label="Vão"
          value={
            result.clearanceUnknown
              ? 'sem dado'
              : result.lowClearanceWarning
                ? `< ${formatCmFromMm(DEFAULT_GUINCHO_LIMITS.lowClearanceWarnMm)} cm`
                : `${formatCmFromMm(result.clearanceMm ?? 0)} cm`
          }
          toneClass={
            result.lowClearanceWarning || result.clearanceUnknown
              ? 'text-amber-700 dark:text-amber-300'
              : 'text-emerald-700 dark:text-emerald-300'
          }
          testId={`everyday-guincho-clearance-${slot}`}
        />
      </div>
      {result.lowClearanceWarning && (
        <p
          className="mt-2 text-xs text-amber-800 dark:text-amber-200"
          data-testid={`everyday-guincho-low-clearance-${slot}`}
        >
          Vão baixo — peça prancha rebaixada ou madeira na rampa.
        </p>
      )}
    </article>
  )
}

function BalsaSide({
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
  result: BalsaFitResult
}) {
  return (
    <article
      className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-3.5 sm:p-4"
      data-testid={`everyday-balsa-card-${slot}`}
    >
      <CarHeader
        label={label}
        car={car}
        color={color}
        verdict={result.verdict}
        slot={slot}
      />
      <div className="mt-3 grid grid-cols-2 gap-2">
        <MarginBadge
          label="Faixa"
          value={formatMarginCm(result.laneWidth.marginMm)}
          toneClass={marginTone(result.laneWidth.marginMm)}
          testId={`everyday-balsa-lane-${slot}`}
        />
        <MarginBadge
          label="Classe"
          value={
            result.lengthClass === 'compacto' ? 'Compacto' : 'Médio/grande'
          }
          toneClass={
            result.lengthClass === 'compacto'
              ? 'text-emerald-700 dark:text-emerald-300'
              : 'text-amber-700 dark:text-amber-300'
          }
          testId={`everyday-balsa-class-${slot}`}
        />
      </div>
      <p className="mt-2 text-xs text-[var(--color-muted)]">
        {BALSA_LENGTH_CLASS_LABELS[result.lengthClass]} ·{' '}
        {formatCmFromMm(result.lengthMm)} cm · espelhos{' '}
        {formatCmFromMm(result.laneWidth.valueMm ?? 0)} cm
        {!result.mirrorWidthExact ? ' (est.)' : ''}
      </p>
    </article>
  )
}

/**
 * Túnel de lavagem / guincho / balsa everyday fit checker for Garagem.
 * Collapsed by default so the garage section stays compact.
 */
export function EverydayLimitsCard({
  car1,
  car2,
  className,
}: EverydayLimitsCardProps) {
  const [scenario, setScenario] = useState<EverydayScenarioId>('tunel')

  const [tunelWidthMm, setTunelWidthMm] = useState(
    DEFAULT_TUNEL_LIMITS.maxWidthMm,
  )
  const [tunelHeightMm, setTunelHeightMm] = useState(
    DEFAULT_TUNEL_LIMITS.maxHeightMm,
  )
  const [tunelClearanceMm, setTunelClearanceMm] = useState(
    DEFAULT_TUNEL_LIMITS.minClearanceMm,
  )

  const [guinchoLengthMm, setGuinchoLengthMm] = useState(
    DEFAULT_GUINCHO_LIMITS.maxLengthMm,
  )
  const [guinchoWeightKg, setGuinchoWeightKg] = useState(
    DEFAULT_GUINCHO_LIMITS.maxWeightKg,
  )

  const [balsaLaneMm, setBalsaLaneMm] = useState(
    DEFAULT_BALSA_LIMITS.maxLaneWidthMm,
  )

  const spec1 = useMemo(() => carSpecFromModel(car1), [car1])
  const spec2 = useMemo(() => carSpecFromModel(car2), [car2])

  const comparison = useMemo(
    () =>
      compareEverydayFit(spec1, spec2, scenario, {
        tunel: {
          maxWidthMm: tunelWidthMm,
          maxHeightMm: tunelHeightMm,
          minClearanceMm: tunelClearanceMm,
        },
        guincho: {
          maxLengthMm: guinchoLengthMm,
          maxWeightKg: guinchoWeightKg,
          lowClearanceWarnMm: DEFAULT_GUINCHO_LIMITS.lowClearanceWarnMm,
        },
        balsa: {
          maxLaneWidthMm: balsaLaneMm,
          compactMaxLengthMm: DEFAULT_BALSA_LIMITS.compactMaxLengthMm,
        },
      }),
    [
      spec1,
      spec2,
      scenario,
      tunelWidthMm,
      tunelHeightMm,
      tunelClearanceMm,
      guinchoLengthMm,
      guinchoWeightKg,
      balsaLaneMm,
    ],
  )

  const activeMeta =
    EVERYDAY_SCENARIOS.find((item) => item.id === scenario) ??
    EVERYDAY_SCENARIOS[0]

  const rootClass = [
    'group rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)]',
    className,
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <details
      className={rootClass}
      data-testid="everyday-limits-card"
      aria-labelledby="everyday-limits-title"
    >
      <summary
        className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3.5 marker:content-none sm:px-5 [&::-webkit-details-marker]:hidden"
        data-testid="everyday-limits-toggle"
      >
        <span className="min-w-0">
          <span
            id="everyday-limits-title"
            className="block font-display text-base font-bold tracking-tight text-[var(--color-ink)] sm:text-lg"
          >
            Túnel de Lavagem, Guincho & Balsa
          </span>
          <span className="mt-0.5 block text-xs text-[var(--color-muted)] sm:text-sm">
            Cabe no dia a dia além da garagem — compare Carro A e Carro B
          </span>
        </span>
        <span className="flex shrink-0 items-center gap-2">
          <span
            className="text-xs font-semibold text-[var(--color-muted)] group-open:hidden"
            aria-hidden="true"
          >
            Abrir
          </span>
          <span
            className="hidden text-xs font-semibold text-[var(--color-muted)] group-open:inline"
            aria-hidden="true"
          >
            Fechar
          </span>
        </span>
      </summary>

      <div className="border-t border-[var(--color-border)] px-4 pb-4 pt-3 sm:px-5 sm:pb-5">
        <div
          className="flex flex-wrap gap-2"
          role="tablist"
          aria-label="Cenário do dia a dia"
          data-testid="everyday-scenario-tabs"
        >
          {EVERYDAY_SCENARIOS.map((item) => {
            const active = scenario === item.id
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                data-testid={`everyday-scenario-${item.id}`}
                onClick={() => setScenario(item.id)}
                className={
                  active
                    ? 'rounded-full bg-[var(--color-accent)] px-3.5 py-1.5 text-sm font-semibold text-[var(--color-on-accent)]'
                    : 'rounded-full border border-[var(--color-border)] bg-[var(--color-bg)] px-3.5 py-1.5 text-sm font-medium text-[var(--color-muted)] transition hover:border-[var(--color-accent)] hover:text-[var(--color-ink)]'
                }
              >
                {item.chipLabel}
              </button>
            )
          })}
        </div>

        <div className="mt-3" data-testid={`everyday-panel-${scenario}`}>
          <h3 className="font-display text-base font-semibold text-[var(--color-ink)]">
            {activeMeta.label}
          </h3>
          <p className="mt-0.5 text-sm text-[var(--color-muted)]">
            {activeMeta.description}
          </p>

          {scenario === 'tunel' && (
            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              <label className="flex flex-col gap-1.5 text-sm">
                <span className="flex items-center justify-between gap-2 font-medium text-[var(--color-muted)]">
                  Largura máx.
                  <span
                    className="tabular-nums text-[var(--color-ink)]"
                    data-testid="everyday-tunel-width-value"
                  >
                    {formatCmFromMm(tunelWidthMm)} cm
                  </span>
                </span>
                <input
                  type="range"
                  min={TUNEL_WIDTH_RANGE.min}
                  max={TUNEL_WIDTH_RANGE.max}
                  step={TUNEL_WIDTH_RANGE.step}
                  value={tunelWidthMm}
                  data-testid="everyday-tunel-width-slider"
                  aria-label="Largura máxima do túnel em milímetros"
                  onChange={(event) =>
                    setTunelWidthMm(clampTunelWidthMm(Number(event.target.value)))
                  }
                  className="w-full accent-[var(--color-accent)]"
                />
              </label>
              <label className="flex flex-col gap-1.5 text-sm">
                <span className="flex items-center justify-between gap-2 font-medium text-[var(--color-muted)]">
                  Altura máx.
                  <span
                    className="tabular-nums text-[var(--color-ink)]"
                    data-testid="everyday-tunel-height-value"
                  >
                    {formatCmFromMm(tunelHeightMm)} cm
                  </span>
                </span>
                <input
                  type="range"
                  min={TUNEL_HEIGHT_RANGE.min}
                  max={TUNEL_HEIGHT_RANGE.max}
                  step={TUNEL_HEIGHT_RANGE.step}
                  value={tunelHeightMm}
                  data-testid="everyday-tunel-height-slider"
                  aria-label="Altura máxima do túnel em milímetros"
                  onChange={(event) =>
                    setTunelHeightMm(
                      clampTunelHeightMm(Number(event.target.value)),
                    )
                  }
                  className="w-full accent-[var(--color-accent)]"
                />
              </label>
              <label className="flex flex-col gap-1.5 text-sm">
                <span className="flex items-center justify-between gap-2 font-medium text-[var(--color-muted)]">
                  Vão mín. trilho
                  <span
                    className="tabular-nums text-[var(--color-ink)]"
                    data-testid="everyday-tunel-clearance-value"
                  >
                    {formatCmFromMm(tunelClearanceMm)} cm
                  </span>
                </span>
                <input
                  type="range"
                  min={TUNEL_CLEARANCE_RANGE.min}
                  max={TUNEL_CLEARANCE_RANGE.max}
                  step={TUNEL_CLEARANCE_RANGE.step}
                  value={tunelClearanceMm}
                  data-testid="everyday-tunel-clearance-slider"
                  aria-label="Vão livre mínimo do trilho em milímetros"
                  onChange={(event) =>
                    setTunelClearanceMm(
                      clampTunelClearanceMm(Number(event.target.value)),
                    )
                  }
                  className="w-full accent-[var(--color-accent)]"
                />
              </label>
            </div>
          )}

          {scenario === 'guincho' && (
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <label className="flex flex-col gap-1.5 text-sm">
                <span className="flex items-center justify-between gap-2 font-medium text-[var(--color-muted)]">
                  Comprimento máx.
                  <span
                    className="tabular-nums text-[var(--color-ink)]"
                    data-testid="everyday-guincho-length-value"
                  >
                    {formatCmFromMm(guinchoLengthMm)} cm
                  </span>
                </span>
                <input
                  type="range"
                  min={GUINCHO_LENGTH_RANGE.min}
                  max={GUINCHO_LENGTH_RANGE.max}
                  step={GUINCHO_LENGTH_RANGE.step}
                  value={guinchoLengthMm}
                  data-testid="everyday-guincho-length-slider"
                  aria-label="Comprimento máximo da plataforma em milímetros"
                  onChange={(event) =>
                    setGuinchoLengthMm(
                      clampGuinchoLengthMm(Number(event.target.value)),
                    )
                  }
                  className="w-full accent-[var(--color-accent)]"
                />
              </label>
              <label className="flex flex-col gap-1.5 text-sm">
                <span className="flex items-center justify-between gap-2 font-medium text-[var(--color-muted)]">
                  Peso máx.
                  <span
                    className="tabular-nums text-[var(--color-ink)]"
                    data-testid="everyday-guincho-weight-value"
                  >
                    {guinchoWeightKg.toLocaleString('pt-BR')} kg
                  </span>
                </span>
                <input
                  type="range"
                  min={GUINCHO_WEIGHT_RANGE.min}
                  max={GUINCHO_WEIGHT_RANGE.max}
                  step={GUINCHO_WEIGHT_RANGE.step}
                  value={guinchoWeightKg}
                  data-testid="everyday-guincho-weight-slider"
                  aria-label="Peso máximo da plataforma em quilogramas"
                  onChange={(event) =>
                    setGuinchoWeightKg(
                      clampGuinchoWeightKg(Number(event.target.value)),
                    )
                  }
                  className="w-full accent-[var(--color-accent)]"
                />
              </label>
            </div>
          )}

          {scenario === 'balsa' && (
            <div className="mt-4 max-w-md">
              <label className="flex flex-col gap-1.5 text-sm">
                <span className="flex items-center justify-between gap-2 font-medium text-[var(--color-muted)]">
                  Largura da faixa
                  <span
                    className="tabular-nums text-[var(--color-ink)]"
                    data-testid="everyday-balsa-lane-value"
                  >
                    {formatCmFromMm(balsaLaneMm)} cm
                  </span>
                </span>
                <input
                  type="range"
                  min={BALSA_LANE_RANGE.min}
                  max={BALSA_LANE_RANGE.max}
                  step={BALSA_LANE_RANGE.step}
                  value={balsaLaneMm}
                  data-testid="everyday-balsa-lane-slider"
                  aria-label="Largura da faixa da balsa em milímetros"
                  onChange={(event) =>
                    setBalsaLaneMm(clampBalsaLaneMm(Number(event.target.value)))
                  }
                  className="w-full accent-[var(--color-accent)]"
                />
              </label>
            </div>
          )}

          <div
            className="mt-4 grid gap-3 lg:grid-cols-2"
            data-testid="everyday-side-by-side"
          >
            {scenario === 'tunel' &&
              comparison.carA.scenario === 'tunel' &&
              comparison.carB.scenario === 'tunel' && (
                <>
                  <TunelSide
                    label="Carro A"
                    slot="a"
                    car={car1}
                    color={CAR1_COLOR}
                    result={comparison.carA}
                  />
                  <TunelSide
                    label="Carro B"
                    slot="b"
                    car={car2}
                    color={CAR2_COLOR}
                    result={comparison.carB}
                  />
                </>
              )}

            {scenario === 'guincho' &&
              comparison.carA.scenario === 'guincho' &&
              comparison.carB.scenario === 'guincho' && (
                <>
                  <GuinchoSide
                    label="Carro A"
                    slot="a"
                    car={car1}
                    color={CAR1_COLOR}
                    result={comparison.carA}
                  />
                  <GuinchoSide
                    label="Carro B"
                    slot="b"
                    car={car2}
                    color={CAR2_COLOR}
                    result={comparison.carB}
                  />
                </>
              )}

            {scenario === 'balsa' &&
              comparison.carA.scenario === 'balsa' &&
              comparison.carB.scenario === 'balsa' && (
                <>
                  <BalsaSide
                    label="Carro A"
                    slot="a"
                    car={car1}
                    color={CAR1_COLOR}
                    result={comparison.carA}
                  />
                  <BalsaSide
                    label="Carro B"
                    slot="b"
                    car={car2}
                    color={CAR2_COLOR}
                    result={comparison.carB}
                  />
                </>
              )}
          </div>
        </div>
      </div>
    </details>
  )
}
