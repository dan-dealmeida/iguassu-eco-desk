import { describe, expect, it } from 'vitest'
import {
  computeCashClosingSummary,
  createCashClosingEntry,
  createEmptyCashClosingData,
  createEmptyCashClosingMeta,
} from '../types/cashClosing'
import { buildCashClosingPdfRows } from './cashClosingPdf'

describe('buildCashClosingPdfRows', () => {
  it('maps all calculator categories, totals, and print metadata into slip rows', () => {
    const data = createEmptyCashClosingData()
    data.cash = [createCashClosingEntry(15000)]
    data.credit = [createCashClosingEntry(30000)]
    data.debit = [createCashClosingEntry(10000)]
    data.pix = [createCashClosingEntry(5000)]
    data.cashFloat = [createCashClosingEntry(20000)]
    data.guestAccount = [createCashClosingEntry(4500)]
    data.staffAccount = [createCashClosingEntry(1500)]

    const summary = computeCashClosingSummary(data)
    const meta = {
      ...createEmptyCashClosingMeta(),
      varianceNote: 'OK',
      responsibleName: 'Daniel',
    }

    const rows = buildCashClosingPdfRows(summary, meta)

    expect(rows.find((r) => r.label === 'Dinheiro (R$)')?.value).toBe('R$ 150,00')
    expect(rows.find((r) => r.label === 'Cartão Crédito')?.value).toBe('R$ 300,00')
    expect(rows.find((r) => r.label === 'Cartão Débito')?.value).toBe('R$ 100,00')
    expect(rows.find((r) => r.label === 'PIX/Outro')?.value).toBe('R$ 50,00')
    expect(rows.find((r) => r.label === 'Total Vendas (Entradas)')?.value).toBe('R$ 600,00')
    expect(rows.find((r) => r.label === 'Valor de Fundo de Caixa')?.value).toBe('- R$ 200,00')
    expect(rows.find((r) => r.label === 'Conta Hóspede')?.value).toBe('- R$ 45,00')
    expect(rows.find((r) => r.label === 'Conta de Funcionário')?.value).toBe('- R$ 15,00')
    expect(rows.find((r) => r.label === 'Sobra/Falta')?.value).toBe('OK')
    expect(rows.find((r) => r.label === 'Total Geral')?.value).toBe('R$ 340,00')
    expect(rows.find((r) => r.label === 'Responsável')?.value).toBe('Daniel')
  })
})
