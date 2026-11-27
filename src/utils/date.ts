/**
 * Utilitários de data usando sempre o fuso horário local da recepção (sem deslocamento UTC).
 */

export function getTodayIso(): string {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function shiftIsoDate(isoDate: string, deltaDays: number): string {
  const [year, month, day] = isoDate.split('-').map(Number)
  const date = new Date(year, month - 1, day)
  date.setDate(date.getDate() + deltaDays)
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function formatBrDate(isoDate: string): string {
  const [year, month, day] = isoDate.split('-')
  if (!year || !month || !day) return isoDate
  return `${day}/${month}/${year}`
}

export function formatBrDateWithWeekday(isoDate: string): string {
  const [year, month, day] = isoDate.split('-').map(Number)
  if (!year || !month || !day) return isoDate
  const date = new Date(year, month - 1, day)
  const weekday = new Intl.DateTimeFormat('pt-BR', { weekday: 'long' }).format(date)
  const capitalizedWeekday = weekday.charAt(0).toUpperCase() + weekday.slice(1)
  return `${formatBrDate(isoDate)} (${capitalizedWeekday})`
}

export interface CalendarCell {
  isoDate: string
  day: number
  inCurrentMonth: boolean
}

export function getYearMonthFromIso(isoDate: string): { year: number; month: number } {
  const [year, month] = isoDate.split('-').map(Number)
  if (!year || !month) {
    const now = new Date()
    return { year: now.getFullYear(), month: now.getMonth() + 1 }
  }
  return { year, month }
}

export function shiftYearMonth(
  year: number,
  month: number,
  deltaMonths: number,
): { year: number; month: number } {
  const d = new Date(year, month - 1 + deltaMonths, 1)
  return { year: d.getFullYear(), month: d.getMonth() + 1 }
}

export function formatMonthYearPtBr(year: number, month: number): string {
  const d = new Date(year, month - 1, 1)
  const raw = new Intl.DateTimeFormat('pt-BR', {
    month: 'long',
    year: 'numeric',
  }).format(d)
  return raw.charAt(0).toUpperCase() + raw.slice(1)
}

export function getMonthGridRangeIso(
  year: number,
  month: number,
): { startIso: string; endIso: string; cells: CalendarCell[] } {
  const firstOfMonth = new Date(year, month - 1, 1)
  const startWeekday = firstOfMonth.getDay() // 0 = Dom .. 6 = Sáb
  const gridStart = new Date(year, month - 1, 1 - startWeekday)

  const lastOfMonth = new Date(year, month, 0)
  const totalDaysNeeded = startWeekday + lastOfMonth.getDate()
  const totalCells = totalDaysNeeded <= 35 ? 35 : 42

  const cells: CalendarCell[] = []
  for (let i = 0; i < totalCells; i += 1) {
    const cur = new Date(
      gridStart.getFullYear(),
      gridStart.getMonth(),
      gridStart.getDate() + i,
    )
    const y = cur.getFullYear()
    const m = String(cur.getMonth() + 1).padStart(2, '0')
    const d = String(cur.getDate()).padStart(2, '0')
    cells.push({
      isoDate: `${y}-${m}-${d}`,
      day: cur.getDate(),
      inCurrentMonth: cur.getMonth() === month - 1 && cur.getFullYear() === year,
    })
  }

  return {
    startIso: cells[0].isoDate,
    endIso: cells[cells.length - 1].isoDate,
    cells,
  }
}
