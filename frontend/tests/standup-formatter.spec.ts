import { describe, expect, it } from 'vitest'
import type { LocalStandupEntry } from '@/db/keiro-db'
import { formatStandupForChat } from '@/lib/standup-formatter'

const sampleEntry: LocalStandupEntry = {
  id: 'std-1',
  entry_date: '2026-12-26',
  yesterday: '- Finished Sanctum auth fix\n- Reviewed PR #42',
  today: 'Build offline break tracker',
  blockers: '',
  client_updated_at: '2026-12-26T09:00:00Z',
  deleted_at: null,
}

describe('standup chat formatter strategies', () => {
  it('formats standups for Slack mrkdwn with bullet dots and *bold* headings', () => {
    const out = formatStandupForChat(sampleEntry, 'slack')
    expect(out).toContain('*Daily Standup —')
    expect(out).toContain('*Yesterday*\n• Finished Sanctum auth fix\n• Reviewed PR #42')
    expect(out).toContain('*Today*\n• Build offline break tracker')
    expect(out).toContain('*Blockers*\n• None')
  })

  it('formats standups for Discord and Microsoft Teams Markdown', () => {
    const discord = formatStandupForChat(sampleEntry, 'discord')
    expect(discord).toContain('**Daily Standup —')
    expect(discord).toContain('**Yesterday**\n- Finished Sanctum auth fix')

    const teams = formatStandupForChat(sampleEntry, 'teams')
    expect(teams).toContain('### Daily Standup —')
    expect(teams).toContain('**Blockers**\n- None')
  })

  it('formats clean Plain Text without Markdown bold markers', () => {
    const plain = formatStandupForChat(sampleEntry, 'plain')
    expect(plain).not.toContain('*')
    expect(plain).toContain('Yesterday:\n- Finished Sanctum auth fix')
    expect(plain).toContain('Blockers:\n- None')
  })
})
