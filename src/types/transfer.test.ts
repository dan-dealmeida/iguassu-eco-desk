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

  it('gera mensagem exatamente no formato padrão do hostel com Venda e campos opcionais', () => {
    const text = buildTransferConfirmationWhatsappText({
      transfer_date: '2026-11-27',
      transfer_time: '02:30',
      guest_name: 'Daniel Toffoli',
      passengers: 2,
      origin: 'Hostel',
      stops: [],
      destination: 'aeroporto',
      price: 50,
      flight_number: '',
      sold_by: 'Isabella',
      notes: '',
    })

    expect(text).toBe(
      [
        '*Hostel - aeroporto*',
        '',
        'Data - 27/11/2026',
        'Nome - Daniel Toffoli (2 pax)',
        'Horário - 02:30',
        'Valor - R$\u00a050,00',
        '',
        'Venda - Isabella',
      ].join('\n'),
    )

    const withStopsAndFlight = buildTransferConfirmationWhatsappText({
      transfer_date: '2026-11-27',
      transfer_time: '14:30',
      guest_name: 'João Silva',
      passengers: 3,
      origin: 'Aeroporto IGU',
      stops: ['Câmbio'],
      destination: 'Hostel',
      price: 90,
      flight_number: 'LA3456',
      sold_by: 'Daniel',
      notes: '2 malas grandes',
    })

    expect(withStopsAndFlight).toContain('*Aeroporto IGU - Câmbio - Hostel*')
    expect(withStopsAndFlight).toContain('Voo - LA3456')
    expect(withStopsAndFlight).toContain('Obs - 2 malas grandes')
    expect(withStopsAndFlight).toContain('Venda - Daniel')
  })

  it('gera texto do schedule diário ordenado por horário com campo Venda', () => {
    const items: TransferItem[] = [
      {
        id: '2',
        transfer_date: '2026-11-27',
        transfer_time: '15:00',
        guest_name: 'Carlos',
        passengers: 2,
        origin: 'Aeroporto IGU',
        stops: [],
        destination: 'Hostel',
        price: 80,
        flight_number: 'G3 1422',
        sold_by: 'May',
        notes: '',
        status: 'confirmed',
      },
      {
        id: '1',
        transfer_date: '2026-11-27',
        transfer_time: '08:30',
        guest_name: 'Ana',
        passengers: 4,
        origin: 'Hostel',
        stops: ['Câmbio'],
        destination: 'Cataratas Argentina',
        price: 260,
        flight_number: '',
        sold_by: 'Isabella',
        notes: '',
        status: 'confirmed',
      },
    ]

    const text = buildDailyTransfersWhatsappText('2026-11-27', items)
    expect(text).toContain('*Transfers do dia - 27/11/2026*')
    expect(text.indexOf('Horário - 08:30')).toBeLessThan(text.indexOf('Horário - 15:00'))
    expect(text).toContain('Voo - G3 1422')
    expect(text).toContain('Venda - Isabella')
    expect(text).toContain('Venda - May')
  })

  it('monta grade mensal completa do calendário', () => {
    const grid = getMonthGridRangeIso(2026, 11)
    expect(grid.cells.length === 35 || grid.cells.length === 42).toBe(true)
    expect(grid.cells.some((c) => c.isoDate === '2026-11-27' && c.inCurrentMonth)).toBe(true)
  })
})
