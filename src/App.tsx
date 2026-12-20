import { ArrowLeftRight, CarFront } from 'lucide-react'
import { useMemo, useState } from 'react'
import { ComparisonCanvas } from './components/ComparisonCanvas'
import { getCarById } from './data/cars'
import { comparisonPresets } from './data/presets'
import type { CarModel } from './types/car'

function resolvePresetCars(carIds: [string, string]): [CarModel, CarModel] | null {
  const a = getCarById(carIds[0])
  const b = getCarById(carIds[1])
  if (!a || !b) return null
  return [a, b]
}

function App() {
  const defaultPreset = comparisonPresets[0]
  const [activePresetId, setActivePresetId] = useState(defaultPreset.id)
  const [carIds, setCarIds] = useState<[string, string]>([
    ...defaultPreset.carIds,
  ])

  const pair = useMemo(() => resolvePresetCars(carIds), [carIds])

  const activePreset = comparisonPresets.find((p) => p.id === activePresetId)

  function applyPreset(presetId: string) {
    const preset = comparisonPresets.find((p) => p.id === presetId)
    if (!preset) return
    setActivePresetId(preset.id)
    setCarIds([...preset.carIds])
  }

  function swapCars() {
    setCarIds(([a, b]) => [b, a])
  }

  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-[var(--color-border)] bg-[color-mix(in_oklab,var(--color-surface)_82%,transparent)] backdrop-blur-md">
        <div className="mx-auto flex w-full max-w-6xl items-center gap-3 px-5 py-4 sm:px-8">
          <span
            className="flex size-10 items-center justify-center rounded-xl bg-[var(--color-accent-soft)] text-[var(--color-accent)]"
            aria-hidden="true"
          >
            <CarFront className="size-5" strokeWidth={2.25} />
          </span>
          <div className="animate-fade-up">
            <p className="font-display text-lg font-bold tracking-tight text-[var(--color-ink)] sm:text-xl">
              Tamanho do Carro
            </p>
            <p className="text-sm text-[var(--color-muted)]">
              Compare o tamanho dos carros brasileiros visualmente
            </p>
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-5 py-10 sm:px-8 sm:py-14">
        <section
          aria-labelledby="comparacao-titulo"
          className="animate-fade-up-delay flex flex-1 flex-col gap-6"
        >
          <div className="flex flex-wrap items-end justify-between gap-4">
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
            <button
              type="button"
              onClick={swapCars}
              className="inline-flex items-center gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-2.5 text-sm font-semibold text-[var(--color-ink)] transition hover:bg-[var(--color-accent-soft)]"
              aria-label="Inverter carros da comparação"
            >
              <ArrowLeftRight className="size-4" aria-hidden="true" />
              Inverter
            </button>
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
                        ? 'shrink-0 rounded-full bg-[var(--color-accent)] px-3.5 py-1.5 text-sm font-semibold text-white'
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
            <ComparisonCanvas car1={pair[0]} car2={pair[1]} />
          ) : (
            <p className="rounded-2xl border border-dashed border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-8 text-center text-sm text-[var(--color-muted)]">
              Não foi possível carregar os modelos selecionados.
            </p>
          )}
        </section>
      </main>
    </div>
  )
}

export default App
