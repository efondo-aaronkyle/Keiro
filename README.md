# Keiro

**Keiro** (*Japanese: path / route*) is a **100% free, offline-first Progressive Web App (PWA)** designed for 4th-year college students undergoing a developer internship — installable and usable seamlessly across **iPhone, iPad, laptop, and desktop**, both **offline and online**.

---

## Core Features
- **OJT Time & DTR Tracker** — One-tap offline clock-in/out timer, manual shift logging, integer-minute precision, OJT hours progress bar, and printable A4 **PDF Daily Time Record (DTR)** export with signature lines.
- **Daily Standup Log** — Fast *Yesterday / Today / Blockers* updates with 1-click clipboard copy and server **Markdown (`.md`)** export.
- **Dev TIL & Bug Journal** — Offline-searchable engineering fieldbook with **DOMPurify**-sanitized Markdown, fine-grained **Shiki** syntax highlighting, bug postmortem templates, and `Ctrl / Cmd + K` quick jump.
- **Offline-First Sync Engine** — Instant local reads/writes via **IndexedDB (`Dexie.js`)** + persistent mutation outbox + atomic idempotent sync (`POST /api/v1/sync`) and delta pull (`GET /api/v1/sync?since=...`), including iOS Safari foreground resume.
- **Overview Analytics & Monochrome UI** — 7-day OJT hours velocity chart, standup streak tracker, and a Dark-first minimalist workspace (`#0a0a0b` / `#111113` / `#f4f4f5`) with **System / Light / Dark** switcher, paired with **Sora Variable** + **Inter Variable**.

---

## Tech Stack (100% Free & Open Source)
- **Backend (MVC + OOP):** Laravel 12 (PHP 8.3 `strict_types=1`), Laravel Sanctum, Laravel Policies, `barryvdh/laravel-dompdf`, PHPUnit, Larastan (level 6), Laravel Pint, Laravel Boost
- **Frontend (SPA / PWA):** Vue 3 (`<script setup lang="ts">`), Vite, Pinia, Vue Router, TanStack Vue Query, `vite-plugin-pwa`, Dexie.js
- **UI & Motion:** Tailwind CSS v4, `shadcn-vue` (Reka UI), `motion-v`, `@formkit/auto-animate`, Lucide Vue Next, Marked + DOMPurify + Shiki (`shiki/core`)
- **Database:** IndexedDB (local offline device store) + PostgreSQL 16 (containerized via Docker)
- **Testing:** PHPUnit, Vitest, Playwright (offline-to-online sync & Mobile/iPad/Desktop E2E)

---

## Local Development (Docker Compose)

```powershell
# Start PostgreSQL 16, Laravel 12 API (port 8001), and Vue 3 PWA (port 5176)
docker compose up -d

# First-time setup: run migrations and seed demo intern account
# Demo login: intern@keiro.local / Password123!
docker compose exec backend php artisan migrate --seed
```

- **App UI:** `http://localhost:5176`
- **API Health:** `http://localhost:8001/api/v1/health`

### Running Verification Suites
```powershell
# Backend (Pint + Larastan level 6 + PHPUnit)
docker compose exec backend sh -c "./vendor/bin/pint --test && ./vendor/bin/phpstan analyse --memory-limit=512M && php artisan test"

# Frontend (Type-check + ESLint + Vitest + PWA Build)
cd frontend; npm run type-check; npm run lint; npm run test:unit; npm run build

# End-to-End (Playwright against running Docker stack)
cd e2e; npm test
```

## Documentation
- [**AGENTS.md**](AGENTS.md) — Engineering standards, MVC/OOP rules, design system tokens, and build roadmap
- [**docs/PRD.md**](docs/PRD.md) — Product requirements, user stories, acceptance criteria, and v1 scope
- [**docs/ARCHITECTURE.md**](docs/ARCHITECTURE.md) — PostgreSQL 16 ERD, OOP class diagram, `/api/v1` API contract, and offline sync sequence

## License
MIT
