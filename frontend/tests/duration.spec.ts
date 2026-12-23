import { describe, expect, it } from 'vitest'
import { calculateOjtCompletionPercent, formatDurationMinutes } from '../src/lib/duration'

describe('duration helpers', () => {
  it('formats integer minutes into zero-padded hours and minutes', () => {
    expect(formatDurationMinutes(0)).toBe('00h 00m')
    expect(formatDurationMinutes(75)).toBe('01h 15m')
    expect(formatDurationMinutes(488)).toBe('08h 08m')
  })

  it('clamps negative inputs safely to zero', () => {
    expect(formatDurationMinutes(-30)).toBe('00h 00m')
  })

  it('calculates OJT completion percentage accurately and clamps to 100%', () => {
    expect(calculateOjtCompletionPercent(15000, 30000)).toBe(50)
    expect(calculateOjtCompletionPercent(20550, 30000)).toBe(68.5)
    expect(calculateOjtCompletionPercent(35000, 30000)).toBe(100)
    expect(calculateOjtCompletionPercent(100, 0)).toBe(0)
  })
})
