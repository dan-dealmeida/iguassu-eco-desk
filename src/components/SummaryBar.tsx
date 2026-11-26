import {
  Ban,
  BedDouble,
  ClipboardCheck,
  LogIn,
  Sparkles,
  Layers,
} from 'lucide-react'
import type { DailySummary } from '../types/hostel'

export type QuickFilter =
  | 'all'
  | 'cleaning'
  | 'arrivals'
  | 'stayover'
  | 'revision'
  | 'blocked'

interface SummaryBarProps {
  summary: DailySummary
  activeFilter: QuickFilter
  onFilterChange: (filter: QuickFilter) => void
}

export function SummaryBar({
  summary,
  activeFilter,
  onFilterChange,
}: SummaryBarProps) {
  const toggleFilter = (filter: QuickFilter) => {
    onFilterChange(activeFilter === filter ? 'all' : filter)
  }

  return (
    <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
      <button
        type="button"
        onClick={() => toggleFilter('cleaning')}
        className={`flex items-center justify-between rounded-xl border px-3 py-2 text-left transition-all cursor-pointer ${
          activeFilter === 'cleaning'
            ? 'bg-amber-100 border-amber-500 ring-2 ring-amber-400/40'
            : 'bg-white border-stone-200 hover:border-amber-300'
        }`}
      >
        <div>
          <p className="text-[10px] font-bold uppercase tracking-wider text-amber-800">
            Limpeza
          </p>
          <p className="text-lg font-bold text-stone-900 leading-tight">
            {summary.cleaningRooms}
            <span className="text-xs font-normal text-stone-500 ml-1">qtos</span>
          </p>
        </div>
        <div className="h-8 w-8 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
          <Sparkles className="h-4 w-4" />
        </div>
      </button>

      <div className="flex items-center justify-between rounded-xl border border-stone-200 bg-white px-3 py-2">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-wider text-teal-800">
            Toalhas
          </p>
          <p className="text-lg font-bold text-stone-900 leading-tight">
            {summary.totalTowels}
            <span className="text-xs font-normal text-stone-500 ml-1">unid.</span>
          </p>
        </div>
        <div className="h-8 w-8 rounded-lg bg-teal-100 text-teal-700 flex items-center justify-center shrink-0">
          <Layers className="h-4 w-4" />
        </div>
      </div>

      <button
        type="button"
        onClick={() => toggleFilter('arrivals')}
        className={`flex items-center justify-between rounded-xl border px-3 py-2 text-left transition-all cursor-pointer ${
          activeFilter === 'arrivals'
            ? 'bg-emerald-100 border-emerald-500 ring-2 ring-emerald-400/40'
            : 'bg-white border-stone-200 hover:border-emerald-300'
        }`}
      >
        <div>
          <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-800">
            Chegadas
          </p>
          <p className="text-lg font-bold text-stone-900 leading-tight">
            {summary.arrivalRooms}
            <span className="text-xs font-medium text-emerald-700 ml-1">
              ({summary.arrivalGuests} pax)
            </span>
          </p>
        </div>
        <div className="h-8 w-8 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
          <LogIn className="h-4 w-4" />
        </div>
      </button>

      <button
        type="button"
        onClick={() => toggleFilter('revision')}
        className={`flex items-center justify-between rounded-xl border px-3 py-2 text-left transition-all cursor-pointer ${
          activeFilter === 'revision'
            ? 'bg-stone-200 border-stone-500 ring-2 ring-stone-400/40'
            : 'bg-white border-stone-200 hover:border-stone-400'
        }`}
      >
        <div>
          <p className="text-[10px] font-bold uppercase tracking-wider text-stone-600">
            Revisão
          </p>
          <p className="text-lg font-bold text-stone-900 leading-tight">
            {summary.revisionRooms}
            <span className="text-xs font-normal text-stone-500 ml-1">qtos</span>
          </p>
        </div>
        <div className="h-8 w-8 rounded-lg bg-stone-100 text-stone-600 flex items-center justify-center shrink-0">
          <ClipboardCheck className="h-4 w-4" />
        </div>
      </button>

      <button
        type="button"
        onClick={() => toggleFilter('stayover')}
        className={`flex items-center justify-between rounded-xl border px-3 py-2 text-left transition-all cursor-pointer ${
          activeFilter === 'stayover'
            ? 'bg-sky-100 border-sky-500 ring-2 ring-sky-400/40'
            : 'bg-white border-stone-200 hover:border-sky-300'
        }`}
      >
        <div>
          <p className="text-[10px] font-bold uppercase tracking-wider text-sky-800">
            Hóspedes
          </p>
          <p className="text-lg font-bold text-stone-900 leading-tight">
            {summary.stayoverRooms}
            <span className="text-xs font-normal text-stone-500 ml-1">qtos</span>
          </p>
        </div>
        <div className="h-8 w-8 rounded-lg bg-sky-100 text-sky-700 flex items-center justify-center shrink-0">
          <BedDouble className="h-4 w-4" />
        </div>
      </button>

      <button
        type="button"
        onClick={() => toggleFilter('blocked')}
        className={`flex items-center justify-between rounded-xl border px-3 py-2 text-left transition-all cursor-pointer ${
          activeFilter === 'blocked'
            ? 'bg-zinc-200 border-zinc-500 ring-2 ring-zinc-400/40'
            : 'bg-white border-stone-200 hover:border-zinc-400'
        }`}
      >
        <div>
          <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-700">
            Bloqueados
          </p>
          <p className="text-lg font-bold text-stone-900 leading-tight">
            {summary.blockedRooms}
            <span className="text-xs font-normal text-stone-500 ml-1">qtos</span>
          </p>
        </div>
        <div className="h-8 w-8 rounded-lg bg-zinc-200 text-zinc-700 flex items-center justify-center shrink-0">
          <Ban className="h-4 w-4" />
        </div>
      </button>
    </section>
  )
}
