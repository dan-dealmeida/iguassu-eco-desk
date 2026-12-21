import { useMemo, useState, type FormEvent, type KeyboardEvent } from 'react'
import {
  Check,
  CheckSquare,
  FileText,
  Pencil,
  Pin,
  PinOff,
  Plus,
  StickyNote,
  Trash2,
  User,
  UserCheck,
  X,
} from 'lucide-react'
import {
  NOTE_COLOR_MAP,
  NOTE_COLOR_OPTIONS,
  UNASSIGNED_FILTER,
  cleanChecklistItems,
  createChecklistItem,
  filterNotesByAssignee,
  getChecklistProgress,
  sortNotesForDisplay,
  type NoteChecklistItem,
  type NoteColor,
  type NoteType,
  type ReceptionNote,
  type ReceptionNoteInput,
} from '../types/note'
import { RECEPTIONISTS } from '../types/transfer'

interface NotesViewProps {
  notes: ReceptionNote[]
  isLoading: boolean
  onCreateNote: (input: ReceptionNoteInput) => Promise<ReceptionNote>
  onUpdateNote: (id: string, patch: Partial<ReceptionNoteInput>) => Promise<ReceptionNote>
  onDeleteNote: (id: string) => Promise<void>
  onNotify: (type: 'success' | 'error' | 'info', message: string) => void
}

function formatNoteTimestamp(iso?: string): string {
  if (!iso) return ''
  try {
    return new Intl.DateTimeFormat('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso))
  } catch {
    return ''
  }
}

export function NotesView({
  notes,
  isLoading,
  onCreateNote,
  onUpdateNote,
  onDeleteNote,
  onNotify,
}: NotesViewProps) {
  const [editingId, setEditingId] = useState<string | null>(null)
  const [noteType, setNoteType] = useState<NoteType>('simple')
  const [title, setTitle] = useState('')
  const [content, setContent] = useState('')
  const [draftItems, setDraftItems] = useState<NoteChecklistItem[]>([])
  const [newItemText, setNewItemText] = useState('')
  const [color, setColor] = useState<NoteColor>('yellow')
  const [pinned, setPinned] = useState(false)
  const [createdBy, setCreatedBy] = useState('')
  const [assignedTo, setAssignedTo] = useState('')
  const [assigneeFilter, setAssigneeFilter] = useState<string>('all')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [busyNoteId, setBusyNoteId] = useState<string | null>(null)
  const [inlineItemTextByNote, setInlineItemTextByNote] = useState<Record<string, string>>({})

  const sortedNotes = useMemo(() => sortNotesForDisplay(notes), [notes])

  const assigneesInNotes = useMemo(() => {
    const seen = new Map<string, string>()
    for (const note of notes) {
      const name = note.assigned_to.trim()
      if (!name) continue
      const key = name
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
      if (!seen.has(key)) {
        seen.set(key, name)
      }
    }
    return Array.from(seen.values()).sort((a, b) => a.localeCompare(b, 'pt-BR'))
  }, [notes])

  const visibleNotes = useMemo(
    () => filterNotesByAssignee(sortedNotes, assigneeFilter),
    [sortedNotes, assigneeFilter],
  )

  const resetForm = () => {
    setEditingId(null)
    setTitle('')
    setContent('')
    setDraftItems([])
    setNewItemText('')
    setColor('yellow')
    setPinned(false)
    setCreatedBy('')
    setAssignedTo('')
  }

  const startEdit = (note: ReceptionNote) => {
    setEditingId(note.id)
    setNoteType(note.note_type)
    setTitle(note.title)
    setContent(note.content)
    setDraftItems(note.items.map((item) => ({ ...item })))
    setNewItemText('')
    setColor(note.color)
    setPinned(note.pinned)
    setCreatedBy(note.created_by)
    setAssignedTo(note.assigned_to)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const addDraftItem = () => {
    const text = newItemText.trim()
    if (!text) return
    setDraftItems((prev) => [...prev, createChecklistItem(text, false)])
    setNewItemText('')
  }

  const handleDraftItemKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      event.preventDefault()
      addDraftItem()
    }
  }

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()

    const pendingItems =
      noteType === 'checklist'
        ? cleanChecklistItems([
            ...draftItems,
            ...(newItemText.trim() ? [createChecklistItem(newItemText.trim(), false)] : []),
          ])
        : []

    if (noteType === 'simple' && !title.trim() && !content.trim()) {
      onNotify('error', 'Escreva um título ou texto para a nota.')
      return
    }

    if (noteType === 'checklist' && pendingItems.length === 0) {
      onNotify('error', 'Adicione pelo menos um item na nota com check.')
      return
    }

    const payload: ReceptionNoteInput = {
      title: title.trim(),
      note_type: noteType,
      content: noteType === 'simple' ? content.trim() : '',
      items: pendingItems,
      color,
      pinned,
      created_by: createdBy.trim(),
      assigned_to: assignedTo.trim(),
    }

    setIsSubmitting(true)
    try {
      if (editingId) {
        await onUpdateNote(editingId, payload)
        onNotify('success', 'Nota atualizada com sucesso.')
      } else {
        await onCreateNote(payload)
        onNotify('success', 'Nota salva com sucesso.')
      }
      resetForm()
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error ? err.message : 'Erro ao salvar a nota.',
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleToggleChecklistItem = async (note: ReceptionNote, itemId: string) => {
    const nextItems = note.items.map((item) =>
      item.id === itemId ? { ...item, done: !item.done } : item,
    )
    setBusyNoteId(note.id)
    try {
      await onUpdateNote(note.id, { items: nextItems })
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error ? err.message : 'Erro ao atualizar item.',
      )
    } finally {
      setBusyNoteId(null)
    }
  }

  const handleAddInlineItem = async (note: ReceptionNote) => {
    const raw = (inlineItemTextByNote[note.id] ?? '').trim()
    if (!raw) return
    const nextItems = [...note.items, createChecklistItem(raw, false)]
    setBusyNoteId(note.id)
    try {
      await onUpdateNote(note.id, { items: nextItems })
      setInlineItemTextByNote((prev) => ({ ...prev, [note.id]: '' }))
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error ? err.message : 'Erro ao adicionar item.',
      )
    } finally {
      setBusyNoteId(null)
    }
  }

  const handleRemoveInlineItem = async (note: ReceptionNote, itemId: string) => {
    const nextItems = note.items.filter((item) => item.id !== itemId)
    setBusyNoteId(note.id)
    try {
      await onUpdateNote(note.id, { items: nextItems })
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error ? err.message : 'Erro ao remover item.',
      )
    } finally {
      setBusyNoteId(null)
    }
  }

  const handleTogglePin = async (note: ReceptionNote) => {
    setBusyNoteId(note.id)
    try {
      await onUpdateNote(note.id, { pinned: !note.pinned })
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error ? err.message : 'Erro ao fixar nota.',
      )
    } finally {
      setBusyNoteId(null)
    }
  }

  const handleDelete = async (note: ReceptionNote) => {
    setBusyNoteId(note.id)
    try {
      await onDeleteNote(note.id)
      if (editingId === note.id) resetForm()
      onNotify('info', 'Nota excluída.')
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error ? err.message : 'Erro ao excluir nota.',
      )
    } finally {
      setBusyNoteId(null)
    }
  }

  const activeColorStyle = NOTE_COLOR_MAP[color]

  return (
    <div className="space-y-4">
      <datalist id="notes-authors">
        {RECEPTIONISTS.map((name) => (
          <option key={name} value={name} />
        ))}
      </datalist>

      {/* =====================================================================
          1. CRIADOR DE NOTA (SIMPLES OU COM CHECK)
         ===================================================================== */}
      <section
        className={`rounded-2xl border p-4 shadow-2xs transition-colors ${activeColorStyle.cardBg} ${activeColorStyle.cardBorder}`}
      >
        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            {/* Alternador de Tipo: Nota Simples vs Nota com Check */}
            <div className="inline-flex items-center rounded-xl bg-white/80 border border-black/10 p-1 gap-1">
              <button
                type="button"
                onClick={() => setNoteType('simple')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                  noteType === 'simple'
                    ? 'bg-emerald-700 text-white shadow-2xs'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                <FileText className="h-3.5 w-3.5" />
                Nota Simples
              </button>

              <button
                type="button"
                onClick={() => setNoteType('checklist')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                  noteType === 'checklist'
                    ? 'bg-emerald-700 text-white shadow-2xs'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                <CheckSquare className="h-3.5 w-3.5" />
                Nota com Check
              </button>
            </div>

            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="inline-flex items-center gap-1 rounded-lg bg-white border border-stone-300 hover:bg-stone-50 px-2.5 py-1 text-xs font-semibold text-stone-700 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
                Cancelar edição
              </button>
            )}
          </div>

          {/* Título opcional */}
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={
              noteType === 'simple'
                ? 'Título da nota (opcional, ex.: Recado turno da noite)'
                : 'Título da lista (opcional, ex.: Compras ou Tarefas do turno)'
            }
            maxLength={100}
            className="w-full rounded-xl border border-black/15 bg-white/90 focus:bg-white px-3.5 py-2 text-sm font-bold text-stone-900 placeholder:font-normal placeholder:text-stone-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/15"
          />

          {/* Corpo: Texto livre OU Itens de Checklist */}
          {noteType === 'simple' ? (
            <textarea
              rows={3}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Escreva sua anotação aqui..."
              maxLength={2000}
              className="w-full rounded-xl border border-black/15 bg-white/90 focus:bg-white px-3.5 py-2.5 text-xs text-stone-800 placeholder:text-stone-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/15 resize-y"
            />
          ) : (
            <div className="space-y-2 rounded-xl border border-black/10 bg-white/85 p-3">
              {draftItems.length > 0 && (
                <ul className="space-y-1.5">
                  {draftItems.map((item) => (
                    <li
                      key={item.id}
                      className="flex items-center gap-2 rounded-lg bg-stone-50 border border-stone-200/80 px-2.5 py-1.5"
                    >
                      <button
                        type="button"
                        onClick={() =>
                          setDraftItems((prev) =>
                            prev.map((it) =>
                              it.id === item.id ? { ...it, done: !it.done } : it,
                            ),
                          )
                        }
                        className={`h-4 w-4 rounded border flex items-center justify-center shrink-0 cursor-pointer ${
                          item.done
                            ? 'bg-emerald-600 border-emerald-600 text-white'
                            : 'bg-white border-stone-300 text-transparent'
                        }`}
                      >
                        <Check className="h-3 w-3 stroke-[3]" />
                      </button>
                      <input
                        type="text"
                        value={item.text}
                        onChange={(e) =>
                          setDraftItems((prev) =>
                            prev.map((it) =>
                              it.id === item.id ? { ...it, text: e.target.value } : it,
                            ),
                          )
                        }
                        className={`flex-1 bg-transparent text-xs focus:outline-none ${
                          item.done ? 'line-through text-stone-400' : 'text-stone-800'
                        }`}
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setDraftItems((prev) => prev.filter((it) => it.id !== item.id))
                        }
                        title="Remover item"
                        className="text-stone-400 hover:text-rose-600 cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}

              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={newItemText}
                  onChange={(e) => setNewItemText(e.target.value)}
                  onKeyDown={handleDraftItemKeyDown}
                  placeholder="Digite um item e pressione Enter..."
                  maxLength={200}
                  className="flex-1 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs text-stone-900 placeholder:text-stone-400 focus:border-emerald-600 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={addDraftItem}
                  className="inline-flex items-center gap-1 rounded-lg bg-stone-900 hover:bg-stone-800 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Adicionar
                </button>
              </div>
            </div>
          )}

          {/* Barra inferior do criador: Cores, Autor, Fixar e Salvar */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex flex-wrap items-center gap-3">
              {/* Seletor de cor */}
              <div className="flex items-center gap-1.5">
                {NOTE_COLOR_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    title={opt.label}
                    aria-label={`Cor ${opt.label}`}
                    onClick={() => setColor(opt.value)}
                    className={`h-6 w-6 rounded-full border-2 flex items-center justify-center transition-transform cursor-pointer ${
                      opt.dotClass
                    } ${
                      color === opt.value
                        ? 'border-stone-900 scale-110'
                        : 'border-white shadow-2xs hover:scale-105'
                    }`}
                  >
                    {color === opt.value && <Check className="h-3 w-3 text-white stroke-[3]" />}
                  </button>
                ))}
              </div>

              {/* Autor opcional */}
              <div className="relative">
                <User className="h-3.5 w-3.5 text-stone-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  list="notes-authors"
                  value={createdBy}
                  onChange={(e) => setCreatedBy(e.target.value)}
                  placeholder="Quem anotou (opcional)"
                  maxLength={40}
                  className="w-44 rounded-xl border border-black/15 bg-white/90 focus:bg-white pl-8 pr-2.5 py-1.5 text-xs text-stone-800 placeholder:text-stone-400 focus:border-emerald-600 focus:outline-none"
                />
              </div>

              {/* Responsável pela tarefa (opcional) */}
              <div className="relative">
                <UserCheck className="h-3.5 w-3.5 text-violet-700 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  list="notes-authors"
                  value={assignedTo}
                  onChange={(e) => setAssignedTo(e.target.value)}
                  placeholder="Responsável (opcional)"
                  maxLength={40}
                  className="w-44 rounded-xl border border-black/15 bg-white/90 focus:bg-white pl-8 pr-2.5 py-1.5 text-xs text-stone-800 placeholder:text-stone-400 focus:border-violet-600 focus:outline-none"
                />
              </div>

              {/* Fixar no topo */}
              <button
                type="button"
                onClick={() => setPinned((p) => !p)}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  pinned
                    ? 'bg-stone-900 border-stone-900 text-white'
                    : 'bg-white/85 border-black/15 text-stone-700 hover:bg-white'
                }`}
              >
                <Pin className="h-3.5 w-3.5" />
                {pinned ? 'Fixada no topo' : 'Fixar'}
              </button>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 px-4 py-2 text-xs font-bold text-white shadow-xs transition-colors cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              {editingId ? 'Salvar Alterações' : 'Salvar Nota'}
            </button>
          </div>
        </form>
      </section>

      {/* =====================================================================
          2. GRADE DE NOTAS
         ===================================================================== */}
      {assigneesInNotes.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-stone-200 bg-white px-3 py-2 shadow-2xs">
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-stone-500 mr-1">
            <UserCheck className="h-3.5 w-3.5 text-violet-700" />
            Responsável:
          </span>
          <button
            type="button"
            onClick={() => setAssigneeFilter('all')}
            className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
              assigneeFilter === 'all'
                ? 'bg-stone-900 text-white'
                : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
            }`}
          >
            Todos ({sortedNotes.length})
          </button>
          {assigneesInNotes.map((person) => {
            const count = filterNotesByAssignee(sortedNotes, person).length
            const isActive = assigneeFilter === person
            return (
              <button
                key={person}
                type="button"
                onClick={() => setAssigneeFilter(person)}
                className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-violet-700 text-white'
                    : 'bg-violet-50 text-violet-900 border border-violet-200 hover:bg-violet-100'
                }`}
              >
                {person} ({count})
              </button>
            )
          })}
          {filterNotesByAssignee(sortedNotes, UNASSIGNED_FILTER).length > 0 && (
            <button
              type="button"
              onClick={() => setAssigneeFilter(UNASSIGNED_FILTER)}
              className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                assigneeFilter === UNASSIGNED_FILTER
                  ? 'bg-stone-700 text-white'
                  : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
              }`}
            >
              Sem responsável ({filterNotesByAssignee(sortedNotes, UNASSIGNED_FILTER).length})
            </button>
          )}
        </div>
      )}

      {isLoading ? (
        <div className="rounded-2xl border border-stone-200 bg-white p-8 text-center text-xs text-stone-500">
          Carregando notas...
        </div>
      ) : visibleNotes.length === 0 ? (
        <div className="rounded-2xl border border-stone-200 bg-white p-10 text-center space-y-2">
          <div className="h-12 w-12 rounded-2xl bg-stone-100 text-stone-400 flex items-center justify-center mx-auto">
            <StickyNote className="h-6 w-6" />
          </div>
          <p className="text-sm font-bold text-stone-800">
            {sortedNotes.length === 0
              ? 'Nenhuma nota criada ainda'
              : 'Nenhuma nota para este responsável'}
          </p>
          <p className="text-xs text-stone-500">
            {sortedNotes.length === 0
              ? 'Use o formulário acima para criar uma nota simples ou uma lista com check.'
              : 'Selecione outro filtro acima ou clique em "Todos".'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 items-start">
          {visibleNotes.map((note) => {
            const style = NOTE_COLOR_MAP[note.color] ?? NOTE_COLOR_MAP.yellow
            const isBusy = busyNoteId === note.id
            const progress =
              note.note_type === 'checklist' ? getChecklistProgress(note.items) : null

            return (
              <article
                key={note.id}
                className={`rounded-2xl border p-4 shadow-2xs flex flex-col gap-3 transition-all ${style.cardBg} ${style.cardBorder} ${
                  note.pinned ? 'ring-1 ring-stone-900/15' : ''
                }`}
              >
                {/* Topo do Card */}
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {note.pinned && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-stone-900 text-white px-2 py-0.5 text-[10px] font-bold">
                          <Pin className="h-2.5 w-2.5" />
                          Fixada
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1 rounded-full bg-white/80 border border-black/10 px-2 py-0.5 text-[10px] font-semibold text-stone-700">
                        {note.note_type === 'checklist' ? (
                          <>
                            <CheckSquare className="h-2.5 w-2.5 text-emerald-700" />
                            Check {progress ? `${progress.done}/${progress.total}` : ''}
                          </>
                        ) : (
                          <>
                            <FileText className="h-2.5 w-2.5 text-amber-700" />
                            Nota
                          </>
                        )}
                      </span>
                      {note.assigned_to && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-violet-100 border border-violet-200 px-2 py-0.5 text-[10px] font-bold text-violet-900">
                          <UserCheck className="h-2.5 w-2.5" />
                          Resp.: {note.assigned_to}
                        </span>
                      )}
                    </div>

                    {note.title && (
                      <h3 className="text-sm font-bold text-stone-900 leading-snug break-words">
                        {note.title}
                      </h3>
                    )}
                  </div>

                  {/* Ações rápidas */}
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleTogglePin(note)}
                      title={note.pinned ? 'Desafixar' : 'Fixar no topo'}
                      className="p-1.5 rounded-lg bg-white/75 hover:bg-white border border-black/10 text-stone-600 hover:text-stone-900 disabled:opacity-50 cursor-pointer"
                    >
                      {note.pinned ? (
                        <PinOff className="h-3.5 w-3.5" />
                      ) : (
                        <Pin className="h-3.5 w-3.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => startEdit(note)}
                      title="Editar nota"
                      className="p-1.5 rounded-lg bg-white/75 hover:bg-white border border-black/10 text-stone-600 hover:text-stone-900 cursor-pointer"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleDelete(note)}
                      title="Excluir nota"
                      className="p-1.5 rounded-lg bg-white/75 hover:bg-rose-50 border border-black/10 text-stone-500 hover:text-rose-700 disabled:opacity-50 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {/* Conteúdo da Nota Simples OU Lista com Check */}
                {note.note_type === 'simple' ? (
                  <p className="text-xs text-stone-800 whitespace-pre-wrap leading-relaxed break-words">
                    {note.content}
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {progress && progress.total > 0 && (
                      <div className="h-1.5 w-full rounded-full bg-black/10 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-emerald-600 transition-all duration-300"
                          style={{ width: `${progress.percent}%` }}
                        />
                      </div>
                    )}

                    <ul className="space-y-1.5">
                      {note.items.map((item) => (
                        <li
                          key={item.id}
                          className="group flex items-start gap-2 rounded-lg bg-white/75 border border-black/5 px-2.5 py-1.5"
                        >
                          <button
                            type="button"
                            role="checkbox"
                            aria-checked={item.done}
                            disabled={isBusy}
                            onClick={() => void handleToggleChecklistItem(note, item.id)}
                            className={`mt-0.5 h-4 w-4 rounded border flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                              item.done
                                ? 'bg-emerald-600 border-emerald-600 text-white'
                                : 'bg-white border-stone-300 text-transparent hover:border-emerald-500'
                            }`}
                          >
                            <Check className="h-3 w-3 stroke-[3]" />
                          </button>

                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleToggleChecklistItem(note, item.id)}
                            className={`flex-1 text-left text-xs leading-snug break-words cursor-pointer ${
                              item.done
                                ? 'line-through text-stone-400'
                                : 'text-stone-800 font-medium'
                            }`}
                          >
                            {item.text}
                          </button>

                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleRemoveInlineItem(note, item.id)}
                            title="Remover item"
                            className="opacity-0 group-hover:opacity-100 focus:opacity-100 text-stone-400 hover:text-rose-600 transition-opacity cursor-pointer"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </li>
                      ))}
                    </ul>

                    {/* Adicionar novo item rapidamente direto no card */}
                    <div className="flex items-center gap-1.5 pt-0.5">
                      <input
                        type="text"
                        value={inlineItemTextByNote[note.id] ?? ''}
                        onChange={(e) =>
                          setInlineItemTextByNote((prev) => ({
                            ...prev,
                            [note.id]: e.target.value,
                          }))
                        }
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault()
                            void handleAddInlineItem(note)
                          }
                        }}
                        placeholder="+ Novo item..."
                        maxLength={200}
                        className="flex-1 rounded-lg border border-black/10 bg-white/80 focus:bg-white px-2.5 py-1 text-[11px] text-stone-800 placeholder:text-stone-400 focus:border-emerald-600 focus:outline-none"
                      />
                      <button
                        type="button"
                        disabled={isBusy || !(inlineItemTextByNote[note.id] ?? '').trim()}
                        onClick={() => void handleAddInlineItem(note)}
                        className="p-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 disabled:opacity-40 text-white cursor-pointer"
                        title="Adicionar item"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                )}

                {/* Rodapé do Card: Autor & Data */}
                <div className="pt-2 border-t border-black/10 flex items-center justify-between gap-2 text-[10px] text-stone-500">
                  <span className="truncate font-medium">
                    {note.created_by ? `Por ${note.created_by}` : 'Recepção'}
                  </span>
                  <span className="shrink-0">
                    {formatNoteTimestamp(note.updated_at ?? note.created_at)}
                  </span>
                </div>
              </article>
            )
          })}
        </div>
      )}
    </div>
  )
}
