import { describe, expect, it } from 'vitest'
import { createDefaultStatus, DEFAULT_ROOMS, type RoomWithStatus } from './hostel'
import {
  computeOccupancySummary,
  getRoomOccupancyInfo,
  getRoomOccupancyState,
} from './occupancy'

describe('occupancy derivation from cleaning map + checkout/checkin', () => {
  const date = '2026-12-03'

  it('marks stayover as occupied_stayover with people now', () => {
    const status = { ...createDefaultStatus(1, date), scenario: 'stayover' as const }
    const info = getRoomOccupancyInfo(status)
    expect(info.state).toBe('occupied_stayover')
    expect(info.hasPeopleNow).toBe(true)
  })

  it('marks checkout as occupied while checkout_done is false, and vacant_after_checkout when done', () => {
    const pending = {
      ...createDefaultStatus(2, date),
      scenario: 'checkout' as const,
      checkout_done: false,
    }
    expect(getRoomOccupancyInfo(pending).state).toBe('occupied_checkout_pending')
    expect(getRoomOccupancyInfo(pending).hasPeopleNow).toBe(true)

    const done = { ...pending, checkout_done: true }
    expect(getRoomOccupancyInfo(done).state).toBe('vacant_after_checkout')
    expect(getRoomOccupancyInfo(done).hasPeopleNow).toBe(false)
  })

  it('tracks turnover across all 3 phases: checkout pending -> awaiting checkin -> checked in', () => {
    const base = {
      ...createDefaultStatus(3, date),
      scenario: 'turnover' as const,
      guests_count: 2,
    }
    expect(getRoomOccupancyState({ ...base, checkout_done: false, checkin_done: false })).toBe(
      'occupied_checkout_pending',
    )
    expect(getRoomOccupancyState({ ...base, checkout_done: true, checkin_done: false })).toBe(
      'awaiting_checkin',
    )
    expect(getRoomOccupancyInfo({ ...base, checkout_done: true, checkin_done: false }).hasPeopleNow).toBe(
      false,
    )
    expect(getRoomOccupancyState({ ...base, checkout_done: true, checkin_done: true })).toBe(
      'occupied_checked_in',
    )
    expect(getRoomOccupancyInfo({ ...base, checkout_done: true, checkin_done: true }).hasPeopleNow).toBe(
      true,
    )
    // Even if reception marks checkin_done first, guests are in the room
    expect(getRoomOccupancyState({ ...base, checkout_done: false, checkin_done: true })).toBe(
      'occupied_checked_in',
    )
  })

  it('tracks checkin as awaiting_checkin before arrival and occupied_checked_in after arrival', () => {
    const pending = {
      ...createDefaultStatus(4, date),
      scenario: 'checkin' as const,
      guests_count: 3,
      checkin_done: false,
    }
    expect(getRoomOccupancyInfo(pending).state).toBe('awaiting_checkin')
    expect(getRoomOccupancyInfo(pending).hasPeopleNow).toBe(false)

    const arrived = { ...pending, checkin_done: true }
    expect(getRoomOccupancyInfo(arrived).state).toBe('occupied_checked_in')
    expect(getRoomOccupancyInfo(arrived).hasPeopleNow).toBe(true)
  })

  it('computes occupancy summary totals accurately', () => {
    const rows: RoomWithStatus[] = DEFAULT_ROOMS.slice(0, 7).map((room) => ({
      room,
      status: createDefaultStatus(room.id, date),
    }))

    rows[0].status.scenario = 'stayover'
    rows[1].status.scenario = 'checkout'
    rows[1].status.checkout_done = false
    rows[2].status.scenario = 'checkout'
    rows[2].status.checkout_done = true
    rows[3].status.scenario = 'checkin'
    rows[3].status.checkin_done = true
    rows[4].status.scenario = 'turnover'
    rows[4].status.checkout_done = true
    rows[4].status.checkin_done = false
    rows[5].status.scenario = 'blocked'
    rows[6].status.scenario = 'vacant'

    const summary = computeOccupancySummary(rows)
    expect(summary).toEqual({
      totalRooms: 7,
      occupiedNow: 3,
      stayoverCount: 1,
      checkedInCount: 1,
      checkoutPendingCount: 1,
      awaitingCheckinCount: 1,
      vacantNowCount: 2,
      blockedCount: 1,
    })
  })
})
