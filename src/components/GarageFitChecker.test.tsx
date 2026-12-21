import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { getCarById } from '../data/cars'
import { GarageFitChecker } from './GarageFitChecker'

const dolphinMini = getCarById('byd-dolphin-mini')!
const kwid = getCarById('renault-kwid')!
const hilux = getCarById('toyota-hilux')!
const shark = getCarById('byd-shark')!

afterEach(() => {
  vi.unstubAllGlobals()
  window.history.replaceState(null, '', '/')
})

describe('GarageFitChecker', () => {
  it('aplica presets brasileiros e mostra status de folga para hatches', async () => {
    const user = userEvent.setup()
    render(<GarageFitChecker car1={dolphinMini} car2={kwid} />)

    expect(
      screen.getByRole('heading', { name: 'Cabe na Garagem?' }),
    ).toBeInTheDocument()
    expect(screen.getByTestId('garage-diagram-side-by-side')).toBeInTheDocument()

    await user.click(screen.getByTestId('preset-vaga-compacta'))

    const card1 = screen.getByTestId('fit-card-carro-1')
    const card2 = screen.getByTestId('fit-card-carro-2')
    expect(within(card1).getByTestId('fit-status-folga')).toHaveTextContent(
      'Cabe com folga',
    )
    expect(within(card2).getByTestId('fit-status-folga')).toHaveTextContent(
      'Cabe com folga',
    )
  })

  it('marca picapes como Não cabe em vaga compacta de 4,50 × 2,20 m', async () => {
    const user = userEvent.setup()
    render(<GarageFitChecker car1={hilux} car2={shark} />)

    await user.click(screen.getByTestId('preset-vaga-compacta'))

    expect(
      within(screen.getByTestId('fit-card-carro-1')).getByTestId(
        'fit-status-nao-cabe',
      ),
    ).toHaveTextContent('Não cabe')
    expect(
      within(screen.getByTestId('fit-card-carro-2')).getByTestId(
        'fit-status-nao-cabe',
      ),
    ).toHaveTextContent('Não cabe')
  })

  it('aceita dimensões customizadas e atualiza a folga', async () => {
    const user = userEvent.setup()
    render(<GarageFitChecker car1={dolphinMini} car2={kwid} />)

    const length = screen.getByTestId('garage-length-input')
    await user.clear(length)
    await user.type(length, '4')

    // 4.00 m is shorter than Dolphin Mini (4.075 m) → não cabe for car 1
    expect(
      within(screen.getByTestId('fit-card-carro-1')).getByTestId(
        'fit-status-nao-cabe',
      ),
    ).toBeInTheDocument()
  })

  it('alterna Retrovisores rebatidos e muda a folga lateral', async () => {
    const user = userEvent.setup()
    render(<GarageFitChecker car1={dolphinMini} car2={kwid} />)

    await user.click(screen.getByTestId('preset-vaga-compacta'))

    const sideOpen = screen.getByTestId('carro-1-side-clearance').textContent
    const checkbox = screen.getByTestId('fold-mirrors-checkbox')
    expect(checkbox).not.toBeChecked()
    expect(screen.getByTestId('fold-mirrors-gain')).toBeInTheDocument()

    await user.click(checkbox)

    expect(checkbox).toBeChecked()
    const sideFolded = screen.getByTestId('carro-1-side-clearance').textContent
    expect(sideFolded).not.toEqual(sideOpen)
  })

  it('permite desligar a altura do teto', async () => {
    const user = userEvent.setup()
    render(<GarageFitChecker car1={hilux} car2={kwid} />)

    expect(screen.getByTestId('carro-1-height-clearance')).toBeInTheDocument()

    await user.click(screen.getByTestId('garage-height-enabled'))

    expect(
      screen.queryByTestId('carro-1-height-clearance'),
    ).not.toBeInTheDocument()
  })

  it('defaults to Carro A vs Carro B and can switch to single-car inspection', async () => {
    const user = userEvent.setup()
    render(<GarageFitChecker car1={dolphinMini} car2={kwid} />)

    expect(screen.getByTestId('inspect-mode-compare')).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(screen.getByTestId('fit-card-carro-1')).toBeInTheDocument()
    expect(screen.getByTestId('fit-card-carro-2')).toBeInTheDocument()
    expect(screen.getByTestId('compare-deltas')).toBeInTheDocument()
    expect(screen.getByTestId('garage-diagram-a')).toBeInTheDocument()
    expect(screen.getByTestId('garage-diagram-b')).toBeInTheDocument()

    await user.click(screen.getByTestId('inspect-mode-car1'))
    expect(screen.getByTestId('fit-card-carro-1')).toBeInTheDocument()
    expect(screen.queryByTestId('fit-card-carro-2')).not.toBeInTheDocument()
    expect(screen.getByTestId('garage-diagram')).toBeInTheDocument()

    await user.click(screen.getByTestId('inspect-mode-compare'))
    await user.click(screen.getByTestId('compare-layout-overlay'))
    expect(screen.getByTestId('garage-diagram-overlay')).toBeInTheDocument()
  })

  it('draws door-opening clearance zones and Portuguese door verdicts', async () => {
    const user = userEvent.setup()
    render(<GarageFitChecker car1={dolphinMini} car2={kwid} />)

    await user.click(screen.getByTestId('preset-garagem-residencial'))

    expect(screen.getByTestId('garage-diagram-a-door-zones')).toBeInTheDocument()
    expect(
      screen.getByTestId('garage-diagram-a-door-strip-left'),
    ).toBeInTheDocument()
    expect(screen.getByTestId('garage-diagram-a-door-arc')).toBeInTheDocument()

    expect(screen.getByTestId('carro-1-door-verdict')).toBeInTheDocument()
    expect(screen.getByTestId('carro-1-door-centered')).toBeInTheDocument()
    expect(screen.getByTestId('carro-1-door-oneside')).toBeInTheDocument()
  })

  it('renderiza o visualizador Portão estreito & retorno abaixo da vaga', () => {
    render(<GarageFitChecker car1={dolphinMini} car2={kwid} />)

    expect(screen.getByTestId('street-maneuver-card')).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'Portão estreito & retorno' }),
    ).toBeInTheDocument()
  })

  it('renderiza o verificador de teto do shopping / prédio abaixo do portão', () => {
    render(<GarageFitChecker car1={dolphinMini} car2={kwid} />)

    expect(screen.getByTestId('roof-clearance-card')).toBeInTheDocument()
    expect(
      screen.getByRole('heading', {
        name: 'Passa no teto do shopping / prédio?',
      }),
    ).toBeInTheDocument()
    expect(screen.getByTestId('roof-portal-diagram')).toBeInTheDocument()
  })

  it('renderiza o Simulador de Baliza na Rua abaixo do teto', () => {
    render(<GarageFitChecker car1={dolphinMini} car2={kwid} />)

    expect(screen.getByTestId('parallel-parking-card')).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'Simulador de Baliza na Rua' }),
    ).toBeInTheDocument()
    expect(screen.getByTestId('parallel-parking-diagram')).toBeInTheDocument()
  })

  it('copia o link desta vaga com tab=garagem e dimensões', async () => {
    const user = userEvent.setup()
    const writeText = vi.fn().mockResolvedValue(undefined)
    vi.stubGlobal('navigator', {
      ...navigator,
      clipboard: { writeText },
    })

    render(
      <GarageFitChecker
        car1={dolphinMini}
        car2={kwid}
        comparisonUrl={{
          car1Id: dolphinMini.id,
          car2Id: kwid.id,
          view: 'side',
          mode: 'overlay',
        }}
        initialGarage={{
          lengthMm: 4500,
          widthMm: 2200,
          heightMm: 2100,
          foldMirrors: true,
        }}
      />,
    )

    expect(screen.getByTestId('fold-mirrors-checkbox')).toBeChecked()
    expect(screen.getByTestId('garage-length-input')).toHaveValue('4,50')

    await user.click(screen.getByTestId('copy-garage-link'))

    expect(writeText).toHaveBeenCalled()
    const copied = String(writeText.mock.calls[0]![0])
    expect(copied).toContain('tab=garagem')
    expect(copied).toContain('gl=4500')
    expect(copied).toContain('gw=2200')
    expect(copied).toContain('gh=2100')
    expect(copied).toContain('fold=1')
    expect(copied).toContain(`c1=${dolphinMini.id}`)
    expect(copied).toContain(`c2=${kwid.id}`)
    expect(screen.getByTestId('copy-garage-link')).toHaveTextContent(
      'Link copiado!',
    )
  })
})
