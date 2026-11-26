import { useMemo, useState } from 'react'
import {
  ArrowRight,
  Check,
  CheckCircle2,
  ClipboardList,
  Home,
  LogIn,
  LogOut,
  StickyNote,
  Users,
} from 'lucide-react'
import {
  CASINHA_DA_VOVO_GROUP,
  SCENARIO_META,
  computeChecklistSummary,
  hasCheckinScenario,
  hasCheckoutScenario,
  type DailyStatusPatch,
  type RoomWithStatus,
} from '../types/hostel'

type ChecklistFilter = 'all' | 'pending' | 'done'

interface ChecklistViewProps {
  roomsWithStatus: RoomWithStatus[]
  savingRoomIds: Set<number>
  onPatchChange: (roomId: number, patch: DailyStatusPatch, immediate?: boolean) => void
  onGoToRooms: () => void
}

export function ChecklistView({
  roomsWithStatus,
  savingRoomIds,
  onPatchChange,
  onGoToRooms,
}: ChecklistViewProps) {
  const [filter, setFilter] = useState<ChecklistFilter>('all')

  const summary = useMemo(
    () => computeChecklistSummary(roomsWithStatus),
    [roomsWithStatus],
  )

  const checkoutItems = useMemo(
    () =>
      roomsWithStatus.filter(({ status }) => {
        if (!hasCheckoutScenario(status.scenario)) return false
        if (filter === 'pending') return !status.checkout_done
        if (filter === 'done') return status.checkout_done
        return true
      }),
    [roomsWithStatus, filter],
  )

  const checkinItems = useMemo(
    () =>
      roomsWithStatus.filter(({ status }) => {
        if (!hasCheckinScenario(status.scenario)) return false
        if (filter === 'pending') return !status.checkin_done
        if (filter === 'done') return status.checkin_done
        return true
      }),
    [roomsWithStatus, filter],
  )

  const checkoutPct =
    summary.checkoutTotal > 0
      ? Math.round((summary.checkoutDone / summary.checkoutTotal) * 100)
      : 0
  const checkinPct =
    summary.checkinTotal > 0
      ? Math.round((summary.checkinDone / summary.checkinTotal) * 100)
      : 0

  const checkoutPending = summary.checkoutTotal - summary.checkoutDone
  const checkinPending = summary.checkinTotal - summary.checkinDone
  const totalPending = checkoutPending + checkinPending
  const totalDone = summary.checkoutDone + summary.checkinDone
  const totalAll = summary.checkoutTotal + summary.checkinTotal

  return (
    <div className="space-y-3.5">
      {/* Resumo de progresso: Saídas & Chegadas */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {/* Card Progresso Checkouts */}
        <div className="rounded-2xl border border-amber-200 bg-white p-4 shadow-2xs space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="h-10 w-10 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center shrink-0">
                <LogOut className="h-5 w-5" />
              </div>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-amber-800">
                  Checkouts (Saídas)
                </p>
                <p className="text-xl font-bold text-stone-900 leading-tight">
                  {summary.checkoutDone}
                  <span className="text-sm font-medium text-stone-400 mx-1">/</span>
                  {summary.checkoutTotal}
                  <span className="text-xs font-medium text-stone-500 ml-1.5">
                    já saíram
                  </span>
                </p>
              </div>
            </div>

            {summary.checkoutTotal > 0 && checkoutPending === 0 ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 border border-emerald-200 px-2.5 py-1 text-xs font-semibold text-emerald-800">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Todos saíram
              </span>
            ) : (
              <span className="inline-flex items-center rounded-full bg-amber-50 border border-amber-200 px-2.5 py-1 text-xs font-semibold text-amber-900">
                {checkoutPending} {checkoutPending === 1 ? 'pendente' : 'pendentes'}
              </span>
            )}
          </div>

          <div className="space-y-1">
            <div className="h-2 w-full rounded-full bg-stone-100 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  summary.checkoutTotal > 0 && checkoutPending === 0
                    ? 'bg-emerald-500'
                    : 'bg-amber-500'
                }`}
                style={{ width: `${checkoutPct}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-[11px] text-stone-500">
              <span>Inclui quartos em Checkout e Rotatividade</span>
              <span className="font-semibold text-stone-700">{checkoutPct}%</span>
            </div>
          </div>
        </div>

        {/* Card Progresso Check-ins */}
        <div className="rounded-2xl border border-emerald-200 bg-white p-4 shadow-2xs space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="h-10 w-10 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center shrink-0">
                <LogIn className="h-5 w-5" />
              </div>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-800">
                  Check-ins (Chegadas)
                </p>
                <p className="text-xl font-bold text-stone-900 leading-tight">
                  {summary.checkinDone}
                  <span className="text-sm font-medium text-stone-400 mx-1">/</span>
                  {summary.checkinTotal}
                  <span className="text-xs font-medium text-stone-500 ml-1.5">
                    já chegaram
                  </span>
                </p>
              </div>
            </div>

            {summary.checkinTotal > 0 && checkinPending === 0 ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 border border-emerald-200 px-2.5 py-1 text-xs font-semibold text-emerald-800">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Todos chegaram
              </span>
            ) : (
              <span className="inline-flex items-center rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-xs font-semibold text-emerald-900">
                {checkinPending} {checkinPending === 1 ? 'pendente' : 'pendentes'}
              </span>
            )}
          </div>

          <div className="space-y-1">
            <div className="h-2 w-full rounded-full bg-stone-100 overflow-hidden">
              <div
                className="h-full rounded-full bg-emerald-600 transition-all duration-300"
                style={{ width: `${checkinPct}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-[11px] text-stone-500">
              <span>
                Hóspedes: <strong className="text-stone-700">{summary.checkinGuestsDone}</strong> de{' '}
                <strong className="text-stone-700">{summary.checkinGuestsTotal} pax</strong>
              </span>
              <span className="font-semibold text-stone-700">{checkinPct}%</span>
            </div>
          </div>
        </div>
      </section>

      {/* Filtro rápido do checklist */}
      {totalAll > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center rounded-xl bg-white border border-stone-200 p-1 shadow-2xs">
            {(
              [
                { id: 'all', label: `Todos (${totalAll})` },
                { id: 'pending', label: `Pendentes (${totalPending})` },
                { id: 'done', label: `Concluídos (${totalDone})` },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setFilter(opt.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  filter === opt.id
                    ? 'bg-emerald-700 text-white shadow-2xs'
                    : 'text-stone-600 hover:text-stone-900 hover:bg-stone-100'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <p className="text-[11px] text-stone-500">
            As marcações e notas do checklist são salvas e sincronizadas em tempo real (não alteram o PDF da limpeza).
          </p>
        </div>
      )}

      {/* Estado vazio geral */}
      {totalAll === 0 ? (
        <div className="rounded-2xl border border-stone-200 bg-white p-10 text-center space-y-3">
          <div className="h-12 w-12 rounded-2xl bg-stone-100 text-stone-400 flex items-center justify-center mx-auto">
            <ClipboardList className="h-6 w-6" />
          </div>
          <div className="space-y-1">
            <h2 className="text-sm font-bold text-stone-800">
              Nenhum checkout ou check-in marcado para esta data
            </h2>
            <p className="text-xs text-stone-500 max-w-md mx-auto">
              Marque os quartos como <strong>Checkout</strong>, <strong>Check-in hoje</strong> ou{' '}
              <strong>Rotatividade</strong> na aba <strong>Quartos</strong> para acompanhá-los aqui.
            </p>
          </div>
          <button
            type="button"
            onClick={onGoToRooms}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 px-4 py-2 text-xs font-semibold text-white transition-colors cursor-pointer"
          >
            Ir para aba Quartos
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : (
        /* Duas colunas: Checkouts à esquerda, Check-ins à direita */
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
          {/* Coluna 1: Checkouts */}
          <section className="rounded-2xl border border-stone-200 bg-white shadow-2xs overflow-hidden">
            <div className="px-4 py-3 bg-amber-50/80 border-b border-amber-200/80 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <LogOut className="h-4 w-4 text-amber-700" />
                <h2 className="text-sm font-bold text-amber-950">
                  Saídas · Checkouts
                </h2>
              </div>
              <span className="rounded-full bg-white border border-amber-200 px-2.5 py-0.5 text-xs font-bold text-amber-900">
                {summary.checkoutDone}/{summary.checkoutTotal}
              </span>
            </div>

            {checkoutItems.length === 0 ? (
              <div className="p-6 text-center text-xs text-stone-500">
                {summary.checkoutTotal === 0
                  ? 'Nenhum quarto com checkout previsto nesta data.'
                  : 'Nenhum checkout corresponde ao filtro selecionado.'}
              </div>
            ) : (
              <div className="divide-y divide-stone-100">
                {checkoutItems.map(({ room, status }) => {
                  const isCasinha = room.group_name === CASINHA_DA_VOVO_GROUP
                  const isSaving = savingRoomIds.has(room.id)
                  const scenarioMeta = SCENARIO_META[status.scenario]

                  return (
                    <div
                      key={`checkout-${room.id}`}
                      className={`p-3.5 transition-colors ${
                        status.checkout_done ? 'bg-emerald-50/45' : 'bg-white'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <button
                          type="button"
                          role="checkbox"
                          aria-checked={status.checkout_done}
                          aria-label={`Marcar saída do quarto ${room.room_number}`}
                          onClick={() =>
                            onPatchChange(
                              room.id,
                              { checkout_done: !status.checkout_done },
                              true,
                            )
                          }
                          className={`mt-0.5 h-6 w-6 rounded-lg border-2 flex items-center justify-center shrink-0 transition-all cursor-pointer ${
                            status.checkout_done
                              ? 'bg-emerald-600 border-emerald-600 text-white shadow-2xs'
                              : 'bg-white border-stone-300 text-transparent hover:border-amber-500'
                          }`}
                        >
                          <Check className="h-4 w-4 stroke-[3]" />
                        </button>

                        <div className="flex-1 min-w-0 space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span
                                className={`inline-flex items-center justify-center h-6 min-w-7 px-1.5 rounded-md text-xs font-bold ${
                                  status.checkout_done
                                    ? 'bg-emerald-700 text-white'
                                    : 'bg-stone-900 text-white'
                                }`}
                              >
                                {room.room_number}
                              </span>

                              {isCasinha && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 border border-amber-300 px-2 py-0.5 text-[10px] font-semibold text-amber-950">
                                  <Home className="h-2.5 w-2.5" />
                                  Casinha da Vovó
                                </span>
                              )}

                              <span
                                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${scenarioMeta.badgeBg} ${scenarioMeta.badgeText}`}
                              >
                                <span className={`h-1.5 w-1.5 rounded-full ${scenarioMeta.dotColor}`} />
                                {scenarioMeta.shortLabel}
                              </span>
                            </div>

                            <div className="flex items-center gap-1.5">
                              {isSaving && (
                                <span
                                  title="Salvando..."
                                  className="h-2 w-2 rounded-full bg-sky-500 animate-pulse"
                                />
                              )}
                              <button
                                type="button"
                                onClick={() =>
                                  onPatchChange(
                                    room.id,
                                    { checkout_done: !status.checkout_done },
                                    true,
                                  )
                                }
                                className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                                  status.checkout_done
                                    ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                                    : 'bg-stone-100 text-stone-600 hover:bg-amber-100 hover:text-amber-900'
                                }`}
                              >
                                {status.checkout_done ? 'Já saiu ✓' : 'Aguardando saída'}
                              </button>
                            </div>
                          </div>

                          {status.notes.trim() && (
                            <p className="text-[11px] text-stone-500 bg-stone-50 border border-stone-200/70 rounded-lg px-2.5 py-1">
                              <span className="font-semibold text-stone-600">Obs. governança:</span>{' '}
                              {status.notes.trim()}
                            </p>
                          )}

                          <div className="relative">
                            <StickyNote className="h-3.5 w-3.5 text-stone-400 absolute left-2.5 top-2.5 pointer-events-none" />
                            <textarea
                              rows={2}
                              value={status.checkout_notes}
                              onChange={(e) =>
                                onPatchChange(
                                  room.id,
                                  { checkout_notes: e.target.value },
                                  false,
                                )
                              }
                              placeholder="Notas da saída (ex.: horário de saída, devolveu chave, consumo/pendência)..."
                              maxLength={250}
                              aria-label={`Notas de checkout do quarto ${room.room_number}`}
                              className="w-full rounded-xl border border-stone-200 bg-stone-50/70 focus:bg-white pl-8 pr-3 py-2 text-xs text-stone-800 placeholder:text-stone-400 focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-500/15 resize-none"
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </section>

          {/* Coluna 2: Check-ins */}
          <section className="rounded-2xl border border-stone-200 bg-white shadow-2xs overflow-hidden">
            <div className="px-4 py-3 bg-emerald-50/80 border-b border-emerald-200/80 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <LogIn className="h-4 w-4 text-emerald-700" />
                <h2 className="text-sm font-bold text-emerald-950">
                  Chegadas · Check-ins
                </h2>
              </div>
              <span className="rounded-full bg-white border border-emerald-200 px-2.5 py-0.5 text-xs font-bold text-emerald-900">
                {summary.checkinDone}/{summary.checkinTotal}
              </span>
            </div>

            {checkinItems.length === 0 ? (
              <div className="p-6 text-center text-xs text-stone-500">
                {summary.checkinTotal === 0
                  ? 'Nenhum quarto com check-in previsto nesta data.'
                  : 'Nenhum check-in corresponde ao filtro selecionado.'}
              </div>
            ) : (
              <div className="divide-y divide-stone-100">
                {checkinItems.map(({ room, status }) => {
                  const isCasinha = room.group_name === CASINHA_DA_VOVO_GROUP
                  const isSaving = savingRoomIds.has(room.id)
                  const scenarioMeta = SCENARIO_META[status.scenario]
                  const isTurnover = status.scenario === 'turnover'

                  return (
                    <div
                      key={`checkin-${room.id}`}
                      className={`p-3.5 transition-colors ${
                        status.checkin_done ? 'bg-emerald-50/45' : 'bg-white'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <button
                          type="button"
                          role="checkbox"
                          aria-checked={status.checkin_done}
                          aria-label={`Marcar chegada do quarto ${room.room_number}`}
                          onClick={() =>
                            onPatchChange(
                              room.id,
                              { checkin_done: !status.checkin_done },
                              true,
                            )
                          }
                          className={`mt-0.5 h-6 w-6 rounded-lg border-2 flex items-center justify-center shrink-0 transition-all cursor-pointer ${
                            status.checkin_done
                              ? 'bg-emerald-600 border-emerald-600 text-white shadow-2xs'
                              : 'bg-white border-stone-300 text-transparent hover:border-emerald-500'
                          }`}
                        >
                          <Check className="h-4 w-4 stroke-[3]" />
                        </button>

                        <div className="flex-1 min-w-0 space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span
                                className={`inline-flex items-center justify-center h-6 min-w-7 px-1.5 rounded-md text-xs font-bold ${
                                  status.checkin_done
                                    ? 'bg-emerald-700 text-white'
                                    : 'bg-stone-900 text-white'
                                }`}
                              >
                                {room.room_number}
                              </span>

                              {isCasinha && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 border border-amber-300 px-2 py-0.5 text-[10px] font-semibold text-amber-950">
                                  <Home className="h-2.5 w-2.5" />
                                  Casinha da Vovó
                                </span>
                              )}

                              <span
                                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${scenarioMeta.badgeBg} ${scenarioMeta.badgeText}`}
                              >
                                <span className={`h-1.5 w-1.5 rounded-full ${scenarioMeta.dotColor}`} />
                                {scenarioMeta.shortLabel}
                              </span>

                              <span className="inline-flex items-center gap-1 rounded-full bg-stone-100 border border-stone-200 px-2 py-0.5 text-[10px] font-semibold text-stone-700">
                                <Users className="h-2.5 w-2.5 text-emerald-700" />
                                {status.guests_count} pax
                              </span>

                              {isTurnover && (
                                <span
                                  className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                    status.checkout_done
                                      ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
                                      : 'bg-amber-50 border border-amber-200 text-amber-800'
                                  }`}
                                >
                                  {status.checkout_done
                                    ? 'Anterior já saiu'
                                    : 'Anterior ainda no quarto'}
                                </span>
                              )}
                            </div>

                            <div className="flex items-center gap-1.5">
                              {isSaving && (
                                <span
                                  title="Salvando..."
                                  className="h-2 w-2 rounded-full bg-sky-500 animate-pulse"
                                />
                              )}
                              <button
                                type="button"
                                onClick={() =>
                                  onPatchChange(
                                    room.id,
                                    { checkin_done: !status.checkin_done },
                                    true,
                                  )
                                }
                                className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                                  status.checkin_done
                                    ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                                    : 'bg-stone-100 text-stone-600 hover:bg-emerald-100 hover:text-emerald-900'
                                }`}
                              >
                                {status.checkin_done ? 'Já chegou ✓' : 'Aguardando chegada'}
                              </button>
                            </div>
                          </div>

                          {status.notes.trim() && (
                            <p className="text-[11px] text-stone-500 bg-stone-50 border border-stone-200/70 rounded-lg px-2.5 py-1">
                              <span className="font-semibold text-stone-600">Obs. governança:</span>{' '}
                              {status.notes.trim()}
                            </p>
                          )}

                          <div className="relative">
                            <StickyNote className="h-3.5 w-3.5 text-stone-400 absolute left-2.5 top-2.5 pointer-events-none" />
                            <textarea
                              rows={2}
                              value={status.checkin_notes}
                              onChange={(e) =>
                                onPatchChange(
                                  room.id,
                                  { checkin_notes: e.target.value },
                                  false,
                                )
                              }
                              placeholder="Notas da chegada (ex.: previsão de horário, nome/reserva, pagamento)..."
                              maxLength={250}
                              aria-label={`Notas de check-in do quarto ${room.room_number}`}
                              className="w-full rounded-xl border border-stone-200 bg-stone-50/70 focus:bg-white pl-8 pr-3 py-2 text-xs text-stone-800 placeholder:text-stone-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/15 resize-none"
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  )
}
