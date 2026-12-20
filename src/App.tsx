import { CarFront } from 'lucide-react'

function App() {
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
          className="animate-fade-up-delay flex flex-1 flex-col"
        >
          <h1
            id="comparacao-titulo"
            className="font-display text-3xl font-bold tracking-tight text-[var(--color-ink)] sm:text-4xl"
          >
            Comparação visual
          </h1>
          <p className="mt-3 max-w-2xl text-base text-[var(--color-muted)] sm:text-lg">
            Em breve você poderá escolher modelos e ver comprimento, largura e
            altura lado a lado — pensado para o mercado brasileiro.
          </p>

          <div
            className="animate-grid relative mt-8 flex min-h-[22rem] flex-1 items-center justify-center overflow-hidden rounded-2xl border border-dashed border-[var(--color-border)] bg-[var(--color-surface)]"
            role="img"
            aria-label="Área reservada para o canvas de comparação de carros"
          >
            <div
              className="pointer-events-none absolute inset-0 opacity-70"
              style={{
                backgroundImage: `
                  linear-gradient(to right, var(--color-grid) 1px, transparent 1px),
                  linear-gradient(to bottom, var(--color-grid) 1px, transparent 1px)
                `,
                backgroundSize: '32px 32px',
              }}
              aria-hidden="true"
            />
            <div className="relative z-10 mx-4 max-w-md px-6 py-5 text-center">
              <p className="font-display text-base font-semibold text-[var(--color-ink)]">
                Canvas de comparação
              </p>
              <p className="mt-2 text-sm text-[var(--color-muted)]">
                O motor de comparação e o catálogo de carros chegam nos próximos
                PRs.
              </p>
            </div>
          </div>
        </section>
      </main>
    </div>
  )
}

export default App
