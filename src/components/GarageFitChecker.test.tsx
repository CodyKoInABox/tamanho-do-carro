import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { getCarById } from '../data/cars'
import { GarageFitChecker } from './GarageFitChecker'

const dolphinMini = getCarById('byd-dolphin-mini')!
const kwid = getCarById('renault-kwid')!
const hilux = getCarById('toyota-hilux')!
const shark = getCarById('byd-shark')!

describe('GarageFitChecker', () => {
  it('aplica presets brasileiros e mostra status de folga para hatches', async () => {
    const user = userEvent.setup()
    render(<GarageFitChecker car1={dolphinMini} car2={kwid} />)

    expect(
      screen.getByRole('heading', { name: 'Cabe na minha garagem?' }),
    ).toBeInTheDocument()
    expect(screen.getByTestId('garage-diagram')).toBeInTheDocument()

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

  it('alterna medição com/sem retrovisores e muda a folga lateral', async () => {
    const user = userEvent.setup()
    render(<GarageFitChecker car1={dolphinMini} car2={kwid} />)

    await user.click(screen.getByTestId('preset-vaga-compacta'))

    const sideWith = screen.getByTestId('carro-1-side-clearance').textContent

    const mirrors = screen.getByTestId('mirrors-toggle')
    await user.click(
      within(mirrors).getByRole('button', { name: 'Sem retrovisores' }),
    )

    const sideWithout = screen.getByTestId('carro-1-side-clearance').textContent
    expect(sideWithout).not.toEqual(sideWith)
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
})
