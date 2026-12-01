export type RoomScenario =
  | 'stayover'
  | 'checkout'
  | 'turnover'
  | 'checkin'
  | 'vacant'
  | 'blocked'

export interface Room {
  id: number
  room_number: string
  group_name: string | null
  sort_order: number
}

export interface DailyStatus {
  id?: string
  room_id: number
  status_date: string // YYYY-MM-DD
  scenario: RoomScenario
  towels: number
  guests_count: number
  blocked_reason: string
  notes: string
  checkout_done: boolean
  checkin_done: boolean
  checkout_notes: string
  checkin_notes: string
  updated_at?: string
}

export type DailyStatusPatch = Partial<
  Pick<
    DailyStatus,
    | 'scenario'
    | 'towels'
    | 'guests_count'
    | 'blocked_reason'
    | 'notes'
    | 'checkout_done'
    | 'checkin_done'
    | 'checkout_notes'
    | 'checkin_notes'
  >
>

export interface RoomWithStatus {
  room: Room
  status: DailyStatus
}

export interface DailySummary {
  cleaningRooms: number
  totalTowels: number
  revisionRooms: number
  arrivalRooms: number
  arrivalGuests: number
  stayoverRooms: number
  blockedRooms: number
}

export interface ChecklistSummary {
  checkoutTotal: number
  checkoutDone: number
  checkinTotal: number
  checkinDone: number
  checkinGuestsTotal: number
  checkinGuestsDone: number
}

export type SyncState =
  | 'idle'
  | 'loading'
  | 'saving'
  | 'synced'
  | 'error'
  | 'local'

export interface ScenarioMeta {
  value: RoomScenario
  label: string
  shortLabel: string
  description: string
  requiresTowels: boolean
  requiresGuests: boolean
  hasBlockedReason: boolean
  cardBg: string
  cardBorder: string
  badgeBg: string
  badgeText: string
  dotColor: string
}

export const CASINHA_DA_VOVO_GROUP = 'Casinha da Vovó'

export const SCENARIO_ORDER: RoomScenario[] = [
  'stayover',
  'checkout',
  'turnover',
  'checkin',
  'vacant',
  'blocked',
]

export const SCENARIO_META: Record<RoomScenario, ScenarioMeta> = {
  stayover: {
    value: 'stayover',
    label: 'Hóspede na casa (Stay-over)',
    shortLabel: 'Hóspede',
    description: 'Hóspede permanece no quarto hoje',
    requiresTowels: false,
    requiresGuests: false,
    hasBlockedReason: false,
    cardBg: 'bg-sky-50/90',
    cardBorder: 'border-sky-300',
    badgeBg: 'bg-sky-100',
    badgeText: 'text-sky-900',
    dotColor: 'bg-sky-500',
  },
  checkout: {
    value: 'checkout',
    label: 'Apenas Checkout',
    shortLabel: 'Checkout',
    description: 'Saída sem nova chegada hoje',
    requiresTowels: true,
    requiresGuests: false,
    hasBlockedReason: false,
    cardBg: 'bg-amber-50/95',
    cardBorder: 'border-amber-300',
    badgeBg: 'bg-amber-100',
    badgeText: 'text-amber-950',
    dotColor: 'bg-amber-500',
  },
  turnover: {
    value: 'turnover',
    label: 'Checkout + Check-in (Rotatividade)',
    shortLabel: 'Rotatividade',
    description: 'Saída e nova entrada no mesmo dia',
    requiresTowels: true,
    requiresGuests: true,
    hasBlockedReason: false,
    cardBg: 'bg-rose-50/95',
    cardBorder: 'border-rose-300',
    badgeBg: 'bg-rose-100',
    badgeText: 'text-rose-950',
    dotColor: 'bg-rose-500',
  },
  checkin: {
    value: 'checkin',
    label: 'Vago → Check-in hoje',
    shortLabel: 'Check-in hoje',
    description: 'Quarto vago que recebe hóspede hoje',
    requiresTowels: true,
    requiresGuests: true,
    hasBlockedReason: false,
    cardBg: 'bg-emerald-50/95',
    cardBorder: 'border-emerald-300',
    badgeBg: 'bg-emerald-100',
    badgeText: 'text-emerald-950',
    dotColor: 'bg-emerald-500',
  },
  vacant: {
    value: 'vacant',
    label: 'Vago / Livre',
    shortLabel: 'Vago / Livre',
    description: 'Sem hóspede e sem entrada prevista',
    requiresTowels: false,
    requiresGuests: false,
    hasBlockedReason: false,
    cardBg: 'bg-white',
    cardBorder: 'border-stone-200',
    badgeBg: 'bg-stone-100',
    badgeText: 'text-stone-700',
    dotColor: 'bg-stone-400',
  },
  blocked: {
    value: 'blocked',
    label: 'Bloqueado',
    shortLabel: 'Bloqueado',
    description: 'Indisponível (ex.: manutenção)',
    requiresTowels: false,
    requiresGuests: false,
    hasBlockedReason: true,
    cardBg: 'bg-zinc-200/80',
    cardBorder: 'border-zinc-400',
    badgeBg: 'bg-zinc-300',
    badgeText: 'text-zinc-900',
    dotColor: 'bg-zinc-600',
  },
}

const ROOM_DEFINITIONS: Array<Omit<Room, 'sort_order'>> = [
  ...Array.from({ length: 14 }, (_, index) => {
    const id = index + 1
    return {
      id,
      room_number: String(id).padStart(2, '0'),
      group_name: null,
    }
  }),
  {
    id: 15,
    room_number: '15–17',
    group_name: CASINHA_DA_VOVO_GROUP,
  },
  ...Array.from({ length: 10 }, (_, index) => {
    const id = index + 18
    return {
      id,
      room_number: String(id).padStart(2, '0'),
      group_name: null,
    }
  }),
]

export const DEFAULT_ROOMS: Room[] = ROOM_DEFINITIONS.map((room) => ({
  ...room,
  sort_order: room.id,
}))

export function hasCheckoutScenario(scenario: RoomScenario): boolean {
  return scenario === 'checkout' || scenario === 'turnover'
}

export function hasCheckinScenario(scenario: RoomScenario): boolean {
  return scenario === 'checkin' || scenario === 'turnover'
}

export function createDefaultStatus(roomId: number, statusDate: string): DailyStatus {
  return {
    room_id: roomId,
    status_date: statusDate,
    scenario: 'vacant',
    towels: 0,
    guests_count: 0,
    blocked_reason: '',
    notes: '',
    checkout_done: false,
    checkin_done: false,
    checkout_notes: '',
    checkin_notes: '',
  }
}

export function normalizeStatusForScenario(
  current: DailyStatus,
  nextScenario: RoomScenario,
): DailyStatus {
  const meta = SCENARIO_META[nextScenario]
  const nextTowels = meta.requiresTowels ? Math.max(1, current.towels || 2) : 0
  const nextGuests = meta.requiresGuests ? Math.max(1, current.guests_count || 2) : 0
  const nextBlockedReason = meta.hasBlockedReason ? current.blocked_reason : ''
  const keepCheckout = hasCheckoutScenario(nextScenario)
  const keepCheckin = hasCheckinScenario(nextScenario)

  return {
    ...current,
    scenario: nextScenario,
    towels: nextTowels,
    guests_count: nextGuests,
    blocked_reason: nextBlockedReason,
    checkout_done: keepCheckout ? Boolean(current.checkout_done) : false,
    checkin_done: keepCheckin ? Boolean(current.checkin_done) : false,
    checkout_notes: keepCheckout ? current.checkout_notes ?? '' : '',
    checkin_notes: keepCheckin ? current.checkin_notes ?? '' : '',
  }
}

export function computeChecklistSummary(rows: RoomWithStatus[]): ChecklistSummary {
  return rows.reduce<ChecklistSummary>(
    (acc, { status }) => {
      if (hasCheckoutScenario(status.scenario)) {
        acc.checkoutTotal += 1
        if (status.checkout_done) acc.checkoutDone += 1
      }
      if (hasCheckinScenario(status.scenario)) {
        const pax = Math.max(0, status.guests_count)
        acc.checkinTotal += 1
        acc.checkinGuestsTotal += pax
        if (status.checkin_done) {
          acc.checkinDone += 1
          acc.checkinGuestsDone += pax
        }
      }
      return acc
    },
    {
      checkoutTotal: 0,
      checkoutDone: 0,
      checkinTotal: 0,
      checkinDone: 0,
      checkinGuestsTotal: 0,
      checkinGuestsDone: 0,
    },
  )
}

export function computeDailySummary(rows: RoomWithStatus[]): DailySummary {
  return rows.reduce<DailySummary>(
    (acc, { status }) => {
      switch (status.scenario) {
        case 'checkout':
          acc.cleaningRooms += 1
          acc.totalTowels += Math.max(0, status.towels)
          break
        case 'turnover':
          acc.cleaningRooms += 1
          acc.totalTowels += Math.max(0, status.towels)
          acc.arrivalRooms += 1
          acc.arrivalGuests += Math.max(0, status.guests_count)
          break
        case 'checkin':
          acc.revisionRooms += 1
          acc.totalTowels += Math.max(0, status.towels)
          acc.arrivalRooms += 1
          acc.arrivalGuests += Math.max(0, status.guests_count)
          break
        case 'vacant':
          acc.revisionRooms += 1
          break
        case 'stayover':
          acc.stayoverRooms += 1
          break
        case 'blocked':
          acc.blockedRooms += 1
          break
      }
      return acc
    },
    {
      cleaningRooms: 0,
      totalTowels: 0,
      revisionRooms: 0,
      arrivalRooms: 0,
      arrivalGuests: 0,
      stayoverRooms: 0,
      blockedRooms: 0,
    },
  )
}

/**
 * Regra estrita da coluna "Status" do PDF da Governança:
 * - Limpeza (X toalhas)  -> checkout ou turnover
 * - Hóspede              -> stayover
 * - Revisão              -> vacant ou checkin
 * - Bloqueado            -> blocked
 */
export function mapPdfStatus(status: DailyStatus): string {
  switch (status.scenario) {
    case 'checkout':
    case 'turnover': {
      const count = Math.max(0, status.towels)
      return `Limpeza (${count} ${count === 1 ? 'toalha' : 'toalhas'})`
    }
    case 'stayover':
      return 'Hóspede'
    case 'vacant':
    case 'checkin':
      return 'Revisão'
    case 'blocked':
      return 'Bloqueado'
  }
}

/**
 * Regra estrita da coluna "Previsão de Check-in" do PDF da Governança:
 * - Hóspede na casa  -> stayover
 * - Bloqueado        -> blocked
 * - Chegada (X pax)  -> checkin ou turnover
 * - Não tem          -> checkout ou vacant
 */
export function mapPdfCheckinForecast(status: DailyStatus): string {
  switch (status.scenario) {
    case 'stayover':
      return 'Hóspede na casa'
    case 'blocked':
      return 'Bloqueado'
    case 'checkin':
    case 'turnover': {
      const pax = Math.max(0, status.guests_count)
      return `Chegada (${pax} pax)`
    }
    case 'checkout':
    case 'vacant':
      return 'Não tem'
  }
}

/**
 * Monta o texto da coluna "Observações" no PDF, incluindo motivo do bloqueio
 * e quantidade de toalhas para "Vago -> Check-in hoje" (mantendo a coluna Status
 * estritamente como "Revisão").
 */
export function mapPdfNotes(status: DailyStatus): string {
  const parts: string[] = []

  if (status.scenario === 'blocked' && status.blocked_reason.trim()) {
    parts.push(`Motivo: ${status.blocked_reason.trim()}`)
  }

  if (status.scenario === 'checkin' && status.towels > 0) {
    const count = Math.max(0, status.towels)
    parts.push(`Colocar ${count} ${count === 1 ? 'toalha' : 'toalhas'}`)
  }

  if (status.notes.trim()) {
    parts.push(status.notes.trim())
  }

  return parts.join(' • ')
}

/**
 * Regra de Virada de Dia ("Copiar dia anterior"):
 * - Quartos que estavam como Hóspede (stayover) permanecem como Hóspede.
 * - Quartos que tinham Chegada ontem (checkin ou turnover) passam automaticamente para Hóspede hoje.
 * - Quartos Bloqueados permanecem Bloqueados com o mesmo motivo.
 * - Demais quartos (checkout / vacant) ficam Vago / Livre.
 */
export function computeNextDayFromPrevious(
  rooms: Room[],
  previousDayMap: Record<number, DailyStatus>,
  targetDate: string,
): { statuses: DailyStatus[]; stayoverCount: number; blockedCount: number } {
  let stayoverCount = 0
  let blockedCount = 0

  const statuses = rooms.map((room) => {
    const prev = previousDayMap[room.id]
    if (!prev) {
      return createDefaultStatus(room.id, targetDate)
    }

    if (
      prev.scenario === 'stayover' ||
      prev.scenario === 'checkin' ||
      prev.scenario === 'turnover'
    ) {
      stayoverCount += 1
      return {
        room_id: room.id,
        status_date: targetDate,
        scenario: 'stayover' as const,
        towels: 0,
        guests_count: 0,
        blocked_reason: '',
        notes: '',
        checkout_done: false,
        checkin_done: false,
        checkout_notes: '',
        checkin_notes: '',
      }
    }

    if (prev.scenario === 'blocked') {
      blockedCount += 1
      return {
        room_id: room.id,
        status_date: targetDate,
        scenario: 'blocked' as const,
        towels: 0,
        guests_count: 0,
        blocked_reason: prev.blocked_reason,
        notes: prev.notes,
        checkout_done: false,
        checkin_done: false,
        checkout_notes: '',
        checkin_notes: '',
      }
    }

    return createDefaultStatus(room.id, targetDate)
  })

  return { statuses, stayoverCount, blockedCount }
}
