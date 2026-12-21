import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { getCarById } from '../data/cars'
import { LINEUP_COLORS } from '../lib/lineupScale'
import { LineupSpecsMatrix } from './LineupSpecsMatrix'

const downloadLineupCsv = vi.hoisted(() => vi.fn())

vi.mock('../lib/lineupMatrix', async () => {
  const actual = await vi.importActual<typeof import('../lib/lineupMatrix')>(
    '../lib/lineupMatrix',
  )
  return {
    ...actual,
    downloadLineupCsv,
  }
})

const dolphinMini = getCarById('byd-dolphin-mini')!
const kwid = getCarById('renault-kwid')!
const hilux = getCarById('toyota-hilux')!

afterEach(() => {
  downloadLineupCsv.mockReset()
  vi.unstubAllGlobals()
})

describe('LineupSpecsMatrix', () => {
  it('renders a responsive matrix with color-coded headers and Δ column', () => {
    render(<LineupSpecsMatrix cars={[dolphinMini, kwid, hilux]} />)

    expect(
      screen.getByRole('heading', { name: 'Matriz de especificações' }),
    ).toBeInTheDocument()
    expect(screen.getByTestId('lineup-specs-matrix')).toBeInTheDocument()
    expect(screen.getByTestId('lineup-specs-scroll')).toHaveAttribute(
      'tabIndex',
      '0',
    )

    expect(screen.getByTestId('lineup-matrix-head-0')).toHaveTextContent(
      'BYD Dolphin Mini',
    )
    expect(screen.getByTestId('lineup-matrix-color-0')).toHaveStyle({
      backgroundColor: LINEUP_COLORS[0],
    })
    expect(screen.getByTestId('lineup-matrix-color-1')).toHaveStyle({
      backgroundColor: LINEUP_COLORS[1],
    })
    expect(screen.getByTestId('lineup-matrix-color-2')).toHaveStyle({
      backgroundColor: LINEUP_COLORS[2],
    })

    expect(screen.getByText('Diferença (Δ)')).toBeInTheDocument()

    const lengthRow = screen.getByTestId('lineup-matrix-row-length')
    expect(within(lengthRow).getByText('Comprimento')).toBeInTheDocument()
    // Default unit is cm.
    expect(screen.getByTestId('lineup-matrix-length-0')).toHaveTextContent(
      '407,5 cm',
    )
    expect(screen.getByTestId('lineup-matrix-length-1')).toHaveTextContent(
      '373,1 cm',
    )
    expect(screen.getByTestId('lineup-matrix-length-2')).toHaveTextContent(
      '532,5 cm',
    )

    expect(screen.getByTestId('lineup-matrix-length-2')).toHaveAttribute(
      'data-extreme',
      'max',
    )
    expect(screen.getByTestId('lineup-matrix-badge-max-length')).toHaveTextContent(
      'Maior',
    )
    expect(screen.getByTestId('lineup-matrix-length-1')).toHaveAttribute(
      'data-extreme',
      'min',
    )
    expect(screen.getByTestId('lineup-matrix-badge-min-length')).toHaveTextContent(
      'Menor',
    )

    expect(screen.getByTestId('lineup-matrix-delta-length')).toHaveTextContent(
      '159,4 cm',
    )

    expect(
      screen.getByTestId('lineup-matrix-row-width-mirrors'),
    ).toBeInTheDocument()
    expect(screen.getByTestId('lineup-matrix-row-weight')).toBeInTheDocument()
    expect(
      screen.getByTestId('lineup-matrix-row-footprint'),
    ).toBeInTheDocument()
  })

  it('toggles linear units between cm, mm, and m', async () => {
    const user = userEvent.setup()
    render(<LineupSpecsMatrix cars={[dolphinMini, kwid]} />)

    const toggle = screen.getByTestId('lineup-unit-toggle')
    await user.click(within(toggle).getByRole('button', { name: 'mm' }))
    expect(screen.getByTestId('lineup-matrix-length-0')).toHaveTextContent(
      '4075 mm',
    )

    await user.click(within(toggle).getByRole('button', { name: 'm' }))
    expect(screen.getByTestId('lineup-matrix-length-0')).toHaveTextContent(
      '4,075 m',
    )

    expect(screen.getByTestId('lineup-matrix-trunk-0')).toHaveTextContent(
      '330 L',
    )
  })

  it('copies the WhatsApp summary and shows Copiado! feedback', async () => {
    const user = userEvent.setup()
    const writeText = vi.fn().mockResolvedValue(undefined)
    vi.stubGlobal('navigator', {
      ...navigator,
      clipboard: { writeText },
    })

    render(<LineupSpecsMatrix cars={[dolphinMini, kwid]} />)

    const button = screen.getByTestId('lineup-copy-whatsapp')
    expect(button).toHaveTextContent('Copiar resumo (WhatsApp)')

    await user.click(button)

    expect(writeText).toHaveBeenCalledTimes(1)
    const copied = String(writeText.mock.calls[0]![0])
    expect(copied).toContain('*Linha — Tamanho do Carro*')
    expect(copied).toContain('BYD Dolphin Mini')
    expect(copied).toContain(
      'https://codykoinabox.github.io/tamanho-do-carro/',
    )
    expect(button).toHaveTextContent('Copiado!')
  })

  it('exports CSV via downloadLineupCsv', async () => {
    const user = userEvent.setup()
    render(<LineupSpecsMatrix cars={[dolphinMini, kwid]} />)

    await user.click(screen.getByTestId('lineup-export-csv'))

    expect(downloadLineupCsv).toHaveBeenCalledWith(
      [dolphinMini, kwid],
      'linha-tamanho-do-carro.csv',
      'cm',
    )
  })

  it('does not badge tied extremes as unique Maior/Menor', () => {
    const twinA = {
      ...dolphinMini,
      id: 'twin-a',
      dimensions: { ...dolphinMini.dimensions, heightMm: 1600 },
    }
    const twinB = {
      ...kwid,
      id: 'twin-b',
      dimensions: { ...kwid.dimensions, heightMm: 1600 },
    }

    render(<LineupSpecsMatrix cars={[twinA, twinB]} />)

    expect(
      screen.queryByTestId('lineup-matrix-badge-max-height'),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByTestId('lineup-matrix-badge-min-height'),
    ).not.toBeInTheDocument()
    expect(screen.getByTestId('lineup-matrix-height-0')).not.toHaveAttribute(
      'data-extreme',
    )
    expect(screen.getByTestId('lineup-matrix-delta-height')).toHaveTextContent(
      '0 cm',
    )
  })
})
