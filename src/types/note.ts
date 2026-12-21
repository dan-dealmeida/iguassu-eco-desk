export type NoteType = 'simple' | 'checklist'
export type NoteColor = 'yellow' | 'emerald' | 'sky' | 'rose' | 'stone'

export interface NoteChecklistItem {
  id: string
  text: string
  done: boolean
}

export interface ReceptionNote {
  id: string
  title: string
  note_type: NoteType
  content: string
  items: NoteChecklistItem[]
  color: NoteColor
  pinned: boolean
  created_by: string
  assigned_to: string
  created_at?: string
  updated_at?: string
}

export type ReceptionNoteInput = Omit<
  ReceptionNote,
  'id' | 'created_at' | 'updated_at'
>

export interface NoteColorStyle {
  value: NoteColor
  label: string
  cardBg: string
  cardBorder: string
  dotClass: string
}

export const NOTE_COLOR_OPTIONS: NoteColorStyle[] = [
  {
    value: 'yellow',
    label: 'Amarelo',
    cardBg: 'bg-amber-50/90',
    cardBorder: 'border-amber-300',
    dotClass: 'bg-amber-400',
  },
  {
    value: 'emerald',
    label: 'Verde',
    cardBg: 'bg-emerald-50/90',
    cardBorder: 'border-emerald-300',
    dotClass: 'bg-emerald-500',
  },
  {
    value: 'sky',
    label: 'Azul',
    cardBg: 'bg-sky-50/90',
    cardBorder: 'border-sky-300',
    dotClass: 'bg-sky-500',
  },
  {
    value: 'rose',
    label: 'Rosa',
    cardBg: 'bg-rose-50/90',
    cardBorder: 'border-rose-300',
    dotClass: 'bg-rose-500',
  },
  {
    value: 'stone',
    label: 'Neutro',
    cardBg: 'bg-white',
    cardBorder: 'border-stone-200',
    dotClass: 'bg-stone-400',
  },
]

export const NOTE_COLOR_MAP: Record<NoteColor, NoteColorStyle> =
  NOTE_COLOR_OPTIONS.reduce(
    (acc, item) => {
      acc[item.value] = item
      return acc
    },
    {} as Record<NoteColor, NoteColorStyle>,
  )

export function createChecklistItem(text: string, done = false): NoteChecklistItem {
  const id =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `chk_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
  return { id, text: text.trim(), done }
}

export function cleanChecklistItems(items: NoteChecklistItem[]): NoteChecklistItem[] {
  return items
    .map((item) => ({
      id: item.id || createChecklistItem(item.text, item.done).id,
      text: (item.text ?? '').trim(),
      done: Boolean(item.done),
    }))
    .filter((item) => item.text.length > 0)
}

export function sortNotesForDisplay(notes: ReceptionNote[]): ReceptionNote[] {
  return [...notes].sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1
    const aTime = a.updated_at ?? a.created_at ?? ''
    const bTime = b.updated_at ?? b.created_at ?? ''
    return bTime.localeCompare(aTime)
  })
}

export function getChecklistProgress(items: NoteChecklistItem[]): {
  done: number
  total: number
  percent: number
} {
  const total = items.length
  const done = items.filter((item) => item.done).length
  const percent = total > 0 ? Math.round((done / total) * 100) : 0
  return { done, total, percent }
}

export const UNASSIGNED_FILTER = '__unassigned__'

function normalizePersonKey(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
}

export function filterNotesByAssignee(
  notes: ReceptionNote[],
  assigneeFilter: string,
): ReceptionNote[] {
  if (!assigneeFilter || assigneeFilter === 'all') {
    return notes
  }
  if (assigneeFilter === UNASSIGNED_FILTER) {
    return notes.filter((note) => note.assigned_to.trim().length === 0)
  }
  const targetKey = normalizePersonKey(assigneeFilter)
  return notes.filter((note) => normalizePersonKey(note.assigned_to) === targetKey)
}
