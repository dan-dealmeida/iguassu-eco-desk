import type { DailyStatus, RoomWithStatus } from './hostel'

export type OccupancyState =
  | 'occupied_stayover'
  | 'occupied_checked_in'
  | 'occupied_checkout_pending'
  | 'awaiting_checkin'
  | 'vacant_after_checkout'
  | 'vacant'
  | 'blocked'

export interface OccupancyInfo {
  state: OccupancyState
  hasPeopleNow: boolean
  label: string
  shortLabel: string
  description: string
  /** 3D block palette (top face, left/front walls, border, badge classes) */
  topColor: string
  frontColor: string
  sideColor: string
  borderColor: string
  textColor: string
  badgeBg: string
  badgeText: string
  dotColor: string
  glowColor: string
}

export interface OccupancySummary {
  totalRooms: number
  occupiedNow: number
  stayoverCount: number
  checkedInCount: number
  checkoutPendingCount: number
  awaitingCheckinCount: number
  vacantNowCount: number
  blockedCount: number
}

const OCCUPANCY_META: Record<OccupancyState, OccupancyInfo> = {
  occupied_stayover: {
    state: 'occupied_stayover',
    hasPeopleNow: true,
    label: 'Com hóspedes (Stay-over)',
    shortLabel: 'Com pessoas',
    description: 'Hóspede permanece no quarto hoje',
    topColor: '#0284c7',
    frontColor: '#0369a1',
    sideColor: '#075985',
    borderColor: '#38bdf8',
    textColor: '#ffffff',
    badgeBg: 'bg-sky-100',
    badgeText: 'text-sky-900',
    dotColor: 'bg-sky-500',
    glowColor: 'rgba(14, 165, 233, 0.45)',
  },
  occupied_checked_in: {
    state: 'occupied_checked_in',
    hasPeopleNow: true,
    label: 'Com hóspedes (Check-in feito)',
    shortLabel: 'Já chegou',
    description: 'Check-in confirmado no checklist de hoje',
    topColor: '#059669',
    frontColor: '#047857',
    sideColor: '#065f46',
    borderColor: '#34d399',
    textColor: '#ffffff',
    badgeBg: 'bg-emerald-100',
    badgeText: 'text-emerald-950',
    dotColor: 'bg-emerald-500',
    glowColor: 'rgba(16, 185, 129, 0.45)',
  },
  occupied_checkout_pending: {
    state: 'occupied_checkout_pending',
    hasPeopleNow: true,
    label: 'Com hóspedes (Checkout pendente)',
    shortLabel: 'Ainda no quarto',
    description: 'Saída prevista hoje, mas checkout ainda não marcado',
    topColor: '#d97706',
    frontColor: '#b45309',
    sideColor: '#92400e',
    borderColor: '#fbbf24',
    textColor: '#ffffff',
    badgeBg: 'bg-amber-100',
    badgeText: 'text-amber-950',
    dotColor: 'bg-amber-500',
    glowColor: 'rgba(245, 158, 11, 0.45)',
  },
  awaiting_checkin: {
    state: 'awaiting_checkin',
    hasPeopleNow: false,
    label: 'Sem pessoas · Aguardando check-in',
    shortLabel: 'Aguardando chegada',
    description: 'Quarto vazio no momento, com chegada prevista hoje',
    topColor: '#a7f3d0',
    frontColor: '#6ee7b7',
    sideColor: '#34d399',
    borderColor: '#10b981',
    textColor: '#064e3b',
    badgeBg: 'bg-teal-50',
    badgeText: 'text-teal-900',
    dotColor: 'bg-teal-400',
    glowColor: 'rgba(20, 184, 166, 0.2)',
  },
  vacant_after_checkout: {
    state: 'vacant_after_checkout',
    hasPeopleNow: false,
    label: 'Sem pessoas · Já saiu (Limpeza)',
    shortLabel: 'Já saiu',
    description: 'Checkout concluído hoje; sem nova entrada prevista',
    topColor: '#fde68a',
    frontColor: '#fcd34d',
    sideColor: '#f59e0b',
    borderColor: '#d97706',
    textColor: '#78350f',
    badgeBg: 'bg-yellow-50',
    badgeText: 'text-yellow-900',
    dotColor: 'bg-yellow-400',
    glowColor: 'rgba(234, 179, 8, 0.15)',
  },
  vacant: {
    state: 'vacant',
    hasPeopleNow: false,
    label: 'Vago / Livre',
    shortLabel: 'Livre',
    description: 'Sem hóspedes e sem chegada prevista hoje',
    topColor: '#f5f5f4',
    frontColor: '#d6d3d1',
    sideColor: '#a8a29e',
    borderColor: '#d6d3d1',
    textColor: '#44403c',
    badgeBg: 'bg-stone-100',
    badgeText: 'text-stone-700',
    dotColor: 'bg-stone-400',
    glowColor: 'transparent',
  },
  blocked: {
    state: 'blocked',
    hasPeopleNow: false,
    label: 'Bloqueado',
    shortLabel: 'Bloqueado',
    description: 'Quarto indisponível (manutenção ou bloqueio)',
    topColor: '#52525b',
    frontColor: '#3f3f46',
    sideColor: '#27272a',
    borderColor: '#71717a',
    textColor: '#f4f4f5',
    badgeBg: 'bg-zinc-200',
    badgeText: 'text-zinc-900',
    dotColor: 'bg-zinc-600',
    glowColor: 'transparent',
  },
}

/**
 * Deriva se há pessoas no quarto agora combinando:
 * - Mapa de limpeza (scenario)
 * - Checklist de saídas e chegadas (checkout_done / checkin_done)
 */
export function getRoomOccupancyState(status: DailyStatus): OccupancyState {
  switch (status.scenario) {
    case 'stayover':
      return 'occupied_stayover'
    case 'checkout':
      return status.checkout_done ? 'vacant_after_checkout' : 'occupied_checkout_pending'
    case 'turnover':
      if (status.checkin_done) return 'occupied_checked_in'
      if (!status.checkout_done) return 'occupied_checkout_pending'
      return 'awaiting_checkin'
    case 'checkin':
      return status.checkin_done ? 'occupied_checked_in' : 'awaiting_checkin'
    case 'blocked':
      return 'blocked'
    case 'vacant':
    default:
      return 'vacant'
  }
}

export function getRoomOccupancyInfo(status: DailyStatus): OccupancyInfo {
  return OCCUPANCY_META[getRoomOccupancyState(status)]
}

export function getOccupancyMeta(state: OccupancyState): OccupancyInfo {
  return OCCUPANCY_META[state]
}

export function computeOccupancySummary(rows: RoomWithStatus[]): OccupancySummary {
  return rows.reduce<OccupancySummary>(
    (acc, { status }) => {
      acc.totalRooms += 1
      const state = getRoomOccupancyState(status)
      switch (state) {
        case 'occupied_stayover':
          acc.occupiedNow += 1
          acc.stayoverCount += 1
          break
        case 'occupied_checked_in':
          acc.occupiedNow += 1
          acc.checkedInCount += 1
          break
        case 'occupied_checkout_pending':
          acc.occupiedNow += 1
          acc.checkoutPendingCount += 1
          break
        case 'awaiting_checkin':
          acc.awaitingCheckinCount += 1
          break
        case 'vacant_after_checkout':
        case 'vacant':
          acc.vacantNowCount += 1
          break
        case 'blocked':
          acc.blockedCount += 1
          break
      }
      return acc
    },
    {
      totalRooms: 0,
      occupiedNow: 0,
      stayoverCount: 0,
      checkedInCount: 0,
      checkoutPendingCount: 0,
      awaitingCheckinCount: 0,
      vacantNowCount: 0,
      blockedCount: 0,
    },
  )
}
