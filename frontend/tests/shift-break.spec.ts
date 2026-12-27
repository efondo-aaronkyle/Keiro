import { describe, expect, it } from 'vitest'
import {
  beginBreak,
  computeCurrentBreakSeconds,
  computeNetWorkSeconds,
  computeRecordedBreakMinutes,
  computeTotalBreakSeconds,
  createInitialBreakState,
  endBreak,
} from '@/lib/shift-break'

describe('live shift break tracker math', () => {
  it('tracks multiple breaks accurately and deducts break seconds from net work time', () => {
    const clockIn = '2026-12-26T01:00:00Z'
    let state = createInitialBreakState('shift-1')

    // First break: 15 minutes (02:00 -> 02:15)
    state = beginBreak(state, '2026-12-26T02:00:00Z')
    expect(state.breakCount).toBe(1)
    expect(state.usedLiveBreaks).toBe(true)
    expect(computeCurrentBreakSeconds(state, new Date('2026-12-26T02:15:00Z').getTime())).toBe(900)

    state = endBreak(state, new Date('2026-12-26T02:15:00Z').getTime())
    expect(state.breakStartedAt).toBeNull()
    expect(state.accumulatedBreakSeconds).toBe(900)

    // Second break: 45 minutes in progress (04:00 -> 04:45)
    state = beginBreak(state, '2026-12-26T04:00:00Z')
    const nowMs = new Date('2026-12-26T04:45:00Z').getTime()
    const totalBreakSec = computeTotalBreakSeconds(state, nowMs)
    expect(state.breakCount).toBe(2)
    expect(totalBreakSec).toBe(3600)
    expect(computeRecordedBreakMinutes(totalBreakSec)).toBe(60)

    // Gross 3h45m (13500s) - 1h break (3600s) = 2h45m (9900s) net work
    expect(computeNetWorkSeconds(clockIn, totalBreakSec, nowMs)).toBe(9900)
  })

  it('rounds short non-zero live breaks to at least 1 minute and keeps 0s as 0m', () => {
    expect(computeRecordedBreakMinutes(0)).toBe(0)
    expect(computeRecordedBreakMinutes(20)).toBe(1)
    expect(computeRecordedBreakMinutes(89)).toBe(1)
    expect(computeRecordedBreakMinutes(95)).toBe(2)
  })

  it('is idempotent when beginBreak or endBreak is called twice', () => {
    let state = createInitialBreakState('shift-2')
    state = beginBreak(state, '2026-12-26T03:00:00Z')
    const again = beginBreak(state, '2026-12-26T03:05:00Z')
    expect(again).toEqual(state)

    const ended = endBreak(state, new Date('2026-12-26T03:10:00Z').getTime())
    const endedAgain = endBreak(ended, new Date('2026-12-26T03:20:00Z').getTime())
    expect(endedAgain).toEqual(ended)
  })
})
