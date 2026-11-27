import { formatBrDate } from '../utils/date'

export type TransferStatus = 'pending' | 'confirmed'

export interface TransferItem {
  id: string
  transfer_date: string // YYYY-MM-DD
  transfer_time: string // HH:MM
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
