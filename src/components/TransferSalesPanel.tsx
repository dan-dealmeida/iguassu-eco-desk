import { useMemo } from 'react'
import { Award, DollarSign, TrendingUp, Users } from 'lucide-react'
import {
  computeMonthlyTransferSales,
  formatBrlCurrency,
  type TransferItem,
} from '../types/transfer'
import { formatMonthYearPtBr } from '../utils/date'

interface TransferSalesPanelProps {
  transfers: TransferItem[]
  year: number
  month: number
}

export function TransferSalesPanel({
  transfers,
  year,
  month,
}: TransferSalesPanelProps) {
  const summary = useMemo(
    () => computeMonthlyTransferSales(transfers, year, month),
    [transfers, year, month],
  )

  const monthLabel = formatMonthYearPtBr(year, month)

  return (
    <section className="rounded-2xl border border-stone-200 bg-white p-4 shadow-2xs space-y-3.5">
      {/* Cabeçalho */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 pb-3">
        <div className="flex items-center gap-2.5">
          <div className="h-9 w-9 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center shrink-0">
            <TrendingUp className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-stone-900">
              Vendas & Comissões do Mês · {monthLabel}
            </h3>
            <p className="text-[11px] text-stone-500">
              Estimativa mensal baseada nos transfers confirmados no calendário
            </p>
          </div>
        </div>
        <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-xs font-bold text-emerald-900">
          {summary.confirmedCount}{' '}
          {summary.confirmedCount === 1 ? 'transfer confirmado' : 'transfers confirmados'}
        </span>
      </div>

      {/* 3 Cards de Resumo Financeiro */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 flex items-center justify-between gap-2">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-800">
              Total de Vendas no Mês
            </p>
            <p className="text-xl font-extrabold text-stone-900 leading-tight mt-0.5">
              {formatBrlCurrency(summary.totalSales)}
            </p>
            <p className="text-[11px] text-emerald-800/85 mt-0.5">
              Comissão Hostel (30%): {formatBrlCurrency(summary.hostelCommissionBase)}
            </p>
          </div>
          <div className="h-9 w-9 rounded-lg bg-emerald-200/70 text-emerald-900 flex items-center justify-center shrink-0">
            <DollarSign className="h-5 w-5" />
          </div>
        </div>

        <div className="rounded-xl border border-violet-200 bg-violet-50/70 p-3.5 flex items-center justify-between gap-2">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-violet-800">
              Comissão Staff Recepção
            </p>
            <p className="text-xl font-extrabold text-stone-900 leading-tight mt-0.5">
              {formatBrlCurrency(summary.commissionPool)}
            </p>
            <p className="text-[11px] text-violet-800/85 mt-0.5">
              Metade dos 30% (outra metade fica no hostel)
            </p>
          </div>
          <div className="h-9 w-9 rounded-lg bg-violet-200/70 text-violet-900 flex items-center justify-center shrink-0">
            <Users className="h-5 w-5" />
          </div>
        </div>

        <div className="rounded-xl border border-amber-300 bg-amber-50/80 p-3.5 flex items-center justify-between gap-2">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-amber-900">
              Comissão Individual (÷ 5)
            </p>
            <p className="text-xl font-extrabold text-amber-950 leading-tight mt-0.5">
              {formatBrlCurrency(summary.individualCommission)}
            </p>
            <p className="text-[11px] text-amber-900/85 mt-0.5">
              Estimativa por recepcionista no mês
            </p>
          </div>
          <div className="h-9 w-9 rounded-lg bg-amber-200/80 text-amber-950 flex items-center justify-center shrink-0">
            <Award className="h-5 w-5" />
          </div>
        </div>
      </div>
    </section>
  )
}
