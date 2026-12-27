# Technical Architecture — Keiro

This document defines Keiro's **Database ERD**, **Laravel MVC + OOP Class Design**, **REST API Contract**, and **Offline-First Sync Engine**.

---

## 1. Two-Layer Database Strategy (100% Free, Local & Offline)

Keiro intentionally separates **device-local offline storage** from **central multi-device sync storage**:

| Layer | Technology | Cost | Where It Runs | Purpose |
| :--- | :--- | :--- | :--- | :--- |
| **Offline Device DB** | **IndexedDB (`Dexie.js`)** | 100% Free | Inside Safari / Chrome / Edge on iPhone, iPad, laptop, desktop | Instant offline reads, offline writes, full-text local search, and persistent `sync_queue` outbox. |
| **Backend Sync DB** | **PostgreSQL 16** | 100% Free | **Local:** Docker (`postgres:16-alpine`, works offline on localhost) · **Cloud:** Neon / Supabase free tier | Authoritative multi-device sync store, ACID transactions, native `UUID`, `JSONB`, `TIMESTAMPTZ`, and PDF report generation. |

---

## 2. Database Schema (PostgreSQL 16 ERD)

All syncable tables use **client-generated `UUID` primary keys**, UTC **`TIMESTAMPTZ`** columns, `client_updated_at` for deterministic multi-device conflict resolution, and `deleted_at` soft-delete tombstones so deletions propagate cleanly across devices.

```mermaid
erDiagram
    users ||--|| internship_profiles : configures
    users ||--o{ personal_access_tokens : authenticates
    users ||--o{ time_logs : logs
    users ||--o{ standup_entries : writes
    users ||--o{ dev_notes : authors
    users ||--o{ tasks : tracks
    users ||--o{ tags : owns
    users ||--o{ sync_mutation_logs : tracks
    tags ||--o{ taggables : categorizes

    users {
        uuid id PK
        varchar name
        varchar email UK
        varchar password
        timestamptz created_at
        timestamptz updated_at
    }

    internship_profiles {
        uuid id PK
        uuid user_id FK
        varchar company_name
        varchar supervisor_name
        varchar role_title
        int required_minutes "CHECK > 0 (e.g. 30000 = 500h)"
        int default_break_minutes "CHECK >= 0 (e.g. 60)"
        varchar timezone "Default Asia/Manila"
        date start_date
        jsonb excluded_dates "Holidays, school days & excused leaves"
        timestamptz client_updated_at
        timestamptz created_at
        timestamptz updated_at
    }

    time_logs {
        uuid id PK
        uuid user_id FK
        date work_date "Normalized in user timezone"
        timestamptz clock_in_at
        timestamptz clock_out_at "Nullable while active"
        int break_minutes "CHECK >= 0"
        int duration_minutes "CHECK >= 0"
        varchar shift_type "regular | overtime"
        text summary_note
        timestamptz client_updated_at
        timestamptz deleted_at "Tombstone"
        timestamptz created_at
        timestamptz updated_at
    }

    standup_entries {
        uuid id PK
        uuid user_id FK
        date entry_date "Unique per user when active"
        text yesterday
        text today
        text blockers
        timestamptz client_updated_at
        timestamptz deleted_at "Tombstone"
        timestamptz created_at
        timestamptz updated_at
    }

    dev_notes {
        uuid id PK
        uuid user_id FK
        varchar title
        varchar category "bug | til | snippet | architecture"
        text content_markdown
        boolean is_pinned
        timestamptz client_updated_at
        timestamptz deleted_at "Tombstone"
        timestamptz created_at
        timestamptz updated_at
    }

    tasks {
        uuid id PK
        uuid user_id FK
        varchar title
        text description
        varchar status "todo | in_progress | done"
        varchar priority "low | medium | high"
        date due_date "Nullable"
        timestamptz completed_at "Nullable"
        timestamptz client_updated_at
        timestamptz deleted_at "Tombstone"
        timestamptz created_at
        timestamptz updated_at
    }

    tags {
        uuid id PK
        uuid user_id FK
        varchar name
        varchar slug "Unique per user"
        timestamptz created_at
        timestamptz updated_at
    }

    taggables {
        uuid tag_id FK
        varchar taggable_type
        uuid taggable_id
    }

    sync_mutation_logs {
        uuid id PK
        uuid user_id FK
        uuid mutation_id "Unique per user (idempotency key)"
        varchar entity_type
        uuid entity_id
        varchar operation "upsert | delete"
        timestamptz processed_at
    }
```

### Key Indexes & Constraints
- `time_logs(user_id, work_date)` — fast weekly/monthly DTR queries and PDF generation.
- `time_logs(user_id, updated_at)`, `standup_entries(user_id, updated_at)`, `dev_notes(user_id, updated_at)`, `tasks(user_id, updated_at)` — fast incremental delta sync (`GET /api/v1/sync?since=...`).
- `tasks(user_id, status)` — fast kanban board grouping per user.
- `sync_mutation_logs(user_id, mutation_id)` — **UNIQUE** constraint guaranteeing idempotent retries.
- `tags(user_id, slug)` — **UNIQUE** constraint preventing duplicate user tags.
- `taggables(taggable_type, taggable_id)` — fast polymorphic eager-loading (`with('tags')`).
- `CHECK` constraints: `duration_minutes >= 0`, `break_minutes >= 0`, `required_minutes > 0`.

---

## 3. Laravel MVC + OOP Domain Architecture

Controllers stay thin and delegate all domain rules to `app/Domain/`, demonstrating clean **Encapsulation, Abstraction, Inheritance, Polymorphism, and SOLID** principles:

```mermaid
classDiagram
    class BaseSyncableModel {
        <<abstract>>
        +string id
        +string user_id
        +Carbon client_updated_at
        +Carbon deleted_at
        +scopeUpdatedSince(query, Carbon since)
        +scopeOwnedBy(query, User user)
    }

    class TimeLog {
        +date work_date
        +int duration_minutes
        +tags() MorphToMany
    }
    class StandupEntry {
        +date entry_date
        +tags() MorphToMany
    }
    class DevNote {
        +string category
        +tags() MorphToMany
    }
    class Task {
        +TaskStatus status
        +TaskPriority priority
        +date due_date
        +tags() MorphToMany
    }

    BaseSyncableModel <|-- TimeLog
    BaseSyncableModel <|-- StandupEntry
    BaseSyncableModel <|-- DevNote
    BaseSyncableModel <|-- Task

    class WorkDuration {
        <<ValueObject>>
        -int minutes
        +fromMinutes(int minutes) self
        +add(WorkDuration other) self
        +toFormattedString() string
    }

    class ShiftWindow {
        <<ValueObject>>
        -Carbon clockIn
        -Carbon clockOut
        -int breakMinutes
        +netDuration() WorkDuration
    }

    class InternshipGoal {
        <<ValueObject>>
        -WorkDuration completed
        -WorkDuration required
        +estimatedWorkdaysRemaining(int dailyMinutes) int
        +projectedFinishDate(Carbon from, int dailyMinutes, list excludedDates) Carbon
    }

    class ReportExporterInterface {
        <<interface>>
        +export(ReportPayload payload) ExportedFile
    }
    class PdfDtrExporter {
        +export(ReportPayload payload) ExportedFile
    }
    class WeeklyReportPdfExporter {
        +export(ReportPayload payload) ExportedFile
    }
    class FinalSummaryPdfExporter {
        +export(ReportPayload payload) ExportedFile
    }
    class MarkdownStandupExporter {
        +export(ReportPayload payload) ExportedFile
    }

    ReportExporterInterface <|.. PdfDtrExporter
    ReportExporterInterface <|.. WeeklyReportPdfExporter
    ReportExporterInterface <|.. FinalSummaryPdfExporter
    ReportExporterInterface <|.. MarkdownStandupExporter

    class ShiftCalculatorInterface {
        <<interface>>
        +calculate(ShiftWindow window) WorkDuration
    }
    class StandardShiftCalculator
    class OvertimeAwareShiftCalculator

    ShiftCalculatorInterface <|.. StandardShiftCalculator
    ShiftCalculatorInterface <|.. OvertimeAwareShiftCalculator

    class SyncConflictResolverInterface {
        <<interface>>
        +shouldApply(Carbon incoming, Carbon existing) bool
    }
    class LastWriteWinsResolver

    SyncConflictResolverInterface <|.. LastWriteWinsResolver
```

### Layer Responsibilities (MVC Flow)
1. **Route (`routes/api.php`)**: Versioned `/api/v1/*`, protected by `auth:sanctum` and route-specific rate limiters.
2. **FormRequest (`app/Http/Requests/`)**: Validates input structure, UUIDs, ISO timestamps, and enum values before reaching the controller.
3. **Policy (`app/Policies/`)**: Enforces `$model->user_id === $user->id` on every read/update/delete (zero IDOR).
4. **Controller (`app/Http/Controllers/Api/V1/`)**: Thin orchestrator — authorizes, calls a Domain Service, returns a `JsonResource`.
5. **Domain Service (`app/Domain/Services/`)**: Coordinates Value Objects, Strategies, Transactions, and Eloquent models.
6. **Resource (`app/Http/Resources/`)**: Explicit JSON DTO projection — never serializes hidden or sensitive columns.

---

## 4. REST API Contract (`/api/v1`)

### Standard JSON Envelopes
- **Success:** `{ "ok": true, "data": { ... }, "meta": { ... } }`
- **Error:** `{ "ok": false, "error": { "code": "VALIDATION_ERROR", "message": "...", "fieldErrors": { ... } } }`

### Core Endpoints
| Module | Method & Path | Purpose |
| :--- | :--- | :--- |
| **Health** | `GET /api/v1/health` | Lightweight DB ping (`SELECT 1`) for Docker & Playwright readiness |
| **Auth** | `POST /api/v1/auth/register` · `POST /api/v1/auth/login` · `POST /api/v1/auth/logout` · `GET /api/v1/auth/me` | Sanctum auth & session lifecycle |
| **Profile** | `GET /api/v1/profile` · `PUT /api/v1/profile` | OJT required hours, company/supervisor, default break, timezone |
| **Time Logs** | `GET /api/v1/time-logs` · `POST /api/v1/time-logs` · `PUT /api/v1/time-logs/{id}` · `DELETE /api/v1/time-logs/{id}` | Shift CRUD (also synced via batch sync) |
| **Standups** | `GET /api/v1/standups` · `POST /api/v1/standups` · `PUT /api/v1/standups/{id}` · `DELETE /api/v1/standups/{id}` | Daily standup CRUD |
| **Dev Notes** | `GET /api/v1/notes` · `POST /api/v1/notes` · `PUT /api/v1/notes/{id}` · `DELETE /api/v1/notes/{id}` | Bug/TIL Markdown notes CRUD |
| **Sync Engine** | `POST /api/v1/sync` · `GET /api/v1/sync?since={iso8601}` | Atomic idempotent batch push & incremental delta pull |
| **Exports** | `GET /api/v1/reports/dtr.pdf?from=&to=` · `GET /api/v1/reports/standup.md?from=&to=` · `POST /api/v1/reports/weekly.pdf` · `POST /api/v1/reports/summary.pdf` | Server-generated Daily Time Record PDF, Standup Markdown, editable Weekly Accomplishment Report PDF, and Final Internship Summary PDF |

---

## 5. Offline-First Sync Sequence

```mermaid
sequenceDiagram
    actor User as Intern (Phone / iPad / Laptop)
    participant UI as Vue 3 UI (Pinia)
    participant IDB as Dexie.js (IndexedDB)
    participant API as Laravel /api/v1/sync
    participant DB as PostgreSQL 16

    Note over User,IDB: Device is OFFLINE (Airplane Mode / Commute)
    User->>UI: Clock In / Save Standup / Add Bug Note
    UI->>IDB: Write entity with client UUID + client_updated_at
    UI->>IDB: Append mutation_id to sync_queue (outbox)
    IDB-->>UI: Instant UI update + "Offline · N queued" badge

    Note over UI,DB: Device reconnects (online or iOS visibilitychange)
    UI->>IDB: Read pending sync_queue batch
    UI->>API: POST /api/v1/sync { mutations[] }
    API->>DB: BEGIN TRANSACTION
    API->>DB: Check sync_mutation_logs(user_id, mutation_id)
    API->>DB: Verify ownership & run SyncConflictResolver
    API->>DB: Upsert / soft-delete entities + log mutation_id
    API->>DB: COMMIT
    API-->>UI: 200 OK { applied[], conflicts[], server_time }
    UI->>IDB: Clear applied mutations from sync_queue

    UI->>API: GET /api/v1/sync?since={last_sync_cursor}
    API->>DB: Query records updated since cursor (incl. tombstones)
    API-->>UI: 200 OK { changes, server_time }
    UI->>IDB: Merge server changes & update sync_cursor
    UI-->>User: "Synced" status badge
```

### Conflict Resolution & Security Guarantees
1. **Idempotency:** Retrying a failed network request with the same `mutation_id` is safely ignored via the unique index on `sync_mutation_logs(user_id, mutation_id)`.
2. **Zero Cross-User Spoofing:** If a client sends an `entity_id` UUID belonging to another user, the sync handler rejects that mutation with `FORBIDDEN` without leaking existence.
3. **Deterministic Multi-Device Merge:** `LastWriteWinsResolver` compares `client_updated_at` timestamps; soft-delete tombstones (`deleted_at`) prevent deleted notes from resurrecting on another device.
4. **Transparent Outbox Inspection:** `SyncStatusBadge.vue` + `frontend/src/lib/sync-inspector.ts` expose live `sync_queue` breakdowns by entity type, last sync timestamp (`sync_meta.last_sync_cursor`), browser storage persistence (`navigator.storage.persisted()`), and manual sync/retry triggers directly from the app header.

---

## 6. Offline Client Analytics & Activity Heatmap
- **Zero Extra Tables:** Overview analytics (`frontend/src/lib/analytics.ts` and `frontend/src/lib/heatmap.ts`) aggregate purely from synced IndexedDB stores (`time_logs`, `standup_entries`, `tasks`) normalized into the user's configured IANA timezone.
- **Activity Heatmap Pipeline:** `buildActivityHeatmap()` maps each day in a 12-week (`3M`), 26-week (`6M`), or 52-week (`1Y`) Sunday–Saturday window to an intensity level (`0–4`) based on net shift minutes (matching backend `WorkDuration` integer-minute math and `InternshipGoal` 8h daily target), standup completion, and completed tasks, computing active-day totals and current/best attendance streaks instantaneously offline.

---

## 7. Portable Offline Backup & Restore (`keiroBackupSchema` v1)
- **Zero Extra Backend Endpoints Required:** Backup export reads all active IndexedDB tables (`internship_profiles`, `time_logs`, `tasks`, `standup_entries`, `dev_notes`) directly offline into a versioned `.json` envelope (`app: "keiro"`, `schema_version: 1`).
- **Safe UUID Merge & Sync:** `parseAndValidateBackupJson()` strictly validates uploaded files via Zod, `computeBackupMergePlan()` previews new/updated/unchanged counts using deterministic `client_updated_at` Last-Write-Wins comparison, and `applyLocalBackupRestore()` merges via the standard repositories so restored records automatically enqueue onto `sync_queue` and propagate to PostgreSQL.

---

## 8. Note Starter Templates & Actionable Command Palette
- **Declarative Template Registry (`frontend/src/lib/note-templates.ts`):** Defines typed Markdown starter templates (`bug-fix`, `mentor-meeting`, `pr-checklist`, `how-to-guide`, `code-snippet`) reused across the Notes empty-editor quick-start strip and toolbar popover.
- **Actionable `Ctrl+K` Command Palette (`frontend/src/components/shared/CommandPalette.vue`):** Groups commands into **Quick Actions** (*Clock In/Out*, *New Task*, *New Standup*, *New Note*, *Toggle Theme*, *Download Backup*, *Sync Now*), **Navigate**, and live offline IndexedDB search across **Saved Notes** and **Tasks**, using clean query-param triggers (`?action=new`) for zero brittle global event buses.
