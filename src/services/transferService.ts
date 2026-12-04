import { supabase, isSupabaseConfigured } from '../lib/supabase'
import {
  cleanStops,
  type TransferInput,
  type TransferItem,
  type TransferStatus,
} from '../types/transfer'

const LOCAL_TRANSFERS_KEY = 'iguassu_eco_hostel_transfers_v1'

const TRANSFER_SELECT =
  'id, transfer_date, transfer_time, return_time, guest_name, passengers, origin, stops, destination, price, flight_number, sold_by, notes, status, created_at, updated_at'

interface RawTransferRow {
  id: string
  transfer_date: string
  transfer_time: string
  return_time?: string | null
  guest_name: string
  passengers: number | string
  origin: string
  stops: string[] | null
  destination: string
  price: number | string
  flight_number?: string | null
  sold_by?: string | null
  notes?: string | null
  status?: string | null
  created_at?: string
  updated_at?: string
}

function normalizeTransferRow(raw: RawTransferRow): TransferItem {
  const status: TransferStatus = raw.status === 'confirmed' ? 'confirmed' : 'pending'
  return {
    id: raw.id,
    transfer_date: raw.transfer_date,
    transfer_time: (raw.transfer_time ?? '08:00').slice(0, 5),
    return_time: (raw.return_time ?? '').trim().slice(0, 5),
    guest_name: raw.guest_name ?? '',
    passengers: Math.max(1, Math.min(60, Number(raw.passengers) || 1)),
    origin: raw.origin ?? '',
    stops: Array.isArray(raw.stops) ? cleanStops(raw.stops) : [],
    destination: raw.destination ?? '',
    price: Math.max(0, Number(raw.price) || 0),
    flight_number: raw.flight_number ?? '',
    sold_by: raw.sold_by ?? '',
    notes: raw.notes ?? '',
    status,
    created_at: raw.created_at,
    updated_at: raw.updated_at,
  }
}

function readLocalTransfers(): TransferItem[] {
  try {
    const raw = localStorage.getItem(LOCAL_TRANSFERS_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as RawTransferRow[]
    if (!Array.isArray(parsed)) return []
    return parsed.map(normalizeTransferRow)
  } catch {
    return []
  }
}

function writeLocalTransfers(items: TransferItem[]): void {
  try {
    localStorage.setItem(LOCAL_TRANSFERS_KEY, JSON.stringify(items))
  } catch {
    // Ignore storage quota errors in local mode
  }
}

function generateLocalId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `trf_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`
}

export async function fetchTransfersForView(
  rangeStartIso: string,
  rangeEndIso: string,
): Promise<TransferItem[]> {
  if (!supabase || !isSupabaseConfigured) {
    return readLocalTransfers().filter(
      (item) =>
        item.status === 'pending' ||
        (item.transfer_date >= rangeStartIso && item.transfer_date <= rangeEndIso),
    )
  }

  const [rangeRes, pendingRes] = await Promise.all([
    supabase
      .from('transfers')
      .select(TRANSFER_SELECT)
      .gte('transfer_date', rangeStartIso)
      .lte('transfer_date', rangeEndIso)
      .order('transfer_date', { ascending: true })
      .order('transfer_time', { ascending: true }),
    supabase
      .from('transfers')
      .select(TRANSFER_SELECT)
      .eq('status', 'pending')
      .order('transfer_date', { ascending: true })
      .order('transfer_time', { ascending: true }),
  ])

  if (rangeRes.error) {
    throw new Error(`Erro ao carregar transfers: ${rangeRes.error.message}`)
  }
  if (pendingRes.error) {
    throw new Error(`Erro ao carregar transfers pendentes: ${pendingRes.error.message}`)
  }

  const merged = new Map<string, TransferItem>()
  for (const row of (rangeRes.data ?? []) as RawTransferRow[]) {
    merged.set(row.id, normalizeTransferRow(row))
  }
  for (const row of (pendingRes.data ?? []) as RawTransferRow[]) {
    merged.set(row.id, normalizeTransferRow(row))
  }

  return Array.from(merged.values())
}

export async function createTransfer(input: TransferInput): Promise<TransferItem> {
  const payload = {
    transfer_date: input.transfer_date,
    transfer_time: input.transfer_time.slice(0, 5),
    return_time: (input.return_time ?? '').trim().slice(0, 5),
    guest_name: input.guest_name.trim(),
    passengers: Math.max(1, Math.min(60, Math.round(Number(input.passengers) || 1))),
    origin: input.origin.trim(),
    stops: cleanStops(input.stops),
    destination: input.destination.trim(),
    price: Math.max(0, Number(Number(input.price || 0).toFixed(2))),
    flight_number: input.flight_number.trim(),
    sold_by: input.sold_by.trim(),
    notes: input.notes.trim(),
    status: input.status,
  }

  if (!supabase || !isSupabaseConfigured) {
    const now = new Date().toISOString()
    const created: TransferItem = {
      id: generateLocalId(),
      ...payload,
      created_at: now,
      updated_at: now,
    }
    const current = readLocalTransfers()
    writeLocalTransfers([...current, created])
    return created
  }

  const { data, error } = await supabase
    .from('transfers')
    .insert(payload)
    .select(TRANSFER_SELECT)
    .single()

  if (error) {
    throw new Error(`Erro ao criar transfer: ${error.message}`)
  }

  return normalizeTransferRow(data as RawTransferRow)
}

export async function updateTransfer(
  id: string,
  patch: Partial<TransferInput>,
): Promise<TransferItem> {
  const payload: Record<string, unknown> = {}
  if (patch.transfer_date !== undefined) payload.transfer_date = patch.transfer_date
  if (patch.transfer_time !== undefined) payload.transfer_time = patch.transfer_time.slice(0, 5)
  if (patch.return_time !== undefined) {
    payload.return_time = patch.return_time.trim().slice(0, 5)
  }
  if (patch.guest_name !== undefined) payload.guest_name = patch.guest_name.trim()
  if (patch.passengers !== undefined) {
    payload.passengers = Math.max(1, Math.min(60, Math.round(Number(patch.passengers) || 1)))
  }
  if (patch.origin !== undefined) payload.origin = patch.origin.trim()
  if (patch.stops !== undefined) payload.stops = cleanStops(patch.stops)
  if (patch.destination !== undefined) payload.destination = patch.destination.trim()
  if (patch.price !== undefined) {
    payload.price = Math.max(0, Number(Number(patch.price || 0).toFixed(2)))
  }
  if (patch.flight_number !== undefined) payload.flight_number = patch.flight_number.trim()
  if (patch.sold_by !== undefined) payload.sold_by = patch.sold_by.trim()
  if (patch.notes !== undefined) payload.notes = patch.notes.trim()
  if (patch.status !== undefined) payload.status = patch.status

  if (!supabase || !isSupabaseConfigured) {
    const current = readLocalTransfers()
    const idx = current.findIndex((item) => item.id === id)
    if (idx === -1) {
      throw new Error('Transfer não encontrado.')
    }
    const updated = normalizeTransferRow({
      ...current[idx],
      ...(payload as Partial<RawTransferRow>),
      updated_at: new Date().toISOString(),
    })
    current[idx] = updated
    writeLocalTransfers(current)
    return updated
  }

  const { data, error } = await supabase
    .from('transfers')
    .update(payload)
    .eq('id', id)
    .select(TRANSFER_SELECT)
    .single()

  if (error) {
    throw new Error(`Erro ao atualizar transfer: ${error.message}`)
  }

  return normalizeTransferRow(data as RawTransferRow)
}

export async function deleteTransfer(id: string): Promise<void> {
  if (!supabase || !isSupabaseConfigured) {
    const current = readLocalTransfers().filter((item) => item.id !== id)
    writeLocalTransfers(current)
    return
  }

  const { error } = await supabase.from('transfers').delete().eq('id', id)
  if (error) {
    throw new Error(`Erro ao excluir transfer: ${error.message}`)
  }
}

export interface TransferRealtimeHandlers {
  onUpsert: (item: TransferItem) => void
  onDelete: (id: string) => void
}

export function subscribeToTransfers(handlers: TransferRealtimeHandlers): () => void {
  if (!supabase || !isSupabaseConfigured) {
    const handleStorage = (event: StorageEvent) => {
      if (event.key !== LOCAL_TRANSFERS_KEY || !event.newValue) return
      try {
        const parsed = JSON.parse(event.newValue) as RawTransferRow[]
        parsed.map(normalizeTransferRow).forEach((item) => handlers.onUpsert(item))
      } catch {
        // Ignore malformed local payload
      }
    }
    window.addEventListener('storage', handleStorage)
    return () => window.removeEventListener('storage', handleStorage)
  }

  const channel = supabase
    .channel('transfers_realtime')
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'transfers',
      },
      (payload) => {
        if (payload.eventType === 'INSERT' || payload.eventType === 'UPDATE') {
          const record = payload.new as RawTransferRow
          if (record && typeof record.id === 'string') {
            handlers.onUpsert(normalizeTransferRow(record))
          }
        } else if (payload.eventType === 'DELETE') {
          const oldRecord = payload.old as Partial<RawTransferRow>
          if (oldRecord && typeof oldRecord.id === 'string') {
            handlers.onDelete(oldRecord.id)
          }
        }
      },
    )
    .subscribe()

  return () => {
    void supabase?.removeChannel(channel)
  }
}
