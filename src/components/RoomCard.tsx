import { Home, Minus, Plus, Users, Wrench } from 'lucide-react'
import {
  CASINHA_DA_VOVO_GROUP,
  SCENARIO_META,
  SCENARIO_ORDER,
  mapPdfCheckinForecast,
  mapPdfStatus,
  type DailyStatus,
  type DailyStatusPatch,
  type Room,
  type RoomScenario,
} from '../types/hostel'

interface RoomCardProps {
  room: Room
  status: DailyStatus
  isSaving: boolean
  onScenarioChange: (roomId: number, scenario: RoomScenario) => void
  onPatchChange: (roomId: number, patch: DailyStatusPatch, immediate?: boolean) => void
}

function StepperInput({
  label,
  value,
  onChange,
  icon,
}: {
  label: string
  value: number
  onChange: (next: number) => void
  icon?: React.ReactNode
}) {
  return (
    <div className="flex items-center justify-between gap-1.5 rounded-lg bg-white/85 border border-black/10 px-2 py-1">
      <span className="flex items-center gap-1 text-[11px] font-medium text-stone-700 truncate">
        {icon}
        {label}
      </span>
      <div className="flex items-center gap-1 shrink-0">
        <button
          type="button"
          onClick={() => onChange(Math.max(0, value - 1))}
          aria-label={`Diminuir ${label}`}
          className="h-5 w-5 rounded bg-stone-100 hover:bg-stone-200 flex items-center justify-center text-stone-700 cursor-pointer"
        >
          <Minus className="h-3 w-3" />
        </button>
        <input
          type="number"
          min={0}
          max={30}
          value={value}
          onChange={(e) => {
            const parsed = Number.parseInt(e.target.value, 10)
            onChange(Number.isNaN(parsed) ? 0 : Math.max(0, Math.min(30, parsed)))
          }}
          className="w-7 text-center text-xs font-bold text-stone-900 bg-transparent focus:outline-none"
        />
        <button
          type="button"
          onClick={() => onChange(Math.min(30, value + 1))}
          aria-label={`Aumentar ${label}`}
          className="h-5 w-5 rounded bg-stone-100 hover:bg-stone-200 flex items-center justify-center text-stone-700 cursor-pointer"
        >
          <Plus className="h-3 w-3" />
        </button>
      </div>
    </div>
  )
}

export function RoomCard({
  room,
  status,
  isSaving,
  onScenarioChange,
  onPatchChange,
}: RoomCardProps) {
  const meta = SCENARIO_META[status.scenario]
  const isCasinha = room.group_name === CASINHA_DA_VOVO_GROUP

  return (
    <article
      className={`rounded-xl border transition-all p-2.5 flex flex-col gap-2 shadow-2xs ${meta.cardBg} ${meta.cardBorder} ${
        isCasinha ? 'ring-1 ring-amber-400/60' : ''
      }`}
    >
      {/* Linha superior: Número do quarto + indicador */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="inline-flex items-center justify-center h-6 min-w-7 px-1.5 rounded-md bg-stone-900 text-white text-xs font-bold tracking-wide">
            {room.room_number}
          </span>
          {isCasinha && (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-200/90 border border-amber-400/70 px-1.5 py-0.5 text-[10px] font-semibold text-amber-950 truncate">
              <Home className="h-2.5 w-2.5 shrink-0" />
              Vovó
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {isSaving && (
            <span
              title="Salvando..."
              className="h-2 w-2 rounded-full bg-sky-500 animate-pulse"
            />
          )}
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${meta.badgeBg} ${meta.badgeText}`}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${meta.dotColor}`} />
            {meta.shortLabel}
          </span>
        </div>
      </div>

      {/* Seletor de Cenário */}
      <select
        aria-label={`Status do quarto ${room.room_number}`}
        value={status.scenario}
        onChange={(e) => onScenarioChange(room.id, e.target.value as RoomScenario)}
        className="w-full rounded-lg border border-black/15 bg-white/95 px-2 py-1.5 text-xs font-semibold text-stone-800 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 cursor-pointer"
      >
        {SCENARIO_ORDER.map((scenarioKey) => (
          <option key={scenarioKey} value={scenarioKey}>
            {SCENARIO_META[scenarioKey].label}
          </option>
        ))}
      </select>

      {/* Campos condicionais: Toalhas / Pessoas / Motivo Bloqueio */}
      {(meta.requiresTowels || meta.requiresGuests) && (
        <div className="space-y-1.5">
          {meta.requiresTowels && (
            <StepperInput
              label="Toalhas"
              value={status.towels}
              onChange={(next) => onPatchChange(room.id, { towels: next }, true)}
            />
          )}
          {meta.requiresGuests && (
            <StepperInput
              label="Pessoas (pax)"
              value={status.guests_count}
              icon={<Users className="h-3 w-3 text-emerald-700 shrink-0" />}
              onChange={(next) => onPatchChange(room.id, { guests_count: next }, true)}
            />
          )}
        </div>
      )}

      {meta.hasBlockedReason && (
        <div className="relative">
          <Wrench className="h-3 w-3 text-zinc-500 absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={status.blocked_reason}
            onChange={(e) =>
              onPatchChange(room.id, { blocked_reason: e.target.value }, false)
            }
            placeholder="Motivo (ex.: manutenção)"
            maxLength={60}
            className="w-full rounded-lg border border-zinc-400/70 bg-white/90 pl-6 pr-2 py-1 text-[11px] text-stone-800 placeholder:text-stone-400 focus:border-zinc-700 focus:outline-none"
          />
        </div>
      )}

      {/* Observações opcionais */}
      <input
        type="text"
        value={status.notes}
        onChange={(e) => onPatchChange(room.id, { notes: e.target.value }, false)}
        placeholder="Obs. opcional..."
        maxLength={90}
        className="w-full rounded-lg border border-black/10 bg-white/75 px-2 py-1 text-[11px] text-stone-700 placeholder:text-stone-400 focus:bg-white focus:border-emerald-600 focus:outline-none"
      />

      {/* Prévia discreta do mapeamento PDF */}
      <div className="pt-1 border-t border-black/5 flex items-center justify-between text-[10px] text-stone-500 gap-1 truncate">
        <span className="font-medium truncate">{mapPdfStatus(status)}</span>
        <span className="shrink-0 text-stone-400">•</span>
        <span className="truncate">{mapPdfCheckinForecast(status)}</span>
      </div>
    </article>
  )
}
