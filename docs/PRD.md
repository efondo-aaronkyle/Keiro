# Product Requirements Document (PRD) — Keiro

## 1. Product Vision
**Keiro** (*Japanese: path / route*) is a **100% free, offline-first Progressive Web App (PWA)** built for a 4th-year college student undergoing a developer internship. It unifies daily OJT hour compliance, standup preparation, and technical bug/learning notes into one fast, monochrome developer workspace that works seamlessly across **iPhone, iPad, laptop, and desktop** — both **offline and online**.

### Target Persona
- **Primary User:** 4th-year CS/IT student completing a developer internship (OJT) who commutes on mobile, reviews notes on iPad, codes on laptop/desktop, and must submit accurate DTRs and weekly accomplishment reports to their school and company supervisor.

---

## 2. Core Functional Requirements (MVP v1)

### Module 1: Authentication & Internship Profile
| ID | User Story | Acceptance Criteria |
| :--- | :--- | :--- |
| **AUTH-01** | As a user, I can register and log in securely with email and password. | Uses Laravel Sanctum auth, strong password hashing (`bcrypt`/`argon2id`), Zod + `FormRequest` validation, and rate limiting. |
| **AUTH-02** | As a user, I can configure my internship target (required hours, company name, supervisor, default break minutes, IANA timezone, and Holidays / Excused Days). | Stored in `internship_profiles` (including `excluded_dates` JSONB for holidays, school days, and excused leaves); required hours stored as integer `required_minutes` (e.g., `500h = 30000` mins); timezone defaults to `Asia/Manila`. |
| **AUTH-03** | As a user, I can log out safely from any device. | Revokes the active Sanctum token on the server and wipes sensitive local IndexedDB tables cleanly on logout (with warning if unsynced mutations exist). |

### Module 2: OJT Time & DTR Tracker
| ID | User Story | Acceptance Criteria |
| :--- | :--- | :--- |
| **DTR-01** | As an intern, I can clock in, take/resume live breaks, and clock out in one tap, even offline. | Creates a `time_logs` record immediately in IndexedDB with a client-generated UUID, starts a live `tabular-nums` net work timer with **Take Break / Resume Work** tracking (supporting multiple breaks per shift across reloads), auto-fills exact `break_minutes` on clock-out, and queues a sync mutation. |
| **DTR-02** | As an intern, I can log manual/retroactive shifts and adjust break deductions or notes. | Validates `clock_out > clock_in` via `ShiftWindow` Value Object; calculates net `duration_minutes` safely as integers (zero floating-point drift). |
| **DTR-03** | As an intern, I can track progress toward my required OJT hours with a realistic finish-date forecast. | Computes completed minutes, remaining minutes, completion percentage, and projected completion date via `InternshipGoal`, skipping weekends and any marked **Holidays, School Days, or Excused Leaves**. |
| **DTR-04** | As an intern, I can export an official printable **PDF Daily Time Record**. | Generated free via `barryvdh/laravel-dompdf` filtered by date range in the user's configured timezone, including intern/company/supervisor signature lines. |
| **RPT-01** | As an intern, I can auto-compile and export a printable **Weekly Accomplishment Report PDF** for any week. | Aggregates the selected week's shifts, daily standups, and notes into an editable summary, key accomplishments checklist, challenges/learnings, and next-week plan, rendered via `WeeklyReportPdfExporter` (`ReportExporterInterface`) to A4 PDF with intern & supervisor signature blocks (plus offline plain-text copy). |
| **RPT-02** | As an intern, I can auto-compile an **Internship Summary & Resume Builder** with 1-click **Copy Resume Bullets** and a printable **Final Internship Report PDF**. | Aggregates cumulative hours, completed tasks, standups, and dev notes offline into an editable overview, resume highlight bullets, practiced skill tags, and learnings, exported via `FinalSummaryPdfExporter` (`ReportExporterInterface`) to A4 PDF with intern & supervisor signature lines. |

### Module 3: Daily Standup & Task Log
| ID | User Story | Acceptance Criteria |
| :--- | :--- | :--- |
| **STD-01** | As an intern, I can write structured daily standup entries (*Yesterday / Today / Blockers*) offline or online. | One entry per workday (`entry_date` in user timezone), saved locally first, editable across devices, with clean status indicators (`Synced` / `Pending Sync`). |
| **STD-02** | As an intern, I can copy/export my standup formatted cleanly for Slack, Discord, Microsoft Teams, or Plain Text in 1 click. | Uses a Strategy-pattern chat formatter (`standup-formatter.ts`) inside a **Copy for Chat** popover with live preview (plus **"Copy Today's Standup"** in `Ctrl+K`) alongside server-side `MarkdownStandupExporter` downloads. |
| **STD-03** | As an intern, I can attach lightweight tags (e.g., `laravel`, `bugfix`, `capstone`) to standups. | Shared polymorphic `tags`/`taggables` system across modules. |

### Module 4: Dev TIL & Bug Journal (Knowledge Base)
| ID | User Story | Acceptance Criteria |
| :--- | :--- | :--- |
| **JRN-01** | As a developer intern, I can create, edit, archive, and search bug postmortems and TIL notes offline. | Supports Markdown content with 1-click starter templates (*Bug Fix Log*, *Mentor Meeting Notes*, *PR Checklist*, *How-To Guide*, *Code Snippet*), category enum (`bug`, `til`, `snippet`, `architecture`), and instant offline search over title, body, and tags. |
| **JRN-02** | As a developer, I can view syntax-highlighted code snippets safely. | Code blocks rendered via **Shiki**; Markdown HTML strictly sanitized via **DOMPurify** before rendering (zero XSS). |
| **JRN-03** | As a user on laptop/desktop, I can jump to any note, task, page, or quick action via keyboard. | `Cmd/Ctrl + K` grouped command palette searches IndexedDB notes and tasks instantaneously and executes quick actions (*Clock In / Out*, *Take Break / Resume Work*, *New Task*, *New Standup*, *Copy Today's Standup*, *New Note*, *Toggle Theme*, *Download Backup*, *Sync Now*). |

### Module 5: Offline-First Sync Engine
| ID | User Story | Acceptance Criteria |
| :--- | :--- | :--- |
| **SYN-01** | As a mobile/iPad/desktop user, I can use Keiro with zero internet connection (e.g., on transit or Airplane Mode). | App shell precached via `vite-plugin-pwa` (Workbox); all reads come from IndexedDB (`Dexie.js`); all writes append to `sync_queue`, with a live header **Sync Status & Offline Queue Inspector** popover displaying connection state, last synced time, queued items by module, and offline device storage status. |
| **SYN-02** | As a user, my offline changes sync automatically without creating duplicates when I reconnect. | `POST /api/v1/sync` processes batches atomically in PostgreSQL, deduplicates via `sync_mutation_logs(user_id, mutation_id)`, resolves concurrent edits via `SyncConflictResolverInterface`, and pulls server deltas via `GET /api/v1/sync?since=...`. |
| **SYN-03** | As an iPhone/iPad user, my installed Home Screen PWA reliably preserves data and syncs when reopened. | Calls `navigator.storage?.persist?.()`, flushes outbox on `online` and `visibilitychange` (foreground resume), and respects iOS safe-area insets. |
| **SYN-04** | As an intern, I can export a full portable `.json` backup offline and restore from any backup inside **Settings** without creating duplicates. | Validates uploaded backups via Zod (`keiroBackupSchema` v1), previews exact new/updated/already-saved counts per module, merges safely by UUID (`client_updated_at` LWW), and queues restored items onto `sync_queue` so they sync back to PostgreSQL automatically. |

### Module 6: Dashboard & Progress Analytics
| ID | User Story | Acceptance Criteria |
| :--- | :--- | :--- |
| **ANA-01** | As an intern, I can view my OJT hours progress, weekly hours velocity chart, standup streak, and recent notes on one clean overview. | Powered by `shadcn-vue` Charts (Unovis), `tabular-nums`, and works from local IndexedDB data even offline. |
| **ANA-02** | As an intern, I can inspect a GitHub-style **Attendance & Activity Heatmap** across 3M, 6M, or 1Y on Overview, even offline, and mark Holidays / School Days / Excused Leaves. | Pure client-side date-bucket aggregator maps shifts, standups, completed tasks, and marked days off onto a monochrome grid with live hover readouts, tooltips, streak protection across excused days, and always-visible click-to-inspect day details with a quick **Mark Day Off** popover. |

### Module 7: Intern Task Board & Standup Auto-Fill
| ID | User Story | Acceptance Criteria |
| :--- | :--- | :--- |
| **TSK-01** | As an intern, I can create, edit, prioritize (`low`, `medium`, `high`), set due dates, and move tasks across **To Do**, **In Progress**, and **Done** offline or online. | Stored in PostgreSQL (`tasks`) and IndexedDB (`keiroDb.tasks`), synced as the 5th entity (`task`) via `TaskSyncHandler` registered in `SyncHandlerRegistry` with zero edits to `SyncEngineService`. |
| **TSK-02** | As an intern, I can click **Fill from Tasks** inside Daily Standups to auto-populate my check-in. | Reads local IndexedDB tasks offline to pre-fill *Yesterday* from completed (`Done`) tasks and *Today* from active (`In Progress` / `To Do`) tasks. |

---

## 3. Non-Functional Requirements
- **Cost:** **\$0** — 100% free open-source libraries, local Docker development, and permanent free-tier cloud deployment.
- **Cross-Device Responsive UX:** Tested at Mobile (`390×844`), iPad (`820×1180`), and Desktop (`1440×900`) viewports with >= `44px × 44px` touch targets on mobile/tablet.
- **Design System:** Strictly **Sora Variable** (headings), **Inter Variable** (body), **JetBrains Mono** (times/code), **Monochrome Dark-first** (`#0a0a0b` / `#111113` / `#f4f4f5`) with **Light** & **System** mode switcher.
- **Accessibility:** WCAG 2.1 AA contrast (>= 4.5:1 body text), full keyboard navigation via Reka UI primitives, `prefers-reduced-motion` compliance.
- **Security:** Zero IDOR (Laravel Policies on every endpoint and sync record), sanitized Markdown, explicit `$fillable` allow-lists, strict CORS and rate limiting.
- **Performance:** Instant `<100ms` local UI reads/writes from IndexedDB; zero layout shift (CLS).

---

## 4. Explicit Out of Scope (v1)
To keep v1 focused, polished, and shippable during internship prep, the following are intentionally deferred:
- Multi-user team workspaces, supervisor login portals, or real-time collaborative editing.
- Paid push notification services, SMS alerts, or AI/LLM API integrations.
- Binary file/image uploads (e.g., S3/R2 buckets) — v1 focuses on fast, lightweight text, Markdown, code snippets, and generated PDF reports.
- Native App Store / Play Store binaries (installable PWA covers iPhone, iPad, Android, Windows, and macOS for free; Capacitor wrapper remains an optional future step).
