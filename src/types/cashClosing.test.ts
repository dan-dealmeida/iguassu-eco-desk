import { describe, expect, it } from 'vitest'
import {
  buildCashClosingClipboardText,
  computeCashClosingSummary,
  createCashClosingEntry,
  createEmptyCashClosingData,
  formatBrlFromCents,
  parseCurrencyInputToCents,
  parseSingleCurrencyTokenToCents,
} from './cashClosing'

describe('parseSingleCurrencyTokenToCents', () => {
  it('parses Brazilian and dot-decimal currency formats accurately', () => {
    expect(parseSingleCurrencyTokenToCents('50')).toBe(5000)
    expect(parseSingleCurrencyTokenToCents('125,50')).toBe(12550)
    expect(parseSingleCurrencyTokenToCents('125.50')).toBe(12550)
    expect(parseSingleCurrencyTokenToCents('1.250,50')).toBe(125050)
    expect(parseSingleCurrencyTokenToCents('1,250.50')).toBe(125050)
    expect(parseSingleCurrencyTokenToCents('1.500')).toBe(150000)
    expect(parseSingleCurrencyTokenToCents('R$ 89,90')).toBe(8990)
    expect(parseSingleCurrencyTokenToCents('0,10')).toBe(10)
  })

  it('returns null for empty, zero, or invalid tokens', () => {
    expect(parseSingleCurrencyTokenToCents('')).toBeNull()
    expect(parseSingleCurrencyTokenToCents('0')).toBeNull()
    expect(parseSingleCurrencyTokenToCents('0,00')).toBeNull()
    expect(parseSingleCurrencyTokenToCents('abc')).toBeNull()
    expect(parseSingleCurrencyTokenToCents('-50')).toBeNull()
  })
})

describe('parseCurrencyInputToCents', () => {
  it('supports multiple values separated by +', () => {
    expect(parseCurrencyInputToCents('50 + 25,50 + 10.25')).toEqual([
      5000, 2550, 1025,
    ])
  })

  it('ignores empty segments while user is still typing a + expression', () => {
    expect(parseCurrencyInputToCents('100 + ')).toEqual([10000])
  })
})

describe('computeCashClosingSummary', () => {
  it('sums each payment category as daily revenue and includes accounts/float in total geral without subtracting', () => {
    const data = createEmptyCashClosingData()
    data.cash = [createCashClosingEntry(10000), createCashClosingEntry(5050)]
    data.debit = [createCashClosingEntry(8000)]
    data.credit = [createCashClosingEntry(20000), createCashClosingEntry(15000)]
    data.pix = [createCashClosingEntry(12000)]
    data.guestAccount = [createCashClosingEntry(4500)]
    data.staffAccount = [createCashClosingEntry(2500)]
    data.cashFloat = [createCashClosingEntry(20000)]

    const summary = computeCashClosingSummary(data)

    expect(summary.fields.cash.totalCents).toBe(15050)
    expect(summary.fields.debit.totalCents).toBe(8000)
    expect(summary.fields.credit.totalCents).toBe(35000)
    expect(summary.fields.pix.totalCents).toBe(12000)
    expect(summary.totalPaymentsCents).toBe(70050)

    expect(summary.fields.guestAccount.totalCents).toBe(4500)
    expect(summary.fields.staffAccount.totalCents).toBe(2500)
    expect(summary.fields.cashFloat.totalCents).toBe(20000)
    expect(summary.totalDeductionsCents).toBe(27000)

    expect(summary.finalTotalCents).toBe(97050)
  })

  it('includes live draft input values in category and grand totals while typing', () => {
    const data = createEmptyCashClosingData()
    data.cash = [createCashClosingEntry(10000)]

    const summary = computeCashClosingSummary(data, {
      cash: '25,50',
      pix: '40 + 60',
      cashFloat: '50',
    })

    expect(summary.fields.cash.committedCents).toBe(10000)
    expect(summary.fields.cash.draftCents).toBe(2550)
    expect(summary.fields.cash.totalCents).toBe(12550)
    expect(summary.fields.pix.totalCents).toBe(10000)
    expect(summary.totalPaymentsCents).toBe(22550)
    expect(summary.totalDeductionsCents).toBe(5000)
    expect(summary.finalTotalCents).toBe(27550)
  })
})

describe('formatBrlFromCents & clipboard summary', () => {
  it('formats BRL currency and builds a readable summary', () => {
    expect(formatBrlFromCents(123456)).toBe('R$ 1.234,56')
    expect(formatBrlFromCents(-5000)).toBe('-R$ 50,00')

    const data = createEmptyCashClosingData()
    data.cash = [createCashClosingEntry(30000)]
    data.pix = [createCashClosingEntry(15000)]
    data.cashFloat = [createCashClosingEntry(20000)]

    const text = buildCashClosingClipboardText(
      '2026-12-08',
      computeCashClosingSummary(data),
    )

    expect(text).toContain('Fechamento de Caixa — 08/12/2026')
    expect(text).toContain('Dinheiro: R$ 300,00')
    expect(text).toContain('Pix/Outro: R$ 150,00')
    expect(text).toContain('Total Vendas (Ganho do Dia): R$ 450,00')
    expect(text).toContain('Fundo de Caixa: R$ 200,00')
    expect(text).toContain('Total Geral do Caixa: R$ 650,00')
  })
})
