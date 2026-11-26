import {
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  FileDown,
  HardDrive,
  LayoutGrid,
  Leaf,
  Loader2,
  Lock,
  RefreshCw,
  Table2,
  Wifi,
  WifiOff,
} from 'lucide-react'
import { formatBrDateWithWeekday, getTodayIso } from '../utils/date'
import type { SyncState } from '../types/hostel'

export type ViewMode = 'grid' | 'table'

interface HeaderBarProps {
  selectedDate: string
  onDateChange: (nextDate: string) => void
  onShiftDate: (delta: number) => void
  onCopyPreviousDay: () => void
  isCopyingPrevious: boolean
  onGeneratePdf: () => void
  syncState: SyncState
  realtimeConnected: boolean
  isSupabaseMode: boolean
  viewMode: ViewMode
  onViewModeChange: (mode: ViewMode) => void
  onLock: () => void
  onRetryLoad: () => void
}

export function HeaderBar({
  selectedDate,
  onDateChange,
  onShiftDate,
  onCopyPreviousDay,
  isCopyingPrevious,
  onGeneratePdf,
  syncState,
  realtimeConnected,
  isSupabaseMode,
  viewMode,
  onViewModeChange,
  onLock,
  onRetryLoad,
}: HeaderBarProps) {
  const isToday = selectedDate === getTodayIso()

  const renderSyncBadge = () => {
    if (!isSupabaseMode) {
      return (
        <span
          title="Configure VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY no .env para sincronização em tempo real"
          className="inline-flex items-center gap-1.5 rounded-full bg-amber-100/90 border border-amber-300 px-2.5 py-1 text-[11px] font-medium text-amber-900"
        >
          <HardDrive className="h-3.5 w-3.5" />
          Modo Local
        </span>
      )
    }

    if (syncState === 'saving' || syncState === 'loading') {
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-100 border border-sky-200 px-2.5 py-1 text-[11px] font-medium text-sky-900">
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
          {syncState === 'loading' ? 'Carregando...' : 'Salvando...'}
        </span>
      )
    }

    if (syncState === 'error') {
      return (
        <button
          type="button"
          onClick={onRetryLoad}
          className="inline-flex items-center gap-1.5 rounded-full bg-rose-100 border border-rose-300 px-2.5 py-1 text-[11px] font-medium text-rose-900 hover:bg-rose-200 transition-colors cursor-pointer"
        >
          <WifiOff className="h-3.5 w-3.5" />
          Erro de sync · Tentar de novo
        </button>
      )
    }

    return (
      <span
        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium ${
          realtimeConnected
            ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
            : 'bg-stone-100 border-stone-200 text-stone-700'
        }`}
      >
        {realtimeConnected ? (
          <>
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
            </span>
            <Wifi className="h-3 w-3" />
            Sincronizado
          </>
        ) : (
          <>
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
            Salvo
          </>
        )}
      </span>
    )
  }

  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-stone-200 shadow-xs">
      <div className="max-w-[1600px] mx-auto px-3 sm:px-5 py-2.5 flex flex-wrap items-center justify-between gap-3">
        {/* Marca */}
        <div className="flex items-center gap-2.5">
          <div className="h-9 w-9 rounded-xl bg-emerald-800 text-emerald-200 flex items-center justify-center shadow-xs shrink-0">
            <Leaf className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-sm sm:text-base font-bold text-stone-900 tracking-tight leading-none">
                Iguassu Eco Hostel
              </h1>
              {renderSyncBadge()}
            </div>
            <p className="text-[11px] text-stone-500 mt-0.5">
              Controle Diário de Quartos · {formatBrDateWithWeekday(selectedDate)}
            </p>
          </div>
        </div>

        {/* Navegação de Data */}
        <div className="flex items-center gap-1.5 bg-stone-100 border border-stone-200 rounded-xl p-1">
          <button
            type="button"
            onClick={() => onShiftDate(-1)}
            title="Dia anterior"
            className="p-1.5 rounded-lg text-stone-600 hover:text-stone-900 hover:bg-white transition-colors cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>

          <label className="relative flex items-center gap-1.5 px-2 py-1 rounded-lg bg-white border border-stone-200 text-xs font-semibold text-stone-800 cursor-pointer">
            <Calendar className="h-3.5 w-3.5 text-emerald-700 shrink-0" />
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => {
                if (e.target.value) onDateChange(e.target.value)
              }}
              aria-label="Selecionar data"
              className="bg-transparent text-xs font-semibold text-stone-800 focus:outline-none cursor-pointer"
            />
          </label>

          <button
            type="button"
            onClick={() => onShiftDate(1)}
            title="Próximo dia"
            className="p-1.5 rounded-lg text-stone-600 hover:text-stone-900 hover:bg-white transition-colors cursor-pointer"
          >
            <ChevronRight className="h-4 w-4" />
          </button>

          {!isToday && (
            <button
              type="button"
              onClick={() => onDateChange(getTodayIso())}
              className="ml-0.5 px-2.5 py-1 rounded-lg bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 transition-colors cursor-pointer"
            >
              Hoje
            </button>
          )}
        </div>

        {/* Ações Principais */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onCopyPreviousDay}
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
            onClick={onGeneratePdf}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 px-3.5 py-2 text-xs font-semibold text-white transition-colors shadow-xs cursor-pointer"
          >
            <FileDown className="h-4 w-4" />
            Gerar PDF da Limpeza
          </button>

          {/* Alternar Grade / Tabela */}
          <div className="hidden sm:flex items-center rounded-xl bg-stone-100 border border-stone-200 p-0.5">
            <button
              type="button"
              onClick={() => onViewModeChange('grid')}
              title="Visualização em grade"
              className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                viewMode === 'grid'
                  ? 'bg-white text-emerald-800 shadow-2xs'
                  : 'text-stone-500 hover:text-stone-800'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onViewModeChange('table')}
              title="Visualização em tabela compacta"
              className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                viewMode === 'table'
                  ? 'bg-white text-emerald-800 shadow-2xs'
                  : 'text-stone-500 hover:text-stone-800'
              }`}
            >
              <Table2 className="h-3.5 w-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={onLock}
            title="Bloquear painel (PIN)"
            className="p-2 rounded-xl border border-stone-200 bg-white text-stone-500 hover:text-stone-900 hover:bg-stone-50 transition-colors cursor-pointer"
          >
            <Lock className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </header>
  )
}
