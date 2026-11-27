import { describe, expect, it } from 'vitest'
import {
  buildDailyTransfersWhatsappText,
  buildTransferConfirmationWhatsappText,
  formatTransferRoute,
  type TransferItem,
} from './transfer'
import { getMonthGridRangeIso } from '../utils/date'

describe('Formatação de rotas e textos de WhatsApp para Transfers', () => {
  it('formata rota direta e rota com múltiplas paradas', () => {
    expect(
      formatTransferRoute('Aeroporto IGU', [], 'Iguassu Eco Hostel'),
    ).toBe('Aeroporto IGU → Iguassu Eco Hostel')

    expect(
      formatTransferRoute(
        'Iguassu Eco Hostel',
        ['Casa de Câmbio', 'Duty Free'],
        'Cataratas Argentina',
      ),
    ).toBe(
      'Iguassu Eco Hostel → Parada 1: Casa de Câmbio → Parada 2: Duty Free → Cataratas Argentina',
    )
  })

  it('gera mensagem de solicitação de confirmação com paradas e número de voo opcional', () => {
    const withFlight = buildTransferConfirmationWhatsappText({
      transfer_date: '2026-11-27',
      transfer_time: '14:30',
      guest_name: 'João Silva',
      passengers: 3,
      origin: 'Aeroporto Foz (IGU)',
      stops: ['Casa de Câmbio'],
      destination: 'Iguassu Eco Hostel',
      price: 90,
      flight_number: 'LA3456',
      notes: '2 malas grandes',
    })

    expect(withFlight).toContain('João Silva (3 pessoas)')
    expect(withFlight).toContain('*Parada:* Casa de Câmbio')
    expect(withFlight).toContain('*Voo:* LA3456')
    expect(withFlight).toContain('2 malas grandes')

    const withoutFlight = buildTransferConfirmationWhatsappText({
      transfer_date: '2026-11-27',
      transfer_time: '09:00',
      guest_name: 'Maria',
      passengers: 1,
      origin: 'Iguassu Eco Hostel',
      stops: [],
      destination: 'Parque das Aves',
      price: 60,
      flight_number: '',
      notes: '',
    })

    expect(withoutFlight).toContain('Maria (1 pessoa)')
    expect(withoutFlight).not.toContain('*Voo:*')
    expect(withoutFlight).not.toContain('*Parada')
  })

  it('gera texto do schedule diário ordenado por horário para lembrar a empresa no WhatsApp', () => {
    const items: TransferItem[] = [
      {
        id: '2',
        transfer_date: '2026-11-27',
        transfer_time: '15:00',
        guest_name: 'Carlos',
        passengers: 2,
        origin: 'Aeroporto IGU',
        stops: [],
        destination: 'Iguassu Eco Hostel',
        price: 80,
        flight_number: 'G3 1422',
        notes: '',
        status: 'confirmed',
      },
      {
        id: '1',
        transfer_date: '2026-11-27',
        transfer_time: '08:30',
        guest_name: 'Ana',
        passengers: 4,
        origin: 'Iguassu Eco Hostel',
        stops: ['Câmbio'],
        destination: 'Cataratas Argentina',
        price: 260,
        flight_number: '',
        notes: '',
        status: 'confirmed',
      },
    ]

    const text = buildDailyTransfersWhatsappText('2026-11-27', items)
    expect(text).toContain('2 transfers agendados')
    expect(text.indexOf('1. 08:30')).toBeLessThan(text.indexOf('2. 15:00'))
    expect(text).toContain('Voo: G3 1422')
  })

  it('monta grade mensal completa do calendário', () => {
    const grid = getMonthGridRangeIso(2026, 11)
    expect(grid.cells.length === 35 || grid.cells.length === 42).toBe(true)
    expect(grid.cells.some((c) => c.isoDate === '2026-11-27' && c.inCurrentMonth)).toBe(true)
  })
})
