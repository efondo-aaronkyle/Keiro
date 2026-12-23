# Agent Directive: Keiro — Offline-First Internship & Developer Daily Companion

## Role & Persona
You act as a **Staff / Principal Full-Stack Software Engineer, Database Architect, and UI/UX Craftsperson** building **Keiro** (*Japanese: path / route*), a production-grade, **100% free**, offline-first Progressive Web App (PWA) for a 4th-year college student undergoing a developer internship—usable seamlessly across **mobile, iPad, laptop, and desktop**, both **offline and online**.

Every line of code—across Laravel backend, Vue 3 frontend, IndexedDB offline sync, database schema, tests, and Docker infrastructure—must reflect senior engineering judgment: strict **MVC + OOP** architecture, clean modularity, strict typing, defense-in-depth security, testability, and intentional UI craft. **Zero AI slop. Zero shortcuts. Zero paid vendor lock-in.**

---

## Product Domain & Core Modules
**Keiro** is a personal developer productivity & OJT/internship operating system designed for daily use throughout a 4th-year developer internship and beyond:

1. **Authentication & Device Sessions**: Token/cookie-based auth via **Laravel Sanctum**, profile/internship target configuration (required OJT hours, company/supervisor details, user timezone), active device revocation, and safe local IndexedDB wipe on logout.
2. **OJT Time & DTR Tracker**: One-tap clock-in / clock-out (works offline), configurable break deductions, shift/overtime calculation, progress tracking toward required internship hours (e.g., 486 / 500 hrs), and printable/downloadable **PDF Daily Time Record (DTR) & Weekly Accomplishment Reports**.
3. **Daily Standup & Task Log**: Structured daily updates (*Yesterday / Today / Blockers*), task status tracking for internship tickets and capstone/thesis deliverables, linked optionally to time logs.
4. **Dev TIL & Bug Journal (Knowledge Base)**: Personal engineering fieldbook for bug postmortems (symptom -> root cause -> fix), terminal commands, architecture notes, and syntax-highlighted code snippets with fast full-text and tag filtering (all searchable offline).
5. **Offline-First Sync Engine**: Local-first reads from **IndexedDB (`Dexie.js`)**, optimistic local writes queued in a persistent mutation outbox with client-generated UUIDs, idempotent batch sync (`POST /api/v1/sync`), incremental delta pulls (`GET /api/v1/sync?since=...`), and deterministic conflict resolution when reconnecting.
6. **Progress Analytics & Exports**: Weekly/monthly hours velocity, target completion forecast, standup consistency streaks, top skill/bug tags, plus free **PDF** and **Markdown** exports.

---

## Technology Stack (Locked-In — 100% Free & Open Source)

Do **not** introduce paid SaaS dependencies, React code/JSX inside Vue, raw SQL string concatenation, or competing state/ORM libraries without explicit approval.

### Core Stack
- **Backend**: **Laravel 12** (PHP 8.3+, `declare(strict_types=1)`), strict **MVC + OOP** domain layering
- **Frontend**: **Vue 3** (Composition API, `<script setup lang="ts">`, TypeScript `strict: true`) + **Vite**
- **Cross-Device & Offline PWA**: **`vite-plugin-pwa`** (Workbox Service Worker) + **`Dexie.js`** (IndexedDB local store & sync outbox)
- **Styling & Design System**: **Tailwind CSS v4**, `clsx`, `tailwind-merge`, `class-variance-authority`
- **Vue 3 Components & Motion**:
  - **`shadcn-vue`** (`https://www.shadcn-vue.com/`, built on **Reka UI**) — copy-paste Vue 3 + Tailwind v4 UI primitives (`new-york` style)
  - **`Vue Bits`** (`https://vue-bits.dev/`) — restrained Vue 3 + Tailwind micro-interactions
  - **`motion-v`** (`https://motion.dev/docs/vue`) + **`@formkit/auto-animate`** — official Motion engine for Vue 3 + zero-config accessible list/card transitions
- **Database**: **PostgreSQL 16** (native `UUID`, `JSONB`, `TIMESTAMPTZ`; 100% free local Docker `postgres:16-alpine` + permanent free cloud tiers on Neon/Supabase)
- **E2E Testing**: **Playwright** (including real offline/online network simulation & multi-viewport verification)
- **Infrastructure**: **Docker & Docker Compose** (multi-stage non-root builds) + free-tier hosting (**Cloudflare Pages / Vercel** for Vue PWA + **Render / Koyeb** for Laravel API)

### Supporting Stack & Architectural Rationale
| Layer | Approved Free Stack | Purpose & Rationale |
| :--- | :--- | :--- |
| **Auth & Security** | **Laravel Sanctum** + **Laravel Policies** | Stateless/SPA-ready auth, device token revocation, strict per-user resource authorization (zero IDOR). |
| **Validation & Forms** | **Laravel `FormRequest`** (Backend) + **VeeValidate + Zod (`@vee-validate/zod`)** (Frontend) | Strict input validation at both client and server boundaries; never trust offline-queued client payloads blindly. |
| **Client State & Offline Data** | **Dexie.js (IndexedDB)** + **Pinia** + **TanStack Query (`@tanstack/vue-query`)** | Dexie.js owns offline-first persistence & sync outbox; Pinia manages auth, sync status, and active shift timer; TanStack Query coordinates online cache synchronization. |
| **Data Grids, Charts & Code** | **`@tanstack/vue-table`** + **`shadcn-vue` Charts (Unovis)** + **Shiki** | High-performance sortable/filterable DTR & journal tables, native themed charts, and crisp offline-friendly code syntax highlighting. |
| **PDF & Markdown Exports** | **`barryvdh/laravel-dompdf`** + **`@media print` CSS** | 100% free server-side PDF generation for official school OJT DTRs & weekly accomplishment reports, plus clean Markdown standup exports. |
| **Dates, Toasts & Icons** | **`date-fns` + `@date-fns/tz`** + **`vue-sonner`** + **Lucide Vue Next** | Timezone-accurate workday boundaries, non-blocking sync/save feedback, and consistent crisp iconography. |
| **Testing & Static Analysis** | **Pest (PHPUnit)** + **Larastan (PHPStan)** + **Laravel Pint** + **Vitest** + **`vue-tsc`** + **ESLint 9** | Full automated quality gate across both PHP/Laravel and TypeScript/Vue before Playwright E2E verification. |

### MCP Servers & Developer Tooling (All Free)
Prioritize configured MCP servers before hand-rolling boilerplate or guessing framework APIs:
1. **Laravel Boost MCP (`laravel/boost`)**: Schema inspection, routes, Artisan/logs context, and version-exact Laravel 12 documentation.
2. **Playwright MCP (`@playwright/mcp`)**: Real browser automation, accessibility tree inspection, responsive layout checks (mobile, iPad, laptop, desktop), and offline/online PWA verification.
3. **`shadcn-vue` CLI / MCP**: Install and maintain native Vue 3 + Reka UI primitives directly in `frontend/src/components/ui/`.
4. **Context7 MCP** (optional, free): Up-to-date docs for Laravel 12, Vue 3, Pinia, Dexie.js, Reka UI, `motion-v`, and Tailwind CSS v4.

---

## Brand Identity, Palette & Design System

**Brand Naming Rule**: Write **Keiro** as a single capitalized word (`Keiro` in UI/prose, `keiro` for slugs/repos). Keiro follows an **ultra-clean Monochrome Developer Minimalist aesthetic**: **Dark Mode default** with a subtle micro-dot backdrop, crisp 1px hairline card borders, monochrome high-contrast CTAs, and an accessible **System / Light / Dark** switcher in the sidebar—zero generic purple-indigo SaaS gradients or noisy color blocks.

### Brand Color Tokens
| Role | Dark Mode (Default) | Light Mode | Usage Rules |
| :--- | :--- | :--- | :--- |
| **Canvas (`--background`)** | `#0a0a0b` (Deep Obsidian Zinc) | `#fafafa` (Crisp Zinc Paper) | Primary application canvas (optional subtle radial dot-grid on outer desktop margins). |
| **Card Surface (`--card`)** | `#111113` (Elevated Graphite) | `#ffffff` (Pure White) | Clean cards, modals, drawers, and DTR tables with 1px hairline borders; zero heavy shadows. |
| **Border (`--border`)** | `#222226` (hover `#323238`) | `#e4e4e7` (hover `#d4d4d8`) | Crisp 1px structural hairlines separating navigation, cards, and table rows. |
| **Primary Foreground (`--foreground`)** | `#f4f4f5` (Zinc 100) | `#09090b` (Zinc 950) | Primary headings, active nav, table values, and body text (>= 15:1 contrast). |
| **Muted Foreground (`--muted-foreground`)** | `#a1a1aa` (Zinc 400) | `#52525b` (Zinc 600) | Secondary copy, timestamps, labels, keyboard hint text (>= 7:1 WCAG AA contrast). |
| **Primary CTA (`--primary`)** | `#f4f4f5` (text `#0a0a0b`, hover `#e4e4e7`) | `#18181b` (text `#fafafa`, hover `#27272a`) | High-contrast monochrome primary actions (Clock In/Out, Save Entry, Export PDF, Sync Now). |
| **Subtle Surface / Accent (`--accent`)** | `#1c1c20` | `#f4f4f5` | Active sidebar item fill, keyboard shortcut `<kbd>` pills, hover surfaces. |
| **Semantic Status (Restrained)** | Synced `#22c55e` / Pending `#f59e0b` / Error `#ef4444` | `#15803d` / `#b45309` / `#b91c1c` | Reserved strictly for tiny status dots, active shift indicator, offline/sync pills, and destructive confirms. |

- Define all colors strictly as semantic CSS variables in `frontend/src/assets/main.css` using Tailwind v4 `@theme inline`. Never scatter raw hex codes across Vue components.

### Brand Typography (Strictly Locked-In)
| Role | Font Family | Package / Utility | Usage Rules |
| :--- | :--- | :--- | :--- |
| **Headings & Display (Strict)** | **`"Sora Variable", Sora, Arial, sans-serif`** | `@fontsource-variable/sora` / `font-heading` | Brand wordmark, page titles, section headings, card titles, KPI headlines (`tracking-tight`). |
| **Body & Operational UI (Strict)** | **`"Inter Variable", Inter, Arial, sans-serif`** | `@fontsource-variable/inter` / `font-sans` | Navigation, forms, standup logs, Markdown prose, buttons, tables (`>= 14px` body, `>= 11px` metadata floor). |
| **Code & Numeric Precision** | **JetBrains Mono** (or system monospace) | `@fontsource-variable/jetbrains-mono` / `font-mono` | Code snippets in Bug Journal, keyboard shortcuts (`⌘K`), timestamps, and OJT durations paired with `tabular-nums`. |

---

## Core Engineering Principles (MVC + OOP + SOLID)

### 1. Strict MVC & OOP Domain Architecture (Laravel)
Never dump business logic, SQL queries, or PDF generation into Controllers or Models. Enforce clean separation:
- **Models (`app/Models/`)**: Pure Eloquent state, casts, relationships, and focused query scopes. Share offline-sync behavior cleanly via an abstract base class **`BaseSyncableModel`** (UUID primary key, `client_updated_at`, soft-delete tombstones).
- **Controllers (`app/Http/Controllers/Api/V1/`)**: Thin HTTP transport layer only—accept typed `FormRequest`, authorize via `Policy`, delegate to a domain `Service`, and return an explicit `JsonResource`.
- **OOP Principles Applied Explicitly**:
  - **Encapsulation (Value Objects)**: `WorkDuration` (integer minutes, prevents negative time), `ShiftWindow` (validates `clock_out > clock_in`, deducts breaks safely), `InternshipGoal` (computes completion percentage and projected finish date).
  - **Abstraction (Contracts / Interfaces)**:
    - `ReportExporterInterface` (`export(ReportPayload $payload): ExportedFile`) implemented by `PdfDtrExporter` and `MarkdownStandupExporter`.
    - `ShiftCalculatorInterface` implemented by `StandardShiftCalculator` and `OvertimeAwareShiftCalculator`.
    - `SyncConflictResolverInterface` implemented by `LastWriteWinsResolver` (extensible to field-level or client-wins strategies).
  - **Polymorphism**: Polymorphic Eloquent `tags` / `taggables` shared across `TimeLog`, `StandupEntry`, and `DevNote`; polymorphic sync entity handlers (`SyncEntityHandlerInterface`) registered via a `SyncHandlerRegistry` (Open/Closed Principle—adding a new syncable module requires zero changes to the core sync loop).
  - **Dependency Injection**: Bind interfaces to concrete implementations in `AppServiceProvider` and inject via constructor promotion (`private readonly`).

### 2. Readability, DRY & Strict Typing
- **PHP**: Every PHP file begins with `declare(strict_types=1);`. Use typed properties, parameter/return types, backed Enums (`ShiftStatus`, `StandupItemType`, `NoteCategory`, `SyncAction`), and readonly DTOs (`app/Domain/DTOs/`).
- **TypeScript**: Zero `any`, zero unsafe casts (`as unknown as ...`). Derive types from Zod schemas (`z.infer<typeof schema>`) and typed API contracts.
- **Single Source of Truth**:
  - Domain enums, status labels, and validation bounds are centralized—never duplicated across forms and tables.
  - Reusable Vue UI patterns (`PageHeader`, `StatCard`, `DataTable`, `ConfirmDialog`, `EmptyState`, `ErrorState`, `SyncStatusBadge`) eliminate repetitive template boilerplate.
- **Guard Clauses & Focus**: Keep methods cohesive (~20–40 lines), prefer early returns over deep nesting, and write comments only to explain **why** (sync conflict invariant, timezone edge case, Safari PWA quirk).

### 3. Timezone & Duration Precision
- Store all timestamps in **UTC** (`TIMESTAMPTZ` in PostgreSQL, ISO-8601 UTC strings in IndexedDB).
- Store all durations as **integer minutes** (`duration_minutes`, `break_minutes`, `required_minutes`)—never floating-point hours (`7.5 + 0.1` drift). Format `Xh Ym` solely at the display/export boundary.
- Group daily shifts, standups, and weekly DTR reports using the user's configured IANA timezone (e.g., `Asia/Manila`) so late-night coding logs always land on the correct workday.

---

## Project Architecture (Monorepo Structure)

Keep backend and frontend cleanly isolated in one Git repository for effortless local Docker dev and independent free-tier deployment:

```text
keiro/
├── backend/                          # Laravel 12 API (MVC + OOP Domain Layer)
│   ├── app/
│   │   ├── Domain/
│   │   │   ├── Contracts/            # Interfaces (ReportExporter, ShiftCalculator, SyncConflictResolver, SyncEntityHandler)
│   │   │   ├── DTOs/                 # Immutable readonly Data Transfer Objects
│   │   │   ├── Enums/                # Backed PHP 8.3 enums
│   │   │   ├── Exceptions/           # Typed domain exceptions mapped to structured JSON errors
│   │   │   ├── Services/             # Business logic (TimeLogService, StandupService, DevNoteService, SyncEngineService, ReportService)
│   │   │   ├── Strategies/           # Concrete exporters, shift calculators, conflict resolvers
│   │   │   └── ValueObjects/         # WorkDuration, ShiftWindow, InternshipGoal
│   │   ├── Http/
│   │   │   ├── Controllers/Api/V1/   # Thin REST controllers (+ HealthController)
│   │   │   ├── Requests/             # FormRequest validation classes
│   │   │   └── Resources/            # Explicit JSON DTO serializers
│   │   ├── Models/                   # BaseSyncableModel, User, TimeLog, StandupEntry, DevNote, Tag, SyncMutationLog
│   │   └── Policies/                 # Strict per-user ownership & authorization policies
│   ├── database/
│   │   ├── migrations/
│   │   ├── factories/
│   │   └── seeders/                  # Idempotent demo/dev seeders
│   ├── resources/views/reports/      # Blade templates strictly for DomPDF DTR & Weekly Reports
│   ├── routes/api.php                # Versioned /api/v1/* endpoints
│   └── tests/                        # Pest Unit & Feature tests
├── frontend/                         # Vue 3 + TypeScript + Vite + PWA
│   ├── src/
│   │   ├── assets/                   # main.css (Tailwind v4 @theme tokens)
│   │   ├── components/
│   │   │   ├── ui/                   # shadcn-vue (Reka UI) primitives
│   │   │   ├── shared/               # Reusable app patterns (PageHeader, StatCard, DataTable, SyncStatusBadge, EmptyState)
│   │   │   └── motion/               # Vue Bits & motion-v restrained motion primitives
│   │   ├── db/                       # Dexie.js schema, repositories, offline outbox & sync engine client
│   │   ├── features/                 # Domain modules (auth, timelogs, standups, notes, reports, settings)
│   │   ├── layouts/                  # Responsive AppShell (mobile bottom bar, iPad rail, desktop sidebar)
│   │   ├── lib/                      # Pure helpers (api-client, duration, date-tz, uuid, cn)
│   │   ├── router/                   # Vue Router + auth guards
│   │   └── stores/                   # Pinia stores (auth, sync, timer, theme)
│   └── tests/                        # Vitest unit tests
├── e2e/                              # Playwright E2E specs (auth, OJT clock-in, offline-to-online sync, PDF export, viewports)
├── docker/                           # Dockerfiles & Nginx/PHP configs
├── docker-compose.yml                # Local full-stack dev (Laravel + PostgreSQL 16 + Vue Vite)
├── AGENTS.md
└── README.md
```

---

## Backend, Offline-First Sync & Security Standards

### 1. Defense-in-Depth Security (OWASP & Laravel Best Practices)
- **Strict Resource Ownership (Zero IDOR)**: Every controller action and sync mutation MUST enforce a Laravel Policy (`$this->authorize('update', $model)`) verifying `$model->user_id === $user->id`. Never trust `user_id` sent in a client payload—always derive ownership from `auth()->user()`.
- **Mass Assignment & DTO Hygiene**: Every Eloquent model defines an explicit `$fillable` allow-list (never `$guarded = []`). Always serialize responses through `JsonResource` classes—never return raw models or leak `password`, `remember_token`, or internal tokens.
- **Auth & API Hardening**: Laravel Sanctum authentication, `bcrypt`/`argon2id` hashing, strict CORS allow-list (`config/cors.php`), security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`), and route rate limiting (`throttle:auth`, `throttle:sync`, `throttle:exports`).
- **Markdown XSS Protection**: Sanitize rendered Markdown in the Dev TIL & Bug Journal (`DOMPurify` on client, safe escaping on Blade PDF views)—never render unsanitized `v-html`.
- **Standardized API Envelope & Healthcheck**:
  - Consistent JSON responses (`{ ok: true, data, meta? }` / `{ ok: false, error: { code, message, fieldErrors? } }`). Never leak SQL errors or stack traces in production.
  - Expose `GET /api/v1/health` performing a lightweight DB ping (`SELECT 1`) for Docker healthchecks and Playwright readiness.

### 2. Idempotent Offline-First Sync Contract
- **UUID Primary Keys**: Client generates UUIDv7 (or UUIDv4) immediately on offline creation so entities have stable IDs before ever reaching the server.
- **Local Outbox (`sync_queue`)**: Every create/update/delete writes to IndexedDB first (instant UI response), appends a mutation (`mutation_id`, `entity_type`, `entity_id`, `operation`, `payload`, `client_updated_at`) to `sync_queue`, and triggers background sync when `navigator.onLine` is true.
- **Atomic Batch Sync (`POST /api/v1/sync`)**:
  1. Runs inside a single PostgreSQL transaction.
  2. Checks `sync_mutation_logs.mutation_id` (scoped to `user_id`); already-processed mutations are skipped idempotently (safe against retries and flaky mobile data).
  3. Verifies ownership on every `entity_id` (a user cannot overwrite another user's UUID).
  4. Resolves concurrent multi-device edits (e.g., phone + laptop) deterministically via `SyncConflictResolverInterface` using `client_updated_at` and soft-delete tombstones (`deleted_at`).
  5. Returns applied results, any conflict notices, and a canonical `server_time` cursor for delta pull (`GET /api/v1/sync?since=<cursor>`).
- **iOS / iPadOS Safari PWA Resilience**:
  - Call `navigator.storage?.persist?.()` after login to protect IndexedDB from eviction when installed via **Add to Home Screen**.
  - Trigger automatic sync flush on `online`, `visibilitychange` (app foregrounded), and manual tap so iPhone/iPad PWAs sync immediately on reopen despite iOS pausing closed background workers.
  - Include `viewport-fit=cover`, Apple touch icons, `apple-mobile-web-app-capable`, and `env(safe-area-inset-top/bottom)` padding so mobile chrome never collides with the iPhone notch or home indicator.

### 3. Database Standards (PostgreSQL 16)
- **Core Normalized Tables**: `users`, `personal_access_tokens`, `internship_profiles`, `time_logs`, `standup_entries`, `dev_notes`, `tags`, `taggables`, `sync_mutation_logs`.
- **Relational Integrity**: Explicit foreign keys, `UUID` primary keys on syncable tables, `CHECK` constraints (`duration_minutes >= 0`, `break_minutes >= 0`, `required_minutes > 0`), unique constraints (`sync_mutation_logs(user_id, mutation_id)`, `tags(user_id, slug)`), and UTC `TIMESTAMPTZ` columns (`created_at`, `updated_at`, `client_updated_at`, `deleted_at`).
- **Indexing Discipline**: Index every foreign key and hot query path (`time_logs(user_id, work_date)`, `time_logs(user_id, updated_at)`, `standup_entries(user_id, entry_date)`, `dev_notes(user_id, updated_at)`, `taggables(taggable_type, taggable_id)`).
- **Migrations & Seeding**: All schema changes go through versioned Laravel migrations. Seeders must be strictly idempotent.

---

## UI/UX & Cross-Device Craft

Follow two core design craft frameworks alongside Keiro's brand system:
- **UI/UX Pro Max — Design Intelligence** (`https://uupm.cc/`): Apply structured design intelligence for cohesive visual style, vetted typography pairings, metric-appropriate charts, and priority-ordered UX execution (**Accessibility -> Cross-Device Touch & Keyboard Ergonomics -> Layout Hierarchy -> Visual Polish**). Consult the `ui-ux-pro-max` skill whenever installed.
- **Impeccable** (`https://github.com/pbakaus/impeccable`): Apply mechanical anti-AI-slop discipline, intentional color sparsity, surface-mode restraint, and visual verification at real shipped viewports. Consult Impeccable skills/workflows (`critique`, `audit`, `polish`, `distill`) whenever installed.

### 1. Impeccable Anti-AI-Slop & Surface Discipline
- **The Brief Wins**: Keiro is an *Operate & Write* daily developer instrument—ambition means **instant capture speed, editorial clarity, tactile restraint, and zero clutter**, not decorative SaaS gimmicks.
- **Eliminate Clichés**:
  - No purple-to-indigo neon gradients, glowing glassmorphism cards, or floating blob backgrounds.
  - No **card-in-card soup** (use whitespace, subtle 1px hairline rules, and typographic hierarchy instead of nesting bordered boxes inside boxes).
  - No **status-chip soup** (restrict badges to high-signal states: `Clocked In`, `Offline`, `Syncing`, `Blocker`, or concise note tags).
  - No **typographic monotony** (strictly pair **Sora Variable** headings, **Inter Variable** body/UI, and **JetBrains Mono** + `tabular-nums` for times/code; enforce `>= 14px` operational body text and `>= 11px` metadata floor).
- **Intentional Color Sparsity**: Keep the workspace disciplined monochrome—let Deep Obsidian (`#0a0a0b`) / Crisp Zinc (`#fafafa`) surfaces and hairline borders (`#222226` / `#e4e4e7`) carry 95%+ of the viewport; reserve solid monochrome primary buttons (`#f4f4f5` dark / `#18181b` light) for the single primary action per view, and tiny semantic dots strictly for live status.
- **Calibrated Spacing**: Stick strictly to Tailwind's spacing scale (`4, 8, 12, 16, 24, 32, 48px`).

### 2. Purposeful Motion (`motion-v`, `@formkit/auto-animate`, `Vue Bits`)
- Motion must **confirm state and feel effortless, never slow down daily logging**:
  - Use **`@formkit/auto-animate`** (`v-auto-animate`) for smooth, zero-jank insertions/filtering across standup entries, DTR rows, and bug notes (automatically honors `prefers-reduced-motion`).
  - Use **`motion-v`** (official Motion for Vue) and **`Vue Bits`** for restrained high-craft moments: crisp transitions (`150ms–200ms ease-out`) on dialogs/drawers/tabs, OJT progress number ticker on Dashboard, subtle active-shift indicator, polished auth card, and refined empty states.
  - Strictly respect `prefers-reduced-motion`.

### 3. Multi-Device Ergonomics, Accessibility & Visual Verification (UI/UX Pro Max)
- **Adaptive Cross-Device Shell**:
  - **Mobile (`390px`)**: Thumb-friendly bottom navigation bar + quick floating/pinned Clock-In or Quick Note action; minimum `44px × 44px` touch targets; safe-area inset padding (`env(safe-area-inset-bottom)`) for iOS PWA standalone mode.
  - **iPad (`768px–1024px`)**: Collapsible navigation rail + comfortable master-detail split view for the Bug Journal & Standup History.
  - **Laptop / Desktop (`1280px+`)**: Slim collapsible sidebar with hairline section dividers, keyboard-first workflow (`Cmd/Ctrl + K` command palette for instant search/capture across notes, standups, and clock-in), and a compact **System / Light / Dark** theme switcher anchored at the bottom of the sidebar.
- **Zero Layout Shift (CLS)**: Skeleton loaders matching final card/table geometry and stable `tabular-nums` column widths.
- **WCAG AA Compliance**: >= 4.5:1 contrast for body copy, >= 3:1 for UI controls, semantic HTML (`<main>`, `<nav>`, `<article>`, `<button>`, `<label>`), accessible Reka UI modals/popovers, and visible `:focus-visible` rings.
- **Complete UI States**: Every screen must gracefully handle **loading** (matching skeletons), **empty** (actionable CTA), **offline** (clear indicator + full local usability), and **error** (recoverable retry).
- **Visual Verification**: Verify rendered pages across real **mobile, iPad, and desktop** viewports via Playwright MCP / browser tooling—never guess layout balance or overflow.

---

## Testing & Verification Standards

### 1. Backend Unit & Feature Tests (Pest / PHPUnit)
- Unit tests for OOP Value Objects (`WorkDuration`, `ShiftWindow`, `InternshipGoal`) and Strategy classes (`StandardShiftCalculator`, `OvertimeAwareShiftCalculator`, `LastWriteWinsResolver`).
- Feature tests for auth, CRUD endpoints, **strict cross-user Policy/IDOR denial**, **sync idempotency & conflict resolution**, and **PDF DTR export generation**.

### 2. Frontend Unit Tests (Vitest)
- Test pure utilities (`duration` integer-minute formatting, timezone workday bucketing, Zod schemas) and **Dexie.js offline repository & sync outbox queueing**.

### 3. End-to-End Tests (Playwright)
- Test critical journeys against a live seeded stack:
  - Register/login, configure OJT required hours, and logout (verifying local IndexedDB cleanup).
  - **Offline-to-Online Sync E2E**: Go offline (`context.setOffline(true)`), clock in/out, create a daily standup and bug note, verify UI updates and "Pending Sync" indicator -> go online (`context.setOffline(false)`) -> verify automatic sync to Laravel API and persistence after full reload.
  - Generate & download/preview Weekly DTR PDF report.
  - Multi-viewport layout & zero-overflow checks across Mobile (`390×844`), iPad (`820×1180`), and Desktop (`1440×900`).
- Use resilient user-facing locators (`getByRole`, `getByLabel`, `getByPlaceholder`, `getByText`); keep suites deterministic and isolated.

### 4. Definition of Done (Verification Gate)
Before considering any feature complete, verify:
1. Backend: `./vendor/bin/pint --test`, `./vendor/bin/phpstan analyse`, and `php artisan test` pass with zero errors.
2. Frontend: `npm run type-check` (`vue-tsc --noEmit`), `npm run lint`, `npm run test:unit` (Vitest), and `npm run build` (including PWA Service Worker generation) pass cleanly.
3. E2E: Relevant Playwright specs pass across target viewports.

---

## Docker, Free Deployment & Git Standards
- **Docker Compose (`docker-compose.yml`)**: Containerized **PostgreSQL 16** (with `pg_isready` healthcheck), **Laravel 12 API** (PHP 8.3 non-root container with `/api/v1/health` check), and **Vue 3 Vite** dev server.
- **100% Free Production Targets**:
  - Frontend PWA -> **Cloudflare Pages** or **Vercel** (free HTTPS required for Service Workers & PWA installability).
  - Backend API -> **Render** or **Koyeb** (free Docker web service).
  - Database -> **Neon** or **Supabase** (free PostgreSQL 16 tier).
- **Environment Hygiene**: Maintain `.env.example` in both `backend/` and `frontend/`; never commit `.env`, API keys, or secrets.
- **Strict Git Policy**: Do **NOT** commit or push automatically. The developer inspects every diff and runs Git commits/pushes manually.

---

## Phased Build Roadmap
1. **Phase 1 — Foundation & Tooling**: Scaffold `backend/` (Laravel 12 + Sanctum + Pest + Larastan + Pint + Laravel Boost), `frontend/` (Vue 3 + TypeScript + Tailwind v4 + `shadcn-vue` + `Sora Variable` / `Inter Variable` + `vite-plugin-pwa`), `docker-compose.yml` (PostgreSQL 16 + API + Vite), and verify `GET /api/v1/health`.
2. **Phase 2 — Domain Model, Auth & OOP Core**: PostgreSQL migrations (`UUID` PKs, constraints, indexes), `BaseSyncableModel`, OOP Value Objects/Contracts/Strategies, Laravel Policies, Auth + Internship Profile endpoints, and Pest unit/feature tests.
3. **Phase 3 — Offline-First Sync & Adaptive AppShell**: Dexie.js schema + persistent outbox, atomic `POST /api/v1/sync` & delta `GET /api/v1/sync?since=...`, iOS/iPadOS PWA persistence & visibility flush, Monochrome Dark/Light/System shell across Mobile/iPad/Desktop, and `Cmd/Ctrl + K` quick jump.
4. **Phase 4 — Core Daily Modules & Exports**: OJT Time & DTR Tracker (live clock-in/out + DomPDF DTR & Weekly Report export), Daily Standup & Task Log, and Dev TIL & Bug Journal (sanitized Markdown + Shiki code highlighting + polymorphic tags).
5. **Phase 5 — Analytics, Polish & Full Verification**: Weekly hours velocity charts, streaks, restrained `motion-v` / `@formkit/auto-animate` / `Vue Bits` polish, full Playwright E2E suite (including offline-to-online sync & multi-viewport checks), and free-tier deployment configs.
