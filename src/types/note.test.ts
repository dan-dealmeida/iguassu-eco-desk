import { describe, expect, it } from 'vitest'
import {
  UNASSIGNED_FILTER,
  cleanChecklistItems,
  createChecklistItem,
  filterNotesByAssignee,
  getChecklistProgress,
  sortNotesForDisplay,
  type ReceptionNote,
} from './note'

describe('Notas da Recepção (Simples e com Check)', () => {
  it('limpa itens vazios e calcula progresso do checklist corretamente', () => {
    const cleaned = cleanChecklistItems([
      createChecklistItem('  Comprar café  ', true),
      createChecklistItem('   ', false),
      createChecklistItem('Avisar manutenção do ar', false),
    ])

    expect(cleaned).toHaveLength(2)
    expect(cleaned[0].text).toBe('Comprar café')
    expect(cleaned[0].done).toBe(true)
    expect(cleaned[1].text).toBe('Avisar manutenção do ar')
    expect(cleaned[1].done).toBe(false)

    expect(getChecklistProgress(cleaned)).toEqual({
      done: 1,
      total: 2,
      percent: 50,
    })
  })

  it('ordena notas fixadas no topo e depois por data de atualização mais recente', () => {
    const notes: ReceptionNote[] = [
      {
        id: '1',
        title: 'Antiga',
        note_type: 'simple',
        content: 'Texto',
        items: [],
        color: 'yellow',
        pinned: false,
        created_by: 'Daniel',
        assigned_to: 'Isabella',
        updated_at: '2026-11-28T10:00:00Z',
      },
      {
        id: '2',
        title: 'Fixada',
        note_type: 'checklist',
        content: '',
        items: [createChecklistItem('Item 1', false)],
        color: 'emerald',
        pinned: true,
        created_by: 'Isabella',
        assigned_to: '',
        updated_at: '2026-11-27T10:00:00Z',
      },
      {
        id: '3',
        title: 'Mais recente',
        note_type: 'simple',
        content: 'Recado',
        items: [],
        color: 'sky',
        pinned: false,
        created_by: 'Anaclara',
        assigned_to: '  isabella ',
        updated_at: '2026-11-29T08:00:00Z',
      },
    ]

    const sorted = sortNotesForDisplay(notes)
    expect(sorted.map((n) => n.id)).toEqual(['2', '3', '1'])

    expect(filterNotesByAssignee(sorted, 'all').map((n) => n.id)).toEqual(['2', '3', '1'])
    expect(filterNotesByAssignee(sorted, 'Isabella').map((n) => n.id)).toEqual(['3', '1'])
    expect(filterNotesByAssignee(sorted, UNASSIGNED_FILTER).map((n) => n.id)).toEqual(['2'])
  })
})
