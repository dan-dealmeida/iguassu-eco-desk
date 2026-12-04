import { describe, expect, it } from 'vitest'
import {
  RECEPTIONISTS,
  buildDailyTransfersWhatsappText,
  buildTransferConfirmationWhatsappText,
  computeMonthlyTransferSales,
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
      return_time: '',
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
      return_time: '18:00',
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
    expect(withStopsAndFlight).toContain('Volta - 18:00')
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
        return_time: '',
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
        return_time: '16:00',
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
    expect(text).toContain('Volta - 16:00')
    expect(text).toContain('Voo - G3 1422')
    expect(text).toContain('Venda - Isabella')
    expect(text).toContain('Venda - May')
  })

  it('monta grade mensal completa do calendário', () => {
    const grid = getMonthGridRangeIso(2026, 11)
    expect(grid.cells.length === 35 || grid.cells.length === 42).toBe(true)
    expect(grid.cells.some((c) => c.isoDate === '2026-11-27' && c.inCurrentMonth)).toBe(true)
  })

  it('calcula soma mensal de vendas e comissão individual (30% de 50% dividido por 5)', () => {
    const transfers: TransferItem[] = [
      {
        id: '1',
        transfer_date: '2026-11-10',
        transfer_time: '09:00',
        return_time: '',
        guest_name: 'Hóspede 1',
        passengers: 2,
        origin: 'Hostel',
        stops: [],
        destination: 'Aeroporto',
        price: 400,
        flight_number: '',
        sold_by: 'Isabella',
        notes: '',
        status: 'confirmed',
      },
      {
        id: '2',
        transfer_date: '2026-11-15',
        transfer_time: '14:00',
        return_time: '',
        guest_name: 'Hóspede 2',
        passengers: 4,
        origin: 'Hostel',
        stops: [],
        destination: 'Cataratas Argentina',
        price: 600,
        flight_number: '',
        sold_by: '  daniel ',
        notes: '',
        status: 'confirmed',
      },
      // Pendente não entra nas vendas confirmadas do mês
      {
        id: '3',
        transfer_date: '2026-11-20',
        transfer_time: '10:00',
        return_time: '',
        guest_name: 'Pendente',
        passengers: 2,
        origin: 'Hostel',
        stops: [],
        destination: 'Itaipu',
        price: 500,
        flight_number: '',
        sold_by: 'Mayrow',
        notes: '',
        status: 'pending',
      },
      // Outro mês não entra em novembro
      {
        id: '4',
        transfer_date: '2026-12-01',
        transfer_time: '08:00',
        return_time: '',
        guest_name: 'Dezembro',
        passengers: 2,
        origin: 'Hostel',
        stops: [],
        destination: 'Aeroporto',
        price: 300,
        flight_number: '',
        sold_by: 'Anaclara',
        notes: '',
        status: 'confirmed',
      },
    ]

    const result = computeMonthlyTransferSales(transfers, 2026, 11)
    expect(RECEPTIONISTS).toEqual(['Anaclara', 'Isabella', 'Mayrow', 'Guilherme', 'Daniel'])
    expect(result.confirmedCount).toBe(2)
    expect(result.totalSales).toBe(1000)
    expect(result.hostelCommissionBase).toBe(300) // 30% das vendas
    expect(result.commissionPool).toBe(150) // metade dos 30% para a staff (15% das vendas)
    expect(result.individualCommission).toBe(30) // 150 / 5
    expect(result.otherSales).toBeNull()

    const isabella = result.receptionists.find((r) => r.name === 'Isabella')
    const daniel = result.receptionists.find((r) => r.name === 'Daniel')
    const guilherme = result.receptionists.find((r) => r.name === 'Guilherme')

    expect(isabella?.salesTotal).toBe(400)
    expect(isabella?.sharePercent).toBe(40)
    expect(isabella?.commission).toBe(30)

    expect(daniel?.salesTotal).toBe(600)
    expect(daniel?.sharePercent).toBe(60)
    expect(daniel?.commission).toBe(30)

    expect(guilherme?.salesTotal).toBe(0)
    expect(guilherme?.commission).toBe(30)
  })
})
