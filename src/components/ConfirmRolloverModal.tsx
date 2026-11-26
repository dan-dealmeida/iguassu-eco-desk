import { AlertTriangle, Copy, X } from 'lucide-react'
import { formatBrDate } from '../utils/date'

interface ConfirmRolloverModalProps {
  sourceDate: string
  targetDate: string
  hasExistingChanges: boolean
  onConfirm: () => void
  onCancel: () => void
}

export function ConfirmRolloverModal({
  sourceDate,
  targetDate,
  hasExistingChanges,
  onConfirm,
  onCancel,
}: ConfirmRolloverModalProps) {
  return (
    <div className="fixed inset-0 z-50 bg-stone-950/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl bg-white shadow-2xl border border-stone-200 overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-stone-200">
          <div className="flex items-center gap-2">
            <div className="h-8 w-8 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center">
              <Copy className="h-4 w-4" />
            </div>
            <h2 className="text-sm font-bold text-stone-900">
              Copiar dia anterior ({formatBrDate(sourceDate)})
            </h2>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="p-1 rounded-lg text-stone-400 hover:text-stone-700 hover:bg-stone-100 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 space-y-3 text-xs text-stone-700 leading-relaxed">
          <p>
            Esta ação vai preencher o dia{' '}
            <strong className="text-stone-900">{formatBrDate(targetDate)}</strong> com base
            nos dados de{' '}
            <strong className="text-stone-900">{formatBrDate(sourceDate)}</strong>:
          </p>

          <ul className="space-y-1.5 rounded-xl bg-stone-50 border border-stone-200 p-3 text-stone-700">
            <li>
              • Quartos em <strong>Hóspede na casa</strong> permanecem como{' '}
              <strong>Hóspede na casa</strong>.
            </li>
            <li>
              • Quartos com <strong>Chegada ontem</strong> (Check-in ou Rotatividade) passam
              automaticamente para <strong>Hóspede na casa</strong>.
            </li>
            <li>
              • Quartos <strong>Bloqueados</strong> permanecem bloqueados com o mesmo motivo.
            </li>
            <li>
              • Quartos que tiveram apenas Checkout ou estavam Vagos iniciam como{' '}
              <strong>Vago / Livre</strong>.
            </li>
          </ul>

          {hasExistingChanges && (
            <div className="flex items-start gap-2 rounded-xl bg-amber-50 border border-amber-300 px-3 py-2.5 text-amber-950">
              <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
              <span>
                Já existem alterações registradas para{' '}
                <strong>{formatBrDate(targetDate)}</strong>. Continuar irá sobrescrever os
                status deste dia.
              </span>
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 px-5 py-3.5 bg-stone-50 border-t border-stone-200">
          <button
            type="button"
            onClick={onCancel}
            className="px-3.5 py-2 rounded-xl border border-stone-300 bg-white text-xs font-semibold text-stone-700 hover:bg-stone-100 cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-xs font-semibold text-white cursor-pointer"
          >
            Confirmar virada de dia
          </button>
        </div>
      </div>
    </div>
  )
}
