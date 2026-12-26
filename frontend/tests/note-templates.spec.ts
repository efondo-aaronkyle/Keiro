import { describe, expect, it } from 'vitest'
import {
  applyNoteTemplateContent,
  findNoteTemplateById,
  NOTE_STARTER_TEMPLATES,
  stripMarkdownForPreview,
} from '@/lib/note-templates'

describe('note starter templates registry', () => {
  it('provides all core developer internship templates with valid categories and markdown', () => {
    const ids = NOTE_STARTER_TEMPLATES.map((t) => t.id)
    expect(ids).toEqual([
      'bug-fix',
      'mentor-meeting',
      'pr-checklist',
      'how-to-guide',
      'code-snippet',
    ])

    for (const tpl of NOTE_STARTER_TEMPLATES) {
      expect(tpl.label.length).toBeGreaterThan(0)
      expect(tpl.description.length).toBeGreaterThan(0)
      expect(tpl.content).toContain('## ')
    }
  })

  it('finds templates by id and applies content without overwriting existing text', () => {
    const bugTpl = findNoteTemplateById('bug-fix')
    expect(bugTpl).not.toBeNull()
    expect(bugTpl?.category).toBe('bug')

    if (!bugTpl) return

    expect(applyNoteTemplateContent('', bugTpl)).toBe(bugTpl.content)
    expect(applyNoteTemplateContent('Initial notes', bugTpl)).toBe(
      `Initial notes\n\n${bugTpl.content}`,
    )
    expect(findNoteTemplateById('nonexistent')).toBeNull()
  })

  it('strips raw markdown symbols into a clean single-line sidebar preview', () => {
    const raw = [
      '## Topics Discussed',
      '- **Reviewed** `SyncEngineService`',
      '```ts',
      '// Helper code',
      '```',
      '## Action Items',
      '- [ ] Add unit tests',
    ].join('\n')

    expect(stripMarkdownForPreview(raw)).toBe(
      'Topics Discussed · Reviewed SyncEngineService · Helper code · Action Items · Add unit tests',
    )
    expect(stripMarkdownForPreview('   ')).toBe('No content yet.')
  })
})
