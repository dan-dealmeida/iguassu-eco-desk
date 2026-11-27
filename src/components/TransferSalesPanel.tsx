import { useMemo } from 'react'
import { Award, DollarSign, PieChart, Users } from 'lucide-react'
import {
  computeMonthlyTransferSales,
  formatBrlCurrency,
  type ReceptionistSalesRow,
  type TransferItem,
} from '../types/transfer'
import { formatMonthYearPtBr } from '../utils/date'

interface TransferSalesPanelProps {
  transfers: TransferItem[]
  year: number
  month: number
}

interface PieSlice {
  row: ReceptionistSalesRow
  startAngle: number
  endAngle: number
  pathD: string
}

function polarToCartesian(cx: number, cy: number, radius: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180
  return {
    x: cx + radius * Math.cos(rad),
    y: cy + radius * Math.sin(rad),
  }
}

function describePieSlice(
  cx: number,
  cy: number,
  radius: number,
  startAngle: number,
  endAngle: number,
): string {
  const start = polarToCartesian(cx, cy, radius, endAngle)
  const end = polarToCartesian(cx, cy, radius, startAngle)
  const largeArcFlag = endAngle - startAngle > 180 ? 1 : 0
  return [
    `M ${cx} ${cy}`,
    `L ${start.x.toFixed(2)} ${start.y.toFixed(2)}`,
    `A ${radius} ${radius} 0 ${largeArcFlag} 0 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`,
    'Z',
  ].join(' ')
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

  const chartRows = useMemo(() => {
    const list = [...summary.receptionists]
    if (summary.otherSales) list.push(summary.otherSales)
    return list
  }, [summary])

  const positiveRows = useMemo(
    () => chartRows.filter((row) => row.salesTotal > 0),
    [chartRows],
  )

  const pieSlices: PieSlice[] = useMemo(() => {
    if (summary.totalSales <= 0 || positiveRows.length === 0) return []
    const cx = 100
    const cy = 100
    const radius = 84
    let currentAngle = 0

    return positiveRows.map((row) => {
      const sweep = (row.salesTotal / summary.totalSales) * 360
      const startAngle = currentAngle
      const endAngle = currentAngle + sweep
      currentAngle = endAngle

      return {
        row,
        startAngle,
        endAngle,
        pathD: describePieSlice(cx, cy, radius, startAngle, endAngle),
      }
    })
  }, [positiveRows, summary.totalSales])

  return (
    <section className="rounded-2xl border border-stone-200 bg-white p-4 shadow-2xs space-y-4">
      {/* Cabeçalho */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 pb-3">
        <div className="flex items-center gap-2.5">
          <div className="h-9 w-9 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center shrink-0">
            <PieChart className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-stone-900">
              Vendas & Comissões do Mês · {monthLabel}
            </h3>
            <p className="text-[11px] text-stone-500">
              Considera transfers confirmados no calendário · Comissão = 30% de 50% ÷ 5 recepcionistas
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
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 flex items-center justify-between gap-2">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-800">
              Total de Vendas no Mês
            </p>
            <p className="text-xl font-extrabold text-stone-900 leading-tight mt-0.5">
              {formatBrlCurrency(summary.totalSales)}
            </p>
            <p className="text-[11px] text-emerald-800/80 mt-0.5">
              Base 50%: {formatBrlCurrency(summary.halfBase)}
            </p>
          </div>
          <div className="h-9 w-9 rounded-lg bg-emerald-200/70 text-emerald-900 flex items-center justify-center shrink-0">
            <DollarSign className="h-5 w-5" />
          </div>
        </div>

        <div className="rounded-xl border border-violet-200 bg-violet-50/70 p-3 flex items-center justify-between gap-2">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-violet-800">
              Comissão Total Equipe
            </p>
            <p className="text-xl font-extrabold text-stone-900 leading-tight mt-0.5">
              {formatBrlCurrency(summary.commissionPool)}
            </p>
            <p className="text-[11px] text-violet-800/80 mt-0.5">
              30% de 50% (15% das vendas)
            </p>
          </div>
          <div className="h-9 w-9 rounded-lg bg-violet-200/70 text-violet-900 flex items-center justify-center shrink-0">
            <Users className="h-5 w-5" />
          </div>
        </div>

        <div className="rounded-xl border border-amber-300 bg-amber-50/80 p-3 flex items-center justify-between gap-2">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-amber-900">
              Comissão Individual (÷ 5)
            </p>
            <p className="text-xl font-extrabold text-amber-950 leading-tight mt-0.5">
              {formatBrlCurrency(summary.individualCommission)}
            </p>
            <p className="text-[11px] text-amber-900/80 mt-0.5">
              Para cada recepcionista (3%)
            </p>
          </div>
          <div className="h-9 w-9 rounded-lg bg-amber-200/80 text-amber-950 flex items-center justify-center shrink-0">
            <Award className="h-5 w-5" />
          </div>
        </div>
      </div>

      {/* Gráfico de Torta + Detalhamento por Recepcionista */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center pt-1">
        {/* Gráfico de Torta SVG */}
        <div className="lg:col-span-5 flex flex-col items-center justify-center">
          <div className="relative w-52 h-52">
            <svg
              viewBox="0 0 200 200"
              role="img"
              aria-label={`Gráfico de torta das vendas de transfer de ${monthLabel}`}
              className="w-full h-full drop-shadow-xs"
            >
              {summary.totalSales <= 0 || positiveRows.length === 0 ? (
                <circle
                  cx={100}
                  cy={100}
                  r={84}
                  fill="#f5f5f4"
                  stroke="#e7e5e4"
                  strokeWidth={2}
                />
              ) : positiveRows.length === 1 ? (
                <circle cx={100} cy={100} r={84} fill={positiveRows[0].color}>
                  <title>
                    {`${positiveRows[0].name}: ${formatBrlCurrency(positiveRows[0].salesTotal)} (100%)`}
                  </title>
                </circle>
              ) : (
                pieSlices.map((slice) => (
                  <path
                    key={slice.row.name}
                    d={slice.pathD}
                    fill={slice.row.color}
                    stroke="#ffffff"
                    strokeWidth={2}
                    className="transition-opacity hover:opacity-90"
                  >
                    <title>
                      {`${slice.row.name}: ${formatBrlCurrency(slice.row.salesTotal)} (${slice.row.sharePercent}%)`}
                    </title>
                  </path>
                ))
              )}

              {/* Centro branco para leitura rápida do total */}
              <circle cx={100} cy={100} r={46} fill="#ffffff" />
            </svg>

            <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none px-4">
              <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400">
                Total Mês
              </span>
              <span className="text-sm font-extrabold text-stone-900 leading-tight mt-0.5">
                {formatBrlCurrency(summary.totalSales)}
              </span>
              <span className="text-[10px] text-stone-500 mt-0.5">
                {summary.confirmedCount} {summary.confirmedCount === 1 ? 'venda' : 'vendas'}
              </span>
            </div>
          </div>
        </div>

        {/* Tabela dos 5 Recepcionistas + Outros */}
        <div className="lg:col-span-7 overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-stone-200 text-[10px] font-bold uppercase tracking-wider text-stone-500">
                <th className="py-2 pr-2">Recepcionista</th>
                <th className="py-2 px-2 text-right">Vendas</th>
                <th className="py-2 px-2 text-right">% Mês</th>
                <th className="py-2 pl-2 text-right">Comissão</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100 text-xs">
              {chartRows.map((row) => (
                <tr key={row.name} className="hover:bg-stone-50/80 transition-colors">
                  <td className="py-2.5 pr-2">
                    <div className="flex items-center gap-2">
                      <span
                        className="h-3 w-3 rounded-full shrink-0"
                        style={{ backgroundColor: row.color }}
                      />
                      <span
                        className={`font-semibold ${
                          row.isTeamMember ? 'text-stone-900' : 'text-stone-500 italic'
                        }`}
                      >
                        {row.name}
                      </span>
                      {row.transfersCount > 0 && (
                        <span className="rounded-full bg-stone-100 px-1.5 py-0.5 text-[10px] font-semibold text-stone-600">
                          {row.transfersCount}
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="py-2.5 px-2 text-right font-semibold text-stone-800 whitespace-nowrap">
                    {formatBrlCurrency(row.salesTotal)}
                  </td>
                  <td className="py-2.5 px-2 text-right text-stone-600 whitespace-nowrap">
                    {row.sharePercent.toFixed(1).replace('.', ',')}%
                  </td>
                  <td className="py-2.5 pl-2 text-right whitespace-nowrap">
                    {row.isTeamMember ? (
                      <span className="inline-flex items-center rounded-lg bg-amber-50 border border-amber-200 px-2 py-0.5 text-xs font-bold text-amber-950">
                        {formatBrlCurrency(row.commission)}
                      </span>
                    ) : (
                      <span className="text-[11px] text-stone-400">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  )
}
