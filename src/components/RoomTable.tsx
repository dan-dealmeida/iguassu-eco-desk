import { Fragment } from 'react'
import { Home } from 'lucide-react'
import {
  CASINHA_DA_VOVO_GROUP,
  SCENARIO_META,
  SCENARIO_ORDER,
  mapPdfCheckinForecast,
  mapPdfStatus,
  type DailyStatusPatch,
  type RoomScenario,
  type RoomWithStatus,
} from '../types/hostel'

interface RoomTableProps {
  items: RoomWithStatus[]
  savingRoomIds: Set<number>
  onScenarioChange: (roomId: number, scenario: RoomScenario) => void
  onPatchChange: (roomId: number, patch: DailyStatusPatch, immediate?: boolean) => void
}

export function RoomTable({
  items,
  savingRoomIds,
  onScenarioChange,
  onPatchChange,
}: RoomTableProps) {
  let renderedCasinhaBanner = false

  return (
    <div className="rounded-2xl border border-stone-200 bg-white shadow-xs overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="bg-stone-900 text-white text-[11px] uppercase tracking-wider">
              <th className="py-2.5 px-3 w-20">Quarto</th>
              <th className="py-2.5 px-3 w-64">Cenário Operacional</th>
              <th className="py-2.5 px-2 w-24 text-center">Toalhas</th>
              <th className="py-2.5 px-2 w-24 text-center">Pessoas</th>
              <th className="py-2.5 px-3">Observações / Motivo</th>
              <th className="py-2.5 px-3 w-52 hidden lg:table-cell">Prévia PDF</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-200">
            {items.map(({ room, status }) => {
              const meta = SCENARIO_META[status.scenario]
              const isCasinha = room.group_name === CASINHA_DA_VOVO_GROUP
              const showBanner = isCasinha && !renderedCasinhaBanner
              if (showBanner) renderedCasinhaBanner = true

              return (
                <Fragment key={room.id}>
                  {showBanner && (
                    <tr className="bg-amber-100/90 border-y border-amber-300">
                      <td
                        colSpan={6}
                        className="py-1.5 px-3 text-[11px] font-bold text-amber-950"
                      >
                        <span className="inline-flex items-center gap-1.5">
                          <Home className="h-3.5 w-3.5 text-amber-700" />
                          Casinha da Vovó — Unidade Compartilhada (Quartos 15, 16 e 17)
                        </span>
                      </td>
                    </tr>
                  )}
                  <tr
                    className={`${meta.cardBg} ${
                      isCasinha ? 'border-l-4 border-l-amber-500' : ''
                    } hover:brightness-[0.98] transition-all`}
                  >
                    <td className="py-1.5 px-3 font-bold text-stone-900 whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        <span className="inline-flex items-center justify-center h-6 w-7 rounded bg-stone-900 text-white text-xs font-bold">
                          {room.room_number}
                        </span>
                        {savingRoomIds.has(room.id) && (
                          <span className="h-2 w-2 rounded-full bg-sky-500 animate-pulse" />
                        )}
                      </div>
                    </td>

                    <td className="py-1.5 px-3">
                      <select
                        aria-label={`Status do quarto ${room.room_number}`}
                        value={status.scenario}
                        onChange={(e) =>
                          onScenarioChange(room.id, e.target.value as RoomScenario)
                        }
                        className="w-full rounded-lg border border-black/15 bg-white px-2 py-1 text-xs font-semibold text-stone-800 focus:border-emerald-600 focus:outline-none cursor-pointer"
                      >
                        {SCENARIO_ORDER.map((scenarioKey) => (
                          <option key={scenarioKey} value={scenarioKey}>
                            {SCENARIO_META[scenarioKey].label}
                          </option>
                        ))}
                      </select>
                    </td>

                    <td className="py-1.5 px-2 text-center">
                      {meta.requiresTowels ? (
                        <input
                          type="number"
                          min={0}
                          max={30}
                          value={status.towels}
                          onChange={(e) => {
                            const val = Number.parseInt(e.target.value, 10)
                            onPatchChange(
                              room.id,
                              { towels: Number.isNaN(val) ? 0 : Math.max(0, Math.min(30, val)) },
                              true,
                            )
                          }}
                          className="w-14 rounded-lg border border-black/15 bg-white py-1 text-center text-xs font-bold text-stone-900 focus:border-emerald-600 focus:outline-none"
                        />
                      ) : (
                        <span className="text-stone-400">—</span>
                      )}
                    </td>

                    <td className="py-1.5 px-2 text-center">
                      {meta.requiresGuests ? (
                        <input
                          type="number"
                          min={0}
                          max={30}
                          value={status.guests_count}
                          onChange={(e) => {
                            const val = Number.parseInt(e.target.value, 10)
                            onPatchChange(
                              room.id,
                              {
                                guests_count: Number.isNaN(val)
                                  ? 0
                                  : Math.max(0, Math.min(30, val)),
                              },
                              true,
                            )
                          }}
                          className="w-14 rounded-lg border border-black/15 bg-white py-1 text-center text-xs font-bold text-stone-900 focus:border-emerald-600 focus:outline-none"
                        />
                      ) : (
                        <span className="text-stone-400">—</span>
                      )}
                    </td>

                    <td className="py-1.5 px-3">
                      <div className="flex gap-1.5">
                        {meta.hasBlockedReason && (
                          <input
                            type="text"
                            value={status.blocked_reason}
                            onChange={(e) =>
                              onPatchChange(
                                room.id,
                                { blocked_reason: e.target.value },
                                false,
                              )
                            }
                            placeholder="Motivo bloqueio..."
                            maxLength={60}
                            className="w-40 rounded-lg border border-zinc-400 bg-white px-2 py-1 text-xs text-stone-800 focus:outline-none"
                          />
                        )}
                        <input
                          type="text"
                          value={status.notes}
                          onChange={(e) =>
                            onPatchChange(room.id, { notes: e.target.value }, false)
                          }
                          placeholder="Observação opcional..."
                          maxLength={90}
                          className="flex-1 min-w-36 rounded-lg border border-black/10 bg-white/85 px-2 py-1 text-xs text-stone-800 focus:bg-white focus:border-emerald-600 focus:outline-none"
                        />
                      </div>
                    </td>

                    <td className="py-1.5 px-3 hidden lg:table-cell text-[11px] text-stone-600">
                      <div className="font-semibold text-stone-800">
                        {mapPdfStatus(status)}
                      </div>
                      <div className="text-stone-500">
                        {mapPdfCheckinForecast(status)}
                      </div>
                    </td>
                  </tr>
                </Fragment>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}
