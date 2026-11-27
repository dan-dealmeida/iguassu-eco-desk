import { formatBrDateWithWeekday } from '../utils/date'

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
 * Texto pronto para enviar no WhatsApp solicitando confirmação da empresa de transfer.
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
    | 'notes'
  >,
): string {
  const validStops = cleanStops(transfer.stops)
  const paxLabel =
    transfer.passengers === 1 ? '1 pessoa' : `${transfer.passengers} pessoas`

  const lines: string[] = [
    '🚐 *Solicitação de Transfer — Iguassu Eco Hostel*',
    'Olá! Podem confirmar disponibilidade para este transfer, por favor?',
    '',
    `📅 *Data:* ${formatBrDateWithWeekday(transfer.transfer_date)}`,
    `⏰ *Horário:* ${transfer.transfer_time}`,
    `👤 *Hóspede:* ${transfer.guest_name.trim()} (${paxLabel})`,
    `📍 *Origem:* ${transfer.origin.trim()}`,
  ]

  validStops.forEach((stop, idx) => {
    const label = validStops.length === 1 ? 'Parada' : `Parada ${idx + 1}`
    lines.push(`🛑 *${label}:* ${stop}`)
  })

  lines.push(`🏁 *Destino:* ${transfer.destination.trim()}`)

  if (transfer.flight_number.trim()) {
    lines.push(`✈️ *Voo:* ${transfer.flight_number.trim()}`)
  }

  lines.push(`💰 *Valor:* ${formatBrlCurrency(transfer.price)}`)

  if (transfer.notes.trim()) {
    lines.push(`📝 *Obs.:* ${transfer.notes.trim()}`)
  }

  lines.push('', 'Aguardamos a confirmação. Obrigado!')
  return lines.join('\n')
}

/**
 * Texto pronto para enviar no WhatsApp lembrando a empresa de todos os transfers agendados do dia.
 */
export function buildDailyTransfersWhatsappText(
  dateIso: string,
  transfers: TransferItem[],
): string {
  const sorted = sortTransfersChronologically(transfers)
  const countLabel =
    sorted.length === 1 ? '1 transfer agendado' : `${sorted.length} transfers agendados`

  const lines: string[] = [
    '🚐 *Agenda de Transfers do Dia — Iguassu Eco Hostel*',
    `📅 *Data:* ${formatBrDateWithWeekday(dateIso)}`,
    `📋 *Total:* ${countLabel}`,
  ]

  sorted.forEach((item, idx) => {
    const paxLabel = item.passengers === 1 ? '1 pessoa' : `${item.passengers} pessoas`
    lines.push('')
    lines.push(
      `*${idx + 1}. ${item.transfer_time}* — *${item.guest_name.trim()}* (${paxLabel})`,
    )
    lines.push(`📍 ${formatTransferRoute(item.origin, item.stops, item.destination)}`)
    if (item.flight_number.trim()) {
      lines.push(`✈️ Voo: ${item.flight_number.trim()}`)
    }
    lines.push(`💰 Valor: ${formatBrlCurrency(item.price)}`)
    if (item.notes.trim()) {
      lines.push(`📝 Obs.: ${item.notes.trim()}`)
    }
  })

  lines.push('', 'Tudo confirmado para hoje? Obrigado!')
  return lines.join('\n')
}
