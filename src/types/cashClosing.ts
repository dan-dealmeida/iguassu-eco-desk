import { formatBrDate } from '../utils/date'

export type PaymentFieldKey = 'cash' | 'debit' | 'credit' | 'pix'
export type DeductionFieldKey = 'guestAccount' | 'staffAccount' | 'cashFloat'
export type CashClosingFieldKey = PaymentFieldKey | DeductionFieldKey

export interface CashClosingEntry {
  id: string
  amountCents: number
}

export type CashClosingData = Record<CashClosingFieldKey, CashClosingEntry[]>
export type CashClosingDrafts = Record<CashClosingFieldKey, string>

export interface CashClosingMeta {
  operatorName: string
  registerNumber: string
  varianceNote: string
  responsibleName: string
  observations: string
}

export function createEmptyCashClosingMeta(): CashClosingMeta {
  return {
    operatorName: '',
    registerNumber: '',
    varianceNote: '',
    responsibleName: '',
    observations: '',
  }
}

export interface FieldSummary {
  committedCents: number
  draftCents: number
  totalCents: number
  entryCount: number
  hasDraftValue: boolean
}

export interface CashClosingSummary {
  fields: Record<CashClosingFieldKey, FieldSummary>
  totalPaymentsCents: number
  totalDeductionsCents: number
  finalTotalCents: number
}

export const PAYMENT_FIELDS: readonly PaymentFieldKey[] = [
  'cash',
  'debit',
  'credit',
  'pix',
] as const

export const DEDUCTION_FIELDS: readonly DeductionFieldKey[] = [
  'guestAccount',
  'staffAccount',
  'cashFloat',
] as const

export const ALL_CASH_CLOSING_FIELDS: readonly CashClosingFieldKey[] = [
  ...PAYMENT_FIELDS,
  ...DEDUCTION_FIELDS,
] as const

export const CASH_CLOSING_FIELD_LABELS: Record<CashClosingFieldKey, string> = {
  cash: 'Dinheiro',
  debit: 'Débito',
  credit: 'Crédito',
  pix: 'Pix/Outro',
  guestAccount: 'Conta Hóspede',
  staffAccount: 'Conta de Funcionário',
  cashFloat: 'Fundo de Caixa',
}

export function createEmptyCashClosingData(): CashClosingData {
  return {
    cash: [],
    debit: [],
    credit: [],
    pix: [],
    guestAccount: [],
    staffAccount: [],
    cashFloat: [],
  }
}

export function createEmptyCashClosingDrafts(): CashClosingDrafts {
  return {
    cash: '',
    debit: '',
    credit: '',
    pix: '',
    guestAccount: '',
    staffAccount: '',
    cashFloat: '',
  }
}

export function createCashClosingEntry(amountCents: number): CashClosingEntry {
  const id =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `entry-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  return { id, amountCents }
}

/**
 * Converte um único token numérico brasileiro ou internacional para centavos inteiros.
 * Exemplos: "50" -> 5000, "125,50" -> 12550, "1.250,50" -> 125050, "1250.50" -> 125050.
 * Retorna null se o token não representar um valor positivo válido.
 */
export function parseSingleCurrencyTokenToCents(rawToken: string): number | null {
  const cleaned = rawToken
    .replace(/R\$/gi, '')
    .replace(/\s+/g, '')
    .trim()

  if (!cleaned) return null

  // Aceita apenas dígitos, vírgula e ponto (valores sempre positivos; deduções subtraem por categoria)
  if (!/^[0-9.,]+$/.test(cleaned)) return null

  const hasComma = cleaned.includes(',')
  const hasDot = cleaned.includes('.')

  let normalized = cleaned

  if (hasComma && hasDot) {
    // O separador que aparece por último é o decimal
    if (cleaned.lastIndexOf(',') > cleaned.lastIndexOf('.')) {
      normalized = cleaned.replace(/\./g, '').replace(',', '.')
    } else {
      normalized = cleaned.replace(/,/g, '')
    }
  } else if (hasComma) {
    const parts = cleaned.split(',')
    if (parts.length === 2 && parts[1].length <= 2) {
      normalized = `${parts[0]}.${parts[1]}`
    } else if (parts.length > 2) {
      // Múltiplas vírgulas -> separador de milhar
      normalized = cleaned.replace(/,/g, '')
    } else if (parts.length === 2 && parts[1].length === 3 && parts[0].length >= 1) {
      // Ex: "1,500" -> 1500
      normalized = `${parts[0]}${parts[1]}`
    } else {
      normalized = cleaned.replace(',', '.')
    }
  } else if (hasDot) {
    const parts = cleaned.split('.')
    if (parts.length === 2 && parts[1].length <= 2) {
      normalized = cleaned
    } else if (parts.length === 2 && parts[1].length === 3 && parts[0].length >= 1) {
      // Ex: "1.500" em pt-BR -> 1500
      normalized = `${parts[0]}${parts[1]}`
    } else if (parts.length > 2) {
      normalized = cleaned.replace(/\./g, '')
    }
  }

  const parsed = Number.parseFloat(normalized)
  if (!Number.isFinite(parsed) || parsed <= 0) return null

  const cents = Math.round(parsed * 100)
  return cents > 0 ? cents : null
}

/**
 * Converte uma string de entrada em uma lista de valores em centavos.
 * Suporta múltiplos valores separados por "+" (ex: "50 + 25,50 + 10").
 */
export function parseCurrencyInputToCents(raw: string): number[] {
  if (!raw.trim()) return []
  const tokens = raw.split('+')
  const results: number[] = []
  for (const token of tokens) {
    const cents = parseSingleCurrencyTokenToCents(token)
    if (cents !== null) {
      results.push(cents)
    }
  }
  return results
}

export function computeCashClosingSummary(
  data: CashClosingData,
  drafts?: Partial<CashClosingDrafts>,
): CashClosingSummary {
  const fields = {} as Record<CashClosingFieldKey, FieldSummary>

  for (const key of ALL_CASH_CLOSING_FIELDS) {
    const entries = data[key] ?? []
    const committedCents = entries.reduce((acc, item) => acc + item.amountCents, 0)
    const draftValues = parseCurrencyInputToCents(drafts?.[key] ?? '')
    const draftCents = draftValues.reduce((acc, val) => acc + val, 0)

    fields[key] = {
      committedCents,
      draftCents,
      totalCents: committedCents + draftCents,
      entryCount: entries.length,
      hasDraftValue: draftCents > 0,
    }
  }

  const totalPaymentsCents = PAYMENT_FIELDS.reduce(
    (acc, key) => acc + fields[key].totalCents,
    0,
  )
  const totalDeductionsCents = DEDUCTION_FIELDS.reduce(
    (acc, key) => acc + fields[key].totalCents,
    0,
  )
  // Conta Hóspede, Conta de Funcionário e Fundo de Caixa não contam como ganho do dia,
  // mas não subtraem do total geral do caixa.
  const finalTotalCents = totalPaymentsCents + totalDeductionsCents

  return {
    fields,
    totalPaymentsCents,
    totalDeductionsCents,
    finalTotalCents,
  }
}

const BRL_FORMATTER = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
})

export function formatBrlFromCents(cents: number): string {
  // Normaliza espaço não-quebrável para facilitar leitura e cópia
  return BRL_FORMATTER.format(cents / 100).replace(/\u00A0/g, ' ')
}

export function buildCashClosingClipboardText(
  dateIso: string,
  summary: CashClosingSummary,
): string {
  const lines = [
    `Fechamento de Caixa — ${formatBrDate(dateIso)}`,
    '',
    'Ganho do Dia (Vendas):',
    ...PAYMENT_FIELDS.map(
      (key) => `• ${CASH_CLOSING_FIELD_LABELS[key]}: ${formatBrlFromCents(summary.fields[key].totalCents)}`,
    ),
    `Total Vendas (Ganho do Dia): ${formatBrlFromCents(summary.totalPaymentsCents)}`,
    '',
    'Contas e Fundo de Caixa (não conta como ganho):',
    ...DEDUCTION_FIELDS.map(
      (key) => `• ${CASH_CLOSING_FIELD_LABELS[key]}: ${formatBrlFromCents(summary.fields[key].totalCents)}`,
    ),
    `Subtotal Contas e Fundo: ${formatBrlFromCents(summary.totalDeductionsCents)}`,
    '',
    `Total Geral do Caixa: ${formatBrlFromCents(summary.finalTotalCents)}`,
  ]
  return lines.join('\n')
}
