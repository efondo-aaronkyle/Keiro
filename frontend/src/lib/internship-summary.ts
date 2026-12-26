import type {
  LocalDevNote,
  LocalStandupEntry,
  LocalTask,
  LocalTimeLog,
} from '@/db/keiro-db'
import { calculateOjtCompletionPercent, formatDurationMinutes } from '@/lib/duration'

export interface InternshipProfileMeta {
  companyName: string
  supervisorName: string
  roleTitle: string
  requiredMinutes: number
  startDate: string | null
}

export interface CompiledInternshipSummary {
  totalMinutes: number
  requiredMinutes: number
  completionPercent: number
  daysWorked: number
  shiftsCount: number
  completedTasksCount: number
  standupsCount: number
  notesCount: number
  startDate: string
  endDate: string
  overview: string
  resumeBullets: string[]
  skills: string[]
  notableLearnings: string
}

export interface CompileInternshipSummaryInput {
  logs: LocalTimeLog[]
  standups: LocalStandupEntry[]
  tasks: LocalTask[]
  notes: LocalDevNote[]
  profile: InternshipProfileMeta
  todayDate: string
}

const KNOWN_TECH_KEYWORDS: ReadonlyArray<{ label: string; pattern: RegExp }> = [
  { label: 'Laravel', pattern: /\blaravel\b/i },
  { label: 'PHP', pattern: /\bphp\b/i },
  { label: 'Vue 3', pattern: /\bvue(?:\s*3)?\b/i },
  { label: 'TypeScript', pattern: /\btypescript\b|\btsx?\b/i },
  { label: 'JavaScript', pattern: /\bjavascript\b/i },
  { label: 'React', pattern: /\breact\b/i },
  { label: 'Next.js', pattern: /\bnext\.?js\b/i },
  { label: 'Nuxt', pattern: /\bnuxt\b/i },
  { label: 'Tailwind CSS', pattern: /\btailwind\b/i },
  { label: 'PostgreSQL', pattern: /\bpostgres(?:ql)?\b/i },
  { label: 'MySQL', pattern: /\bmysql\b/i },
  { label: 'SQL', pattern: /\bsql\b/i },
  { label: 'Docker', pattern: /\bdocker\b/i },
  { label: 'REST API', pattern: /\brest\s*api\b|\bapi\b/i },
  { label: 'Playwright', pattern: /\bplaywright\b|\be2e\b/i },
  { label: 'PHPUnit', pattern: /\bphpunit\b/i },
  { label: 'Vitest', pattern: /\bvitest\b/i },
  { label: 'IndexedDB', pattern: /\bindexeddb\b|\bdexie\b/i },
  { label: 'PWA', pattern: /\bpwa\b|\boffline-first\b/i },
  { label: 'Git', pattern: /\bgit\b|\bpull request\b|\bpr\b/i },
  { label: 'Node.js', pattern: /\bnode\.?js\b/i },
  { label: 'Python', pattern: /\bpython\b/i },
]

function normalizeLine(raw: string): string {
  return raw
    .replace(/^[\s\-*•]+/, '')
    .replace(/\s+/g, ' ')
    .trim()
}

function pushUnique(target: string[], candidate: string, maxItems: number): void {
  if (target.length >= maxItems) return
  const clean = normalizeLine(candidate)
  if (clean.length < 4) return
  const lower = clean.toLowerCase()
  if (target.some((existing) => existing.toLowerCase() === lower)) return
  target.push(clean)
}

function formatReadableDate(iso: string): string {
  const parsed = new Date(`${iso}T12:00:00Z`)
  if (Number.isNaN(parsed.getTime())) return iso
  return parsed.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  })
}

/**
 * Pure client-side compiler that turns synced local internship records
 * (shifts, completed tasks, standups, and notes) into an editable
 * Final Internship Summary + copy-ready Resume Bullets (100% offline-capable).
 */
export function compileInternshipSummary(
  input: CompileInternshipSummaryInput,
): CompiledInternshipSummary {
  const activeLogs = input.logs
    .filter((l) => l.deleted_at === null)
    .sort((a, b) => a.work_date.localeCompare(b.work_date))

  const activeStandups = input.standups
    .filter((s) => s.deleted_at === null)
    .sort((a, b) => b.entry_date.localeCompare(a.entry_date))

  const activeNotes = input.notes
    .filter((n) => n.deleted_at === null)
    .sort((a, b) => b.client_updated_at.localeCompare(a.client_updated_at))

  const completedTasks = input.tasks
    .filter((t) => t.deleted_at === null && t.status === 'done')
    .sort((a, b) =>
      (b.completed_at ?? b.client_updated_at).localeCompare(
        a.completed_at ?? a.client_updated_at,
      ),
    )

  const uniqueDates = new Set<string>()
  let totalMinutes = 0
  for (const log of activeLogs) {
    totalMinutes += Math.max(0, log.duration_minutes)
    uniqueDates.add(log.work_date)
  }

  const requiredMinutes = Math.max(60, input.profile.requiredMinutes || 30000)
  const completionPercent = calculateOjtCompletionPercent(totalMinutes, requiredMinutes)

  const earliestLogDate = activeLogs[0]?.work_date ?? null
  const latestLogDate = activeLogs[activeLogs.length - 1]?.work_date ?? null
  const startDate = input.profile.startDate || earliestLogDate || input.todayDate
  const rawEndDate = latestLogDate || input.todayDate
  const endDate = rawEndDate < startDate ? startDate : rawEndDate

  // 1. Auto-compile resume & accomplishment bullets (Done tasks -> Shift notes -> Standups)
  const resumeBullets: string[] = []
  for (const task of completedTasks) {
    pushUnique(resumeBullets, task.title, 8)
  }
  for (const log of [...activeLogs].reverse()) {
    if (log.summary_note.trim()) {
      pushUnique(resumeBullets, log.summary_note, 8)
    }
  }
  for (const standup of activeStandups) {
    const lines = standup.today.split(/\r?\n/)
    for (const line of lines) {
      pushUnique(resumeBullets, line, 8)
    }
  }

  // 2. Auto-detect practiced technical skills & topics from notes, tasks, and shift notes
  const corpus = [
    ...activeNotes.map((n) => `${n.title}\n${n.content_markdown}`),
    ...completedTasks.map((t) => `${t.title}\n${t.description}`),
    ...activeLogs.map((l) => l.summary_note),
  ].join('\n')

  const skills: string[] = []
  for (const kw of KNOWN_TECH_KEYWORDS) {
    if (kw.pattern.test(corpus)) {
      skills.push(kw.label)
    }
    if (skills.length >= 12) break
  }

  if (activeNotes.some((n) => n.category === 'bug') && !skills.includes('Debugging')) {
    skills.push('Debugging')
  }
  if (
    activeNotes.some((n) => n.category === 'architecture') &&
    !skills.includes('System Design')
  ) {
    skills.push('System Design')
  }

  // 3. Auto-draft plain-English Internship Overview
  const roleLabel = input.profile.roleTitle.trim() || 'Software Developer Intern'
  const companySuffix = input.profile.companyName.trim()
    ? ` at ${input.profile.companyName.trim()}`
    : ''

  const metricParts: string[] = []
  if (totalMinutes > 0) {
    metricParts.push(
      `logged ${formatDurationMinutes(totalMinutes)} across ${uniqueDates.size} ${uniqueDates.size === 1 ? 'workday' : 'workdays'}`,
    )
  }
  if (completedTasks.length > 0) {
    metricParts.push(
      `completed ${completedTasks.length} assigned ${completedTasks.length === 1 ? 'task' : 'tasks'}`,
    )
  }
  if (activeNotes.length > 0) {
    metricParts.push(
      `documented ${activeNotes.length} technical ${activeNotes.length === 1 ? 'note' : 'notes'}`,
    )
  }

  const overview =
    metricParts.length > 0
      ? `Served as a ${roleLabel}${companySuffix}, where I ${metricParts.join(', ')} while participating in daily engineering standups and code reviews.`
      : `Serving as a ${roleLabel}${companySuffix}. As shifts, tasks, standups, and notes are recorded, this summary will automatically compile your progress.`

  // 4. Auto-draft Key Learnings from TIL / Bug / Architecture notes
  const learningNotes = activeNotes.slice(0, 5).map((n) => `• ${n.title.trim()}`)
  const notableLearnings =
    learningNotes.length > 0
      ? `Documented hands-on takeaways during the internship:\n${learningNotes.join('\n')}`
      : 'Strengthened practical experience in software development workflows, debugging, version control, and team communication.'

  return {
    totalMinutes,
    requiredMinutes,
    completionPercent,
    daysWorked: uniqueDates.size,
    shiftsCount: activeLogs.length,
    completedTasksCount: completedTasks.length,
    standupsCount: activeStandups.length,
    notesCount: activeNotes.length,
    startDate,
    endDate,
    overview,
    resumeBullets,
    skills,
    notableLearnings,
  }
}

/**
 * Formats clean, copy-ready Resume / LinkedIn experience bullets.
 */
export function formatResumeBulletsForClipboard(params: {
  roleTitle: string
  companyName: string
  startDate: string
  endDate: string
  bullets: string[]
  skills: string[]
}): string {
  const role = params.roleTitle.trim() || 'Software Developer Intern'
  const header = params.companyName.trim()
    ? `${role} — ${params.companyName.trim()}`
    : role
  const range =
    params.startDate === params.endDate
      ? formatReadableDate(params.startDate)
      : `${formatReadableDate(params.startDate)} – ${formatReadableDate(params.endDate)}`

  const lines: string[] = [header, range, '']
  const cleanBullets = params.bullets.map(normalizeLine).filter(Boolean)

  if (cleanBullets.length > 0) {
    for (const bullet of cleanBullets) {
      lines.push(`• ${bullet}`)
    }
  } else {
    lines.push('• Contributed to software engineering tasks and daily team deliverables.')
  }

  const cleanSkills = params.skills.map((s) => s.trim()).filter(Boolean)
  if (cleanSkills.length > 0) {
    lines.push('', `Skills: ${cleanSkills.join(', ')}`)
  }

  return lines.join('\n')
}
