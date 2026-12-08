import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertCircle,
  BedDouble,
  Calculator,
  Car,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  FileDown,
  Home,
  Info,
  Map as MapIcon,
  RefreshCw,
  StickyNote,
} from 'lucide-react'
import { CashClosingView } from './components/CashClosingView'
import { ChecklistView } from './components/ChecklistView'
import { ConfirmRolloverModal } from './components/ConfirmRolloverModal'
import { HeaderBar, type ViewMode } from './components/HeaderBar'
import { HostelMap3DView } from './components/HostelMap3DView'
import { NotesView } from './components/NotesView'
import { PinGate, clearPinUnlock, isPinUnlocked } from './components/PinGate'
import { RoomCard } from './components/RoomCard'
import { RoomTable } from './components/RoomTable'
import { SummaryBar, type QuickFilter } from './components/SummaryBar'
import { TransferView } from './components/TransferView'
import { isSupabaseConfigured } from './lib/supabase'
import {
  createNote,
  deleteNote,
  fetchNotes,
  subscribeToNotes,
  updateNote,
} from './services/noteService'
import {
  fetchDailyStatuses,
  fetchRooms,
  subscribeToDailyStatus,
  upsertDailyStatus,
  upsertManyDailyStatuses,
} from './services/roomStatusService'
import {
  createTransfer,
  deleteTransfer,
  fetchTransfersForView,
  subscribeToTransfers,
  updateTransfer,
} from './services/transferService'
import {
  CASINHA_DA_VOVO_GROUP,
  DEFAULT_ROOMS,
  computeChecklistSummary,
  computeDailySummary,
  computeNextDayFromPrevious,
  createDefaultStatus,
  normalizeStatusForScenario,
  type DailyStatus,
  type DailyStatusPatch,
  type Room,
  type RoomScenario,
  type RoomWithStatus,
  type SyncState,
} from './types/hostel'
import type { ReceptionNote, ReceptionNoteInput } from './types/note'
import { computeOccupancySummary } from './types/occupancy'
import type { TransferInput, TransferItem } from './types/transfer'
import {
  formatBrDate,
  getMonthGridRangeIso,
  getTodayIso,
  getYearMonthFromIso,
  shiftIsoDate,
} from './utils/date'
import { generateHousekeepingPdf } from './utils/pdfGenerator'

const NOTES_LAST_SEEN_KEY = 'iguassu_eco_hostel_notes_last_seen_v1'

function readNotesLastSeen(): string {
  try {
    const saved = localStorage.getItem(NOTES_LAST_SEEN_KEY)
    if (saved) return saved
    const now = new Date().toISOString()
    localStorage.setItem(NOTES_LAST_SEEN_KEY, now)
    return now
  } catch {
    return new Date().toISOString()
  }
}

function writeNotesLastSeen(iso: string): void {
  try {
    localStorage.setItem(NOTES_LAST_SEEN_KEY, iso)
  } catch {
    // Ignore storage errors
  }
}

interface ToastMessage {
  id: number
  type: 'success' | 'error' | 'info'
  text: string
}

export default function App() {
  const [unlocked, setUnlocked] = useState<boolean>(() => isPinUnlocked())
  const [selectedDate, setSelectedDate] = useState<string>(() => getTodayIso())
  const [rooms, setRooms] = useState<Room[]>(DEFAULT_ROOMS)
  const [statusMap, setStatusMap] = useState<Record<number, DailyStatus>>({})
  const [syncState, setSyncState] = useState<SyncState>(
    isSupabaseConfigured ? 'loading' : 'local',
  )
  const [realtimeConnected, setRealtimeConnected] = useState(false)
  const [savingRoomIds, setSavingRoomIds] = useState<Set<number>>(new Set())
  const [isCopyingPrevious, setIsCopyingPrevious] = useState(false)
  const [showRolloverModal, setShowRolloverModal] = useState(false)
  const [activeTab, setActiveTab] = useState<
    'rooms' | 'map3d' | 'checklist' | 'transfer' | 'notes' | 'cashClosing'
  >('rooms')
  const [viewMode, setViewMode] = useState<ViewMode>('grid')
  const [activeFilter, setActiveFilter] = useState<QuickFilter>('all')
  const [toast, setToast] = useState<ToastMessage | null>(null)
  const [transfers, setTransfers] = useState<TransferItem[]>([])
  const [isTransfersLoading, setIsTransfersLoading] = useState(false)
  const [calendarMonthState, setCalendarMonthState] = useState(() =>
    getYearMonthFromIso(getTodayIso()),
  )
  const [notes, setNotes] = useState<ReceptionNote[]>([])
  const [isNotesLoading, setIsNotesLoading] = useState(false)
  const [notesLastSeenAt, setNotesLastSeenAt] = useState<string>(() => readNotesLastSeen())

  // Timers de debounce por quarto para edição de texto sem sobrecarregar o banco
  const debounceTimersRef = useRef<Map<number, number>>(new Map())
  // Guarda quartos que possuem escrita local pendente para evitar sobrescrita por echo do Realtime
  const pendingLocalWritesRef = useRef<Map<number, number>>(new Map())
  const statusMapRef = useRef<Record<number, DailyStatus>>(statusMap)
  statusMapRef.current = statusMap
  const activeTabRef = useRef(activeTab)
  activeTabRef.current = activeTab
  const knownNoteIdsRef = useRef<Set<string>>(new Set())

  const showToast = useCallback((type: ToastMessage['type'], text: string) => {
    const id = Date.now()
    setToast({ id, type, text })
    window.setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev))
    }, 4000)
  }, [])

  // Carrega a lista fixa dos 27 quartos (01–27)
  useEffect(() => {
    if (!unlocked) return
    let active = true

    fetchRooms()
      .then((loadedRooms) => {
        if (active) setRooms(loadedRooms)
      })
      .catch((err: Error) => {
        if (active) showToast('error', err.message)
      })

    return () => {
      active = false
    }
  }, [unlocked, showToast])

  // Carrega o status diário da data selecionada
  const loadDayStatuses = useCallback(async (dateIso: string) => {
    setSyncState(isSupabaseConfigured ? 'loading' : 'local')
    try {
      const map = await fetchDailyStatuses(dateIso)
      setStatusMap(map)
      setSyncState(isSupabaseConfigured ? 'synced' : 'local')
    } catch (err) {
      setSyncState('error')
      showToast(
        'error',
        err instanceof Error ? err.message : 'Falha ao carregar os dados do dia.',
      )
    }
  }, [showToast])

  useEffect(() => {
    if (!unlocked) return

    // Limpa timers pendentes ao trocar de data
    debounceTimersRef.current.forEach((timerId) => window.clearTimeout(timerId))
    debounceTimersRef.current.clear()
    pendingLocalWritesRef.current.clear()

    void loadDayStatuses(selectedDate)

    const unsubscribe = subscribeToDailyStatus(selectedDate, {
      onUpsert: (incoming) => {
        // Se houver digitação em debounce local para este quarto, aguarda o salvamento local concluir
        if (debounceTimersRef.current.has(incoming.room_id)) return
        const lastWrite = pendingLocalWritesRef.current.get(incoming.room_id)
        if (lastWrite && Date.now() - lastWrite < 400) return

        setStatusMap((prev) => ({
          ...prev,
          [incoming.room_id]: incoming,
        }))
      },
      onDelete: (roomId, fallback) => {
        setStatusMap((prev) => ({
          ...prev,
          [roomId]: fallback,
        }))
      },
      onConnectionChange: (connected) => {
        setRealtimeConnected(connected)
      },
    })

    return () => {
      unsubscribe()
    }
  }, [unlocked, selectedDate, loadDayStatuses])

  // Mantém o mês do calendário de transfers alinhado quando a data selecionada muda de mês
  useEffect(() => {
    const ym = getYearMonthFromIso(selectedDate)
    setCalendarMonthState((prev) =>
      prev.year === ym.year && prev.month === ym.month ? prev : ym,
    )
  }, [selectedDate])

  // Carrega transfers do mês visível no calendário + todos os pendentes
  useEffect(() => {
    if (!unlocked) return
    let active = true
    const { startIso, endIso } = getMonthGridRangeIso(
      calendarMonthState.year,
      calendarMonthState.month,
    )

    setIsTransfersLoading(true)
    fetchTransfersForView(startIso, endIso)
      .then((items) => {
        if (active) setTransfers(items)
      })
      .catch((err) => {
        if (active && activeTab === 'transfer') {
          showToast(
            'error',
            err instanceof Error ? err.message : 'Erro ao carregar transfers.',
          )
        }
      })
      .finally(() => {
        if (active) setIsTransfersLoading(false)
      })

    return () => {
      active = false
    }
  }, [unlocked, calendarMonthState.year, calendarMonthState.month, activeTab, showToast])

  // Assinatura Realtime para manter a lista e o calendário de transfers sincronizados entre computadores
  useEffect(() => {
    if (!unlocked) return

    const unsubscribe = subscribeToTransfers({
      onUpsert: (incoming) => {
        setTransfers((prev) => {
          const exists = prev.some((item) => item.id === incoming.id)
          if (exists) {
            return prev.map((item) => (item.id === incoming.id ? incoming : item))
          }
          return [...prev, incoming]
        })
      },
      onDelete: (deletedId) => {
        setTransfers((prev) => prev.filter((item) => item.id !== deletedId))
      },
    })

    return () => {
      unsubscribe()
    }
  }, [unlocked])

  const handleCreateTransfer = useCallback(async (input: TransferInput) => {
    const created = await createTransfer(input)
    setTransfers((prev) => {
      if (prev.some((item) => item.id === created.id)) {
        return prev.map((item) => (item.id === created.id ? created : item))
      }
      return [...prev, created]
    })
    return created
  }, [])

  const handleUpdateTransfer = useCallback(
    async (id: string, patch: Partial<TransferInput>) => {
      const updated = await updateTransfer(id, patch)
      setTransfers((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item)),
      )
      return updated
    },
    [],
  )

  const handleDeleteTransfer = useCallback(async (id: string) => {
    await deleteTransfer(id)
    setTransfers((prev) => prev.filter((item) => item.id !== id))
  }, [])

  const selectedDayTransferCount = useMemo(
    () =>
      transfers.filter(
        (item) => item.status === 'confirmed' && item.transfer_date === selectedDate,
      ).length,
    [transfers, selectedDate],
  )

  const pendingTransferCount = useMemo(
    () => transfers.filter((item) => item.status === 'pending').length,
    [transfers],
  )

  // Carrega notas da recepção e assina Realtime
  useEffect(() => {
    if (!unlocked) return
    let active = true
    setIsNotesLoading(true)

    fetchNotes()
      .then((loaded) => {
        if (active) {
          knownNoteIdsRef.current = new Set(loaded.map((n) => n.id))
          setNotes(loaded)
        }
      })
      .catch((err) => {
        if (active && activeTabRef.current === 'notes') {
          showToast(
            'error',
            err instanceof Error ? err.message : 'Erro ao carregar notas.',
          )
        }
      })
      .finally(() => {
        if (active) setIsNotesLoading(false)
      })

    const unsubscribe = subscribeToNotes({
      onUpsert: (incoming) => {
        const isBrandNew = !knownNoteIdsRef.current.has(incoming.id)
        knownNoteIdsRef.current.add(incoming.id)

        setNotes((prev) => {
          const exists = prev.some((item) => item.id === incoming.id)
          if (exists) {
            return prev.map((item) => (item.id === incoming.id ? incoming : item))
          }
          return [incoming, ...prev]
        })

        if (isBrandNew) {
          if (activeTabRef.current === 'notes') {
            const now = new Date().toISOString()
            setNotesLastSeenAt(now)
            writeNotesLastSeen(now)
          } else {
            const preview = incoming.title.trim() || incoming.content.trim().slice(0, 45)
            showToast(
              'info',
              preview
                ? `Nova nota na recepção: "${preview}"`
                : 'Nova nota adicionada na aba Notas!',
            )
          }
        }
      },
      onDelete: (deletedId) => {
        knownNoteIdsRef.current.delete(deletedId)
        setNotes((prev) => prev.filter((item) => item.id !== deletedId))
      },
    })

    return () => {
      active = false
      unsubscribe()
    }
  }, [unlocked, showToast])

  // Ao abrir a aba Notas, marca todas as notas atuais como visualizadas
  useEffect(() => {
    if (activeTab !== 'notes') return
    const now = new Date().toISOString()
    setNotesLastSeenAt(now)
    writeNotesLastSeen(now)
  }, [activeTab, notes.length])

  const unreadNotesCount = useMemo(() => {
    if (activeTab === 'notes') return 0
    return notes.filter((note) => {
      const ts = note.created_at ?? note.updated_at ?? ''
      return ts > notesLastSeenAt
    }).length
  }, [notes, notesLastSeenAt, activeTab])

  const handleCreateNote = useCallback(async (input: ReceptionNoteInput) => {
    const created = await createNote(input)
    knownNoteIdsRef.current.add(created.id)
    setNotes((prev) => {
      if (prev.some((item) => item.id === created.id)) {
        return prev.map((item) => (item.id === created.id ? created : item))
      }
      return [created, ...prev]
    })
    const now = new Date().toISOString()
    setNotesLastSeenAt(now)
    writeNotesLastSeen(now)
    return created
  }, [])

  const handleUpdateNote = useCallback(
    async (id: string, patch: Partial<ReceptionNoteInput>) => {
      const updated = await updateNote(id, patch)
      setNotes((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item)),
      )
      return updated
    },
    [],
  )

  const handleDeleteNote = useCallback(async (id: string) => {
    await deleteNote(id)
    setNotes((prev) => prev.filter((item) => item.id !== id))
  }, [])

  const persistRoomStatus = useCallback(
    async (nextStatus: DailyStatus) => {
      const roomId = nextStatus.room_id
      pendingLocalWritesRef.current.set(roomId, Date.now())
      setSavingRoomIds((prev) => new Set(prev).add(roomId))
      if (isSupabaseConfigured) setSyncState('saving')

      try {
        const saved = await upsertDailyStatus(nextStatus)
        setStatusMap((prev) => {
          // Apenas atualiza se ainda estivermos na mesma data e sem novo debounce aberto
          if (debounceTimersRef.current.has(roomId)) return prev
          return {
            ...prev,
            [roomId]: saved,
          }
        })
        setSyncState(isSupabaseConfigured ? 'synced' : 'local')
      } catch (err) {
        setSyncState('error')
        showToast(
          'error',
          err instanceof Error ? err.message : 'Erro ao salvar alteração.',
        )
      } finally {
        setSavingRoomIds((prev) => {
          const next = new Set(prev)
          next.delete(roomId)
          return next
        })
      }
    },
    [showToast],
  )

  const schedulePersist = useCallback(
    (nextStatus: DailyStatus, immediate: boolean) => {
      const roomId = nextStatus.room_id
      const existingTimer = debounceTimersRef.current.get(roomId)
      if (existingTimer) {
        window.clearTimeout(existingTimer)
        debounceTimersRef.current.delete(roomId)
      }

      if (immediate) {
        void persistRoomStatus(nextStatus)
        return
      }

      const timerId = window.setTimeout(() => {
        debounceTimersRef.current.delete(roomId)
        void persistRoomStatus(nextStatus)
      }, 400)

      debounceTimersRef.current.set(roomId, timerId)
    },
    [persistRoomStatus],
  )

  const handleScenarioChange = useCallback(
    (roomId: number, nextScenario: RoomScenario) => {
      const current =
        statusMapRef.current[roomId] ?? createDefaultStatus(roomId, selectedDate)
      const updated = normalizeStatusForScenario(current, nextScenario)

      setStatusMap((prev) => ({
        ...prev,
        [roomId]: updated,
      }))
      schedulePersist(updated, true)
    },
    [selectedDate, schedulePersist],
  )

  const handlePatchChange = useCallback(
    (roomId: number, patch: DailyStatusPatch, immediate = false) => {
      const current =
        statusMapRef.current[roomId] ?? createDefaultStatus(roomId, selectedDate)
      const updated: DailyStatus = {
        ...current,
        ...patch,
      }

      setStatusMap((prev) => ({
        ...prev,
        [roomId]: updated,
      }))
      schedulePersist(updated, immediate)
    },
    [selectedDate, schedulePersist],
  )

  const roomsWithStatus: RoomWithStatus[] = useMemo(() => {
    return rooms.map((room) => ({
      room,
      status: statusMap[room.id] ?? createDefaultStatus(room.id, selectedDate),
    }))
  }, [rooms, statusMap, selectedDate])

  const summary = useMemo(
    () => computeDailySummary(roomsWithStatus),
    [roomsWithStatus],
  )

  const checklistSummary = useMemo(
    () => computeChecklistSummary(roomsWithStatus),
    [roomsWithStatus],
  )

  const occupancySummary = useMemo(
    () => computeOccupancySummary(roomsWithStatus),
    [roomsWithStatus],
  )

  const filteredRooms = useMemo(() => {
    if (activeFilter === 'all') return roomsWithStatus
    return roomsWithStatus.filter(({ status }) => {
      switch (activeFilter) {
        case 'cleaning':
          return status.scenario === 'checkout' || status.scenario === 'turnover'
        case 'arrivals':
          return status.scenario === 'checkin' || status.scenario === 'turnover'
        case 'stayover':
          return status.scenario === 'stayover'
        case 'revision':
          return status.scenario === 'vacant' || status.scenario === 'checkin'
        case 'blocked':
          return status.scenario === 'blocked'
        default:
          return true
      }
    })
  }, [roomsWithStatus, activeFilter])

  const hasExistingDayEdits = useMemo(() => {
    return roomsWithStatus.some(
      ({ status }) =>
        status.scenario !== 'vacant' ||
        status.notes.trim().length > 0 ||
        status.blocked_reason.trim().length > 0,
    )
  }, [roomsWithStatus])

  const previousDate = useMemo(() => shiftIsoDate(selectedDate, -1), [selectedDate])

  const executeCopyPreviousDay = useCallback(async () => {
    setShowRolloverModal(false)
    setIsCopyingPrevious(true)
    if (isSupabaseConfigured) setSyncState('saving')

    try {
      const prevDayMap = await fetchDailyStatuses(previousDate)
      const hasAnyPreviousData = Object.keys(prevDayMap).length > 0

      if (!hasAnyPreviousData) {
        showToast(
          'info',
          `Nenhum registro encontrado em ${formatBrDate(previousDate)} para copiar.`,
        )
        setSyncState(isSupabaseConfigured ? 'synced' : 'local')
        return
      }

      const { statuses, stayoverCount, blockedCount } = computeNextDayFromPrevious(
        rooms,
        prevDayMap,
        selectedDate,
      )

      const savedList = await upsertManyDailyStatuses(statuses)
      const nextMap: Record<number, DailyStatus> = {}
      for (const item of savedList) {
        nextMap[item.room_id] = item
      }
      setStatusMap(nextMap)
      setSyncState(isSupabaseConfigured ? 'synced' : 'local')

      const blockedMsg = blockedCount > 0 ? ` e ${blockedCount} bloqueado(s)` : ''
      showToast(
        'success',
        `Dia virado com sucesso: ${stayoverCount} quarto(s) em Hóspede${blockedMsg}.`,
      )
    } catch (err) {
      setSyncState('error')
      showToast(
        'error',
        err instanceof Error ? err.message : 'Erro ao copiar o dia anterior.',
      )
    } finally {
      setIsCopyingPrevious(false)
    }
  }, [previousDate, rooms, selectedDate, showToast])

  const handleGeneratePdf = useCallback(() => {
    try {
      generateHousekeepingPdf(selectedDate, roomsWithStatus)
      showToast(
        'success',
        `PDF da limpeza (${formatBrDate(selectedDate)}) baixado com sucesso.`,
      )
    } catch (err) {
      showToast(
        'error',
        err instanceof Error ? err.message : 'Não foi possível gerar o PDF.',
      )
    }
  }, [selectedDate, roomsWithStatus, showToast])

  const handleLock = () => {
    clearPinUnlock()
    setUnlocked(false)
  }

  if (!unlocked) {
    return <PinGate onUnlock={() => setUnlocked(true)} />
  }

  // Separa visualmente: Quartos 01–14, Casinha da Vovó (15–17) e Quartos 18–27 no modo Grade
  const roomsBeforeCasinha = filteredRooms.filter(({ room }) => room.id < 15)
  const roomsCasinha = filteredRooms.filter(
    ({ room }) => room.group_name === CASINHA_DA_VOVO_GROUP,
  )
  const roomsAfterCasinha = filteredRooms.filter(({ room }) => room.id > 17)

  return (
    <div className="min-h-screen bg-stone-100 flex flex-col">
      <HeaderBar
        selectedDate={selectedDate}
        onDateChange={setSelectedDate}
        onShiftDate={(delta) => setSelectedDate((prev) => shiftIsoDate(prev, delta))}
        syncState={syncState}
        realtimeConnected={realtimeConnected}
        isSupabaseMode={isSupabaseConfigured}
        showViewToggle={activeTab === 'rooms'}
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        onLock={handleLock}
        onRetryLoad={() => void loadDayStatuses(selectedDate)}
      />

      <main className="flex-1 max-w-[1600px] w-full mx-auto px-3 sm:px-5 py-3.5 space-y-3.5">
        {!isSupabaseConfigured && (
          <div className="flex items-center gap-2 rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2 text-xs text-amber-950">
            <Info className="h-4 w-4 text-amber-700 shrink-0" />
            <span>
              <strong>Modo demonstração local:</strong> os dados estão sendo salvos neste
              navegador. Configure <code className="font-mono">VITE_SUPABASE_URL</code> e{' '}
              <code className="font-mono">VITE_SUPABASE_ANON_KEY</code> no arquivo{' '}
              <code className="font-mono">.env</code> para sincronização em tempo real entre
              os computadores da recepção.
            </span>
          </div>
        )}

        {/* Abas principais: Quartos, Checklist e Transfer */}
        <nav
          aria-label="Seções do painel"
          className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 pb-2.5"
        >
          <div className="inline-flex flex-wrap items-center rounded-xl bg-stone-200/75 p-1 gap-1">
            <button
              type="button"
              onClick={() => setActiveTab('rooms')}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-bold transition-all cursor-pointer ${activeTab === 'rooms'
                ? 'bg-white text-emerald-900 shadow-xs'
                : 'text-stone-600 hover:text-stone-900'
                }`}
            >
              <BedDouble className="h-4 w-4" />
              Quartos
              <span className="rounded-full bg-stone-100 px-2 py-0.5 text-[10px] font-bold text-stone-600">
                {rooms.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('checklist')}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-bold transition-all cursor-pointer ${activeTab === 'checklist'
                ? 'bg-white text-emerald-900 shadow-xs'
                : 'text-stone-600 hover:text-stone-900'
                }`}
            >
              <ClipboardCheck className="h-4 w-4" />
              Checklist (Saídas & Chegadas)
              {checklistSummary.checkoutTotal + checklistSummary.checkinTotal > 0 && (
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${checklistSummary.checkoutDone + checklistSummary.checkinDone ===
                    checklistSummary.checkoutTotal + checklistSummary.checkinTotal
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-amber-100 text-amber-900'
                    }`}
                >
                  {checklistSummary.checkoutDone + checklistSummary.checkinDone}/
                  {checklistSummary.checkoutTotal + checklistSummary.checkinTotal}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('notes')}
              className={`relative inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-bold transition-all cursor-pointer ${activeTab === 'notes'
                ? 'bg-white text-emerald-900 shadow-xs'
                : unreadNotesCount > 0
                  ? 'bg-rose-50 text-rose-900 ring-1 ring-rose-300 hover:bg-rose-100'
                  : 'text-stone-600 hover:text-stone-900'
                }`}
            >
              <StickyNote
                className={`h-4 w-4 ${unreadNotesCount > 0 ? 'text-rose-600' : ''}`}
              />
              Notas
              {notes.length > 0 && (
                <span
                  className={`inline-flex items-center justify-center min-w-5 h-5 rounded-full px-1.5 text-[11px] font-extrabold shadow-2xs ${unreadNotesCount > 0
                    ? 'bg-rose-600 text-white'
                    : 'bg-amber-500 text-white'
                    }`}
                >
                  {notes.length}
                </span>
              )}
              {unreadNotesCount > 0 && (
                <>
                  <span className="rounded-full bg-rose-100 border border-rose-300 px-1.5 py-0.5 text-[10px] font-extrabold text-rose-700">
                    +{unreadNotesCount} {unreadNotesCount === 1 ? 'nova' : 'novas'}
                  </span>
                  <span className="absolute -top-1 -right-1 flex h-3 w-3">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75" />
                    <span className="relative inline-flex rounded-full h-3 w-3 bg-rose-600 ring-2 ring-white" />
                  </span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('transfer')}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-bold transition-all cursor-pointer ${activeTab === 'transfer'
                ? 'bg-white text-emerald-900 shadow-xs'
                : 'text-stone-600 hover:text-stone-900'
                }`}
            >
              <Car className="h-4 w-4" />
              Transfer
              {selectedDayTransferCount > 0 && (
                <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                  {selectedDayTransferCount}
                </span>
              )}
              {pendingTransferCount > 0 && (
                <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-900">
                  {pendingTransferCount} pend.
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('map3d')}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-bold transition-all cursor-pointer ${activeTab === 'map3d'
                ? 'bg-white text-emerald-900 shadow-xs'
                : 'text-stone-600 hover:text-stone-900'
                }`}
            >
              <MapIcon className="h-4 w-4" />
              Mapa 3D
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${occupancySummary.occupiedNow > 0
                  ? 'bg-sky-100 text-sky-900'
                  : 'bg-stone-100 text-stone-600'
                  }`}
              >
                {occupancySummary.occupiedNow}/{occupancySummary.totalRooms}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('cashClosing')}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-bold transition-all cursor-pointer ${activeTab === 'cashClosing'
                ? 'bg-white text-emerald-900 shadow-xs'
                : 'text-stone-600 hover:text-stone-900'
                }`}
            >
              <Calculator className="h-4 w-4" />
              Fechamento de Caixa
            </button>
          </div>

          {activeTab === 'rooms' && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShowRolloverModal(true)}
                disabled={isCopyingPrevious}
                className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white hover:bg-stone-50 disabled:opacity-60 px-3 py-2 text-xs font-semibold text-stone-800 transition-colors shadow-2xs cursor-pointer"
              >
                {isCopyingPrevious ? (
                  <RefreshCw className="h-3.5 w-3.5 animate-spin text-emerald-700" />
                ) : (
                  <Copy className="h-3.5 w-3.5 text-emerald-700" />
                )}
                Copiar dia anterior
              </button>

              <button
                type="button"
                onClick={handleGeneratePdf}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 px-3.5 py-2 text-xs font-semibold text-white transition-colors shadow-xs cursor-pointer"
              >
                <FileDown className="h-4 w-4" />
                Gerar PDF da Limpeza
              </button>
            </div>
          )}
        </nav>

        {activeTab === 'cashClosing' ? (
          <CashClosingView selectedDate={selectedDate} onNotify={showToast} />
        ) : activeTab === 'notes' ? (
          <NotesView
            notes={notes}
            isLoading={isNotesLoading}
            onCreateNote={handleCreateNote}
            onUpdateNote={handleUpdateNote}
            onDeleteNote={handleDeleteNote}
            onNotify={showToast}
          />
        ) : activeTab === 'transfer' ? (
          <TransferView
            selectedDate={selectedDate}
            onDateChange={setSelectedDate}
            transfers={transfers}
            isLoading={isTransfersLoading}
            calendarYear={calendarMonthState.year}
            calendarMonth={calendarMonthState.month}
            onCalendarMonthChange={(year, month) => setCalendarMonthState({ year, month })}
            onCreateTransfer={handleCreateTransfer}
            onUpdateTransfer={handleUpdateTransfer}
            onDeleteTransfer={handleDeleteTransfer}
            onNotify={showToast}
          />
        ) : activeTab === 'map3d' ? (
          <HostelMap3DView
            roomsWithStatus={roomsWithStatus}
            savingRoomIds={savingRoomIds}
            onPatchChange={handlePatchChange}
            onGoToChecklist={() => setActiveTab('checklist')}
            onGoToRooms={() => setActiveTab('rooms')}
          />
        ) : activeTab === 'checklist' ? (
          <ChecklistView
            roomsWithStatus={roomsWithStatus}
            savingRoomIds={savingRoomIds}
            onPatchChange={handlePatchChange}
            onGoToRooms={() => setActiveTab('rooms')}
          />
        ) : (
          <>
            <SummaryBar
              summary={summary}
              activeFilter={activeFilter}
              onFilterChange={setActiveFilter}
            />

            {activeFilter !== 'all' && (
              <div className="flex items-center justify-between rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-1.5 text-xs text-emerald-900">
                <span>
                  Exibindo <strong>{filteredRooms.length}</strong> de {rooms.length} quartos com o
                  filtro ativo.
                </span>
                <button
                  type="button"
                  onClick={() => setActiveFilter('all')}
                  className="font-semibold underline hover:text-emerald-700 cursor-pointer"
                >
                  Mostrar todos os {rooms.length} quartos
                </button>
              </div>
            )}

            {filteredRooms.length === 0 ? (
              <div className="rounded-2xl border border-stone-200 bg-white p-10 text-center text-sm text-stone-500">
                Nenhum quarto corresponde ao filtro selecionado para{' '}
                <strong>{formatBrDate(selectedDate)}</strong>.
              </div>
            ) : viewMode === 'table' ? (
              <RoomTable
                items={filteredRooms}
                savingRoomIds={savingRoomIds}
                onScenarioChange={handleScenarioChange}
                onPatchChange={handlePatchChange}
              />
            ) : (
              <div className="space-y-3.5">
                {/* Quartos 01 a 14 */}
                {roomsBeforeCasinha.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-7 gap-2.5">
                    {roomsBeforeCasinha.map(({ room, status }) => (
                      <RoomCard
                        key={room.id}
                        room={room}
                        status={status}
                        isSaving={savingRoomIds.has(room.id)}
                        onScenarioChange={handleScenarioChange}
                        onPatchChange={handlePatchChange}
                      />
                    ))}
                  </div>
                )}

                {/* Unidade Especial: Casinha da Vovó (Unidade única 15–17) */}
                {roomsCasinha.length > 0 && (
                  <section className="rounded-2xl border-2 border-amber-300 bg-amber-50/70 p-3 shadow-2xs">
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                      <div className="flex items-center gap-2">
                        <div className="h-7 w-7 rounded-lg bg-amber-500 text-white flex items-center justify-center shadow-2xs">
                          <Home className="h-4 w-4" />
                        </div>
                        <div>
                          <h2 className="text-xs sm:text-sm font-bold text-amber-950 leading-tight">
                            Casinha da Vovó
                          </h2>
                          <p className="text-[11px] text-amber-800">
                            Unidade alugada por inteiro (Quartos 15, 16 e 17)
                          </p>
                        </div>
                      </div>
                      <span className="rounded-full bg-amber-200/90 border border-amber-300 px-2.5 py-0.5 text-[11px] font-semibold text-amber-950">
                        Unidade 15–17
                      </span>
                    </div>

                    <div className="max-w-sm">
                      {roomsCasinha.map(({ room, status }) => (
                        <RoomCard
                          key={room.id}
                          room={room}
                          status={status}
                          isSaving={savingRoomIds.has(room.id)}
                          onScenarioChange={handleScenarioChange}
                          onPatchChange={handlePatchChange}
                        />
                      ))}
                    </div>
                  </section>
                )}

                {/* Quartos 18 a 27 */}
                {roomsAfterCasinha.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-7 gap-2.5">
                    {roomsAfterCasinha.map(({ room, status }) => (
                      <RoomCard
                        key={room.id}
                        room={room}
                        status={status}
                        isSaving={savingRoomIds.has(room.id)}
                        onScenarioChange={handleScenarioChange}
                        onPatchChange={handlePatchChange}
                      />
                    ))}
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </main>

      {showRolloverModal && (
        <ConfirmRolloverModal
          sourceDate={previousDate}
          targetDate={selectedDate}
          hasExistingChanges={hasExistingDayEdits}
          onConfirm={() => void executeCopyPreviousDay()}
          onCancel={() => setShowRolloverModal(false)}
        />
      )}

      {/* Toast discreto */}
      {toast && (
        <div className="fixed bottom-4 right-4 z-50 max-w-sm">
          <div
            className={`flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-medium shadow-lg ${toast.type === 'success'
              ? 'bg-emerald-900 border-emerald-700 text-white'
              : toast.type === 'error'
                ? 'bg-rose-900 border-rose-700 text-white'
                : 'bg-stone-900 border-stone-700 text-white'
              }`}
          >
            {toast.type === 'success' ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-300 shrink-0" />
            ) : toast.type === 'error' ? (
              <AlertCircle className="h-4 w-4 text-rose-300 shrink-0" />
            ) : (
              <Info className="h-4 w-4 text-sky-300 shrink-0" />
            )}
            <span>{toast.text}</span>
          </div>
        </div>
      )}
    </div>
  )
}
