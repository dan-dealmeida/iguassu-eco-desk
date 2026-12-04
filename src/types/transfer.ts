import { formatBrDate } from '../utils/date'

export type TransferStatus = 'pending' | 'confirmed'

export interface TransferItem {
  id: string
  transfer_date: string // YYYY-MM-DD
  transfer_time: string // HH:MM
  return_time: string // HH:MM opcional (vazio se somente ida)
  guest_name: string
  passengers: number
  origin: string
  stops: string[]
  destination: string
  price: number
  flight_number: string
  sold_by: string
  notes: string
  status: TransferStatus
  created_at?: string
  updated_at?: string
}

export type TransferInput = Omit<TransferItem, 'id' | 'created_at' | 'updated_at'>

export const RECEPTIONISTS = [
  'Anaclara',
  'Isabella',
  'Mayrow',
  'Guilherme',
  'Daniel',
] as const

export type ReceptionistName = (typeof RECEPTIONISTS)[number]

export interface ReceptionistSalesRow {
  name: string
  salesTotal: number
  transfersCount: number
  sharePercent: number
  commission: number
  color: string
  isTeamMember: boolean
}

export interface MonthlyTransferSalesSummary {
  year: number
  month: number
  confirmedCount: number
  totalSales: number
  hostelCommissionBase: number // 30% das vendas (comissão total do hostel)
  commissionPool: number // metade dos 30% (15% das vendas — parte da staff da recepção)
  individualCommission: number // metade dos 30% dividido por 5 (3% das vendas por recepcionista)
  receptionists: ReceptionistSalesRow[]
  otherSales: ReceptionistSalesRow | null
}

const RECEPTIONIST_COLORS: Record<ReceptionistName, string> = {
  Anaclara: '#e11d48', // rose-600
  Isabella: '#7c3aed', // violet-600
  Mayrow: '#d97706', // amber-600
  Guilherme: '#0284c7', // sky-600
  Daniel: '#059669', // emerald-600
}

function normalizeSellerKey(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
}

/**
 * Calcula o resumo mensal de vendas de transfers confirmados e a comissão individual:
 * A comissão do hostel é 30% das vendas; metade (15% das vendas) fica no hostel
 * e a outra metade (15% das vendas) é dividida igualmente entre os 5 recepcionistas (3% cada).
 */
export function computeMonthlyTransferSales(
  transfers: TransferItem[],
  year: number,
  month: number,
): MonthlyTransferSalesSummary {
  const monthPrefix = `${year}-${String(month).padStart(2, '0')}-`
  const confirmedInMonth = transfers.filter(
    (item) => item.status === 'confirmed' && item.transfer_date.startsWith(monthPrefix),
  )

  const totalSales = Math.round(
    confirmedInMonth.reduce((sum, item) => sum + Math.max(0, item.price), 0) * 100,
  ) / 100

  const hostelCommissionBase = Math.round(totalSales * 0.3 * 100) / 100
  const commissionPool = Math.round(hostelCommissionBase * 0.5 * 100) / 100
  const individualCommission =
    Math.round((commissionPool / RECEPTIONISTS.length) * 100) / 100

  const canonicalLookup = new Map<string, ReceptionistName>(
    RECEPTIONISTS.map((name) => [normalizeSellerKey(name), name]),
  )

  const salesByMember = new Map<ReceptionistName, { total: number; count: number }>(
    RECEPTIONISTS.map((name) => [name, { total: 0, count: 0 }]),
  )
  let otherTotal = 0
  let otherCount = 0

  for (const item of confirmedInMonth) {
    const key = normalizeSellerKey(item.sold_by ?? '')
    const matched = canonicalLookup.get(key)
    const amount = Math.max(0, item.price)
    if (matched) {
      const entry = salesByMember.get(matched)!
      entry.total = Math.round((entry.total + amount) * 100) / 100
      entry.count += 1
    } else {
      otherTotal = Math.round((otherTotal + amount) * 100) / 100
      otherCount += 1
    }
  }

  const receptionists: ReceptionistSalesRow[] = RECEPTIONISTS.map((name) => {
    const entry = salesByMember.get(name)!
    return {
      name,
      salesTotal: entry.total,
      transfersCount: entry.count,
      sharePercent: totalSales > 0 ? Math.round((entry.total / totalSales) * 1000) / 10 : 0,
      commission: individualCommission,
      color: RECEPTIONIST_COLORS[name],
      isTeamMember: true,
    }
  })

  const otherSales: ReceptionistSalesRow | null =
    otherCount > 0
      ? {
          name: 'Outros / Não informado',
          salesTotal: otherTotal,
          transfersCount: otherCount,
          sharePercent: totalSales > 0 ? Math.round((otherTotal / totalSales) * 1000) / 10 : 0,
          commission: 0,
          color: '#94a3b8', // slate-400
          isTeamMember: false,
        }
      : null

  return {
    year,
    month,
    confirmedCount: confirmedInMonth.length,
    totalSales,
    hostelCommissionBase,
    commissionPool,
    individualCommission,
    receptionists,
    otherSales,
  }
}

export const COMMON_FOZ_PLACES: string[] = [
  'Iguassu Eco Hostel',
  'Aeroporto Foz do Iguaçu (IGU)',
  'Aeroporto Puerto Iguazú (IGR)',
  'Cataratas do Iguaçu (Brasil)',
  'Cataratas del Iguazú (Argentina)',
  'Parque das Aves',
  'Usina de Itaipu',
  'Rodoviária de Foz do Iguaçu',
  'Ciudad del Este (Paraguai)',
  'Marco das Três Fronteiras',
  'Duty Free Shop Puerto Iguazú',
]

export function formatBrlCurrency(value: number): string {
  const safe = Number.isFinite(value) ? Math.max(0, value) : 0
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(safe)
}

export function cleanStops(stops: string[]): string[] {
  return stops.map((s) => s.trim()).filter((s) => s.length > 0)
}

export function formatTransferRoute(
  origin: string,
  stops: string[],
  destination: string,
): string {
  const validStops = cleanStops(stops)
  if (validStops.length === 0) {
    return `${origin.trim()} → ${destination.trim()}`
  }
  const middle = validStops
    .map((stop, idx) =>
      validStops.length === 1 ? `Parada: ${stop}` : `Parada ${idx + 1}: ${stop}`,
    )
    .join(' → ')
  return `${origin.trim()} → ${middle} → ${destination.trim()}`
}

export function formatWhatsappRouteTitle(
  origin: string,
  stops: string[],
  destination: string,
): string {
  const parts = [origin.trim(), ...cleanStops(stops), destination.trim()].filter(Boolean)
  return `*${parts.join(' - ')}*`
}

export function sortTransfersChronologically(items: TransferItem[]): TransferItem[] {
  return [...items].sort((a, b) => {
    if (a.transfer_date !== b.transfer_date) {
      return a.transfer_date.localeCompare(b.transfer_date)
    }
    if (a.transfer_time !== b.transfer_time) {
      return a.transfer_time.localeCompare(b.transfer_time)
    }
    return a.guest_name.localeCompare(b.guest_name)
  })
}

/**
 * Texto pronto para copiar e enviar no WhatsApp no formato padrão do hostel:
 *
 * *Hostel - Aeroporto*
 *
 * Data - 27/11/2026
 * Nome - Daniel Toffoli (2 pax)
 * Horário - 02:30
 * Valor - R$ 50,00
 *
 * Venda - Isabella
 */
export function buildTransferConfirmationWhatsappText(
  transfer: Pick<
    TransferItem,
    | 'transfer_date'
    | 'transfer_time'
    | 'return_time'
    | 'guest_name'
    | 'passengers'
    | 'origin'
    | 'stops'
    | 'destination'
    | 'price'
    | 'flight_number'
    | 'sold_by'
    | 'notes'
  >,
): string {
  const lines: string[] = [
    formatWhatsappRouteTitle(transfer.origin, transfer.stops, transfer.destination),
    '',
    `Data - ${formatBrDate(transfer.transfer_date)}`,
    `Nome - ${transfer.guest_name.trim()} (${transfer.passengers} pax)`,
    `Horário - ${transfer.transfer_time}`,
  ]

  if (transfer.return_time.trim()) {
    lines.push(`Volta - ${transfer.return_time.trim()}`)
  }

  if (transfer.flight_number.trim()) {
    lines.push(`Voo - ${transfer.flight_number.trim()}`)
  }

  lines.push(`Valor - ${formatBrlCurrency(transfer.price)}`)

  if (transfer.notes.trim()) {
    lines.push(`Obs - ${transfer.notes.trim()}`)
  }

  if (transfer.sold_by.trim()) {
    lines.push('', `Venda - ${transfer.sold_by.trim()}`)
  }

  return lines.join('\n')
}

/**
 * Texto pronto para copiar e lembrar a empresa de todos os transfers agendados do dia.
 */
export function buildDailyTransfersWhatsappText(
  dateIso: string,
  transfers: TransferItem[],
): string {
  const sorted = sortTransfersChronologically(transfers)
  const blocks: string[] = [`*Transfers do dia - ${formatBrDate(dateIso)}*`]

  sorted.forEach((item) => {
    const itemLines: string[] = [
      formatWhatsappRouteTitle(item.origin, item.stops, item.destination),
      `Nome - ${item.guest_name.trim()} (${item.passengers} pax)`,
      `Horário - ${item.transfer_time}`,
    ]

    if (item.return_time.trim()) {
      itemLines.push(`Volta - ${item.return_time.trim()}`)
    }

    if (item.flight_number.trim()) {
      itemLines.push(`Voo - ${item.flight_number.trim()}`)
    }

    itemLines.push(`Valor - ${formatBrlCurrency(item.price)}`)

    if (item.notes.trim()) {
      itemLines.push(`Obs - ${item.notes.trim()}`)
    }

    if (item.sold_by.trim()) {
      itemLines.push(`Venda - ${item.sold_by.trim()}`)
    }

    blocks.push(itemLines.join('\n'))
  })

  return blocks.join('\n\n')
}
