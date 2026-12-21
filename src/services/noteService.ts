import { supabase, isSupabaseConfigured } from '../lib/supabase'
import {
  cleanChecklistItems,
  sortNotesForDisplay,
  type NoteChecklistItem,
  type NoteColor,
  type NoteType,
  type ReceptionNote,
  type ReceptionNoteInput,
} from '../types/note'

const LOCAL_NOTES_KEY = 'iguassu_eco_hostel_notes_v1'

const NOTE_SELECT =
  'id, title, note_type, content, items, color, pinned, created_by, assigned_to, created_at, updated_at'

const NOTE_SELECT_LEGACY =
  'id, title, note_type, content, items, color, pinned, created_by, created_at, updated_at'

function isMissingAssignedToColumnError(message?: string): boolean {
  if (!message) return false
  return message.toLowerCase().includes('assigned_to')
}

interface RawNoteRow {
  id: string
  title?: string | null
  note_type?: string | null
  content?: string | null
  items?: unknown
  color?: string | null
  pinned?: boolean | null
  created_by?: string | null
  assigned_to?: string | null
  created_at?: string
  updated_at?: string
}

const VALID_COLORS = new Set<NoteColor>(['yellow', 'emerald', 'sky', 'rose', 'stone'])

function normalizeNoteRow(raw: RawNoteRow): ReceptionNote {
  const noteType: NoteType = raw.note_type === 'checklist' ? 'checklist' : 'simple'
  const color: NoteColor =
    raw.color && VALID_COLORS.has(raw.color as NoteColor)
      ? (raw.color as NoteColor)
      : 'yellow'
  const rawItems = Array.isArray(raw.items) ? (raw.items as NoteChecklistItem[]) : []

  return {
    id: raw.id,
    title: raw.title ?? '',
    note_type: noteType,
    content: raw.content ?? '',
    items: cleanChecklistItems(rawItems),
    color,
    pinned: Boolean(raw.pinned),
    created_by: raw.created_by ?? '',
    assigned_to: raw.assigned_to ?? '',
    created_at: raw.created_at,
    updated_at: raw.updated_at,
  }
}

function readLocalNotes(): ReceptionNote[] {
  try {
    const raw = localStorage.getItem(LOCAL_NOTES_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as RawNoteRow[]
    if (!Array.isArray(parsed)) return []
    return sortNotesForDisplay(parsed.map(normalizeNoteRow))
  } catch {
    return []
  }
}

function writeLocalNotes(items: ReceptionNote[]): void {
  try {
    localStorage.setItem(LOCAL_NOTES_KEY, JSON.stringify(items))
  } catch {
    // Ignore storage quota errors in local mode
  }
}

function generateLocalNoteId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `note_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`
}

export async function fetchNotes(): Promise<ReceptionNote[]> {
  if (!supabase || !isSupabaseConfigured) {
    return readLocalNotes()
  }

  const { data, error } = await supabase
    .from('notes')
    .select(NOTE_SELECT)
    .order('pinned', { ascending: false })
    .order('updated_at', { ascending: false })

  if (error && isMissingAssignedToColumnError(error.message)) {
    const legacy = await supabase
      .from('notes')
      .select(NOTE_SELECT_LEGACY)
      .order('pinned', { ascending: false })
      .order('updated_at', { ascending: false })

    if (legacy.error) {
      throw new Error(`Erro ao carregar notas: ${legacy.error.message}`)
    }

    return sortNotesForDisplay(((legacy.data ?? []) as RawNoteRow[]).map(normalizeNoteRow))
  }

  if (error) {
    throw new Error(`Erro ao carregar notas: ${error.message}`)
  }

  return sortNotesForDisplay(((data ?? []) as RawNoteRow[]).map(normalizeNoteRow))
}

export async function createNote(input: ReceptionNoteInput): Promise<ReceptionNote> {
  const payload = {
    title: input.title.trim(),
    note_type: input.note_type,
    content: input.note_type === 'simple' ? input.content.trim() : '',
    items: input.note_type === 'checklist' ? cleanChecklistItems(input.items) : [],
    color: input.color,
    pinned: Boolean(input.pinned),
    created_by: input.created_by.trim(),
    assigned_to: input.assigned_to.trim(),
  }

  if (!supabase || !isSupabaseConfigured) {
    const now = new Date().toISOString()
    const created: ReceptionNote = {
      id: generateLocalNoteId(),
      ...payload,
      created_at: now,
      updated_at: now,
    }
    const current = readLocalNotes()
    writeLocalNotes(sortNotesForDisplay([created, ...current]))
    return created
  }

  const { data, error } = await supabase
    .from('notes')
    .insert(payload)
    .select(NOTE_SELECT)
    .single()

  if (error && isMissingAssignedToColumnError(error.message)) {
    if (payload.assigned_to) {
      throw new Error(
        'Coluna "assigned_to" ainda não existe no Supabase. Execute o ALTER TABLE no SQL Editor para salvar o responsável.',
      )
    }
    const { assigned_to: _omit, ...legacyPayload } = payload
    const legacy = await supabase
      .from('notes')
      .insert(legacyPayload)
      .select(NOTE_SELECT_LEGACY)
      .single()

    if (legacy.error) {
      throw new Error(`Erro ao criar nota: ${legacy.error.message}`)
    }

    return normalizeNoteRow(legacy.data as RawNoteRow)
  }

  if (error) {
    throw new Error(`Erro ao criar nota: ${error.message}`)
  }

  return normalizeNoteRow(data as RawNoteRow)
}

export async function updateNote(
  id: string,
  patch: Partial<ReceptionNoteInput>,
): Promise<ReceptionNote> {
  const payload: Record<string, unknown> = {}
  if (patch.title !== undefined) payload.title = patch.title.trim()
  if (patch.note_type !== undefined) payload.note_type = patch.note_type
  if (patch.content !== undefined) payload.content = patch.content.trim()
  if (patch.items !== undefined) payload.items = cleanChecklistItems(patch.items)
  if (patch.color !== undefined) payload.color = patch.color
  if (patch.pinned !== undefined) payload.pinned = Boolean(patch.pinned)
  if (patch.created_by !== undefined) payload.created_by = patch.created_by.trim()
  if (patch.assigned_to !== undefined) payload.assigned_to = patch.assigned_to.trim()

  if (!supabase || !isSupabaseConfigured) {
    const current = readLocalNotes()
    const idx = current.findIndex((item) => item.id === id)
    if (idx === -1) {
      throw new Error('Nota não encontrada.')
    }
    const updated = normalizeNoteRow({
      ...current[idx],
      ...(payload as Partial<RawNoteRow>),
      updated_at: new Date().toISOString(),
    })
    current[idx] = updated
    writeLocalNotes(sortNotesForDisplay(current))
    return updated
  }

  const { data, error } = await supabase
    .from('notes')
    .update(payload)
    .eq('id', id)
    .select(NOTE_SELECT)
    .single()

  if (error && isMissingAssignedToColumnError(error.message)) {
    const requestedAssignee =
      typeof payload.assigned_to === 'string' ? payload.assigned_to : ''
    if (requestedAssignee) {
      throw new Error(
        'Coluna "assigned_to" ainda não existe no Supabase. Execute o ALTER TABLE no SQL Editor para salvar o responsável.',
      )
    }
    const { assigned_to: _omit, ...legacyPayload } = payload
    const legacy = await supabase
      .from('notes')
      .update(legacyPayload)
      .eq('id', id)
      .select(NOTE_SELECT_LEGACY)
      .single()

    if (legacy.error) {
      throw new Error(`Erro ao atualizar nota: ${legacy.error.message}`)
    }

    return normalizeNoteRow(legacy.data as RawNoteRow)
  }

  if (error) {
    throw new Error(`Erro ao atualizar nota: ${error.message}`)
  }

  return normalizeNoteRow(data as RawNoteRow)
}

export async function deleteNote(id: string): Promise<void> {
  if (!supabase || !isSupabaseConfigured) {
    const current = readLocalNotes().filter((item) => item.id !== id)
    writeLocalNotes(current)
    return
  }

  const { error } = await supabase.from('notes').delete().eq('id', id)
  if (error) {
    throw new Error(`Erro ao excluir nota: ${error.message}`)
  }
}

export interface NoteRealtimeHandlers {
  onUpsert: (note: ReceptionNote) => void
  onDelete: (id: string) => void
}

export function subscribeToNotes(handlers: NoteRealtimeHandlers): () => void {
  if (!supabase || !isSupabaseConfigured) {
    const handleStorage = (event: StorageEvent) => {
      if (event.key !== LOCAL_NOTES_KEY || !event.newValue) return
      try {
        const parsed = JSON.parse(event.newValue) as RawNoteRow[]
        parsed.map(normalizeNoteRow).forEach((note) => handlers.onUpsert(note))
      } catch {
        // Ignore malformed local payload
      }
    }
    window.addEventListener('storage', handleStorage)
    return () => window.removeEventListener('storage', handleStorage)
  }

  const channel = supabase
    .channel('notes_realtime')
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'notes',
      },
      (payload) => {
        if (payload.eventType === 'INSERT' || payload.eventType === 'UPDATE') {
          const record = payload.new as RawNoteRow
          if (record && typeof record.id === 'string') {
            handlers.onUpsert(normalizeNoteRow(record))
          }
        } else if (payload.eventType === 'DELETE') {
          const oldRecord = payload.old as Partial<RawNoteRow>
          if (oldRecord && typeof oldRecord.id === 'string') {
            handlers.onDelete(oldRecord.id)
          }
        }
      },
    )
    .subscribe()

  return () => {
    void supabase?.removeChannel(channel)
  }
}
