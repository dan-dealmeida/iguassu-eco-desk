import { describe, expect, it } from 'vitest'
import { DEFAULT_ROOMS, createDefaultStatus, type RoomWithStatus } from '../types/hostel'
import { buildHousekeepingPdf } from './pdfGenerator'

describe('Geração de PDF A4 da Governança', () => {
  it('gera a planilha completa dos 27 quartos (incluindo Casinha da Vovó) em 1 única página A4', () => {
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
