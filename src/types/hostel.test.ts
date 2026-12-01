import { describe, expect, it } from 'vitest'
import {
  CASINHA_DA_VOVO_GROUP,
  DEFAULT_ROOMS,
  computeChecklistSummary,
  computeDailySummary,
  computeNextDayFromPrevious,
  createDefaultStatus,
  mapPdfCheckinForecast,
  mapPdfNotes,
  mapPdfStatus,
  normalizeStatusForScenario,
  type DailyStatus,
  type RoomWithStatus,
} from './hostel'

describe('Estrutura dos quartos (Iguassu Eco Hostel)', () => {
  it('possui 25 unidades (01–14, Casinha da Vovó 15–17 e 18–27)', () => {
    expect(DEFAULT_ROOMS).toHaveLength(25)
    expect(DEFAULT_ROOMS[0].room_number).toBe('01')
    expect(DEFAULT_ROOMS[14].id).toBe(15)
    expect(DEFAULT_ROOMS[14].room_number).toBe('15–17')
    expect(DEFAULT_ROOMS[24].room_number).toBe('27')
  })

  it('marca apenas a unidade 15–17 como Casinha da Vovó', () => {
    const casinha = DEFAULT_ROOMS.filter((r) => r.group_name === CASINHA_DA_VOVO_GROUP)
    expect(casinha.map((r) => r.id)).toEqual([15])
    expect(casinha.map((r) => r.room_number)).toEqual(['15–17'])
  })
})

describe('Regras estritas de mapeamento do PDF da Governança', () => {
  const baseDate = '2026-11-26'

  it('mapeia Hóspede na casa (stayover)', () => {
    const s: DailyStatus = { ...createDefaultStatus(1, baseDate), scenario: 'stayover' }
    expect(mapPdfStatus(s)).toBe('Hóspede')
    expect(mapPdfCheckinForecast(s)).toBe('Hóspede na casa')
  })

  it('mapeia Apenas Checkout (checkout)', () => {
    const s: DailyStatus = {
      ...createDefaultStatus(2, baseDate),
      scenario: 'checkout',
      towels: 3,
    }
    expect(mapPdfStatus(s)).toBe('Limpeza (3 toalhas)')
    expect(mapPdfCheckinForecast(s)).toBe('Não tem')
  })

  it('mapeia Checkout + Check-in / Rotatividade (turnover)', () => {
    const s: DailyStatus = {
      ...createDefaultStatus(3, baseDate),
      scenario: 'turnover',
      towels: 2,
      guests_count: 4,
    }
    expect(mapPdfStatus(s)).toBe('Limpeza (2 toalhas)')
    expect(mapPdfCheckinForecast(s)).toBe('Chegada (4 pax)')
  })

  it('mapeia Vago -> Check-in hoje (checkin) mantendo Status estritamente como Revisão', () => {
    const s: DailyStatus = {
      ...createDefaultStatus(4, baseDate),
      scenario: 'checkin',
      towels: 2,
      guests_count: 2,
      notes: 'Chegam às 14h',
    }
    expect(mapPdfStatus(s)).toBe('Revisão')
    expect(mapPdfCheckinForecast(s)).toBe('Chegada (2 pax)')
    expect(mapPdfNotes(s)).toBe('Colocar 2 toalhas • Chegam às 14h')
  })

  it('mapeia Vago / Livre (vacant)', () => {
    const s: DailyStatus = { ...createDefaultStatus(5, baseDate), scenario: 'vacant' }
    expect(mapPdfStatus(s)).toBe('Revisão')
    expect(mapPdfCheckinForecast(s)).toBe('Não tem')
  })

  it('mapeia Bloqueado (blocked)', () => {
    const s: DailyStatus = {
      ...createDefaultStatus(6, baseDate),
      scenario: 'blocked',
      blocked_reason: 'Manutenção ar-condicionado',
      notes: 'Técnico às 10h',
    }
    expect(mapPdfStatus(s)).toBe('Bloqueado')
    expect(mapPdfCheckinForecast(s)).toBe('Bloqueado')
    expect(mapPdfNotes(s)).toBe('Motivo: Manutenção ar-condicionado • Técnico às 10h')
  })
})

describe('Barra de resumo e virada de dia ("Copiar dia anterior")', () => {
  it('calcula corretamente totais de Limpeza, Toalhas, Revisão e Chegadas', () => {
    const rows: RoomWithStatus[] = [
      {
        room: DEFAULT_ROOMS[0],
        status: { ...createDefaultStatus(1, '2026-11-26'), scenario: 'checkout', towels: 2 },
      },
      {
        room: DEFAULT_ROOMS[1],
        status: {
          ...createDefaultStatus(2, '2026-11-26'),
          scenario: 'turnover',
          towels: 3,
          guests_count: 3,
        },
      },
      {
        room: DEFAULT_ROOMS[2],
        status: {
          ...createDefaultStatus(3, '2026-11-26'),
          scenario: 'checkin',
          towels: 2,
          guests_count: 2,
        },
      },
      {
        room: DEFAULT_ROOMS[3],
        status: { ...createDefaultStatus(4, '2026-11-26'), scenario: 'vacant' },
      },
      {
        room: DEFAULT_ROOMS[4],
        status: { ...createDefaultStatus(5, '2026-11-26'), scenario: 'stayover' },
      },
      {
        room: DEFAULT_ROOMS[5],
        status: { ...createDefaultStatus(6, '2026-11-26'), scenario: 'blocked' },
      },
    ]

    const summary = computeDailySummary(rows)
    expect(summary).toEqual({
      cleaningRooms: 2,
      totalTowels: 7,
      revisionRooms: 2,
      arrivalRooms: 2,
      arrivalGuests: 5,
      stayoverRooms: 1,
      blockedRooms: 1,
    })
  })

  it('copia dia anterior mantendo Hóspede e promovendo Chegada ontem para Hóspede hoje', () => {
    const yesterdayMap: Record<number, DailyStatus> = {
      1: { ...createDefaultStatus(1, '2026-11-25'), scenario: 'stayover' },
      2: {
        ...createDefaultStatus(2, '2026-11-25'),
        scenario: 'checkin',
        towels: 2,
        guests_count: 2,
      },
      3: {
        ...createDefaultStatus(3, '2026-11-25'),
        scenario: 'turnover',
        towels: 4,
        guests_count: 4,
      },
      4: { ...createDefaultStatus(4, '2026-11-25'), scenario: 'checkout', towels: 2 },
      5: {
        ...createDefaultStatus(5, '2026-11-25'),
        scenario: 'blocked',
        blocked_reason: 'Pintura',
      },
    }

    const { statuses, stayoverCount, blockedCount } = computeNextDayFromPrevious(
      DEFAULT_ROOMS.slice(0, 6),
      yesterdayMap,
      '2026-11-26',
    )

    expect(stayoverCount).toBe(3)
    expect(blockedCount).toBe(1)
    expect(statuses[0].scenario).toBe('stayover')
    expect(statuses[1].scenario).toBe('stayover')
    expect(statuses[1].towels).toBe(0)
    expect(statuses[1].guests_count).toBe(0)
    expect(statuses[2].scenario).toBe('stayover')
    expect(statuses[3].scenario).toBe('vacant')
    expect(statuses[4].scenario).toBe('blocked')
    expect(statuses[4].blocked_reason).toBe('Pintura')
    expect(statuses[5].scenario).toBe('vacant')
    expect(statuses[0].checkout_done).toBe(false)
    expect(statuses[0].checkin_done).toBe(false)
    expect(statuses[0].checkout_notes).toBe('')
    expect(statuses[0].checkin_notes).toBe('')
  })
})

describe('Checklist de Saídas (Checkout) e Chegadas (Check-in)', () => {
  const baseDate = '2026-11-26'

  it('contabiliza corretamente saídas, chegadas, concluídos e hóspedes', () => {
    const rows: RoomWithStatus[] = [
      {
        room: DEFAULT_ROOMS[0],
        status: {
          ...createDefaultStatus(1, baseDate),
          scenario: 'checkout',
          checkout_done: true,
          checkout_notes: 'Saiu às 09h30',
        },
      },
      {
        room: DEFAULT_ROOMS[1],
        status: {
          ...createDefaultStatus(2, baseDate),
          scenario: 'turnover',
          guests_count: 3,
          checkout_done: true,
          checkin_done: false,
          checkout_notes: 'Chave entregue',
          checkin_notes: 'Chega às 15h',
        },
      },
      {
        room: DEFAULT_ROOMS[2],
        status: {
          ...createDefaultStatus(3, baseDate),
          scenario: 'checkin',
          guests_count: 2,
          checkin_done: true,
          checkin_notes: 'Pago no Pix',
        },
      },
      {
        room: DEFAULT_ROOMS[3],
        status: {
          ...createDefaultStatus(4, baseDate),
          scenario: 'checkout',
          checkout_done: false,
        },
      },
      {
        room: DEFAULT_ROOMS[4],
        status: { ...createDefaultStatus(5, baseDate), scenario: 'stayover' },
      },
    ]

    const checklist = computeChecklistSummary(rows)
    expect(checklist).toEqual({
      checkoutTotal: 3,
      checkoutDone: 2,
      checkinTotal: 2,
      checkinDone: 1,
      checkinGuestsTotal: 5,
      checkinGuestsDone: 2,
    })
  })

  it('preserva notas/status compatíveis e limpa campos ao mudar de cenário', () => {
    const turnoverRoom: DailyStatus = {
      ...createDefaultStatus(10, baseDate),
      scenario: 'turnover',
      towels: 2,
      guests_count: 2,
      checkout_done: true,
      checkin_done: true,
      checkout_notes: 'Saiu cedo',
      checkin_notes: 'Chegou às 14h',
    }

    const toCheckout = normalizeStatusForScenario(turnoverRoom, 'checkout')
    expect(toCheckout.checkout_done).toBe(true)
    expect(toCheckout.checkout_notes).toBe('Saiu cedo')
    expect(toCheckout.checkin_done).toBe(false)
    expect(toCheckout.checkin_notes).toBe('')

    const toVacant = normalizeStatusForScenario(turnoverRoom, 'vacant')
    expect(toVacant.checkout_done).toBe(false)
    expect(toVacant.checkin_done).toBe(false)
    expect(toVacant.checkout_notes).toBe('')
    expect(toVacant.checkin_notes).toBe('')
  })
})
