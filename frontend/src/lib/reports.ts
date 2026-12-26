import type { LocalStandupEntry } from '@/db/keiro-db'
import { getStoredToken } from '@/lib/api-client'

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL?.replace(/\/$/, '') || 'http://localhost:8001/api/v1'

async function downloadAuthenticatedFile(path: string, fallbackName: string): Promise<boolean> {
  const token = getStoredToken()
  if (!token || !navigator.onLine) {
    return false
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  })

  if (!response.ok) {
    return false
  }

  const blob = await response.blob()
  const disposition = response.headers.get('Content-Disposition') ?? ''
  const match = disposition.match(/filename="?([^"]+)"?/)
  const filename = match?.[1] ?? fallbackName

  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)

  return true
}

export function downloadDtrPdf(fromDate: string, toDate: string): Promise<boolean> {
  const params = new URLSearchParams({ from: fromDate, to: toDate })
  return downloadAuthenticatedFile(`/reports/dtr.pdf?${params.toString()}`, `keiro-dtr-${fromDate}.pdf`)
}

export function downloadStandupMarkdown(fromDate: string, toDate: string): Promise<boolean> {
  const params = new URLSearchParams({ from: fromDate, to: toDate })
  return downloadAuthenticatedFile(
    `/reports/standup.md?${params.toString()}`,
    `keiro-standup-${fromDate}.md`,
  )
}

export interface WeeklyReportPdfPayload {
  from: string
  to: string
  week_label: string
  executive_summary: string
  key_accomplishments: string[]
  challenges: string
  next_week_plan: string
}

export async function downloadWeeklyReportPdf(payload: WeeklyReportPdfPayload): Promise<boolean> {
  const token = getStoredToken()
  if (!token || !navigator.onLine) {
    return false
  }

  const response = await fetch(`${API_BASE_URL}/reports/weekly.pdf`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      Accept: 'application/pdf',
    },
    body: JSON.stringify(payload),
  })

  if (!response.ok) {
    return false
  }

  const blob = await response.blob()
  const disposition = response.headers.get('Content-Disposition') ?? ''
  const match = disposition.match(/filename="?([^"]+)"?/)
  const filename = match?.[1] ?? `keiro-weekly-report-${payload.from}-to-${payload.to}.pdf`

  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)

  return true
}

export interface FinalSummaryPdfPayload {
  start_date: string
  end_date: string
  overview: string
  resume_bullets: string[]
  skills: string[]
  notable_learnings: string
}

export async function downloadFinalSummaryPdf(payload: FinalSummaryPdfPayload): Promise<boolean> {
  const token = getStoredToken()
  if (!token || !navigator.onLine) {
    return false
  }

  const response = await fetch(`${API_BASE_URL}/reports/summary.pdf`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      Accept: 'application/pdf',
    },
    body: JSON.stringify(payload),
  })

  if (!response.ok) {
    return false
  }

  const blob = await response.blob()
  const disposition = response.headers.get('Content-Disposition') ?? ''
  const match = disposition.match(/filename="?([^"]+)"?/)
  const filename = match?.[1] ?? `keiro-internship-summary-${payload.end_date}.pdf`

  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)

  return true
}

export function formatStandupForClipboard(entry: LocalStandupEntry): string {
  const parsed = new Date(`${entry.entry_date}T12:00:00`)
  const dateLabel = Number.isNaN(parsed.getTime())
    ? entry.entry_date
    : parsed.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })

  return [
    `Daily Standup — ${dateLabel}`,
    `Yesterday: ${entry.yesterday.trim() || 'None'}`,
    `Today: ${entry.today.trim() || 'None'}`,
    `Blockers: ${entry.blockers.trim() || 'None'}`,
  ].join('\n')
}
