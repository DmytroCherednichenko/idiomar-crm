# IDIOMAR - Technology Stack Justification

**Project:** CRM para Tutores de Idiomas Independientes IDIOMAR 
**Authors:** Axel Ramos & Dmytro Cherednichenko  
**Document Type:** Technical & Architectural Evaluation (Proyecto Final de Graduación)

---

## 1. Executive Summary & Constraints

The architectural choices for **IDIOMAR** were determined by balancing academic rigor, software engineering best practices, and the concrete operational constraints defined in the project charter (*Acta de Constitución del Proyecto*):

* **Human Resource Budget:** a planning estimate of 480 person-hours for the MVP (240 per developer; reasonable range 420–500): about 29–30 hours/week per developer until the scope freeze on January 19, 2027, then about 20 hours/week per developer for QA, deployment and defense preparation.
* **Delivery Deadline:** February 2, 2027 (Charter, ERD, module list and data dictionary approval: Dec 4, 2026; backend core and critical API: Dec 28, 2026; integrated MVP and scope freeze: Jan 19, 2027; end-to-end QA and release candidate: Jan 29, 2027; system and report ready for the defense: Feb 2, 2027).
* **Key Performance Indicators (KPIs):**
  * **Availability target:** at least **99%** during the monitored pilot period, excluding planned maintenance; report observed availability rather than treating this as a provider guarantee.
  * **Page-load target:** the **95th percentile** of calendar, history, and vocabulary view loads should be **under 1.5 seconds** in the test deployment with representative data, measured from navigation until primary content is available.
  * **Critical-flow validation target:** **100%** of defined test scenarios for roles and student management, scheduling, lesson recording, homework, and payment processing with FIFO and adjustments should pass without blocking defects before the release candidate. This is scenario pass rate, not code coverage.

---

## 2. Frontend Architecture: Angular (TypeScript)

### 2.1 Why Angular for a Tutor CRM?
While consumer websites often opt for React/Next.js for search engine optimization (SEO), **IDIOMAR is an authenticated internal web application (CRM/Dashboard)**. Angular provides distinct advantages for this domain:

1. **Robust Form Handling (`ReactiveFormsModule`):**
   * Language tutoring CRMs are form-intensive (recording post-class summaries, submitting homework, configuring custom hourly rates, dynamic vocabulary inputs, and vacation payment adjustments).
   * Angular's reactive forms provide built-in validation, dynamic form arrays, and type-safe control models out of the box, reducing third-party dependency fragmentation.
2. **Standardized Role-Based Navigation (`CanActivate` Guards):**
   * The platform requires strict isolation between **Tutor** views (revenue metrics, review queues, student pricing) and **Student** views (personal deck, homework submissions).
   * Angular route guards can control client-side navigation for each role. They are a user-interface measure, not a security boundary; the backend must independently authorize requests.
3. **Standardized Architecture & Maintainability:**
   * Angular includes dependency injection, compilation checks, and established design patterns. These conventions can reduce variation in implementation, but do not eliminate dependency changes or guarantee maintainability; those outcomes depend on project practices.
4. **Modern Architecture (Signals & Standalone Components):**
   * Angular's standalone components reduce the need to organize features through `NgModules`, while signals provide a reactive state mechanism. Rendering performance depends on implementation and should be measured against the project's page-load target under representative test conditions.

---

## 3. Backend Architecture: Node.js / NestJS (Modular Monolith)

### 3.1 Why NestJS & TypeScript?
1. **Architectural Symmetry with Angular:**
   * NestJS was intentionally designed around the same design patterns as Angular (controllers, providers, modules, dependency injection, and decorators).
   * Similar patterns and TypeScript use can make it easier to share selected types and coordinate API contracts. Runtime validation is still required for data received over HTTP.
2. **Modular Monolith Pattern (Bounded Contexts):**
   * The system is structured as a **Modular Monolith**, with modules deployed together rather than as separate microservices.
   * Business logic is grouped into modules (`IdentityModule`, `PedagogicModule`, `SchedulingModule`, `BillingModule`, `NotificationModule`) using DDD-inspired boundaries. The code structure and dependency rules must be maintained for those boundaries to remain effective.
3. **Single Deployable Unit:**
   * A single deployable unit requires fewer independently deployed services than a microservice design. It does not by itself ensure the **99% availability target** or a particular hosting cost; both depend on provider, configuration, monitoring, and usage.

---

## 4. Persistence Layer: PostgreSQL & Prisma ORM

### 4.1 Database Engine: PostgreSQL
1. **Relational Integrity and Transaction Support:**
   * PostgreSQL transactions provide ACID properties for operations placed within a transaction. The application must group related writes and use appropriate constraints or locks to address concurrent reservations and billing updates.
2. **Timezone Accuracy (`TIMESTAMPTZ`):**
   * `TIMESTAMPTZ` stores instants, while IANA timezone identifiers support conversion for display and scheduling. Correct handling of recurring local times and daylight-saving transitions also depends on application logic and should be covered by tests.
3. **Check Constraints & Enums:**
   * Database constraints can reject invalid values for the rules explicitly represented in the schema (such as credit bounds, CEFR levels, and lesson duration). They do not prevent every form of data corruption or replace application validation.

### 4.2 ORM Layer: Prisma
* **Generated Client Types:** Prisma generates statically typed client models from `schema.prisma` for use during compilation. External input still requires runtime validation before it is used.
* **Declarative Schema & Automated Migrations:** Prisma Migrate records schema changes as versioned SQL migrations. Reproducibility depends on applying the same migration sequence and compatible environment.
* **Developer Productivity & Query Safety:** Prisma parameterizes values in supported ORM operations, which reduces SQL injection risk and provides auto-completion and compile-time checks for generated relational queries. Manually written SQL still requires parameterization and review; the ORM does not eliminate injection or syntax-error risk.

---

## 5. Scope Boundary & External Integrations

To honor the project charter's *Exclusiones (Fuera de Alcance V1)* and complete development within the planned 480 person-hours, third-party integrations were strategically bounded:

| Component | Architecture Decision | Justification |
| :--- | :--- | :--- |
| **Authentication** | **Local credentials (JWT) in MVP; Google OAuth 2.0 as future integration** | Tutors and students register and sign in with email and password. Students join only through a tutor's invitation, accepted with a single-use code from a local account whose normalized email matches the invited address. Email verification is not part of the MVP and is a possible future integration. Google sign-in (Google Identity Services) could later reduce onboarding friction for students. |
| **Payments** | **Manual Verification Handshake** (Off-platform PayPal / Wise / Cash) | Avoids integrating an in-platform card processor in the MVP. It does not remove all legal, security, or operational obligations for handling payment information. |
| **Video Calls** | **Manual URLs in MVP; automatic URL creation as future integration** | The MVP stores externally hosted meeting URLs and does not implement its own video-call service. Automatic Google Meet link creation would depend on the future Calendar/Meet integration. |
| **Calendar Sync** | **Internal calendar in MVP; Google Calendar/FreeBusy as future integration** | IDIOMAR lesson records remain the source of truth in the MVP. A future integration could send lesson changes to Google Calendar and read FreeBusy availability; delivery timing, API limits, and synchronization behavior would need validation. |
| **Email Service** | **In-platform notices in MVP; transactional email (Resend) as future integration** | The MVP shows notices inside the platform and sends no email. Resend is a possible future provider for transactional email; delivery latency, availability, quotas and pricing depend on the provider and selected plan. |

---

## 6. Summary of Architectural Alignment

```
┌─────────────────────────────────────────────────────────────┐
│                     IDIOMAR (idiom.ar)                      │
├──────────────────────────────┬──────────────────────────────┤
│ Frontend                     │ Angular (TypeScript, SPA)    │
│ Backend                      │ Node.js / NestJS (Mod-Mono)  │
│ Language                     │ TypeScript (End-to-End)      │
│ Database                     │ PostgreSQL (Prisma ORM)      │
│ Authentication               │ Local (JWT); Google = future │
│ Architecture Pattern         │ Modular Monolith / DDD       │
│ Calendar                     │ Internal; GCal = future      │
│ Video Calls                  │ Manual URL; Meet = future    │
│ Notifications                │ In-app; Resend = future      │
│ Payment Processing           │ Manual Ledger Verification   │
│ Target Infrastructure        │ Dockerized PaaS / VPS        │
└──────────────────────────────┴──────────────────────────────┘
```
