import { useEffect, useMemo, useState } from 'react'
import { AlertCircle, Calculator, RotateCcw, X } from 'lucide-react'
import {
  TRANSFER_CALCULATOR_SERVICES,
  calculateTransferSelectionTotal,
  calculateTransferServicePrice,
  createInitialCalculatorSelections,
  formatCalculatorReal,
  type TransferServiceSelection,
} from '../utils/transferPriceCalculator'

interface TransferPriceCalculatorModalProps {
  onClose: () => void
  onApplyPrice?: (total: number) => void
}

export function TransferPriceCalculatorModal({
  onClose,
  onApplyPrice,
}: TransferPriceCalculatorModalProps) {
  const [selections, setSelections] = useState<Record<string, TransferServiceSelection>>(() =>
    createInitialCalculatorSelections(),
  )

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [onClose])

  const { total, temCotacao, activeCount } = useMemo(
    () => calculateTransferSelectionTotal(selections),
    [selections],
  )

  const toggleService = (id: string) => {
    setSelections((prev) => ({
      ...prev,
      [id]: {
        ...prev[id],
        active: !prev[id].active,
      },
    }))
  }

  const updatePax = (id: string, pax: number) => {
    setSelections((prev) => ({
      ...prev,
      [id]: {
        ...prev[id],
        pax,
      },
    }))
  }

  const toggleRoundTrip = (id: string) => {
    setSelections((prev) => ({
      ...prev,
      [id]: {
        ...prev[id],
        roundTrip: !prev[id].roundTrip,
      },
    }))
  }

  const handleReset = () => {
    setSelections(createInitialCalculatorSelections())
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-stone-950/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="transfer-calc-title"
        className="w-full max-w-2xl max-h-[90vh] rounded-2xl bg-white shadow-2xl border border-stone-200 overflow-hidden flex flex-col"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3.5 border-b border-stone-200 bg-stone-50/80 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="h-8 w-8 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
              <Calculator className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h2
                id="transfer-calc-title"
                className="text-sm font-bold text-stone-900 truncate"
              >
                Calculadora de Preços — Transfer
              </h2>
              <p className="text-[11px] text-stone-500 truncate">
                Consulta rápida com base na tabela vigente.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700 hover:bg-stone-200/70 transition-colors cursor-pointer shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Lista de Serviços */}
        <div className="p-4 sm:p-5 space-y-2.5 overflow-y-auto flex-1">
          {TRANSFER_CALCULATOR_SERVICES.map((service) => {
            const sel = selections[service.id]
            const { valor, avisoCotacao } = sel.active
              ? calculateTransferServicePrice(service, sel.pax, sel.roundTrip)
              : { valor: 0, avisoCotacao: false }

            return (
              <div
                key={service.id}
                className={`rounded-xl border transition-colors ${
                  sel.active
                    ? 'border-emerald-400 bg-emerald-50/45 shadow-2xs'
                    : 'border-stone-200 bg-white hover:border-stone-300'
                }`}
              >
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => toggleService(service.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      toggleService(service.id)
                    }
                  }}
                  className="flex items-start gap-3 p-3 cursor-pointer select-none"
                >
                  <input
                    type="checkbox"
                    checked={sel.active}
                    onChange={() => toggleService(service.id)}
                    onClick={(e) => e.stopPropagation()}
                    className="mt-0.5 h-4 w-4 rounded border-stone-300 text-emerald-700 focus:ring-emerald-600 cursor-pointer shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-xs sm:text-[13px] font-bold text-stone-900 leading-snug">
                      {service.nome}
                    </div>
                    <p className="text-[11px] text-stone-500 mt-0.5 leading-relaxed">
                      {service.obs}
                    </p>
                  </div>
                </div>

                {sel.active && (
                  <div className="px-3 pb-3 pt-1 border-t border-emerald-200/70 space-y-2.5">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 items-end pt-1.5">
                      <div>
                        <label
                          htmlFor={`calc-pax-${service.id}`}
                          className="block text-[11px] font-semibold text-stone-700 mb-1"
                        >
                          Número de pessoas
                        </label>
                        <select
                          id={`calc-pax-${service.id}`}
                          value={sel.pax}
                          onChange={(e) => updatePax(service.id, Number(e.target.value))}
                          className="w-full rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs font-medium text-stone-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/15"
                        >
                          {Array.from({ length: service.maxPax }, (_, idx) => idx + 1).map((n) => (
                            <option key={n} value={n}>
                              {n} {n === 1 ? 'pessoa' : 'pessoas'}
                            </option>
                          ))}
                        </select>
                      </div>

                      {service.temIdaVolta && (
                        <label
                          htmlFor={`calc-rt-${service.id}`}
                          className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-white px-3 py-1.5 text-xs font-medium text-stone-800 cursor-pointer select-none"
                        >
                          <input
                            id={`calc-rt-${service.id}`}
                            type="checkbox"
                            checked={sel.roundTrip}
                            onChange={() => toggleRoundTrip(service.id)}
                            className="h-3.5 w-3.5 rounded border-stone-300 text-emerald-700 focus:ring-emerald-600 cursor-pointer"
                          />
                          <span>Preciso do retorno também</span>
                        </label>
                      )}
                    </div>

                    <div
                      className={`text-xs font-bold flex items-center gap-1.5 ${
                        avisoCotacao ? 'text-amber-800' : 'text-emerald-900'
                      }`}
                    >
                      {avisoCotacao && <AlertCircle className="h-3.5 w-3.5 shrink-0" />}
                      <span>
                        {avisoCotacao
                          ? `Subtotal estimado: ${formatCalculatorReal(valor)} (sujeito a cotação para van)`
                          : `Subtotal: ${formatCalculatorReal(valor)}`}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            )
          })}
        </div>

        {/* Footer com Total */}
        <div className="px-4 sm:px-5 py-3.5 bg-stone-50 border-t border-stone-200 space-y-2.5 shrink-0">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <div className="text-xs font-bold text-stone-800">Total estimado</div>
              <p className="text-[11px] text-stone-500">
                Cartão de Crédito, PIX ou Dinheiro — pagamento direto para o motorista.
              </p>
              {temCotacao && (
                <p className="text-[11px] font-semibold text-amber-800 mt-0.5">
                  * Valor de van sujeito a cotação à parte.
                </p>
              )}
            </div>
            <div className="text-xl font-extrabold text-emerald-800 tabular-nums">
              {formatCalculatorReal(total)}
              {temCotacao ? ' *' : ''}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-stone-200/80">
            <span className="text-[10px] text-stone-400">
              O valor é uma estimativa com base na tabela vigente.
            </span>

            <div className="flex items-center gap-2 ml-auto">
              {activeCount > 0 && (
                <button
                  type="button"
                  onClick={handleReset}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-stone-300 bg-white hover:bg-stone-100 text-xs font-semibold text-stone-700 cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Limpar
                </button>
              )}

              {onApplyPrice && total > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    onApplyPrice(total)
                    onClose()
                  }}
                  className="px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-xs font-semibold text-white cursor-pointer"
                >
                  Usar no formulário
                </button>
              )}

              <button
                type="button"
                onClick={onClose}
                className="px-3 py-1.5 rounded-lg border border-stone-300 bg-white hover:bg-stone-100 text-xs font-semibold text-stone-700 cursor-pointer"
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
