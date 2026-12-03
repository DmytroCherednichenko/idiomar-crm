# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this repository is

IDIOMAR (idiom.ar) is a CRM for independent language tutors. It is a university capstone project (*Trabajo Final de Graduación*) by Axel Ramos and Dmytro Cherednichenko. The repository is currently **documentation and design only**: there is no application code, package manifest, build, lint or test setup yet. All work happens in `docs/`.

Planned stack (see `docs/tech-stack-justification.md`): Angular SPA, NestJS modular monolith, PostgreSQL with Prisma, local JWT authentication (Google OAuth is future scope). Backend modules: Identity & Access, Student Management, Scheduling, Pedagogic, Billing & Analytics, plus shared Notification and Data Access services. The schedule and budget come from the project charter (`acta-de-constitucion-del-proyecto.html`): a 480 person-hour estimate; backend core due 2026-12-28, integrated MVP and scope freeze 2027-01-19, final defense 2027-02-02.

## Languages and audience

- Academic deliverables for the professor are in **Spanish**: `especificacion-modulos-der-diccionario.*`, `esquema-fisico-ddl.html`, `registro-de-cambios.html` and `acta-de-constitucion-del-proyecto.html`.
- Technical working docs are in **English**: `tech-stack-justification.md`, `data-dictionary.md`, `diagrams/`, `design/`.
- Claims in the docs are deliberately hedged. For example, Prisma "reduces" SQL injection risk but does not "eliminate" it, and the 99% availability figure is a target, not a provider guarantee. Keep that tone, and don't add absolute guarantees.

## The data model is duplicated: keep the copies in sync

The same domain model (tables, enums, constraints, payment flow) appears in several places, and they drift:

1. `docs/especificacion-modulos-der-diccionario.html` is the **source of truth** and the v2 document for professor review: module list, ERD and data dictionary. `docs/esquema-fisico-ddl.html` holds the PostgreSQL DDL (tables, constraints, triggers, indexes) as a reference; it is not a review deliverable. Keep the two consistent.
2. `docs/registro-de-cambios.html` is the change log of design decisions (Issue 1.x for fixes, Aclaración 2.x for clarifications). Each entry lists the sections it affects. **When you change the model in the spec, add an entry here.**
3. Copies derived from those two files, which must be updated when they change:
   - `docs/especificacion-modulos-der-diccionario.md`: a Spanish Markdown version of the review document.
   - `docs/data-dictionary.md`: an English version of the data dictionary, plus the trigger behaviour and the reconciliation query.
   - `docs/diagrams/01-erd.mmd`: the ERD from section 2 of the review document.
4. `docs/diagrams/README.md` embeds each `.mmd` file inline in a ```` ```mermaid ```` block. When you edit a `.mmd` file, update the copy in the README too.

MVP scope, as defined in the review document and the diagrams:
- local email/password authentication only;
- an internal calendar, with meeting URLs entered by hand;
- in-platform notifications only;
- USD only.

Email verification, Google sign-in, Google Calendar/FreeBusy/Meet and Resend are future integrations, out of the MVP. Observación 3.1 in the change log records this decision.

## Key domain rules (the reasoning is spread across several files)

- **Charges:** finishing a billable lesson (`completed_lesson`), or a late cancellation by the student (`late_cancellation`), creates exactly one immutable charge. Its amount is a snapshot of the rate at that time. The lesson status update and the charge insert happen in **one synchronous transaction**, not through a domain event. Amount corrections go into an append-only `charge_adjustments` ledger: the net amount is `amount_due + SUM(amount_delta)`.
- **Payments:** payments happen off-platform (PayPal, Wise, cash). A `payment_report` from a student is optional and never changes credit by itself. A `payment` is a tutor-verified, immutable record, and the tutor may record one without any report.
- **FIFO allocation:** pooled credit settles the oldest open charge (ordered by `charged_at`, then `id`) **only if it covers the full charge**. A charge is never left partially paid. Leftover money stays in `student_billing_accounts.unallocated_credit`, a cache that is updated in the same transaction under `SELECT ... FOR UPDATE` and can be reconciled against payments minus allocations. Composite foreign keys stop allocations from crossing students or currencies.
- **Ownership:** the tutor of a lesson comes from `student_profiles.tutor_id`. Lessons have no `tutor_id` column, for 3NF. Authorization is role-based **and** scoped to the records the user owns. Angular route guards only affect the UI.
- **Deletion:** profiles are archived or anonymized (`anonymizeStudent`), never hard-deleted, so the financial history stays intact (Argentine Ley 25.326 and ARCA/AFIP obligations).
- **Times:** stored as UTC in `TIMESTAMPTZ`, with an IANA timezone for each user.

## Design assets

- `docs/design/brand/brand-guidelines.md` defines the colour tokens (Valencia Flame `#FF7A30` for primary actions, Oxford Slate `#465C88`, Parchment Stone `#E9E3DF` as the background) and the `idiom` + orange `ar` wordmark.
- The wireframes are standalone HTML files that load Tailwind from a CDN. `wireframes.md` specifies them. Open them directly in a browser; there is no build step.
- The spec HTML files load Mermaid from `/tmp/mermaid.min.js`. Diagrams render only if that file exists locally.
