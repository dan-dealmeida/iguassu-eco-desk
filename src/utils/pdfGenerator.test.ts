import { describe, expect, it } from 'vitest'
import { DEFAULT_ROOMS, createDefaultStatus, type RoomWithStatus } from '../types/hostel'
import { buildHousekeepingPdf, groupRoomsForPdf } from './pdfGenerator'

describe('Geração de PDF A4 da Governança', () => {
  it('separa os quartos por categoria com Limpeza no topo e Vistoria em segundo', () => {
    const dateIso = '2026-11-27'
    const rows: RoomWithStatus[] = [
      { room: DEFAULT_ROOMS[0], status: { ...createDefaultStatus(1, dateIso), scenario: 'stayover' } },
      { room: DEFAULT_ROOMS[1], status: { ...createDefaultStatus(2, dateIso), scenario: 'vacant' } },
      { room: DEFAULT_ROOMS[2], status: { ...createDefaultStatus(3, dateIso), scenario: 'blocked', blocked_reason: 'Pintura' } },
      { room: DEFAULT_ROOMS[3], status: { ...createDefaultStatus(4, dateIso), scenario: 'checkout', towels: 2 } },
      { room: DEFAULT_ROOMS[4], status: { ...createDefaultStatus(5, dateIso), scenario: 'checkin', towels: 2, guests_count: 2 } },
      { room: DEFAULT_ROOMS[5], status: { ...createDefaultStatus(6, dateIso), scenario: 'turnover', towels: 3, guests_count: 3 } },
    ]

    const groups = groupRoomsForPdf(rows)
    expect(groups.map((g) => g.key)).toEqual(['cleaning', 'inspection', 'stayover', 'blocked'])
    expect(groups[0].title).toContain('LIMPEZA')
    expect(groups[0].items.map((i) => i.room.id)).toEqual([4, 6])
    expect(groups[1].title).toContain('VISTORIA')
    expect(groups[1].items.map((i) => i.room.id)).toEqual([2, 5])
    expect(groups[2].items.map((i) => i.room.id)).toEqual([1])
    expect(groups[3].items.map((i) => i.room.id)).toEqual([3])
  })

  it('gera a planilha completa das 25 unidades agrupadas nas 4 categorias em 1 única página A4', () => {
    const dateIso = '2026-11-26'
    const roomsWithStatus: RoomWithStatus[] = DEFAULT_ROOMS.map((room, idx) => {
      const base = createDefaultStatus(room.id, dateIso)
      if (idx % 6 === 0) {
        return { room, status: { ...base, scenario: 'stayover', notes: 'Trocar lixo' } }
      }
      if (idx % 6 === 1) {
        return {
          room,
          status: { ...base, scenario: 'checkout', towels: 2, notes: 'Saída 11h' },
        }
      }
      if (idx % 6 === 2) {
        return {
          room,
          status: {
            ...base,
            scenario: 'turnover',
            towels: 3,
            guests_count: 3,
            notes: 'Prioridade',
          },
        }
      }
      if (idx % 6 === 3) {
        return {
          room,
          status: {
            ...base,
            scenario: 'checkin',
            towels: 2,
            guests_count: 2,
            notes: 'Berço extra',
          },
        }
      }
      if (idx % 6 === 4) {
        return {
          room,
          status: {
            ...base,
            scenario: 'blocked',
            blocked_reason: 'Manutenção ar',
          },
        }
      }
      return { room, status: { ...base, scenario: 'vacant' } }
    })

    const doc = buildHousekeepingPdf(dateIso, roomsWithStatus)
    expect(doc.getNumberOfPages()).toBe(1)

    const pdfBytes = doc.output('arraybuffer')
    expect(pdfBytes.byteLength).toBeGreaterThan(2000)
  })

  it('mantém 1 única página A4 com letras maiores mesmo com vários quartos em limpeza e notas realistas', () => {
    const dateIso = '2026-11-27'
    const roomsWithStatus: RoomWithStatus[] = DEFAULT_ROOMS.map((room, idx) => {
      const base = createDefaultStatus(room.id, dateIso)
      if (idx % 3 === 0) {
        return {
          room,
          status: {
            ...base,
            scenario: 'turnover',
            towels: 10,
            guests_count: 10,
            notes: 'Trocar lençóis',
          },
        }
      }
      if (idx % 3 === 1) {
        return {
          room,
          status: {
            ...base,
            scenario: 'checkin',
            towels: 4,
            guests_count: 4,
            notes: 'Chega 14h',
          },
        }
      }
      return {
        room,
        status: {
          ...base,
          scenario: 'checkout',
          towels: 2,
          notes: 'Saída 11h',
        },
      }
    })

    const doc = buildHousekeepingPdf(dateIso, roomsWithStatus)
    expect(doc.getNumberOfPages()).toBe(1)
  })
})
