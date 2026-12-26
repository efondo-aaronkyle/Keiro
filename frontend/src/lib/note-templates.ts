import type { LocalDevNote } from '@/db/keiro-db'

export type NoteTemplateIcon = 'bug' | 'users' | 'git-pull-request' | 'book-open' | 'code'

export interface NoteStarterTemplate {
  id: 'bug-fix' | 'mentor-meeting' | 'pr-checklist' | 'how-to-guide' | 'code-snippet'
  label: string
  shortLabel: string
  description: string
  category: LocalDevNote['category']
  icon: NoteTemplateIcon
  suggestedTitle: string
  content: string
}

/**
 * Declarative registry of plain-English Markdown starter templates for developer interns.
 * Shared across the Notes empty-editor strip, Templates popover, and Ctrl+K quick actions.
 */
export const NOTE_STARTER_TEMPLATES: ReadonlyArray<NoteStarterTemplate> = [
  {
    id: 'bug-fix',
    label: 'Bug Fix Log',
    shortLabel: 'Bug Fix',
    description: 'What broke, root cause, and how you fixed it',
    category: 'bug',
    icon: 'bug',
    suggestedTitle: '',
    content: [
      '## What Happened',
      '- ',
      '',
      '## Root Cause',
      '- ',
      '',
      '## How I Fixed It',
      '```ts',
      '// Paste the fix or command here',
      '```',
      '',
      '## How I Verified It',
      '- Tested locally',
    ].join('\n'),
  },
  {
    id: 'mentor-meeting',
    label: 'Mentor Meeting Notes',
    shortLabel: 'Meeting Notes',
    description: 'Feedback, decisions, and follow-up action items',
    category: 'til',
    icon: 'users',
    suggestedTitle: '',
    content: [
      '## Topics Discussed',
      '- ',
      '',
      '## Mentor Feedback & Decisions',
      '- ',
      '',
      '## Action Items',
      '- ',
    ].join('\n'),
  },
  {
    id: 'pr-checklist',
    label: 'PR Checklist',
    shortLabel: 'PR Checklist',
    description: 'Pre-merge checks, test steps, and edge cases',
    category: 'architecture',
    icon: 'git-pull-request',
    suggestedTitle: '',
    content: [
      '## Summary of Changes',
      '- ',
      '',
      '## Pre-Merge Checks',
      '- Type-check and linter pass with zero errors',
      '- Unit and E2E tests updated and passing',
      '- Checked desktop and mobile layout',
      '',
      '## Notes for Reviewer',
      '- ',
    ].join('\n'),
  },
  {
    id: 'how-to-guide',
    label: 'How-To Guide',
    shortLabel: 'How-To Guide',
    description: 'Step-by-step setup, command, or workflow reference',
    category: 'til',
    icon: 'book-open',
    suggestedTitle: '',
    content: [
      '## Overview',
      '- ',
      '',
      '## Steps',
      '1. ',
      '2. ',
      '',
      '## Commands / Code',
      '```bash',
      '# Paste command here',
      '```',
      '',
      '## Things to Watch Out For',
      '- ',
    ].join('\n'),
  },
  {
    id: 'code-snippet',
    label: 'Code Snippet',
    shortLabel: 'Snippet',
    description: 'Reusable code block or CLI command with usage notes',
    category: 'snippet',
    icon: 'code',
    suggestedTitle: '',
    content: [
      '## When to Use',
      '- ',
      '',
      '```ts',
      '// Paste reusable snippet here',
      '```',
    ].join('\n'),
  },
]

export function findNoteTemplateById(id: string): NoteStarterTemplate | null {
  return NOTE_STARTER_TEMPLATES.find((tpl) => tpl.id === id) ?? null
}

/**
 * Applies a starter template cleanly into existing Markdown without clobbering prior text.
 */
export function applyNoteTemplateContent(
  existingMarkdown: string,
  template: NoteStarterTemplate,
): string {
  const trimmed = existingMarkdown.trim()
  if (!trimmed) {
    return template.content
  }
  return `${trimmed}\n\n${template.content}`
}

/**
 * Converts Markdown note content into a clean, readable plain-text snippet
 * for sidebar note previews (strips headings, fences, bold markers, and list prefixes).
 */
export function stripMarkdownForPreview(markdown: string): string {
  if (!markdown.trim()) return 'No content yet.'

  const cleanedLines = markdown
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !line.startsWith('```'))
    .map((line) =>
      line
        .replace(/^#{1,6}\s+/, '')
        .replace(/^[-*+]\s+\[[ xX]\]\s*/, '')
        .replace(/^[-*+]\s+/, '')
        .replace(/^\d+\.\s+/, '')
        .replace(/\*\*(.*?)\*\*/g, '$1')
        .replace(/__(.*?)__/g, '$1')
        .replace(/`([^`]+)`/g, '$1')
        .replace(/^\/\/\s*/, '')
        .trim(),
    )
    .filter((line) => line.length > 0)

  if (cleanedLines.length === 0) {
    return 'Code snippet'
  }

  return cleanedLines.join(' · ')
}
