# Keiro

**Keiro** (*Japanese: path / route*) is a **100% free, offline-first Progressive Web App (PWA)** designed for 4th-year college students undergoing a developer internship — installable and usable seamlessly across **iPhone, iPad, laptop, and desktop**, both **offline and online**.

---

## Core Features
- **OJT Time & DTR Tracker** — One-tap offline clock-in/out, break deductions, integer-minute duration precision, target hours progress, and printable **PDF DTR & Weekly Accomplishment Reports**.
- **Daily Standup Log** — Fast *Yesterday / Today / Blockers* updates with one-click Markdown export.
- **Dev TIL & Bug Journal** — Offline-searchable engineering fieldbook with sanitized Markdown, **Shiki** syntax highlighting, polymorphic tags, and `Cmd/Ctrl + K` quick jump.
- **Offline-First Sync Engine** — Instant local reads/writes via **IndexedDB (`Dexie.js`)** + persistent outbox + atomic idempotent sync (`POST /api/v1/sync`) and delta pull (`GET /api/v1/sync?since=...`).
- **Cross-Device Monochrome UI** — Dark-first minimalist workspace (`#0a0a0b` / `#111113` / `#f4f4f5`) with **Light** & **System** mode switcher, strictly paired with **Sora Variable** + **Inter Variable**.

---

## Tech Stack (100% Free & Open Source)
- **Backend (MVC + OOP):** Laravel 12 (PHP 8.3 `strict_types=1`), Laravel Sanctum, Laravel Policies, `barryvdh/laravel-dompdf`, Pest, Larastan, Laravel Pint
- **Frontend (SPA / PWA):** Vue 3 (`<script setup lang="ts">`), Vite, Pinia, Vue Router, TanStack Vue Query, `vite-plugin-pwa`, Dexie.js
- **UI & Motion:** Tailwind CSS v4, `shadcn-vue` (Reka UI), `@tanstack/vue-table`, `shadcn-vue` Charts (Unovis), `motion-v`, `@formkit/auto-animate`, Vue Bits, Lucide Vue Next, Shiki
- **Database:** IndexedDB (local offline device store) + PostgreSQL 16 (local Docker & free-tier cloud sync via Neon/Supabase)
- **Testing:** Pest (PHPUnit), Vitest, Playwright (offline-to-online sync & multi-viewport E2E)

---

## Documentation
- [**AGENTS.md**](AGENTS.md) — Engineering standards, MVC/OOP rules, design system tokens, and build roadmap
- [**docs/PRD.md**](docs/PRD.md) — Product requirements, user stories, acceptance criteria, and v1 scope
- [**docs/ARCHITECTURE.md**](docs/ARCHITECTURE.md) — PostgreSQL 16 ERD, OOP class diagram, `/api/v1` API contract, and offline sync sequence

---

## Local Development (Coming in Phase 1)
```bash
# Start PostgreSQL 16, Laravel 12 API, and Vue 3 Vite PWA locally
docker compose up --build
```

## License
MIT
