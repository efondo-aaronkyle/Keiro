/**
 * Formats non-negative integer minutes into crisp display strings (e.g., "08h 15m").
 * All durations in Keiro are stored strictly as integer minutes to prevent float drift.
 */
export function formatDurationMinutes(totalMinutes: number): string {
  const safeMinutes = Math.max(0, Math.floor(totalMinutes))
  const hours = Math.floor(safeMinutes / 60)
  const minutes = safeMinutes % 60

  return `${String(hours).padStart(2, '0')}h ${String(minutes).padStart(2, '0')}m`
}

/**
 * Calculates OJT completion percentage clamped cleanly between 0 and 100.
 */
export function calculateOjtCompletionPercent(
  completedMinutes: number,
  requiredMinutes: number,
): number {
  if (requiredMinutes <= 0) {
    return 0
  }

  const ratio = (Math.max(0, completedMinutes) / requiredMinutes) * 100
  return Math.min(100, Math.round(ratio * 10) / 10)
}
