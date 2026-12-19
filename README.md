# IDIOMAR (idiom.ar)

**CRM para Tutores de Idiomas Independientes**  
*Trabajo Final de Graduación / Final Capstone Project*  
**Authors:** Axel Ramos & Dmytro Cherednichenko  

---

## 📁 Repository Structure

```
idiomar-crm/
│
├── apps/
│   ├── api/                          # NestJS backend (ESM, Vitest, oxlint)
│   └── web/                          # Angular SPA (standalone, zoneless, Tailwind, Vitest, angular-eslint)
│
├── docs/
│   ├── tech-stack-justification.md           # Architectural decisions, trade-offs & constraints
│   ├── acta-de-constitucion-del-proyecto.html     # Project charter (scope, effort estimate & milestones)
│   ├── especificacion-modulos-der-diccionario.html # v2 review document: module list, ERD & data dictionary — source of truth
│   ├── especificacion-modulos-der-diccionario.md # Markdown version of the v2 review document
│   ├── esquema-fisico-ddl.html               # PostgreSQL DDL: tables, constraints, triggers & indexes
│   ├── registro-de-cambios.html              # Change log of design decisions
│   ├── data-dictionary.md                    # PostgreSQL schema specifications, constraints & ledger logic
│   │
│   ├── diagrams/                     # Mermaid architectural & UML diagrams
│   │   ├── README.md                 # Complete visual diagram index & C4 models
│   │   ├── 01-erd.mmd                # Entity-Relationship Diagram (ERD)
│   │   ├── 02-c4-level2-containers.mmd # C4 Level 2 Container Diagram
│   │   ├── 03-c4-level3-components.mmd # C4 Level 3 Component Diagram
│   │   ├── 04-sequence-lesson-lifecycle.mmd     # Scheduling, completion & cancellation flow
│   │   ├── 05-sequence-homework-lifecycle.mmd   # Homework assign & feedback flow
│   │   └── 06-sequence-charge-payment-allocation.mmd # Lesson charges & optional payment reporting
│   │
│   └── design/
│       ├── brand/                    # Visual brand identity system
│       │   ├── brand-guidelines.md   # Design tokens, color system, and typography rules
│       │   ├── branding-sheet.html   # Interactive brand board (click-to-copy colors & font)
│       │   ├── branding-sheet.svg    # Scalable vector branding sheet (1600x900)
│       │   └── logo.svg              # Source vector emblem
│       │
│       └── wireframes/               # UX/UI interface prototypes
│           ├── wireframes.md         # Wireframe specifications & component anatomy
│           ├── wireframes-home.html  # Interactive home/dashboard wireframe
│           ├── wireframes-lessons.html  # Interactive teacher lessons & homework wireframe
│           └── wireframes-students.html # Interactive students roster & payment history wireframe
```

---

## 🛠️ Development

The repository is an npm workspaces monorepo. It requires **Node.js ≥ 24.15**; the version is pinned in [.nvmrc](.nvmrc), so `fnm use` or `nvm use` picks it up.

```sh
npm install          # installs both apps
npm run dev          # api on http://localhost:3000, web on http://localhost:4200
```

### Database

PostgreSQL 18 runs in Docker ([compose.yaml](compose.yaml)). One container holds two databases: `idiomar_dev` for development and `idiomar_test` for the API's e2e tests.

```sh
cp apps/api/.env.example apps/api/.env   # once: connection strings for both databases
npm run db:up                            # start Postgres and wait until it is ready
npm run db:migrate                       # apply Prisma migrations to idiomar_dev
```

The schema is defined with Prisma in [apps/api/prisma/](apps/api/prisma/) and mirrors [esquema-fisico-ddl.html](docs/esquema-fisico-ddl.html). `schema.prisma` holds the tables, enums, keys and indexes; what Prisma cannot express (CHECK constraints, UNIQUE constraints, triggers) is in the hand-written migration `*_checks_and_triggers/migration.sql` and in later hand-written migrations that change it (for example `*_lesson_durations`). Applied migrations are never edited: a change is always a new migration. `npm install` generates the Prisma Client into `apps/api/src/generated/` (not committed).

To change the schema: edit `schema.prisma`, run `npm run db:migrate -- --name <change>`, and for SQL that Prisma cannot express, create an empty migration with `npx prisma migrate dev --create-only --name <change>` (in `apps/api`) and write the SQL in it. Update the DDL and the data dictionary in `docs/` in the same change.

The container listens on host port **5433**, so it doesn't clash with a Postgres installed locally on 5432. To use another port, set `POSTGRES_PORT` in a root `.env` file (or in the shell) and change the port in `apps/api/.env` to match.

`npm run test:e2e` runs the API tests against PostgreSQL. Each run migrates a template database (`idiomar_test_template`) from all migrations; each test file then gets its own copy of it, deleted when the file finishes. Test files therefore run in parallel, can commit, lock and write to append-only tables, and need no cleanup. `DATABASE_URL_TEST` (the base `idiomar_test` database) is only the admin connection used to create and drop these copies; a value set in the environment (as in CI) takes priority over `apps/api/.env`. Don't run two `test:e2e` runs at the same time: each run rebuilds the template.

Create test data with the factories in [apps/api/test/support/factories.ts](apps/api/test/support/factories.ts) (`createTutor`, `createStudent`, `createLesson`, `createCharge`). They fill in valid defaults and create related rows that are not passed.

#### Demo data

`npm run db:seed` fills an empty `idiomar_dev` with about a year of fictional data. It is generated around the current date, so there is always recent history and a few weeks of upcoming lessons.

- **English tutor:** `english.tutor@example.com`, with 20 active and 3 archived students. The data includes reschedules, late cancellations, homework and vocabulary in every state, a student who owes money, one with credit, one with a $0 rate, a charge correction and reversal, a voided payment, pending and dismissed payment reports, and pending, expired and revoked invitations.
- **Spanish tutor:** `spanish.tutor@example.com`, with a few students, so you can check that each tutor sees only their own data.

Every account's password is `idiomar-demo`, which is only accepted for a database on this machine. Anywhere else, set `SEED_PASSWORD`.

The seed runs only on an empty database, because billing records are append-only and cannot be deleted. To start over, run `npx prisma migrate reset` in `apps/api`: it deletes all data in `idiomar_dev`, applies the migrations again and runs the seed. `SEED_SCALE=load npm run db:seed` adds about 40 generated tutors (around 33,000 lessons, about a minute), to measure page load times with large tables. Billing in the seed follows the FIFO rules, and [test/seed.e2e-spec.ts](apps/api/test/seed.e2e-spec.ts) checks that it reconciles.

`idiomar_test` is created only when the data volume is first initialised. If it is missing, or you want a clean slate, run `npm run db:reset`, which **deletes all local data**.

| Command | What it does |
|---|---|
| `npm run dev:api` / `npm run dev:web` | Start one app in watch mode |
| `npm run build` | Build both apps |
| `npm run lint` | oxlint (api) and angular-eslint (web) |
| `npm run typecheck` | `tsc --noEmit` for both apps |
| `npm test` | Unit tests (Vitest) for both apps |
| `npm run test:e2e` | API end-to-end tests |
| `npm run format` / `npm run format:check` | Prettier, with the shared root config |
| `npm run db:up` / `npm run db:down` | Start / stop the Postgres container (data is kept) |
| `npm run db:reset` | Delete the data volume and start fresh |
| `npm run db:psql` | Open `psql` on `idiomar_dev` |
| `npm run db:migrate` | Apply Prisma migrations to `idiomar_dev` (and create one if `schema.prisma` changed) |
| `npm run db:status` | Show which migrations are applied |
| `npm run db:seed` | Fill an empty `idiomar_dev` with demo data |
| `npm run api:types` | Regenerate the OpenAPI document (`apps/api/openapi.json`) and the Angular types from it, after changing a controller or DTO |

To run a command in one app, use `-w`, for example `npm run test -w @idiomar/api`.

### API conventions

- **Routes:** every endpoint is under `/api` (for example http://localhost:3000/api/health).
- **Docs:** Swagger UI at http://localhost:3000/docs and the OpenAPI document at `/docs-json`, in development and staging; production (`NODE_ENV=production`) does not serve them.
- **Configuration:** the API validates its environment variables at startup ([env.validation.ts](apps/api/src/core/config/env.validation.ts)); see [apps/api/.env.example](apps/api/.env.example).
- **Errors:** every error body is `{ statusCode, error, code, message, details? }`. `code` is a stable identifier (e.g. `LESSON_OVERLAP`, `VALIDATION_FAILED`) for the client to switch on; `details` lists invalid fields.
- **Times:** instants travel as ISO 8601 strings with an offset and are returned in UTC (`2026-12-11T13:00:00.000Z`); each user's IANA time zone is used only for display and for local days and weeks.
- **Money:** amounts are strings with two decimals (`"45.00"`), never JSON numbers.
- **Types for the frontend:** import them from [api.types.ts](apps/web/src/app/core/api/api.types.ts), generated from the OpenAPI document. CI fails if they are out of date.

### CI

[GitHub Actions](.github/workflows/ci.yml) runs on every pull request and on pushes to `main`. It has two jobs: one runs the format check, lint, typecheck, unit tests and build, and checks that the generated API types are up to date; the other runs the API e2e tests against a Postgres 18 service container.

---

## 🚀 Quick Links & Key Documents

* 📕 **Academic Specification v2 (Profesor / Cátedra):** [especificacion-modulos-der-diccionario.html](docs/especificacion-modulos-der-diccionario.html) — Listado de módulos, DER y Diccionario de Datos | [Markdown](docs/especificacion-modulos-der-diccionario.md)
* 🧱 **PostgreSQL DDL:** [esquema-fisico-ddl.html](docs/esquema-fisico-ddl.html)
* 📋 **Project Charter:** [acta-de-constitucion-del-proyecto.html](docs/acta-de-constitucion-del-proyecto.html)
* 📝 **Change Log:** [registro-de-cambios.html](docs/registro-de-cambios.html)
* 🏗️ **Technical Architecture:** [tech-stack-justification.md](docs/tech-stack-justification.md)
* 🗄️ **Database Schema & Dictionary:** [data-dictionary.md](docs/data-dictionary.md)
* 📊 **Architecture Diagrams (C4 & Sequence):** [diagrams/README.md](docs/diagrams/README.md)
* 🎨 **Brand Identity Board:** [design/brand/branding-sheet.html](docs/design/brand/branding-sheet.html)
* 🏠 **Home Dashboard Wireframe:** [design/wireframes/wireframes-home.html](docs/design/wireframes/wireframes-home.html)
* 🖥️ **Lessons Wireframe:** [design/wireframes/wireframes-lessons.html](docs/design/wireframes/wireframes-lessons.html)
* 👥 **Students & Billing Wireframe:** [design/wireframes/wireframes-students.html](docs/design/wireframes/wireframes-students.html)
