import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from 'react'
import {
  Banknote,
  Calculator,
  Check,
  Copy,
  CreditCard,
  MinusCircle,
  Plus,
  Printer,
  QrCode,
  RotateCcw,
  Trash2,
  UserMinus,
  Users,
  Wallet,
  X,
} from 'lucide-react'
import {
  ALL_CASH_CLOSING_FIELDS,
  CASH_CLOSING_FIELD_LABELS,
  DEDUCTION_FIELDS,
  PAYMENT_FIELDS,
  buildCashClosingClipboardText,
  computeCashClosingSummary,
  createCashClosingEntry,
  createEmptyCashClosingData,
  createEmptyCashClosingDrafts,
  createEmptyCashClosingMeta,
  formatBrlFromCents,
  parseCurrencyInputToCents,
  type CashClosingData,
  type CashClosingDrafts,
  type CashClosingEntry,
  type CashClosingFieldKey,
  type CashClosingMeta,
  type FieldSummary,
} from '../types/cashClosing'
import { RECEPTIONISTS } from '../types/transfer'
import { generateCashClosingPdf } from '../utils/cashClosingPdf'
import { formatBrDate } from '../utils/date'

const STORAGE_KEY = 'iguassu_eco_hostel_cash_closing_v1'
const META_STORAGE_KEY = 'iguassu_eco_hostel_cash_closing_meta_v1'

interface CashClosingViewProps {
  selectedDate: string
  onNotify: (type: 'success' | 'error' | 'info', message: string) => void
}

function sanitizeStoredEntries(raw: unknown): CashClosingEntry[] {
  if (!Array.isArray(raw)) return []
  const result: CashClosingEntry[] = []
  for (const item of raw) {
    if (
      item &&
      typeof item === 'object' &&
      typeof (item as CashClosingEntry).id === 'string' &&
      typeof (item as CashClosingEntry).amountCents === 'number' &&
      Number.isFinite((item as CashClosingEntry).amountCents) &&
      (item as CashClosingEntry).amountCents > 0
    ) {
      result.push({
        id: (item as CashClosingEntry).id,
        amountCents: Math.round((item as CashClosingEntry).amountCents),
      })
    }
  }
  return result
}

function readCashClosingForDate(dateIso: string): CashClosingData {
  const empty = createEmptyCashClosingData()
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return empty
    const parsed = JSON.parse(raw) as Record<string, unknown>
    const dayRaw = parsed?.[dateIso]
    if (!dayRaw || typeof dayRaw !== 'object') return empty
    const dayRecord = dayRaw as Record<string, unknown>
    for (const key of ALL_CASH_CLOSING_FIELDS) {
      empty[key] = sanitizeStoredEntries(dayRecord[key])
    }
    return empty
  } catch {
    return empty
  }
}

function writeCashClosingForDate(dateIso: string, data: CashClosingData): void {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    const parsed: Record<string, CashClosingData> = raw ? JSON.parse(raw) : {}
    parsed[dateIso] = data
    localStorage.setItem(STORAGE_KEY, JSON.stringify(parsed))
  } catch {
    // Ignore storage quota or serialization errors
  }
}

function readCashClosingMetaForDate(dateIso: string): CashClosingMeta {
  const empty = createEmptyCashClosingMeta()
  try {
    const raw = localStorage.getItem(META_STORAGE_KEY)
    if (!raw) return empty
    const parsed = JSON.parse(raw) as Record<string, unknown>
    const dayRaw = parsed?.[dateIso]
    if (!dayRaw || typeof dayRaw !== 'object') return empty
    const m = dayRaw as Partial<CashClosingMeta>
    return {
      operatorName: typeof m.operatorName === 'string' ? m.operatorName : '',
      registerNumber: typeof m.registerNumber === 'string' ? m.registerNumber : '',
      varianceNote: typeof m.varianceNote === 'string' ? m.varianceNote : '',
      responsibleName: typeof m.responsibleName === 'string' ? m.responsibleName : '',
      observations: typeof m.observations === 'string' ? m.observations : '',
    }
  } catch {
    return empty
  }
}

function writeCashClosingMetaForDate(dateIso: string, meta: CashClosingMeta): void {
  try {
    const raw = localStorage.getItem(META_STORAGE_KEY)
    const parsed: Record<string, CashClosingMeta> = raw ? JSON.parse(raw) : {}
    parsed[dateIso] = meta
    localStorage.setItem(META_STORAGE_KEY, JSON.stringify(parsed))
  } catch {
    // Ignore storage quota or serialization errors
  }
}

interface FieldVisualConfig {
  icon: ReactNode
  badgeBg: string
  borderAccent: string
  totalText: string
  buttonBg: string
  chipBg: string
  placeholder: string
}

const FIELD_VISUALS: Record<CashClosingFieldKey, FieldVisualConfig> = {
  cash: {
    icon: <Banknote className="h-4 w-4" />,
    badgeBg: 'bg-emerald-100 text-emerald-800',
    borderAccent: 'border-emerald-200/90',
    totalText: 'text-emerald-800',
    buttonBg: 'bg-emerald-700 hover:bg-emerald-800 text-white',
    chipBg: 'bg-emerald-50 border-emerald-200 text-emerald-950',
    placeholder: 'Ex: 150,00 ou 50 + 20',
  },
  debit: {
    icon: <CreditCard className="h-4 w-4" />,
    badgeBg: 'bg-sky-100 text-sky-800',
    borderAccent: 'border-sky-200/90',
    totalText: 'text-sky-800',
    buttonBg: 'bg-sky-700 hover:bg-sky-800 text-white',
    chipBg: 'bg-sky-50 border-sky-200 text-sky-950',
    placeholder: 'Ex: 85,50',
  },
  credit: {
    icon: <CreditCard className="h-4 w-4" />,
    badgeBg: 'bg-violet-100 text-violet-800',
    borderAccent: 'border-violet-200/90',
    totalText: 'text-violet-800',
    buttonBg: 'bg-violet-700 hover:bg-violet-800 text-white',
    chipBg: 'bg-violet-50 border-violet-200 text-violet-950',
    placeholder: 'Ex: 240,00',
  },
  pix: {
    icon: <QrCode className="h-4 w-4" />,
    badgeBg: 'bg-teal-100 text-teal-800',
    borderAccent: 'border-teal-200/90',
    totalText: 'text-teal-800',
    buttonBg: 'bg-teal-700 hover:bg-teal-800 text-white',
    chipBg: 'bg-teal-50 border-teal-200 text-teal-950',
    placeholder: 'Ex: 120,00',
  },
  guestAccount: {
    icon: <UserMinus className="h-4 w-4" />,
    badgeBg: 'bg-rose-100 text-rose-800',
    borderAccent: 'border-rose-200/90',
    totalText: 'text-rose-700',
    buttonBg: 'bg-rose-700 hover:bg-rose-800 text-white',
    chipBg: 'bg-rose-50 border-rose-200 text-rose-950',
    placeholder: 'Ex: 45,00',
  },
  staffAccount: {
    icon: <Users className="h-4 w-4" />,
    badgeBg: 'bg-amber-100 text-amber-900',
    borderAccent: 'border-amber-200/90',
    totalText: 'text-amber-800',
    buttonBg: 'bg-amber-600 hover:bg-amber-700 text-white',
    chipBg: 'bg-amber-50 border-amber-200 text-amber-950',
    placeholder: 'Ex: 30,00',
  },
  cashFloat: {
    icon: <Wallet className="h-4 w-4" />,
    badgeBg: 'bg-stone-200 text-stone-800',
    borderAccent: 'border-stone-300',
    totalText: 'text-stone-800',
    buttonBg: 'bg-stone-700 hover:bg-stone-800 text-white',
    chipBg: 'bg-stone-100 border-stone-300 text-stone-900',
    placeholder: 'Ex: 200,00',
  },
}

interface CategoryCardProps {
  fieldKey: CashClosingFieldKey
  isDeduction?: boolean
  entries: CashClosingEntry[]
  draft: string
  fieldSummary: FieldSummary
  onDraftChange: (value: string) => void
  onCommitDraft: () => void
  onRemoveEntry: (entryId: string) => void
  onClearField: () => void
}

function CategoryCard({
  fieldKey,
  isDeduction = false,
  entries,
  draft,
  fieldSummary,
  onDraftChange,
  onCommitDraft,
  onRemoveEntry,
  onClearField,
}: CategoryCardProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const visual = FIELD_VISUALS[fieldKey]
  const label = CASH_CLOSING_FIELD_LABELS[fieldKey]
  const hasAnything = entries.length > 0 || draft.trim().length > 0

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      event.preventDefault()
      onCommitDraft()
      inputRef.current?.focus()
    }
  }

  const handleAddClick = () => {
    onCommitDraft()
    inputRef.current?.focus()
  }

  return (
    <section
      className={`rounded-2xl border ${visual.borderAccent} bg-white p-3.5 shadow-2xs flex flex-col gap-3`}
    >
      {/* Cabeçalho da categoria com total ao vivo */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div
            className={`h-8 w-8 rounded-xl flex items-center justify-center shrink-0 ${visual.badgeBg}`}
          >
            {visual.icon}
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-stone-900 leading-tight truncate">
              {label}
            </h3>
            <p className="text-[11px] text-stone-500">
              {entries.length === 0
                ? isDeduction
                  ? 'Reduz do total'
                  : 'Nenhum lançamento fixado'
                : `${entries.length} ${entries.length === 1 ? 'valor' : 'valores'}`}
            </p>
          </div>
        </div>

        <div className="text-right shrink-0">
          <div className={`text-base sm:text-lg font-extrabold tabular-nums leading-tight ${visual.totalText}`}>
            {isDeduction && fieldSummary.totalCents > 0 ? '− ' : ''}
            {formatBrlFromCents(fieldSummary.totalCents)}
          </div>
          {fieldSummary.hasDraftValue && (
            <div className="text-[10px] font-semibold text-stone-500 tabular-nums">
              inclui {isDeduction ? '−' : '+'}
              {formatBrlFromCents(fieldSummary.draftCents)}
            </div>
          )}
        </div>
      </div>

      {/* Campo de inserção rápida */}
      <div className="flex items-center gap-1.5">
        <div className="relative flex-1">
          <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-bold text-stone-400">
            R$
          </span>
          <input
            ref={inputRef}
            type="text"
            inputMode="decimal"
            aria-label={`Valor de ${label}`}
            value={draft}
            onChange={(e) => onDraftChange(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={visual.placeholder}
            className="w-full rounded-xl border border-stone-300 bg-stone-50/70 focus:bg-white pl-8 pr-2.5 py-2 text-sm font-semibold text-stone-900 placeholder:font-normal placeholder:text-stone-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 tabular-nums"
          />
        </div>
        <button
          type="button"
          onClick={handleAddClick}
          disabled={fieldSummary.draftCents <= 0}
          title="Adicionar valor à lista (Enter)"
          className={`inline-flex items-center justify-center gap-1 rounded-xl px-3 py-2 text-xs font-bold transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed shrink-0 ${visual.buttonBg}`}
        >
          <Plus className="h-4 w-4" />
          <span className="hidden sm:inline">Somar</span>
        </button>
      </div>

      {/* Lista de valores lançados */}
      {entries.length > 0 ? (
        <div className="space-y-1.5">
          <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto pr-0.5">
            {entries.map((entry, idx) => (
              <span
                key={entry.id}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 text-xs font-semibold tabular-nums ${visual.chipBg}`}
              >
                <span className="text-[10px] opacity-60">#{idx + 1}</span>
                <span>{formatBrlFromCents(entry.amountCents)}</span>
                <button
                  type="button"
                  onClick={() => onRemoveEntry(entry.id)}
                  aria-label={`Remover valor ${formatBrlFromCents(entry.amountCents)} de ${label}`}
                  className="rounded-md p-0.5 hover:bg-black/10 transition-colors cursor-pointer"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
          </div>
          {hasAnything && (
            <div className="flex justify-end pt-0.5">
              <button
                type="button"
                onClick={onClearField}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-stone-400 hover:text-rose-600 transition-colors cursor-pointer"
              >
                <Trash2 className="h-3 w-3" />
                Limpar {label}
              </button>
            </div>
          )}
        </div>
      ) : (
        <p className="text-[11px] text-stone-400 leading-snug">
          Digite um valor para somar na hora. Pressione <kbd className="rounded bg-stone-100 border border-stone-200 px-1 py-0.5 font-mono text-[10px] text-stone-600">Enter</kbd> para adicionar vários.
        </p>
      )}
    </section>
  )
}

export function CashClosingView({ selectedDate, onNotify }: CashClosingViewProps) {
  const [data, setData] = useState<CashClosingData>(() =>
    readCashClosingForDate(selectedDate),
  )
  const [drafts, setDrafts] = useState<CashClosingDrafts>(() =>
    createEmptyCashClosingDrafts(),
  )
  const [meta, setMeta] = useState<CashClosingMeta>(() =>
    readCashClosingMetaForDate(selectedDate),
  )
  const [confirmClearAll, setConfirmClearAll] = useState(false)
  const [copiedRecently, setCopiedRecently] = useState(false)

  // Recarrega os lançamentos salvos ao trocar a data selecionada no topo
  useEffect(() => {
    setData(readCashClosingForDate(selectedDate))
    setDrafts(createEmptyCashClosingDrafts())
    setMeta(readCashClosingMetaForDate(selectedDate))
    setConfirmClearAll(false)
  }, [selectedDate])

  // Persiste automaticamente no navegador para a data atual
  useEffect(() => {
    writeCashClosingForDate(selectedDate, data)
  }, [selectedDate, data])

  useEffect(() => {
    writeCashClosingMetaForDate(selectedDate, meta)
  }, [selectedDate, meta])

  const summary = useMemo(
    () => computeCashClosingSummary(data, drafts),
    [data, drafts],
  )

  const hasAnyValue =
    summary.totalPaymentsCents > 0 ||
    summary.totalDeductionsCents > 0 ||
    ALL_CASH_CLOSING_FIELDS.some(
      (key) => data[key].length > 0 || drafts[key].trim().length > 0,
    )

  const handleDraftChange = (field: CashClosingFieldKey, value: string) => {
    setDrafts((prev) => ({ ...prev, [field]: value }))
    setConfirmClearAll(false)
  }

  const handleCommitDraft = (field: CashClosingFieldKey) => {
    const parsedCentsList = parseCurrencyInputToCents(drafts[field])
    if (parsedCentsList.length === 0) return

    const newEntries = parsedCentsList.map((cents) =>
      createCashClosingEntry(cents),
    )

    setData((prev) => ({
      ...prev,
      [field]: [...prev[field], ...newEntries],
    }))
    setDrafts((prev) => ({ ...prev, [field]: '' }))
    setConfirmClearAll(false)
  }

  const handleRemoveEntry = (field: CashClosingFieldKey, entryId: string) => {
    setData((prev) => ({
      ...prev,
      [field]: prev[field].filter((item) => item.id !== entryId),
    }))
  }

  const handleClearField = (field: CashClosingFieldKey) => {
    setData((prev) => ({ ...prev, [field]: [] }))
    setDrafts((prev) => ({ ...prev, [field]: '' }))
  }

  const handleClearAll = () => {
    if (!confirmClearAll) {
      setConfirmClearAll(true)
      return
    }
    setData(createEmptyCashClosingData())
    setDrafts(createEmptyCashClosingDrafts())
    setMeta(createEmptyCashClosingMeta())
    setConfirmClearAll(false)
    onNotify('info', 'Calculadora de fechamento de caixa zerada.')
  }

  const handleGeneratePdf = () => {
    try {
      generateCashClosingPdf(selectedDate, summary, meta)
      onNotify(
        'success',
        `PDF do fechamento de caixa (${formatBrDate(selectedDate)}) gerado para impressão.`,
      )
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error ? err.message : 'Não foi possível gerar o PDF do fechamento.',
      )
    }
  }

  const handleCopySummary = async () => {
    const text = buildCashClosingClipboardText(selectedDate, summary)
    try {
      await navigator.clipboard.writeText(text)
      setCopiedRecently(true)
      window.setTimeout(() => setCopiedRecently(false), 2000)
      onNotify('success', 'Resumo do fechamento copiado para a área de transferência.')
    } catch {
      onNotify('error', 'Não foi possível copiar o resumo automaticamente.')
    }
  }

  const isNegativeFinal = summary.finalTotalCents < 0

  return (
    <div className="space-y-4">
      {/* Cabeçalho + Resumo Geral ao Vivo */}
      <section className="rounded-2xl border border-stone-200 bg-white p-4 shadow-2xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-emerald-700 text-white flex items-center justify-center shadow-xs">
              <Calculator className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-stone-900 leading-tight">
                Fechamento de Caixa
              </h2>
              <p className="text-xs text-stone-500">
                Conferência do dia <strong>{formatBrDate(selectedDate)}</strong> · os totais atualizam enquanto você digita
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleGeneratePdf}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 px-3.5 py-2 text-xs font-semibold text-white transition-colors shadow-xs cursor-pointer"
            >
              <Printer className="h-3.5 w-3.5" />
              Gerar PDF p/ Impressão
            </button>

            <button
              type="button"
              onClick={() => void handleCopySummary()}
              disabled={!hasAnyValue}
              className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white hover:bg-stone-50 disabled:opacity-50 disabled:cursor-not-allowed px-3 py-2 text-xs font-semibold text-stone-800 transition-colors cursor-pointer"
            >
              {copiedRecently ? (
                <Check className="h-3.5 w-3.5 text-emerald-700" />
              ) : (
                <Copy className="h-3.5 w-3.5 text-emerald-700" />
              )}
              {copiedRecently ? 'Copiado!' : 'Copiar resumo'}
            </button>

            <button
              type="button"
              onClick={handleClearAll}
              disabled={!hasAnyValue}
              onBlur={() => setConfirmClearAll(false)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                confirmClearAll
                  ? 'bg-rose-600 hover:bg-rose-700 text-white'
                  : 'border border-stone-300 bg-white hover:bg-rose-50 hover:border-rose-300 hover:text-rose-700 text-stone-700'
              }`}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {confirmClearAll ? 'Confirmar limpar tudo' : 'Limpar tudo'}
            </button>
          </div>
        </div>

        {/* 3 cartões de totais consolidados */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {/* Soma de todas as somas (Entradas) */}
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wide text-emerald-900">
                Total de Entradas
              </span>
              <span className="rounded-full bg-emerald-200/80 px-2 py-0.5 text-[10px] font-bold text-emerald-950">
                Soma geral
              </span>
            </div>
            <div className="text-2xl font-black text-emerald-900 tabular-nums">
              {formatBrlFromCents(summary.totalPaymentsCents)}
            </div>
            <div className="grid grid-cols-2 gap-x-3 gap-y-1 border-t border-emerald-200/80 pt-2 text-[11px] text-emerald-950/80 tabular-nums">
              {PAYMENT_FIELDS.map((key) => (
                <div key={key} className="flex items-center justify-between gap-1">
                  <span>{CASH_CLOSING_FIELD_LABELS[key]}:</span>
                  <strong className="font-bold">
                    {formatBrlFromCents(summary.fields[key].totalCents)}
                  </strong>
                </div>
              ))}
            </div>
          </div>

          {/* Deduções */}
          <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-3.5 flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wide text-rose-900">
                Total de Deduções
              </span>
              <span className="rounded-full bg-rose-200/80 px-2 py-0.5 text-[10px] font-bold text-rose-950">
                Reduz do total
              </span>
            </div>
            <div className="text-2xl font-black text-rose-800 tabular-nums">
              {summary.totalDeductionsCents > 0 ? '− ' : ''}
              {formatBrlFromCents(summary.totalDeductionsCents)}
            </div>
            <div className="space-y-1 border-t border-rose-200/80 pt-2 text-[11px] text-rose-950/80 tabular-nums">
              {DEDUCTION_FIELDS.map((key) => (
                <div key={key} className="flex items-center justify-between gap-1">
                  <span>{CASH_CLOSING_FIELD_LABELS[key]}:</span>
                  <strong className="font-bold">
                    {summary.fields[key].totalCents > 0 ? '− ' : ''}
                    {formatBrlFromCents(summary.fields[key].totalCents)}
                  </strong>
                </div>
              ))}
            </div>
          </div>

          {/* Total Final (Líquido) */}
          <div
            className={`rounded-xl border p-3.5 flex flex-col justify-between gap-2 ${
              isNegativeFinal
                ? 'border-rose-400 bg-rose-900 text-white'
                : 'border-emerald-800 bg-emerald-900 text-white'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wide text-white/85">
                Total Final do Caixa
              </span>
              <span className="rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-bold text-white">
                Entradas − Deduções
              </span>
            </div>
            <div className="text-3xl font-black tracking-tight tabular-nums">
              {formatBrlFromCents(summary.finalTotalCents)}
            </div>
            <div className="border-t border-white/15 pt-2 text-[11px] text-white/80 tabular-nums flex items-center justify-between">
              <span>{formatBrlFromCents(summary.totalPaymentsCents)}</span>
              <span>−</span>
              <span>{formatBrlFromCents(summary.totalDeductionsCents)}</span>
            </div>
          </div>
        </div>
      </section>

      {/* Bloco 1: Entradas (Dinheiro, Débito, Crédito, Pix) */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between px-0.5">
          <h3 className="text-xs font-extrabold uppercase tracking-wider text-stone-600">
            Entradas por Forma de Pagamento
          </h3>
          <span className="text-xs font-bold text-emerald-800 tabular-nums">
            Subtotal: {formatBrlFromCents(summary.totalPaymentsCents)}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
          {PAYMENT_FIELDS.map((fieldKey) => (
            <CategoryCard
              key={fieldKey}
              fieldKey={fieldKey}
              entries={data[fieldKey]}
              draft={drafts[fieldKey]}
              fieldSummary={summary.fields[fieldKey]}
              onDraftChange={(val) => handleDraftChange(fieldKey, val)}
              onCommitDraft={() => handleCommitDraft(fieldKey)}
              onRemoveEntry={(id) => handleRemoveEntry(fieldKey, id)}
              onClearField={() => handleClearField(fieldKey)}
            />
          ))}
        </div>
      </div>

      {/* Bloco 2: Deduções (Conta Hóspede, Conta de Funcionário, Fundo de Caixa) */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between px-0.5">
          <div className="flex items-center gap-1.5">
            <MinusCircle className="h-3.5 w-3.5 text-rose-600" />
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-stone-600">
              Deduções (Reduzem do Total)
            </h3>
          </div>
          <span className="text-xs font-bold text-rose-700 tabular-nums">
            Total deduzido: {summary.totalDeductionsCents > 0 ? '− ' : ''}
            {formatBrlFromCents(summary.totalDeductionsCents)}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {DEDUCTION_FIELDS.map((fieldKey) => (
            <CategoryCard
              key={fieldKey}
              fieldKey={fieldKey}
              isDeduction
              entries={data[fieldKey]}
              draft={drafts[fieldKey]}
              fieldSummary={summary.fields[fieldKey]}
              onDraftChange={(val) => handleDraftChange(fieldKey, val)}
              onCommitDraft={() => handleCommitDraft(fieldKey)}
              onRemoveEntry={(id) => handleRemoveEntry(fieldKey, id)}
              onClearField={() => handleClearField(fieldKey)}
            />
          ))}
        </div>
      </div>

      {/* Bloco 3: Dados opcionais da ficha de impressão */}
      <section className="rounded-2xl border border-stone-200 bg-white p-4 shadow-2xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Printer className="h-4 w-4 text-emerald-700" />
            <div>
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-stone-700">
                Dados da Ficha para Impressão (opcional)
              </h3>
              <p className="text-[11px] text-stone-500">
                Preencha se quiser sair impresso no PDF ou deixe em branco para preencher à mão.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleGeneratePdf}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 px-3.5 py-2 text-xs font-semibold text-white transition-colors shadow-xs cursor-pointer"
          >
            <Printer className="h-3.5 w-3.5" />
            Gerar PDF p/ Impressão
          </button>
        </div>

        <datalist id="cash-closing-receptionists">
          {RECEPTIONISTS.map((name) => (
            <option key={name} value={name} />
          ))}
        </datalist>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <label className="space-y-1">
            <span className="block text-[11px] font-bold text-stone-600">Nome</span>
            <input
              type="text"
              list="cash-closing-receptionists"
              value={meta.operatorName}
              onChange={(e) =>
                setMeta((prev) => ({ ...prev, operatorName: e.target.value }))
              }
              placeholder="Ex: Daniel"
              className="w-full rounded-xl border border-stone-300 bg-stone-50/70 focus:bg-white px-3 py-2 text-xs font-medium text-stone-900 placeholder:text-stone-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
            />
          </label>

          <label className="space-y-1">
            <span className="block text-[11px] font-bold text-stone-600">Nº do caixa</span>
            <input
              type="text"
              value={meta.registerNumber}
              onChange={(e) =>
                setMeta((prev) => ({ ...prev, registerNumber: e.target.value }))
              }
              placeholder="Ex: 01 / Manhã"
              className="w-full rounded-xl border border-stone-300 bg-stone-50/70 focus:bg-white px-3 py-2 text-xs font-medium text-stone-900 placeholder:text-stone-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
            />
          </label>

          <label className="space-y-1">
            <span className="block text-[11px] font-bold text-stone-600">Sobra/Falta</span>
            <input
              type="text"
              value={meta.varianceNote}
              onChange={(e) =>
                setMeta((prev) => ({ ...prev, varianceNote: e.target.value }))
              }
              placeholder="Ex: OK ou R$ 0,00"
              className="w-full rounded-xl border border-stone-300 bg-stone-50/70 focus:bg-white px-3 py-2 text-xs font-medium text-stone-900 placeholder:text-stone-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
            />
          </label>

          <label className="space-y-1">
            <span className="block text-[11px] font-bold text-stone-600">Responsável</span>
            <input
              type="text"
              list="cash-closing-receptionists"
              value={meta.responsibleName}
              onChange={(e) =>
                setMeta((prev) => ({ ...prev, responsibleName: e.target.value }))
              }
              placeholder="Deixe vazio p/ assinar"
              className="w-full rounded-xl border border-stone-300 bg-stone-50/70 focus:bg-white px-3 py-2 text-xs font-medium text-stone-900 placeholder:text-stone-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
            />
          </label>
        </div>

        <label className="block space-y-1">
          <span className="block text-[11px] font-bold text-stone-600">Observações</span>
          <textarea
            rows={2}
            value={meta.observations}
            onChange={(e) =>
              setMeta((prev) => ({ ...prev, observations: e.target.value }))
            }
            placeholder="Anotações opcionais para sair na parte inferior da ficha..."
            className="w-full rounded-xl border border-stone-300 bg-stone-50/70 focus:bg-white px-3 py-2 text-xs font-medium text-stone-900 placeholder:text-stone-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 resize-y"
          />
        </label>
      </section>
    </div>
  )
}
