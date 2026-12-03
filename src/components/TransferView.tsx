import { useEffect, useMemo, useState, type FormEvent } from 'react'
import {
  Calendar as CalendarIcon,
  CalendarCheck2,
  Car,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  DollarSign,
  Info,
  MapPin,
  Minus,
  Pencil,
  Plane,
  Plus,
  RotateCcw,
  Trash2,
  UserCheck,
  Users,
  X,
} from 'lucide-react'
import {
  COMMON_FOZ_PLACES,
  RECEPTIONISTS,
  buildDailyTransfersWhatsappText,
  buildTransferConfirmationWhatsappText,
  cleanStops,
  formatBrlCurrency,
  formatTransferRoute,
  sortTransfersChronologically,
  type TransferInput,
  type TransferItem,
} from '../types/transfer'
import { TransferSalesPanel } from './TransferSalesPanel'
import {
  formatBrDate,
  formatBrDateWithWeekday,
  formatMonthYearPtBr,
  getMonthGridRangeIso,
  getTodayIso,
  getYearMonthFromIso,
  shiftYearMonth,
} from '../utils/date'

const WEEKDAY_HEADERS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']

const FOZ_AIRPORT_ADVANCE_SLOTS = Array.from(
  { length: 24 },
  (_, hour) => `${String(hour).padStart(2, '0')}:30`,
)

interface TransferViewProps {
  selectedDate: string
  onDateChange: (nextDate: string) => void
  transfers: TransferItem[]
  isLoading: boolean
  calendarYear: number
  calendarMonth: number
  onCalendarMonthChange: (year: number, month: number) => void
  onCreateTransfer: (input: TransferInput) => Promise<TransferItem>
  onUpdateTransfer: (id: string, patch: Partial<TransferInput>) => Promise<TransferItem>
  onDeleteTransfer: (id: string) => Promise<void>
  onNotify: (type: 'success' | 'error' | 'info', message: string) => void
}

function parsePriceInput(raw: string): number {
  const normalized = raw.replace(/\s/g, '').replace(',', '.')
  const parsed = Number.parseFloat(normalized)
  if (!Number.isFinite(parsed) || parsed < 0) return 0
  return Math.round(parsed * 100) / 100
}

async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(text)
      return true
    }
  } catch {
    // Fallback below
  }

  try {
    const textarea = document.createElement('textarea')
    textarea.value = text
    textarea.style.position = 'fixed'
    textarea.style.opacity = '0'
    document.body.appendChild(textarea)
    textarea.focus()
    textarea.select()
    const ok = document.execCommand('copy')
    document.body.removeChild(textarea)
    return ok
  } catch {
    return false
  }
}

export function TransferView({
  selectedDate,
  onDateChange,
  transfers,
  isLoading,
  calendarYear,
  calendarMonth,
  onCalendarMonthChange,
  onCreateTransfer,
  onUpdateTransfer,
  onDeleteTransfer,
  onNotify,
}: TransferViewProps) {
  const [editingId, setEditingId] = useState<string | null>(null)
  const [origin, setOrigin] = useState('Hostel')
  const [stops, setStops] = useState<string[]>([])
  const [destination, setDestination] = useState('')
  const [transferDate, setTransferDate] = useState(selectedDate)
  const [transferTime, setTransferTime] = useState('09:00')
  const [guestName, setGuestName] = useState('')
  const [passengers, setPassengers] = useState(2)
  const [priceText, setPriceText] = useState('')
  const [flightNumber, setFlightNumber] = useState('')
  const [soldBy, setSoldBy] = useState('')
  const [notes, setNotes] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [busyTransferId, setBusyTransferId] = useState<string | null>(null)
  const [copiedKey, setCopiedKey] = useState<string | null>(null)
  const [lastCreatedTransfer, setLastCreatedTransfer] = useState<TransferItem | null>(null)

  // Mantém a data padrão do formulário sincronizada ao navegar no calendário (quando não está editando)
  useEffect(() => {
    if (!editingId) {
      setTransferDate(selectedDate)
    }
  }, [selectedDate, editingId])

  const todayIso = getTodayIso()

  const dayConfirmedTransfers = useMemo(
    () =>
      sortTransfersChronologically(
        transfers.filter(
          (item) => item.status === 'confirmed' && item.transfer_date === selectedDate,
        ),
      ),
    [transfers, selectedDate],
  )

  const pendingTransfers = useMemo(
    () =>
      sortTransfersChronologically(
        transfers.filter((item) => item.status === 'pending'),
      ),
    [transfers],
  )

  const dayTotalValue = useMemo(
    () => dayConfirmedTransfers.reduce((sum, item) => sum + item.price, 0),
    [dayConfirmedTransfers],
  )

  const { cells: calendarCells } = useMemo(
    () => getMonthGridRangeIso(calendarYear, calendarMonth),
    [calendarYear, calendarMonth],
  )

  const transfersByDate = useMemo(() => {
    const map = new Map<string, { confirmed: TransferItem[]; pending: TransferItem[] }>()
    for (const item of sortTransfersChronologically(transfers)) {
      const bucket = map.get(item.transfer_date) ?? { confirmed: [], pending: [] }
      if (item.status === 'confirmed') {
        bucket.confirmed.push(item)
      } else {
        bucket.pending.push(item)
      }
      map.set(item.transfer_date, bucket)
    }
    return map
  }, [transfers])

  const markCopied = (key: string) => {
    setCopiedKey(key)
    window.setTimeout(() => {
      setCopiedKey((prev) => (prev === key ? null : prev))
    }, 2500)
  }

  const handleCopyText = async (key: string, text: string, successLabel: string) => {
    const ok = await copyTextToClipboard(text)
    if (ok) {
      markCopied(key)
      onNotify('success', successLabel)
    } else {
      onNotify('error', 'Não foi possível copiar automaticamente. Tente novamente.')
    }
  }

  const resetForm = (keepDate = selectedDate) => {
    setEditingId(null)
    setOrigin('Hostel')
    setStops([])
    setDestination('')
    setTransferDate(keepDate)
    setTransferTime('09:00')
    setGuestName('')
    setPassengers(2)
    setPriceText('')
    setFlightNumber('')
    setSoldBy('')
    setNotes('')
  }

  const startEdit = (item: TransferItem) => {
    setEditingId(item.id)
    setOrigin(item.origin)
    setStops(item.stops.length > 0 ? [...item.stops] : [])
    setDestination(item.destination)
    setTransferDate(item.transfer_date)
    setTransferTime(item.transfer_time)
    setGuestName(item.guest_name)
    setPassengers(item.passengers)
    setPriceText(item.price > 0 ? String(item.price).replace('.', ',') : '')
    setFlightNumber(item.flight_number)
    setSoldBy(item.sold_by)
    setNotes(item.notes)
    setLastCreatedTransfer(null)
  }

  const submitWithStatus = async (targetStatus: 'pending' | 'confirmed') => {
    if (!origin.trim() || !destination.trim() || !guestName.trim() || !transferDate || !transferTime) {
      onNotify('error', 'Preencha origem, destino, data, horário e nome do hóspede.')
      return
    }

    const payload: TransferInput = {
      transfer_date: transferDate,
      transfer_time: transferTime,
      guest_name: guestName.trim(),
      passengers: Math.max(1, Math.min(60, passengers)),
      origin: origin.trim(),
      stops: cleanStops(stops),
      destination: destination.trim(),
      price: parsePriceInput(priceText),
      flight_number: flightNumber.trim(),
      sold_by: soldBy.trim(),
      notes: notes.trim(),
      status: targetStatus,
    }

    setIsSubmitting(true)
    try {
      if (editingId) {
        const updated = await onUpdateTransfer(editingId, payload)
        onDateChange(updated.transfer_date)
        const ym = getYearMonthFromIso(updated.transfer_date)
        onCalendarMonthChange(ym.year, ym.month)
        resetForm(updated.transfer_date)
        onNotify('success', 'Transfer atualizado com sucesso.')
        return
      }

      const created = await onCreateTransfer(payload)
      onDateChange(created.transfer_date)
      const ym = getYearMonthFromIso(created.transfer_date)
      onCalendarMonthChange(ym.year, ym.month)
      resetForm(created.transfer_date)

      if (targetStatus === 'pending') {
        setLastCreatedTransfer(created)
        const msg = buildTransferConfirmationWhatsappText(created)
        const copied = await copyTextToClipboard(msg)
        if (copied) {
          markCopied(`created-${created.id}`)
          onNotify(
            'success',
            'Pedido salvo e texto copiado! Envie no WhatsApp para confirmar.',
          )
        } else {
          onNotify(
            'info',
            'Pedido salvo! Clique em "Copiar para WhatsApp" para enviar à empresa.',
          )
        }
      } else {
        setLastCreatedTransfer(null)
        onNotify('success', 'Transfer confirmado e adicionado ao calendário!')
      }
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error ? err.message : 'Erro ao salvar o transfer.',
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleFormSubmit = (event: FormEvent) => {
    event.preventDefault()
    void submitWithStatus(editingId ? 'confirmed' : 'pending')
  }

  const handleConfirmToCalendar = async (item: TransferItem) => {
    setBusyTransferId(item.id)
    try {
      const updated = await onUpdateTransfer(item.id, { status: 'confirmed' })
      if (lastCreatedTransfer?.id === item.id) {
        setLastCreatedTransfer(null)
      }
      onDateChange(updated.transfer_date)
      const ym = getYearMonthFromIso(updated.transfer_date)
      onCalendarMonthChange(ym.year, ym.month)
      onNotify(
        'success',
        `Transfer de ${updated.guest_name} confirmado e marcado no calendário (${formatBrDate(updated.transfer_date)})!`,
      )
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error ? err.message : 'Erro ao confirmar transfer.',
      )
    } finally {
      setBusyTransferId(null)
    }
  }

  const handleRevertToPending = async (item: TransferItem) => {
    setBusyTransferId(item.id)
    try {
      await onUpdateTransfer(item.id, { status: 'pending' })
      onNotify('info', `Transfer de ${item.guest_name} movido para aguardando confirmação.`)
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error ? err.message : 'Erro ao alterar status do transfer.',
      )
    } finally {
      setBusyTransferId(null)
    }
  }

  const handleDelete = async (item: TransferItem) => {
    setBusyTransferId(item.id)
    try {
      await onDeleteTransfer(item.id)
      if (editingId === item.id) resetForm()
      if (lastCreatedTransfer?.id === item.id) setLastCreatedTransfer(null)
      onNotify('info', `Transfer de ${item.guest_name} removido.`)
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error ? err.message : 'Erro ao excluir transfer.',
      )
    } finally {
      setBusyTransferId(null)
    }
  }

  const dailyWhatsappMessage = useMemo(
    () =>
      dayConfirmedTransfers.length > 0
        ? buildDailyTransfersWhatsappText(selectedDate, dayConfirmedTransfers)
        : '',
    [selectedDate, dayConfirmedTransfers],
  )

  return (
    <div className="space-y-4">
      <datalist id="foz-common-places">
        {COMMON_FOZ_PLACES.map((place) => (
          <option key={place} value={place} />
        ))}
      </datalist>

      <datalist id="receptionist-sellers">
        {RECEPTIONISTS.map((name) => (
          <option key={name} value={name} />
        ))}
      </datalist>

      {/* =====================================================================
          1. TOPO: SCHEDULE DO DIA (Transfers confirmados no calendário para a data)
         ===================================================================== */}
      <section className="rounded-2xl border border-emerald-200 bg-white shadow-2xs overflow-hidden">
        <div className="px-4 py-3.5 bg-gradient-to-r from-emerald-900 via-emerald-800 to-teal-800 text-white flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-white/15 border border-white/20 flex items-center justify-center shrink-0">
              <Car className="h-5 w-5 text-emerald-200" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm sm:text-base font-bold tracking-tight">
                  Schedule de Transfers do Dia
                </h2>
                <span className="rounded-full bg-emerald-500/25 border border-emerald-300/40 px-2.5 py-0.5 text-[11px] font-bold text-emerald-100">
                  {dayConfirmedTransfers.length}{' '}
                  {dayConfirmedTransfers.length === 1 ? 'agendado' : 'agendados'}
                </span>
                {dayConfirmedTransfers.length > 0 && (
                  <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-semibold text-white">
                    Total: {formatBrlCurrency(dayTotalValue)}
                  </span>
                )}
              </div>
              <p className="text-xs text-emerald-100/90 mt-0.5">
                {formatBrDateWithWeekday(selectedDate)}
              </p>
            </div>
          </div>

          {dayConfirmedTransfers.length > 0 && (
            <button
              type="button"
              onClick={() =>
                void handleCopyText(
                  `daily-${selectedDate}`,
                  dailyWhatsappMessage,
                  `Agenda do dia (${formatBrDate(selectedDate)}) copiada!`,
                )
              }
              className="inline-flex items-center gap-1.5 rounded-xl bg-white text-emerald-950 hover:bg-emerald-50 px-3.5 py-2 text-xs font-bold shadow-xs transition-colors cursor-pointer"
            >
              {copiedKey === `daily-${selectedDate}` ? (
                <>
                  <Check className="h-4 w-4 text-emerald-600" />
                  Texto copiado!
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4 text-emerald-700" />
                  Copiar transfers do dia
                </>
              )}
            </button>
          )}
        </div>

        {isLoading ? (
          <div className="p-6 text-center text-xs text-stone-500">
            Carregando transfers...
          </div>
        ) : dayConfirmedTransfers.length === 0 ? (
          <div className="px-4 py-5 bg-stone-50/60 flex flex-wrap items-center justify-between gap-2 text-xs text-stone-500">
            <span>
              Nenhum transfer confirmado no calendário para{' '}
              <strong className="text-stone-700">{formatBrDate(selectedDate)}</strong>.
            </span>
            {pendingTransfers.filter((p) => p.transfer_date === selectedDate).length > 0 && (
              <span className="rounded-full bg-amber-100 border border-amber-300 px-2.5 py-0.5 text-[11px] font-semibold text-amber-900">
                Há pedido(s) aguardando confirmação da empresa para esta data abaixo
              </span>
            )}
          </div>
        ) : (
          <div className="divide-y divide-stone-100">
            {dayConfirmedTransfers.map((item) => {
              const singleMsg = buildTransferConfirmationWhatsappText(item)
              const isBusy = busyTransferId === item.id

              return (
                <div
                  key={item.id}
                  className="p-3.5 sm:px-4 hover:bg-emerald-50/30 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="rounded-xl bg-emerald-100 border border-emerald-200 px-2.5 py-1.5 text-center shrink-0">
                      <span className="block text-sm font-extrabold text-emerald-950 leading-none">
                        {item.transfer_time}
                      </span>
                      <span className="block text-[10px] font-semibold text-emerald-700 mt-0.5">
                        {item.passengers} {item.passengers === 1 ? 'pax' : 'pax'}
                      </span>
                    </div>

                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-sm font-bold text-stone-900">
                          {item.guest_name}
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-full bg-stone-100 border border-stone-200 px-2 py-0.5 text-[11px] font-semibold text-stone-700">
                          <Users className="h-3 w-3 text-emerald-700" />
                          {item.passengers} {item.passengers === 1 ? 'pessoa' : 'pessoas'}
                        </span>
                        <span className="inline-flex items-center rounded-full bg-emerald-100 border border-emerald-200 px-2 py-0.5 text-[11px] font-bold text-emerald-900">
                          {formatBrlCurrency(item.price)}
                        </span>
                        {item.flight_number && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-sky-100 border border-sky-200 px-2 py-0.5 text-[11px] font-semibold text-sky-900">
                            <Plane className="h-3 w-3" />
                            Voo {item.flight_number}
                          </span>
                        )}
                        {item.sold_by && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-violet-100 border border-violet-200 px-2 py-0.5 text-[11px] font-semibold text-violet-900">
                            <UserCheck className="h-3 w-3" />
                            Venda: {item.sold_by}
                          </span>
                        )}
                      </div>

                      <p className="text-xs font-medium text-stone-700 flex items-start gap-1.5">
                        <MapPin className="h-3.5 w-3.5 text-emerald-700 shrink-0 mt-0.5" />
                        <span>
                          {formatTransferRoute(item.origin, item.stops, item.destination)}
                        </span>
                      </p>

                      {item.notes && (
                        <p className="text-[11px] text-stone-500">
                          <strong className="text-stone-600">Obs.:</strong> {item.notes}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        void handleCopyText(
                          `item-${item.id}`,
                          singleMsg,
                          `Texto do transfer de ${item.guest_name} copiado!`,
                        )
                      }
                      title="Copiar texto individual deste transfer"
                      className="inline-flex items-center gap-1 rounded-lg border border-stone-200 bg-white hover:bg-stone-50 px-2.5 py-1.5 text-[11px] font-semibold text-stone-700 cursor-pointer"
                    >
                      {copiedKey === `item-${item.id}` ? (
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="h-3.5 w-3.5 text-stone-500" />
                      )}
                      Copiar
                    </button>

                    <button
                      type="button"
                      onClick={() => startEdit(item)}
                      title="Editar transfer"
                      className="p-1.5 rounded-lg border border-stone-200 bg-white hover:bg-stone-50 text-stone-600 hover:text-stone-900 cursor-pointer"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleRevertToPending(item)}
                      title="Voltar para aguardando confirmação"
                      className="p-1.5 rounded-lg border border-stone-200 bg-white hover:bg-amber-50 text-stone-600 hover:text-amber-800 disabled:opacity-50 cursor-pointer"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                    </button>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleDelete(item)}
                      title="Excluir transfer"
                      className="p-1.5 rounded-lg border border-stone-200 bg-white hover:bg-rose-50 text-stone-500 hover:text-rose-700 disabled:opacity-50 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </section>

      {/* =====================================================================
          2. ÁREA PRINCIPAL: FORMULÁRIO (ESQ) + PENDENTES & CALENDÁRIO (DIR)
         ===================================================================== */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* COLUNA ESQUERDA: GERADOR / FORMULÁRIO DE TRANSFER + REGRAS */}
        <div className="xl:col-span-5 space-y-4">
          <section className="rounded-2xl border border-stone-200 bg-white p-4 shadow-2xs space-y-4">
          <div className="flex items-center justify-between gap-2 border-b border-stone-100 pb-3">
            <div>
              <h2 className="text-sm font-bold text-stone-900">
                {editingId ? 'Editar Transfer' : 'Novo Pedido de Transfer'}
              </h2>
              <p className="text-[11px] text-stone-500">
                Gere o texto para WhatsApp e adicione ao calendário após confirmação
              </p>
            </div>
            {editingId && (
              <button
                type="button"
                onClick={() => resetForm()}
                className="inline-flex items-center gap-1 rounded-lg bg-stone-100 hover:bg-stone-200 px-2.5 py-1 text-xs font-semibold text-stone-700 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
                Cancelar edição
              </button>
            )}
          </div>

          <form onSubmit={handleFormSubmit} className="space-y-3">
            {/* De onde */}
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                De onde (Origem) *
              </label>
              <div className="relative">
                <MapPin className="h-3.5 w-3.5 text-emerald-700 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  required
                  list="foz-common-places"
                  value={origin}
                  onChange={(e) => setOrigin(e.target.value)}
                  placeholder="Ex.: Aeroporto Foz do Iguaçu (IGU)"
                  className="w-full rounded-xl border border-stone-300 bg-stone-50/60 focus:bg-white pl-8 pr-3 py-2 text-xs text-stone-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/15"
                />
              </div>
            </div>

            {/* Múltiplas paradas */}
            {stops.length > 0 && (
              <div className="space-y-2 pl-3 border-l-2 border-amber-300">
                {stops.map((stopValue, idx) => (
                  <div key={idx} className="flex items-center gap-1.5">
                    <input
                      type="text"
                      list="foz-common-places"
                      value={stopValue}
                      onChange={(e) => {
                        const next = [...stops]
                        next[idx] = e.target.value
                        setStops(next)
                      }}
                      placeholder={`Parada ${idx + 1} (ex.: Casa de Câmbio, Duty Free...)`}
                      className="flex-1 rounded-xl border border-amber-300 bg-amber-50/40 focus:bg-white px-3 py-1.5 text-xs text-stone-900 focus:border-amber-600 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setStops(stops.filter((_, i) => i !== idx))}
                      title="Remover parada"
                      className="p-1.5 rounded-lg text-stone-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div>
              <button
                type="button"
                onClick={() => setStops([...stops, ''])}
                className="inline-flex items-center gap-1 rounded-lg border border-dashed border-amber-400 bg-amber-50/60 hover:bg-amber-100/70 px-2.5 py-1 text-[11px] font-semibold text-amber-900 transition-colors cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                Adicionar parada intermediária
              </button>
            </div>

            {/* Para onde */}
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Para onde (Destino) *
              </label>
              <div className="relative">
                <MapPin className="h-3.5 w-3.5 text-rose-600 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  required
                  list="foz-common-places"
                  value={destination}
                  onChange={(e) => setDestination(e.target.value)}
                  placeholder="Ex.: Cataratas del Iguazú (Argentina)"
                  className="w-full rounded-xl border border-stone-300 bg-stone-50/60 focus:bg-white pl-8 pr-3 py-2 text-xs text-stone-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/15"
                />
              </div>
            </div>

            {/* Data & Horário */}
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Data *
                </label>
                <div className="relative">
                  <CalendarIcon className="h-3.5 w-3.5 text-stone-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="date"
                    required
                    value={transferDate}
                    onChange={(e) => setTransferDate(e.target.value)}
                    className="w-full rounded-xl border border-stone-300 bg-stone-50/60 focus:bg-white pl-8 pr-2.5 py-2 text-xs font-medium text-stone-900 focus:border-emerald-600 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Horário *
                </label>
                <div className="relative">
                  <Clock className="h-3.5 w-3.5 text-stone-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="time"
                    required
                    value={transferTime}
                    onChange={(e) => setTransferTime(e.target.value)}
                    className="w-full rounded-xl border border-stone-300 bg-stone-50/60 focus:bg-white pl-8 pr-2.5 py-2 text-xs font-medium text-stone-900 focus:border-emerald-600 focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {/* Nome & Quantidade de Pessoas */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Nome da pessoa *
                </label>
                <input
                  type="text"
                  required
                  value={guestName}
                  onChange={(e) => setGuestName(e.target.value)}
                  placeholder="Ex.: João Silva (Quarto 08)"
                  maxLength={80}
                  className="w-full rounded-xl border border-stone-300 bg-stone-50/60 focus:bg-white px-3 py-2 text-xs text-stone-900 focus:border-emerald-600 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Pessoas *
                </label>
                <div className="flex items-center justify-between rounded-xl border border-stone-300 bg-stone-50/60 px-2 py-1.5">
                  <button
                    type="button"
                    onClick={() => setPassengers((p) => Math.max(1, p - 1))}
                    aria-label="Diminuir pessoas"
                    className="h-6 w-6 rounded-lg bg-white border border-stone-200 hover:bg-stone-100 flex items-center justify-center text-stone-700 cursor-pointer"
                  >
                    <Minus className="h-3 w-3" />
                  </button>
                  <span className="text-xs font-bold text-stone-900">{passengers}</span>
                  <button
                    type="button"
                    onClick={() => setPassengers((p) => Math.min(60, p + 1))}
                    aria-label="Aumentar pessoas"
                    className="h-6 w-6 rounded-lg bg-white border border-stone-200 hover:bg-stone-100 flex items-center justify-center text-stone-700 cursor-pointer"
                  >
                    <Plus className="h-3 w-3" />
                  </button>
                </div>
              </div>
            </div>

            {/* Preço & Número do Voo */}
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Preço (R$) *
                </label>
                <div className="relative">
                  <DollarSign className="h-3.5 w-3.5 text-emerald-700 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    inputMode="decimal"
                    value={priceText}
                    onChange={(e) => setPriceText(e.target.value)}
                    placeholder="Ex.: 90,00"
                    className="w-full rounded-xl border border-stone-300 bg-stone-50/60 focus:bg-white pl-8 pr-3 py-2 text-xs text-stone-900 focus:border-emerald-600 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Nº do voo <span className="font-normal text-stone-400">(opcional)</span>
                </label>
                <div className="relative">
                  <Plane className="h-3.5 w-3.5 text-sky-700 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={flightNumber}
                    onChange={(e) => setFlightNumber(e.target.value)}
                    placeholder="Ex.: LA3456"
                    maxLength={30}
                    className="w-full rounded-xl border border-stone-300 bg-stone-50/60 focus:bg-white pl-8 pr-3 py-2 text-xs text-stone-900 focus:border-emerald-600 focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {/* Venda & Observações opcionais */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Venda (quem vendeu)
                </label>
                <div className="relative">
                  <UserCheck className="h-3.5 w-3.5 text-violet-700 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    list="receptionist-sellers"
                    value={soldBy}
                    onChange={(e) => setSoldBy(e.target.value)}
                    placeholder="Ex.: Isabella"
                    maxLength={60}
                    className="w-full rounded-xl border border-stone-300 bg-stone-50/60 focus:bg-white pl-8 pr-3 py-2 text-xs text-stone-900 focus:border-emerald-600 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Observações <span className="font-normal text-stone-400">(opcional)</span>
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Ex.: 2 malas grandes..."
                  maxLength={160}
                  className="w-full rounded-xl border border-stone-300 bg-stone-50/60 focus:bg-white px-3 py-2 text-xs text-stone-900 focus:border-emerald-600 focus:outline-none"
                />
              </div>
            </div>

            {/* Botões de Ação */}
            <div className="pt-1 space-y-2">
              {editingId ? (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => void submitWithStatus('pending')}
                    className="w-full rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100 px-3 py-2.5 text-xs font-bold text-amber-950 transition-colors cursor-pointer"
                  >
                    Salvar como Pendente
                  </button>
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => void submitWithStatus('confirmed')}
                    className="w-full rounded-xl bg-emerald-700 hover:bg-emerald-800 px-3 py-2.5 text-xs font-bold text-white transition-colors cursor-pointer"
                  >
                    Salvar no Calendário
                  </button>
                </div>
              ) : (
                <>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full flex items-center justify-center gap-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 px-4 py-2.5 text-xs font-bold text-white shadow-xs transition-colors cursor-pointer"
                  >
                    <Copy className="h-4 w-4" />
                    Salvar Pedido & Copiar Texto
                  </button>

                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => void submitWithStatus('confirmed')}
                    className="w-full flex items-center justify-center gap-1.5 rounded-xl border border-stone-300 bg-white hover:bg-stone-50 disabled:opacity-60 px-3 py-2 text-[11px] font-semibold text-stone-700 transition-colors cursor-pointer"
                  >
                    <CalendarCheck2 className="h-3.5 w-3.5 text-emerald-700" />
                    Empresa já confirmou → Adicionar direto ao Calendário
                  </button>
                </>
              )}
            </div>
          </form>

          {/* Caixa de texto recém-gerado para copiar e enviar */}
          {lastCreatedTransfer && (
            <div className="rounded-xl border border-emerald-300 bg-emerald-50/70 p-3 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-emerald-950">
                  Mensagem pronta para copiar
                </span>
                <button
                  type="button"
                  onClick={() => setLastCreatedTransfer(null)}
                  className="text-stone-400 hover:text-stone-700 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>

              <pre className="whitespace-pre-wrap rounded-lg bg-white border border-emerald-200 p-2.5 text-[11px] text-stone-800 font-sans leading-relaxed">
                {buildTransferConfirmationWhatsappText(lastCreatedTransfer)}
              </pre>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    void handleCopyText(
                      `created-${lastCreatedTransfer.id}`,
                      buildTransferConfirmationWhatsappText(lastCreatedTransfer),
                      'Texto copiado!',
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg bg-white border border-emerald-300 hover:bg-emerald-100 px-3 py-1.5 text-xs font-bold text-emerald-900 cursor-pointer"
                >
                  <Copy className="h-3.5 w-3.5" />
                  Copiar texto
                </button>

                <button
                  type="button"
                  onClick={() => void handleConfirmToCalendar(lastCreatedTransfer)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-900 hover:bg-emerald-950 px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
                >
                  <CalendarCheck2 className="h-3.5 w-3.5" />
                  Empresa confirmou → Adicionar ao Calendário
                </button>
              </div>
            </div>
          )}
          </section>

          {/* Guia Rápido: Horários Aeroporto de Foz & Regras de Passeio Regular */}
          <section className="rounded-2xl border border-sky-200 bg-white p-4 shadow-2xs space-y-3">
            <div className="flex items-center gap-2 border-b border-stone-100 pb-2.5">
              <div className="h-7 w-7 rounded-lg bg-sky-100 text-sky-800 flex items-center justify-center shrink-0">
                <Info className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-xs sm:text-sm font-bold text-stone-900 leading-tight">
                  Horários & Regras de Transfer
                </h3>
                <p className="text-[11px] text-stone-500">
                  Clique em um horário para preencher o formulário acima
                </p>
              </div>
            </div>

            {/* Horários Aeroporto de Foz */}
            <div className="space-y-1.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-sky-900">
                Aeroporto de Foz — Agendamento antecipado
              </p>
              <div className="grid grid-cols-6 sm:grid-cols-8 gap-1">
                {FOZ_AIRPORT_ADVANCE_SLOTS.map((slot) => (
                  <button
                    key={slot}
                    type="button"
                    onClick={() => setTransferTime(slot)}
                    className={`rounded-lg border px-1.5 py-1 text-[11px] font-bold transition-colors cursor-pointer ${
                      transferTime === slot
                        ? 'bg-sky-700 border-sky-700 text-white shadow-2xs'
                        : 'bg-sky-50/70 border-sky-200 text-sky-950 hover:bg-sky-100'
                    }`}
                  >
                    {slot}
                  </button>
                ))}
              </div>
            </div>

            {/* Horários do Regular */}
            <div className="rounded-xl bg-emerald-50/80 border border-emerald-200 px-3 py-2 flex items-center justify-between gap-2 text-xs">
              <span className="font-bold text-emerald-950">Horários do Regular</span>
              <span className="font-semibold text-emerald-800">
                08h00 às 16h00 (padrão / regular)
              </span>
            </div>

            {/* 1º e 2º Avisos Operacionais */}
            <div className="space-y-2 text-xs text-stone-700 leading-relaxed">
              <div className="rounded-xl bg-stone-50 border border-stone-200 p-2.5">
                <p className="font-bold text-stone-900">
                  1º · Passeio Cat. Argentina (saída 08:00 do Hostel)
                </p>
                <p className="text-[11px] text-stone-600 mt-0.5">
                  Retorno fixo da Argentina às <strong>15:00 (03:00 PM)</strong>, pois vai com
                  outros pax. Os que saem de vendas de última hora conseguem combinar com os
                  pax o retorno.
                </p>
              </div>

              <div className="rounded-xl bg-amber-50/90 border border-amber-300 p-2.5">
                <p className="font-bold text-amber-950">
                  2º · Datas sem passeio regular (24/12, 25/12, 31/12 e 01/01)
                </p>
                <p className="text-[11px] text-amber-900 mt-0.5">
                  Nestas datas <strong>não há passeio regular</strong> para as Cataratas
                  Argentinas — trabalhamos com os <strong>transfers normalmente</strong> (somente
                  passeios regulares não operam). Nos demais dias segue normal.
                </p>
              </div>
            </div>
          </section>
        </div>

        {/* COLUNA DIREITA: AGUARDANDO CONFIRMAÇÃO + CALENDÁRIO MENSAL */}
        <div className="xl:col-span-7 space-y-4">
          {/* Solicitações pendentes aguardando confirmação da empresa */}
          {pendingTransfers.length > 0 && (
            <section className="rounded-2xl border-2 border-amber-300 bg-amber-50/70 shadow-2xs overflow-hidden">
              <div className="px-4 py-3 bg-amber-100/90 border-b border-amber-200 flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-xs sm:text-sm font-bold text-amber-950">
                    Aguardando Confirmação da Empresa de Transfer
                  </h3>
                  <p className="text-[11px] text-amber-800">
                    Envie o texto no WhatsApp e clique em &ldquo;Adicionar ao Calendário&rdquo; assim que confirmarem
                  </p>
                </div>
                <span className="rounded-full bg-amber-200 border border-amber-400 px-2.5 py-0.5 text-xs font-bold text-amber-950">
                  {pendingTransfers.length}
                </span>
              </div>

              <div className="divide-y divide-amber-200/70">
                {pendingTransfers.map((item) => {
                  const confirmText = buildTransferConfirmationWhatsappText(item)
                  const isBusy = busyTransferId === item.id

                  return (
                    <div key={item.id} className="p-3.5 bg-white/85 space-y-2.5">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="rounded-md bg-amber-900 text-white px-2 py-0.5 text-[11px] font-bold">
                              {formatBrDate(item.transfer_date)} · {item.transfer_time}
                            </span>
                            <span className="text-xs font-bold text-stone-900">
                              {item.guest_name}
                            </span>
                            <span className="text-[11px] text-stone-600">
                              ({item.passengers} {item.passengers === 1 ? 'pax' : 'pax'})
                            </span>
                            <span className="rounded-full bg-stone-100 border border-stone-200 px-2 py-0.5 text-[11px] font-bold text-stone-800">
                              {formatBrlCurrency(item.price)}
                            </span>
                            {item.flight_number && (
                              <span className="rounded-full bg-sky-100 border border-sky-200 px-2 py-0.5 text-[11px] font-semibold text-sky-900">
                                ✈️ {item.flight_number}
                              </span>
                            )}
                            {item.sold_by && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-violet-100 border border-violet-200 px-2 py-0.5 text-[11px] font-semibold text-violet-900">
                                <UserCheck className="h-3 w-3" />
                                Venda: {item.sold_by}
                              </span>
                            )}
                          </div>

                          <p className="text-xs text-stone-700">
                            {formatTransferRoute(item.origin, item.stops, item.destination)}
                          </p>
                          {item.notes && (
                            <p className="text-[11px] text-stone-500">Obs.: {item.notes}</p>
                          )}
                        </div>

                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => startEdit(item)}
                            title="Editar pedido"
                            className="p-1.5 rounded-lg border border-stone-200 bg-white hover:bg-stone-50 text-stone-600 cursor-pointer"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleDelete(item)}
                            title="Excluir pedido"
                            className="p-1.5 rounded-lg border border-stone-200 bg-white hover:bg-rose-50 text-stone-500 hover:text-rose-700 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            void handleCopyText(
                              `pending-${item.id}`,
                              confirmText,
                              'Texto copiado!',
                            )
                          }
                          className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white hover:bg-stone-50 px-3 py-1.5 text-xs font-semibold text-stone-800 cursor-pointer"
                        >
                          {copiedKey === `pending-${item.id}` ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-emerald-600" />
                              Copiado!
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5 text-emerald-700" />
                              Copiar texto
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleConfirmToCalendar(item)}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 px-3 py-1.5 text-xs font-bold text-white shadow-2xs transition-colors cursor-pointer"
                        >
                          <CalendarCheck2 className="h-3.5 w-3.5" />
                          Confirmado → Adicionar ao Calendário
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>
            </section>
          )}

          {/* Calendário Mensal Interativo de Transfers */}
          <section className="rounded-2xl border border-stone-200 bg-white p-4 shadow-2xs space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-stone-900 flex items-center gap-2">
                  <CalendarIcon className="h-4 w-4 text-emerald-700" />
                  Calendário de Transfers
                </h3>
                <p className="text-[11px] text-stone-500">
                  Clique em qualquer dia para visualizar o schedule do dia no topo
                </p>
              </div>

              <div className="flex items-center gap-1.5 bg-stone-100 border border-stone-200 rounded-xl p-1">
                <button
                  type="button"
                  onClick={() => {
                    const prev = shiftYearMonth(calendarYear, calendarMonth, -1)
                    onCalendarMonthChange(prev.year, prev.month)
                  }}
                  title="Mês anterior"
                  className="p-1.5 rounded-lg text-stone-600 hover:text-stone-900 hover:bg-white cursor-pointer"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>

                <span className="px-2.5 text-xs font-bold text-stone-800 min-w-36 text-center">
                  {formatMonthYearPtBr(calendarYear, calendarMonth)}
                </span>

                <button
                  type="button"
                  onClick={() => {
                    const next = shiftYearMonth(calendarYear, calendarMonth, 1)
                    onCalendarMonthChange(next.year, next.month)
                  }}
                  title="Próximo mês"
                  className="p-1.5 rounded-lg text-stone-600 hover:text-stone-900 hover:bg-white cursor-pointer"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-7 gap-1 text-center">
              {WEEKDAY_HEADERS.map((dayLabel) => (
                <div
                  key={dayLabel}
                  className="py-1 text-[10px] font-bold uppercase tracking-wider text-stone-500"
                >
                  {dayLabel}
                </div>
              ))}

              {calendarCells.map((cell) => {
                const bucket = transfersByDate.get(cell.isoDate)
                const confirmedCount = bucket?.confirmed.length ?? 0
                const pendingCount = bucket?.pending.length ?? 0
                const isSelected = cell.isoDate === selectedDate
                const isToday = cell.isoDate === todayIso

                return (
                  <button
                    key={cell.isoDate}
                    type="button"
                    onClick={() => {
                      onDateChange(cell.isoDate)
                      if (!cell.inCurrentMonth) {
                        const ym = getYearMonthFromIso(cell.isoDate)
                        onCalendarMonthChange(ym.year, ym.month)
                      }
                    }}
                    className={`min-h-20 rounded-xl border p-1.5 flex flex-col items-stretch justify-between text-left transition-all cursor-pointer ${
                      isSelected
                        ? 'border-emerald-600 ring-2 ring-emerald-500/30 bg-emerald-50/60'
                        : confirmedCount > 0
                          ? 'border-emerald-300 bg-emerald-50/35 hover:border-emerald-500'
                          : 'border-stone-200 bg-white hover:border-stone-300'
                    } ${!cell.inCurrentMonth ? 'opacity-45' : ''}`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span
                        className={`inline-flex items-center justify-center h-5 min-w-5 px-1 rounded-md text-[11px] font-bold ${
                          isSelected
                            ? 'bg-emerald-700 text-white'
                            : isToday
                              ? 'bg-stone-900 text-white'
                              : 'text-stone-700'
                        }`}
                      >
                        {cell.day}
                      </span>

                      {confirmedCount > 0 && (
                        <span className="rounded-full bg-emerald-600 text-white px-1.5 py-0.2 text-[9px] font-bold">
                          {confirmedCount}
                        </span>
                      )}
                    </div>

                    <div className="space-y-0.5 mt-1 overflow-hidden">
                      {bucket?.confirmed.slice(0, 2).map((t) => (
                        <div
                          key={t.id}
                          className="truncate rounded bg-emerald-100 border border-emerald-200 px-1 py-0.5 text-[9px] font-semibold text-emerald-950 leading-tight"
                        >
                          {t.transfer_time} {t.guest_name.split(' ')[0]}
                        </div>
                      ))}
                      {confirmedCount > 2 && (
                        <div className="text-[9px] font-bold text-emerald-800 px-0.5">
                          +{confirmedCount - 2} mais
                        </div>
                      )}
                      {pendingCount > 0 && (
                        <div className="truncate rounded bg-amber-100 border border-amber-300 px-1 py-0.5 text-[9px] font-semibold text-amber-900 leading-tight">
                          {pendingCount} pend.
                        </div>
                      )}
                    </div>
                  </button>
                )
              })}
            </div>
          </section>

          {/* Resumo de Vendas do Mês, Comissões e Gráfico de Torta */}
          <TransferSalesPanel
            transfers={transfers}
            year={calendarYear}
            month={calendarMonth}
          />
        </div>
      </div>
    </div>
  )
}
