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

| Command | What it does |
|---|---|
| `npm run dev:api` / `npm run dev:web` | Start one app in watch mode |
| `npm run build` | Build both apps |
| `npm run lint` | oxlint (api) and angular-eslint (web) |
| `npm run typecheck` | `tsc --noEmit` for both apps |
| `npm test` | Unit tests (Vitest) for both apps |
| `npm run test:e2e` | API end-to-end tests |
| `npm run format` / `npm run format:check` | Prettier, with the shared root config |

To run a command in one app, use `-w`, for example `npm run test -w @idiomar/api`.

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
