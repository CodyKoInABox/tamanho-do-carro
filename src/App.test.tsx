import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import App from './App'

describe('App', () => {
  it('renderiza o shell com a marca Tamanho do Carro', () => {
    render(<App />)

    expect(
      screen.getByText('Tamanho do Carro', { selector: 'p' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'Comparação visual' }),
    ).toBeInTheDocument()
    expect(
      screen.getByLabelText(
        'Área reservada para o canvas de comparação de carros',
      ),
    ).toBeInTheDocument()
  })
})
