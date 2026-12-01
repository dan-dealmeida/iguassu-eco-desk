import { supabase, isSupabaseConfigured } from '../lib/supabase'
import {
  DEFAULT_ROOMS,
  createDefaultStatus,
  type DailyStatus,
  type Room,
} from '../types/hostel'

const LOCAL_STORAGE_PREFIX = 'iguassu_eco_hostel_daily_status_v1:'

const DAILY_STATUS_SELECT =
  'id, room_id, status_date, scenario, towels, guests_count, blocked_reason, notes, checkout_done, checkin_done, checkout_notes, checkin_notes, updated_at'

function normalizeDailyStatusRow(raw: Partial<DailyStatus> & Pick<DailyStatus, 'room_id' | 'status_date' | 'scenario'>): DailyStatus {
  return {
    id: raw.id,
    room_id: raw.room_id,
    status_date: raw.status_date,
    scenario: raw.scenario,
    towels: Math.max(0, Math.min(30, Number(raw.towels) || 0)),
    guests_count: Math.max(0, Math.min(30, Number(raw.guests_count) || 0)),
    blocked_reason: raw.blocked_reason ?? '',
    notes: raw.notes ?? '',
    checkout_done: Boolean(raw.checkout_done),
    checkin_done: Boolean(raw.checkin_done),
    checkout_notes: raw.checkout_notes ?? '',
    checkin_notes: raw.checkin_notes ?? '',
    updated_at: raw.updated_at,
  }
}

function readLocalDay(statusDate: string): Record<number, DailyStatus> {
  try {
    const raw = localStorage.getItem(`${LOCAL_STORAGE_PREFIX}${statusDate}`)
    if (!raw) return {}
    const parsed = JSON.parse(raw) as Record<number, DailyStatus>
    const normalized: Record<number, DailyStatus> = {}
    for (const [key, item] of Object.entries(parsed)) {
      if (item && typeof item.room_id === 'number') {
        normalized[Number(key)] = normalizeDailyStatusRow(item)
      }
    }
    return normalized
  } catch {
    return {}
  }
}

function writeLocalDay(statusDate: string, map: Record<number, DailyStatus>): void {
  try {
    localStorage.setItem(`${LOCAL_STORAGE_PREFIX}${statusDate}`, JSON.stringify(map))
  } catch {
    // Ignore storage quota errors in local preview mode
  }
}

export async function fetchRooms(): Promise<Room[]> {
  if (!supabase || !isSupabaseConfigured) {
    return DEFAULT_ROOMS
  }

  const { data, error } = await supabase
    .from('rooms')
    .select('id, room_number, group_name, sort_order')
    .eq('is_active', true)
    .order('sort_order', { ascending: true })

  if (error) {
    throw new Error(`Erro ao carregar quartos: ${error.message}`)
  }

  if (!data || data.length === 0) {
    return DEFAULT_ROOMS
  }

  return data as Room[]
}

export async function fetchDailyStatuses(
  statusDate: string,
): Promise<Record<number, DailyStatus>> {
  if (!supabase || !isSupabaseConfigured) {
    return readLocalDay(statusDate)
  }

  const { data, error } = await supabase
    .from('daily_status')
    .select(DAILY_STATUS_SELECT)
    .eq('status_date', statusDate)

  if (error) {
    throw new Error(`Erro ao carregar status do dia: ${error.message}`)
  }

  const map: Record<number, DailyStatus> = {}
  for (const row of (data ?? []) as DailyStatus[]) {
    map[row.room_id] = normalizeDailyStatusRow(row)
  }
  return map
}

export async function upsertDailyStatus(status: DailyStatus): Promise<DailyStatus> {
  const payload = {
    room_id: status.room_id,
    status_date: status.status_date,
    scenario: status.scenario,
    towels: Math.max(0, Math.min(30, Number(status.towels) || 0)),
    guests_count: Math.max(0, Math.min(30, Number(status.guests_count) || 0)),
    blocked_reason: status.blocked_reason ?? '',
    notes: status.notes ?? '',
    checkout_done: Boolean(status.checkout_done),
    checkin_done: Boolean(status.checkin_done),
    checkout_notes: status.checkout_notes ?? '',
    checkin_notes: status.checkin_notes ?? '',
  }

  if (!supabase || !isSupabaseConfigured) {
    const existing = readLocalDay(status.status_date)
    const saved: DailyStatus = {
      ...payload,
      updated_at: new Date().toISOString(),
    }
    existing[status.room_id] = saved
    writeLocalDay(status.status_date, existing)
    return saved
  }

  const { data, error } = await supabase
    .from('daily_status')
    .upsert(payload, { onConflict: 'room_id,status_date' })
    .select(DAILY_STATUS_SELECT)
    .single()

  if (error) {
    throw new Error(`Erro ao salvar quarto ${String(status.room_id).padStart(2, '0')}: ${error.message}`)
  }

  return normalizeDailyStatusRow(data as DailyStatus)
}

export async function upsertManyDailyStatuses(
  statuses: DailyStatus[],
): Promise<DailyStatus[]> {
  const payloads = statuses.map((s) => ({
    room_id: s.room_id,
    status_date: s.status_date,
    scenario: s.scenario,
    towels: Math.max(0, Math.min(30, Number(s.towels) || 0)),
    guests_count: Math.max(0, Math.min(30, Number(s.guests_count) || 0)),
    blocked_reason: s.blocked_reason ?? '',
    notes: s.notes ?? '',
    checkout_done: Boolean(s.checkout_done),
    checkin_done: Boolean(s.checkin_done),
    checkout_notes: s.checkout_notes ?? '',
    checkin_notes: s.checkin_notes ?? '',
  }))

  if (!supabase || !isSupabaseConfigured) {
    if (payloads.length === 0) return []
    const date = payloads[0].status_date
    const now = new Date().toISOString()
    const map: Record<number, DailyStatus> = {}
    const saved: DailyStatus[] = payloads.map((p) => {
      const item: DailyStatus = { ...p, updated_at: now }
      map[p.room_id] = item
      return item
    })
    writeLocalDay(date, map)
    return saved
  }

  const { data, error } = await supabase
    .from('daily_status')
    .upsert(payloads, { onConflict: 'room_id,status_date' })
    .select(DAILY_STATUS_SELECT)

  if (error) {
    throw new Error(`Erro ao copiar dia anterior: ${error.message}`)
  }

  return ((data ?? []) as DailyStatus[]).map(normalizeDailyStatusRow)
}

export interface RealtimeHandlers {
  onUpsert: (status: DailyStatus) => void
  onDelete: (roomId: number, fallback: DailyStatus) => void
  onConnectionChange: (connected: boolean) => void
}

export function subscribeToDailyStatus(
  statusDate: string,
  handlers: RealtimeHandlers,
): () => void {
  if (!supabase || !isSupabaseConfigured) {
    // Sincronização entre abas no modo local via StorageEvent
    const handleStorage = (event: StorageEvent) => {
      if (event.key !== `${LOCAL_STORAGE_PREFIX}${statusDate}` || !event.newValue) return
      try {
        const parsed = JSON.parse(event.newValue) as Record<number, DailyStatus>
        Object.values(parsed).forEach((item) => handlers.onUpsert(item))
      } catch {
        // Ignore malformed local payload
      }
    }
    window.addEventListener('storage', handleStorage)
    handlers.onConnectionChange(false)
    return () => window.removeEventListener('storage', handleStorage)
  }

  const channel = supabase
    .channel(`daily_status_${statusDate}`)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'daily_status',
        filter: `status_date=eq.${statusDate}`,
      },
      (payload) => {
        if (payload.eventType === 'INSERT' || payload.eventType === 'UPDATE') {
          const record = payload.new as DailyStatus
          if (record && typeof record.room_id === 'number') {
            handlers.onUpsert(normalizeDailyStatusRow(record))
          }
        } else if (payload.eventType === 'DELETE') {
          const oldRecord = payload.old as Partial<DailyStatus>
          if (oldRecord && typeof oldRecord.room_id === 'number') {
            handlers.onDelete(
              oldRecord.room_id,
              createDefaultStatus(oldRecord.room_id, statusDate),
            )
          }
        }
      },
    )
    .subscribe((status) => {
      handlers.onConnectionChange(status === 'SUBSCRIBED')
    })

  return () => {
    void supabase?.removeChannel(channel)
  }
}
