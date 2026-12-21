import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { getCarById } from '../data/cars'
import { SpecsTable } from './SpecsTable'

const dolphinMini = getCarById('byd-dolphin-mini')!
const kwid = getCarById('renault-kwid')!
const hilux = getCarById('toyota-hilux')!
const shark = getCarById('byd-shark')!

describe('SpecsTable', () => {
  it('renderiza as linhas de especificação com valores em cm por padrão', () => {
    render(<SpecsTable car1={dolphinMini} car2={kwid} />)

    expect(
      screen.getByRole('heading', { name: 'Tabela de especificações' }),
    ).toBeInTheDocument()

    const lengthRow = screen.getByTestId('spec-row-length')
    expect(within(lengthRow).getByText('Comprimento')).toBeInTheDocument()
    expect(screen.getByTestId('spec-length-car1')).toHaveTextContent('407,5 cm')
    expect(screen.getByTestId('spec-length-car2')).toHaveTextContent('373,1 cm')

    expect(screen.getByTestId('spec-width-car1')).toHaveTextContent('177,5 cm')
    expect(screen.getByTestId('spec-width-mirrors-car1')).toHaveTextContent(
      '201,5 cm',
    )
    expect(screen.getByTestId('spec-trunk-car1')).toHaveTextContent('330 L')
    expect(screen.getByTestId('spec-weight-car1')).toHaveTextContent('1.400 kg')
  })

  it('alterna unidades lineares entre cm, mm e m', async () => {
    const user = userEvent.setup()
    render(<SpecsTable car1={dolphinMini} car2={kwid} />)

    const toggle = screen.getByTestId('unit-toggle')
    await user.click(within(toggle).getByRole('button', { name: 'mm' }))
    expect(screen.getByTestId('spec-length-car1')).toHaveTextContent('4075 mm')
    expect(screen.getByTestId('spec-height-car2')).toHaveTextContent('1474 mm')

    await user.click(within(toggle).getByRole('button', { name: 'm' }))
    expect(screen.getByTestId('spec-length-car1')).toHaveTextContent('4,075 m')
    expect(screen.getByTestId('spec-wheelbase-car2')).toHaveTextContent(
      '2,423 m',
    )

    // Non-linear specs keep liters / kg regardless of unit toggle.
    expect(screen.getByTestId('spec-trunk-car1')).toHaveTextContent('330 L')
  })

  it('formata deltas assinados com percentual em pt-BR', () => {
    render(<SpecsTable car1={dolphinMini} car2={kwid} />)

    const delta = screen.getByTestId('spec-length-delta').textContent ?? ''
    // 4075 − 3731 = 344 mm = +34,4 cm; (344/3731)*100 ≈ +9,2%
    expect(delta).toMatch(/\+34,4 cm/)
    expect(delta).toMatch(/\+9,2%/)
  })

  it('mostra traço para especificações opcionais ausentes', () => {
    render(<SpecsTable car1={hilux} car2={shark} />)

    expect(screen.getByTestId('spec-trunk-car1')).toHaveTextContent('—')
    expect(screen.getByTestId('spec-trunk-car2')).toHaveTextContent('—')
    expect(screen.getByTestId('spec-trunk-delta')).toHaveTextContent('—')
  })

  it('mostra o resumo rápido e a linha de área na vaga com barras', () => {
    render(<SpecsTable car1={dolphinMini} car2={kwid} />)

    expect(screen.getByTestId('specs-verdict')).toBeInTheDocument()
    expect(screen.getByTestId('specs-verdict-summary').textContent).toMatch(
      /Carro A \(BYD Dolphin Mini\)/,
    )
    expect(screen.getByTestId('specs-verdict-highlights')).toBeInTheDocument()

    const footprintRow = screen.getByTestId('spec-row-footprint')
    expect(within(footprintRow).getByText('Área na vaga (m²)')).toBeInTheDocument()
    expect(screen.getByTestId('spec-footprint-car1')).toHaveTextContent('m²')
    expect(screen.getByTestId('spec-footprint-car2')).toHaveTextContent('m²')
    expect(
      within(footprintRow).getByTestId('comparison-bars'),
    ).toBeInTheDocument()
  })

  it('inclui o card Banco Traseiro & Cadeirinhas abaixo da tabela', () => {
    render(<SpecsTable car1={dolphinMini} car2={kwid} />)

    expect(screen.getByTestId('rear-seat-fit-card')).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'Banco Traseiro & Cadeirinhas' }),
    ).toBeInTheDocument()
  })

  it('mostra o botão Imprimir / PDF e chama window.print()', async () => {
    const user = userEvent.setup()
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {})

    render(<SpecsTable car1={dolphinMini} car2={kwid} />)

    const printButton = screen.getByTestId('print-comparison')
    expect(printButton).toHaveAccessibleName(
      'Imprimir ou salvar comparação em PDF',
    )
    expect(printButton).toHaveTextContent('Imprimir / PDF')
    expect(printButton).toHaveClass('no-print')
    expect(printButton).toHaveClass('print:hidden')

    await user.click(printButton)
    expect(printSpy).toHaveBeenCalledTimes(1)

    printSpy.mockRestore()
  })
})
