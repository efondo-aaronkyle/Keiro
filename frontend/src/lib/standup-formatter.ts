import { ref } from 'vue'
import type { LocalStandupEntry } from '@/db/keiro-db'

export type StandupShareFormat = 'slack' | 'discord' | 'teams' | 'plain'

export interface StandupFormatOption {
  id: StandupShareFormat
  label: string
  shortLabel: string
  description: string
}

export const STANDUP_SHARE_FORMATS: ReadonlyArray<StandupFormatOption> = [
  {
    id: 'slack',
    label: 'Slack',
    shortLabel: 'Slack',
    description: 'Ready to paste into Slack with clean headings and bullets.',
  },
  {
    id: 'discord',
    label: 'Discord',
    shortLabel: 'Discord',
    description: 'Ready to paste into Discord with bold headings and lists.',
  },
  {
    id: 'teams',
    label: 'Microsoft Teams',
    shortLabel: 'Teams',
    description: 'Ready to paste into Microsoft Teams chats or channels.',
  },
  {
    id: 'plain',
    label: 'Plain Text',
    shortLabel: 'Plain',
    description: 'Simple plain text with no special symbols — works anywhere.',
  },
]

const FORMAT_STORAGE_KEY = 'keiro.standup.shareFormat'

export function loadPreferredStandupFormat(): StandupShareFormat {
  if (typeof window === 'undefined') return 'slack'
  try {
    const stored = window.localStorage.getItem(FORMAT_STORAGE_KEY)
    if (stored === 'slack' || stored === 'discord' || stored === 'teams' || stored === 'plain') {
      return stored
    }
  } catch {
    // Ignore restricted storage environments.
  }
  return 'slack'
}

export function savePreferredStandupFormat(format: StandupShareFormat): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(FORMAT_STORAGE_KEY, format)
  } catch {
    // Ignore storage errors.
  }
}

/**
 * Shared reactive chat format preference so Standups cards and Ctrl+K stay in sync instantaneously.
 */
export const preferredStandupFormat = ref<StandupShareFormat>(loadPreferredStandupFormat())

export function setPreferredStandupFormat(format: StandupShareFormat): void {
  preferredStandupFormat.value = format
  savePreferredStandupFormat(format)
}

export function getStandupFormatLabel(format: StandupShareFormat): string {
  return STANDUP_SHARE_FORMATS.find((item) => item.id === format)?.label ?? 'Chat'
}

export function formatStandupShortDate(isoDate: string, includeYear = true): string {
  const parsed = new Date(`${isoDate}T12:00:00`)
  if (Number.isNaN(parsed.getTime())) return isoDate
  return parsed.toLocaleDateString(
    'en-US',
    includeYear
      ? { month: 'short', day: 'numeric', year: 'numeric' }
      : { month: 'short', day: 'numeric' },
  )
}

function formatReadableDate(isoDate: string): string {
  const parsed = new Date(`${isoDate}T12:00:00`)
  if (Number.isNaN(parsed.getTime())) return isoDate
  return parsed.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

function normalizeSectionLines(text: string, fallback: string, bulletPrefix: string): string {
  const rawLines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0)

  if (rawLines.length === 0) {
    return `${bulletPrefix}${fallback}`
  }

  return rawLines
    .map((line) => {
      const stripped = line.replace(/^([-*•]|\d+\.)\s+/, '').trim()
      return `${bulletPrefix}${stripped || line}`
    })
    .join('\n')
}

type StandupFormatterStrategy = (entry: LocalStandupEntry, dateLabel: string) => string

const FORMATTER_STRATEGIES: Record<StandupShareFormat, StandupFormatterStrategy> = {
  slack(entry, dateLabel) {
    return [
      `*Daily Standup — ${dateLabel}*`,
      '',
      '*Yesterday*',
      normalizeSectionLines(entry.yesterday, 'None', '• '),
      '',
      '*Today*',
      normalizeSectionLines(entry.today, 'None', '• '),
      '',
      '*Blockers*',
      normalizeSectionLines(entry.blockers, 'None', '• '),
    ].join('\n')
  },

  discord(entry, dateLabel) {
    return [
      `**Daily Standup — ${dateLabel}**`,
      '',
      '**Yesterday**',
      normalizeSectionLines(entry.yesterday, 'None', '- '),
      '',
      '**Today**',
      normalizeSectionLines(entry.today, 'None', '- '),
      '',
      '**Blockers**',
      normalizeSectionLines(entry.blockers, 'None', '- '),
    ].join('\n')
  },

  teams(entry, dateLabel) {
    return [
      `### Daily Standup — ${dateLabel}`,
      '',
      '**Yesterday**',
      normalizeSectionLines(entry.yesterday, 'None', '- '),
      '',
      '**Today**',
      normalizeSectionLines(entry.today, 'None', '- '),
      '',
      '**Blockers**',
      normalizeSectionLines(entry.blockers, 'None', '- '),
    ].join('\n')
  },

  plain(entry, dateLabel) {
    return [
      `Daily Standup — ${dateLabel}`,
      '',
      'Yesterday:',
      normalizeSectionLines(entry.yesterday, 'None', '- '),
      '',
      'Today:',
      normalizeSectionLines(entry.today, 'None', '- '),
      '',
      'Blockers:',
      normalizeSectionLines(entry.blockers, 'None', '- '),
    ].join('\n')
  },
}

/**
 * Formats a standup entry for Slack, Discord, Microsoft Teams, or Plain Text.
 */
export function formatStandupForChat(
  entry: LocalStandupEntry,
  format: StandupShareFormat,
): string {
  const dateLabel = formatReadableDate(entry.entry_date)
  return FORMATTER_STRATEGIES[format](entry, dateLabel)
}
