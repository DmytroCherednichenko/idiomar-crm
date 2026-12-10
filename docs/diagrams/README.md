# IDIOMAR (idiom.ar) - Architecture & Database Diagrams

This directory contains the visual specifications for the **IDIOMAR** (idiom.ar) system (Proyecto Final de Graduación).

---

## 1. Entity-Relationship Diagram (ERD)
File: [01-erd.mmd](./01-erd.mmd)

The source of truth for this model is section 2 of [especificacion-modulos-der-diccionario.html](../especificacion-modulos-der-diccionario.html); the full PostgreSQL DDL is in [esquema-fisico-ddl.html](../esquema-fisico-ddl.html). The tutor of a lesson is derived through `lessons.student_id → student_profiles.tutor_id`; lessons have no `tutor_id` column. The trigger `trg_lessons_prevent_tutor_overlap` rejects overlapping non-canceled lessons for the same tutor with SQLSTATE `23P01`, which the backend maps to HTTP `409 Conflict`; it adds no entities or columns.

```mermaid
erDiagram
    USERS ||--o| STUDENT_PROFILES : "has"
    USERS ||--o| TUTOR_PROFILES : "has"
    USERS o|--o{ STUDENT_INVITATIONS : "accepts"
    TUTOR_PROFILES ||--o{ STUDENT_PROFILES : "mentors"
    TUTOR_PROFILES ||--o{ STUDENT_INVITATIONS : "issues"

    STUDENT_PROFILES ||--o{ LESSONS : "attends"
    USERS o|--o{ LESSONS : "cancels"
    LESSONS o|--o| LESSONS : "rescheduled from"

    STUDENT_PROFILES ||--o{ CHARGES : "owes"
    LESSONS ||--o| CHARGES : "creates"
    CHARGES ||--o{ CHARGE_ADJUSTMENTS : "adjusted by"
    TUTOR_PROFILES ||--o{ CHARGE_ADJUSTMENTS : "records"
    STUDENT_PROFILES ||--o{ PAYMENT_REPORTS : "may report"
    TUTOR_PROFILES o|--o{ PAYMENT_REPORTS : "resolves"
    STUDENT_PROFILES ||--o{ PAYMENTS : "has confirmed"
    TUTOR_PROFILES ||--o{ PAYMENTS : "records"
    PAYMENT_REPORTS o|--o| PAYMENTS : "may be confirmed as"
    PAYMENTS ||--o{ PAYMENT_ALLOCATIONS : "funds"
<<<<<<< HEAD
=======
    PAYMENTS ||--o| PAYMENT_VOIDS : "may be voided by"
    TUTOR_PROFILES ||--o{ PAYMENT_VOIDS : "records"
>>>>>>> origin/main
    CHARGES ||--o{ PAYMENT_ALLOCATIONS : "settled by"
    STUDENT_PROFILES ||--o{ STUDENT_BILLING_ACCOUNTS : "has currency credit"

    LESSONS ||--o{ HOMEWORK : "assigns"
    LESSONS ||--o{ VOCABULARY_ITEMS : "introduces"
    STUDENT_PROFILES ||--o{ HOMEWORK : "completes"
    STUDENT_PROFILES ||--o{ VOCABULARY_ITEMS : "learns"

    USERS {
        uuid id PK
        string email UK
        string password_hash "required for MVP local auth"
        string google_id UK "nullable, future Google sign-in"
        string auth_provider "local in MVP; google future"
        string full_name
        string role "tutor | student"
        string timezone "IANA timezone e.g. America/Argentina/Buenos_Aires"
        timestamp created_at
        timestamp updated_at
    }

    STUDENT_PROFILES {
        uuid user_id PK, FK
        uuid tutor_id FK
        string target_language
        string cefr_level "VARCHAR(2), A1 to C2"
        decimal hourly_rate "Agreed rate used for new charges"
        string currency "USD in MVP; future multi-currency"
        text learning_goals "nullable"
        string status "active | archived"
    }

    STUDENT_INVITATIONS {
        uuid id PK
        uuid tutor_id FK
        string invitee_email "normalized email"
        string code_hash UK "SHA-256 of single-use code"
        string target_language
        decimal hourly_rate
        string currency
        string status "pending | accepted | revoked | superseded | expired"
        timestamp created_at
        timestamp expires_at
        uuid accepted_by_user_id FK "nullable"
        timestamp accepted_at "nullable"
        timestamp updated_at
    }

    TUTOR_PROFILES {
        uuid user_id PK, FK
        text bio "nullable"
        decimal default_hourly_rate "nullable"
        string default_currency "USD in MVP; future multi-currency"
        text payment_instructions "e.g. PayPal email, bank IBAN, payment notes"
        text google_refresh_token "nullable; future Google Calendar integration"
        string google_calendar_id "future Google Calendar integration"
        int paid_cancellation_cutoff_hours "default 24; configurable"
    }

    CHARGES {
        uuid id PK
        uuid lesson_id FK, UK
        uuid student_id FK
        string charge_type "completed_lesson | late_cancellation"
        decimal amount_due
        string currency
        timestamp charged_at
    }

    CHARGE_ADJUSTMENTS {
        uuid id PK
        uuid charge_id FK
        string adjustment_type "correction | reversal"
        decimal amount_delta "signed"
        text reason
        uuid created_by_tutor_id FK
        timestamp created_at
    }

    PAYMENT_REPORTS {
        uuid id PK
        uuid student_id FK
        decimal reported_amount "nullable"
        string reported_currency "nullable"
        string payment_method "nullable"
        text student_note "nullable"
        string status "pending | recorded | dismissed"
        timestamp created_at
        uuid resolved_by_tutor_id FK "nullable"
        timestamp resolved_at "nullable"
        text tutor_note "nullable"
    }

    PAYMENTS {
        uuid id PK
        uuid student_id FK
        uuid payment_report_id FK, UK "nullable"
        uuid verified_by_tutor_id FK
        decimal verified_amount
        string currency
        string payment_method "nullable"
        timestamp verified_at
        text tutor_note "nullable"
    }

<<<<<<< HEAD
=======
    PAYMENT_VOIDS {
        uuid payment_id PK, FK
        text reason
        uuid voided_by_tutor_id FK
        timestamp voided_at
    }

>>>>>>> origin/main
    PAYMENT_ALLOCATIONS {
        uuid payment_id PK, FK
        uuid charge_id PK, FK
        uuid student_id FK
        string currency
        decimal amount_applied
        timestamp allocated_at
        timestamp updated_at
    }

    STUDENT_BILLING_ACCOUNTS {
        uuid student_id PK, FK
        string currency PK
        decimal unallocated_credit "transactionally maintained summary"
        timestamp updated_at
    }

    LESSONS {
        uuid id PK
        uuid student_id FK
        uuid rescheduled_from_lesson_id FK "nullable, same student"
        timestamp start_time
        int duration_minutes
        string status "scheduled | completed | canceled"
        int paid_cancellation_cutoff_hours "snapshot at booking"
        timestamp canceled_at "nullable"
        uuid canceled_by_user_id FK "nullable"
        text cancellation_reason "nullable"
        string meeting_url "manually entered external meeting URL"
        string google_event_id "nullable; future Google Calendar integration"
        text lesson_summary
        timestamp created_at
    }

    HOMEWORK {
        uuid id PK
        uuid lesson_id FK "required, same student"
        uuid student_id FK
        text title
        text instructions
        date due_date
        string status "pending | submitted | reviewed"
        text student_submission "Text or links to Google Docs/Drive"
        text teacher_feedback
        timestamp submitted_at "nullable"
        timestamp reviewed_at "nullable"
        timestamp created_at
    }

    VOCABULARY_ITEMS {
        uuid id PK
        uuid student_id FK
        uuid lesson_id FK "required, same student"
        string term
        string translation
        text context_sentence
        string category "e.g. grammar, travel, business"
        string mastery_status "new | learning | mastered"
        int review_count "default 0"
        timestamp created_at
    }
```

---

## 2. C4 Level 2: Container Diagram
File: [02-c4-level2-containers.mmd](./02-c4-level2-containers.mmd)

```mermaid
flowchart TD
    %% Styling definitions
    classDef person fill:#08427b,stroke:#052e56,color:#ffffff,stroke-width:2px;
    classDef container fill:#1168bd,stroke:#0b4884,color:#ffffff,stroke-width:2px;
    classDef database fill:#1168bd,stroke:#0b4884,color:#ffffff,stroke-width:2px;
    classDef external fill:#888888,stroke:#555555,color:#ffffff,stroke-width:2px;
    classDef boundary fill:#f9f9f9,stroke:#999999,stroke-width:2px,stroke-dasharray: 5 5;

    %% Actors
    Tutor["fa:fa-user Tutor\n[Person]\nIndependent language instructor managing classes, payments, and students"]:::person
    Student["fa:fa-user Student\n[Person]\nLanguage learner attending lessons, reviewing vocabulary, and reporting payments"]:::person

    %% External Systems Out of Scope / Third-party
    subgraph ExternalServices["External Systems & Channels"]
        GoogleAuth["Google Identity Platform\n[Future integration - out of MVP]\nGoogle OAuth 2.0 / OpenID Connect"]:::external
        GoogleCalendar["Google Calendar API\n[Future integration - out of MVP]\nCalendar sync, FreeBusy availability, and Meet creation"]:::external
        EmailService["Email Service Provider (Resend)\n[Future integration - out of MVP]"]:::external
        MeetingPlatform["Video Conferencing\n[External service; link entered manually in MVP]\nGoogle Meet / Zoom"]:::external
        PaymentChannels["Payment Channels\n[External: PayPal / Wise / Banks]\nOff-platform monetary transfers executed directly by users"]:::external
    end

    %% Main System Boundary
    subgraph IDIOMARSystem["System Boundary: IDIOMAR (idiom.ar)"]
        WebApp["Web Application (SPA)\n[Container: Angular / TypeScript, FullCalendar Angular]\nDelivers dashboards, glossary decks, internal lesson calendar, and payment management"]:::container

        ApiServer["API & Application Server\n[Container: Node.js / NestJS or Express, TypeScript]\nHandles business logic, local auth/JWT verification, FIFO billing, and vocabulary search"]:::container

        Database[("Relational Database\n[Container: PostgreSQL]\nStores users, profiles, lessons, homework, vocabulary cards, and payment logs")]:::database
    end

    %% User Interactions
    Tutor -->|"Views dashboard, schedules classes, confirms payments, and logs vocabulary via HTTPS"| WebApp
    Student -->|"Views schedule and glossary deck; may optionally report a payment via HTTPS"| WebApp

    %% Frontend to Backend
    WebApp -->|"Makes API requests\n[HTTPS / JSON / REST]"| ApiServer

    %% Backend to Database
    ApiServer -->|"Reads and writes domain data\n[TCP / SQL via Prisma ORM]"| Database

    %% Backend to External
    ApiServer -.->|"Future email delivery\n[HTTPS / REST API]"| EmailService
    ApiServer -.->|"Future calendar sync, FreeBusy, and Meet creation\n[HTTPS / REST API v3]"| GoogleCalendar
    GoogleCalendar -.->|"Future read-only FreeBusy windows\n[Google Calendar FreeBusy API]"| ApiServer
    ApiServer -.->|"Future Google sign-in token verification\n[HTTPS / OAuth 2.0]"| GoogleAuth

    %% External Redirects / Off-platform actions
    WebApp -.->|"Future OAuth 2.0 / Google Sign-In flow\n[HTTPS]"| GoogleAuth
    GoogleAuth -.->|"Future OAuth response\n[HTTPS]"| WebApp
    WebApp -.->|"Redirects / opens video room URL\n[HTTPS]"| MeetingPlatform
    Student -.->|"Transfers funds off-platform\n[PayPal, Wise, Cash]"| PaymentChannels
    Tutor -.->|"Checks balance / verifies incoming transfer"| PaymentChannels
```

---

## 3. C4 Level 3: Component Diagram (Modular Monolith Backend)
File: [03-c4-level3-components.mmd](./03-c4-level3-components.mmd)

```mermaid
flowchart TD
    classDef client fill:#1168bd,stroke:#0b4884,color:#ffffff,stroke-width:2px;
    classDef module fill:#2d74da,stroke:#1a4d99,color:#ffffff,stroke-width:2px;
    classDef shared fill:#4a8fe7,stroke:#2b6bb8,color:#ffffff,stroke-width:2px;
    classDef db fill:#1168bd,stroke:#0b4884,color:#ffffff,stroke-width:2px;
    classDef external fill:#888888,stroke:#555555,color:#ffffff,stroke-width:2px;
    classDef boundary fill:#f8f9fa,stroke:#707070,stroke-width:2px,stroke-dasharray: 5 5;

    Client["Web App Frontend (Angular SPA)\n[Container]"]:::client

    subgraph ModularMonolith["API Application Server (Modular Monolith) [Container: Node.js / NestJS or Express]"]

        ApiGateway["API Routing & Controllers Layer\n(Route Handlers / Auth Middleware)"]:::shared

        subgraph CoreModules["Bounded Business Modules"]
            AuthMod["Identity & Access Module\n• Local auth & JWT (MVP)\n• Google OAuth (future, out of MVP)\n• User and role management\n• Role-based guards (Tutor vs Student)"]:::module

            StudentManagementMod["Student Management Module\n• Invitations and onboarding\n• Profile and tariff editing\n• Archive and reactivate students"]:::module

            PedagogicMod["Pedagogic Module\n• Glossary deck & Flashcards\n• Vocabulary mastery tracking\n• Homework assignment & review"]:::module

            SchedulingMod["Scheduling Module\n• Internal booking & rescheduling (MVP)\n• Timezone normalization\n• Google Calendar / Meet (future, out of MVP)"]:::module

            BillingMod["Billing & Analytics Module\n• Payment confirmation handshake\n• Lesson credit ledger calculation\n• Tutor net charges earned & KPI dashboard"]:::module
        end

        subgraph SharedInfrastructure["Shared Infrastructure"]
            NotificationMod["Notification Service\n• In-app cues from existing records (MVP)\n• Resend email (future, out of MVP)"]:::shared
            DataAccess["Data Access Layer\n(Prisma ORM)\n• Repositories & Connection Pool"]:::shared
        end
    end

    Database[("PostgreSQL Database\n[Container]")]:::db
    EmailService["Email Service (Resend)\n[Future integration - out of MVP]"]:::external
    GoogleCalendar["Google Calendar API (v3)\n[Future integration - out of MVP]"]:::external
    GoogleAuth["Google Identity Platform\n[Future integration - out of MVP]"]:::external

    %% Inbound requests
    Client -->|"HTTPS / REST API Requests"| ApiGateway

    %% Gateway to Modules
    ApiGateway --> AuthMod
    ApiGateway --> StudentManagementMod
    ApiGateway --> PedagogicMod
    ApiGateway --> SchedulingMod
    ApiGateway --> BillingMod

    %% Synchronous cross-module call for lesson completion and charge creation
    SchedulingMod -->|"Complete lesson and create charge\nwithin one DB transaction"| BillingMod
    BillingMod -.->|"In-app status cue"| NotificationMod
    SchedulingMod -.->|"In-app status cue"| NotificationMod

    %% Data layer connections
    AuthMod --> DataAccess
    StudentManagementMod --> DataAccess
    PedagogicMod --> DataAccess
    SchedulingMod --> DataAccess
    BillingMod --> DataAccess

    DataAccess -->|"SQL / TCP Connections"| Database

    %% External outputs
    NotificationMod -.->|"Future email delivery"| EmailService
    SchedulingMod -.->|"Future calendar sync / Meet creation\n[HTTPS / OAuth 2.0]"| GoogleCalendar
    AuthMod -.->|"Future Google sign-in\n[HTTPS / OAuth 2.0]"| GoogleAuth
```

---

## 4. UML Sequence Diagram: Lesson Lifecycle (Scheduling, Completion & Cancellation)
File: [04-sequence-lesson-lifecycle.mmd](./04-sequence-lesson-lifecycle.mmd)

Each tutor sets `paid_cancellation_cutoff_hours` (24 by default), which is copied to the lesson at booking. A cancellation or reschedule started by the student when `canceled_at >= start_time - paid_cancellation_cutoff_hours * INTERVAL '1 hour'` creates a `late_cancellation` charge for the full session price (`hourly_rate × duration_minutes / 60`) in the same transaction. Cancellations and reschedules started by the tutor, or by the student before the cutoff, are never charged. Rescheduling cancels the original lesson and inserts a new one linked through `rescheduled_from_lesson_id`.

```mermaid
sequenceDiagram
    autonumber
    actor Tutor as Tutor (Browser)
    participant UI as Angular SPA (Frontend)
    participant API as API Gateway / Router
    participant Sched as Scheduling Module
<<<<<<< HEAD
    participant GCal as Google Calendar API (future; out of MVP)
=======
    participant GCal as Google Calendar API (future#59; out of MVP)
>>>>>>> origin/main
    participant Ped as Pedagogic Module
    participant Bill as Billing Module
    participant DB as PostgreSQL Database
    participant Notif as Notification Service
    actor Student as Student (Browser)

    %% ==========================================
    %% PHASE 1: SCHEDULING A LESSON
    %% ==========================================
    rect rgb(240, 248, 255)
        note over Tutor, Student: PHASE 1: Scheduling a Lesson
        Tutor->>UI: Selects Student, Date/Time, Duration & enters external Meeting URL manually
        UI->>API: POST /api/lessons {student_id, start_time, duration, meeting_url}
        API->>Sched: scheduleLesson(dto)
        
        Sched->>DB: Read tutor's paid_cancellation_cutoff_hours (default 24)
        DB-->>Sched: Current cancellation cutoff

<<<<<<< HEAD
        opt Future integration (Google Calendar sync; out of MVP)
=======
        opt Future integration (Google Calendar sync#59; out of MVP)
>>>>>>> origin/main
            Sched->>GCal: POST /events (sync event and optionally create Meet room)
            GCal-->>Sched: 200 OK {id: google_event_id, hangoutLink: meeting_url}
        end
        
        Sched->>DB: INSERT lesson (status = 'scheduled', manual meeting_url, cutoff snapshot, google_event_id = NULL in MVP)
        Note over DB: trg_lessons_prevent_tutor_overlap locks the tutor row and rejects overlapping non-canceled lessons
        alt Overlap with another lesson of the same tutor
            DB-->>Sched: Error SQLSTATE 23P01
            Sched-->>API: 409 Conflict
            API-->>UI: 409 Conflict (JSON)
            UI-->>Tutor: Shows schedule conflict warning
        else No overlap
            DB-->>Sched: Lesson record created (id: uuid)
        end
        
        Sched-)Notif: emit LessonScheduledEvent(lessonDetails)
        Notif--)Student: Show in-platform class status cue
<<<<<<< HEAD
        opt Future email integration (Resend; out of MVP)
=======
        opt Future email integration (Resend#59; out of MVP)
>>>>>>> origin/main
            Notif--)Student: Send email notification with meeting link
        end
        
        Sched-->>API: 201 Created (LessonDTO)
        API-->>UI: 201 Created (JSON)
        UI-->>Tutor: Displays confirmed lesson on Calendar
    end

    %% ==========================================
    %% PHASE 2: LESSON EXECUTION & COMPLETION
    %% ==========================================
    rect rgb(245, 255, 245)
        note over Tutor, Student: PHASE 2: Completing Lesson & Post-Class Logging
        Tutor->>UI: Clicks "Complete Lesson" & fills recap, new vocab words, optional homework
        UI->>API: POST /api/lessons/{id}/complete {summary, vocab_items, homework}
        API->>Sched: completeLesson(id, completionData)
        
        Sched->>DB: BEGIN transaction, lock lesson, confirm it is scheduled and its end time has passed
        Sched->>DB: UPDATE lessons SET status = 'completed', summary = ... WHERE id = ...
        DB-->>Sched: Lesson updated
        
        %% Step 2A: Pedagogic Logging
        opt If new vocabulary items provided
            Sched->>Ped: recordVocabulary(student_id, lesson_id, vocab_items)
            Ped->>DB: INSERT INTO vocabulary_items (terms, translations, category)
            DB-->>Ped: Vocab entries persisted
        end
        
        opt If homework assigned
            Sched->>Ped: assignHomework(lesson_id, student_id, homeworkData)
            Ped->>DB: INSERT INTO homework (title, instructions, due_date)
            DB-->>Ped: Homework record persisted
        end

        %% Step 2B: Charge Creation & Credit Allocation
        Sched->>Bill: createCharge(lesson, 'completed_lesson', hourly_rate, USD)
        Note over Bill: No charge is created when the calculated amount is 0
        Bill->>DB: Lock or create student billing account, INSERT one immutable charge (charge_type = 'completed_lesson')
        Bill->>DB: Settle oldest USD charges FIFO only when USD credit covers each charge in full
        Bill->>DB: Persist allocations and decrement cached credit in the same transaction
        DB-->>Bill: Returns paid or unpaid charge status and remaining unallocated credit
        Sched->>DB: COMMIT transaction
        
        %% Step 2C: Notifications
        Sched-)Notif: emit LessonSummaryReadyEvent(student_id, lesson_id)
        Notif--)Student: Show in-platform cue for lesson recap & new vocabulary
        
        Sched-->>API: 200 OK (CompletedLessonDTO)
        API-->>UI: 200 OK (JSON)
        UI-->>Tutor: Updates Dashboard (Hours taught counter incremented)
    end

    %% ==========================================
    %% PHASE 3: CANCELLATION & RESCHEDULING
    %% ==========================================
    rect rgb(255, 245, 238)
        note over Tutor, Student: PHASE 3: Cancellation or Rescheduling (late cancellation charge)
        alt Student cancels or reschedules
            Student->>UI: Clicks "Cancel" or "Reschedule" and enters a reason
        else Tutor cancels or reschedules
            Tutor->>UI: Clicks "Cancel" or "Reschedule" and enters a reason
        end
        UI->>API: POST /api/lessons/{id}/cancel {reason, new_start_time?}
        API->>Sched: cancelLesson(id, actorId, reason, newStartTime?)

        Sched->>DB: BEGIN transaction, lock lesson, confirm it is scheduled
        Sched->>DB: UPDATE lessons SET status = 'canceled', canceled_at = NOW(), canceled_by_user_id, cancellation_reason
<<<<<<< HEAD
        Note over Sched, DB: The row is never deleted; cancellation audit fields are required when status = 'canceled'

        opt Rescheduling
            Sched->>DB: INSERT new lesson (status = 'scheduled', rescheduled_from_lesson_id = original id, same student)
            Note over DB: Overlap trigger applies; a conflict rolls back the whole transaction (409 Conflict)
=======
        Note over Sched, DB: The row is never deleted#59; cancellation audit fields are required when status = 'canceled'

        opt Rescheduling
            Sched->>DB: INSERT new lesson (status = 'scheduled', rescheduled_from_lesson_id = original id, same student)
            Note over DB: Overlap trigger applies#59; a conflict rolls back the whole transaction (409 Conflict)
>>>>>>> origin/main
        end

        alt Started by the student AND canceled_at >= start_time - paid_cancellation_cutoff_hours
            Sched->>Bill: createCharge(lesson, 'late_cancellation', hourly_rate, USD)
            Note over Bill: No charge is created when the calculated amount is 0
            Bill->>DB: Lock or create student billing account
            Bill->>DB: INSERT one immutable charge (charge_type = 'late_cancellation', amount = hourly_rate x duration_minutes / 60)
            Bill->>DB: Settle oldest USD charges FIFO only when credit covers each charge in full
            DB-->>Bill: Returns charge status and remaining unallocated credit
        else Started by the tutor, or before the cutoff
            Note over Sched, Bill: No charge is created
        end
        Sched->>DB: COMMIT transaction

        Sched-)Notif: emit LessonCanceledEvent(lessonId, rescheduledLessonId?, chargeId?)
        Notif--)Student: Show in-platform cue (cancellation, new time and any late cancellation charge)
        Notif--)Tutor: Show in-platform cue when the student canceled or rescheduled

        Sched-->>API: 200 OK (CanceledLessonDTO, new LessonDTO?, ChargeDTO?)
        API-->>UI: 200 OK (JSON)
        UI-->>Tutor: Updates Calendar (original lesson canceled, new lesson shown)
    end
```

---

## 5. UML Sequence Diagram: Homework Lifecycle
File: [05-sequence-homework-lifecycle.mmd](./05-sequence-homework-lifecycle.mmd)

```mermaid
sequenceDiagram
    autonumber
    actor Tutor as Tutor (Browser)
    participant UI as Angular SPA (Frontend)
    participant API as API Gateway / Router
    participant Ped as Pedagogic Module
    participant DB as PostgreSQL Database
    participant Notif as Notification Service
    actor Student as Student (Browser)

    %% ==========================================
    %% PHASE 1: TUTOR ASSIGNS HOMEWORK
    %% ==========================================
    rect rgb(240, 248, 255)
        note over Tutor, Student: PHASE 1: Assigning Homework
        Tutor->>UI: Fills title, instructions, due date (attached to lesson)
        UI->>API: POST /api/homework {lesson_id, student_id, title, instructions, due_date}
        API->>Ped: assignHomework(dto, tutorId)
        
        Ped->>DB: INSERT INTO homework (status = 'pending', created_at = NOW())
        DB-->>Ped: Homework record persisted (id: uuid)
        
        Ped-)Notif: emit HomeworkAssignedEvent(homeworkDetails)
        Notif--)Student: Shows in-platform cue for new homework and due date
        
        Ped-->>API: 201 Created (HomeworkDTO)
        API-->>UI: 201 Created (JSON)
        UI-->>Tutor: Displays assignment in Lesson details
    end

    %% ==========================================
    %% PHASE 2: STUDENT SUBMITS HOMEWORK
    %% ==========================================
    rect rgb(255, 250, 240)
        note over Tutor, Student: PHASE 2: Student Submission
        Student->>UI: Opens Homework tab, writes answer or pastes Google Doc/Drive link
        Student->>UI: Clicks "Submit Homework"
        UI->>API: PUT /api/homework/{id}/submit {student_submission}
        API->>Ped: submitHomework(id, studentId, student_submission)
        
        Ped->>DB: UPDATE homework SET student_submission = ..., status = 'submitted', submitted_at = NOW() WHERE id = ...
        DB-->>Ped: Homework updated
        
        Ped-)Notif: emit HomeworkSubmittedEvent(studentId, homeworkId)
        Notif--)Tutor: Shows in-platform cue for homework submitted for review
        
        Ped-->>API: 200 OK (HomeworkDTO)
        API-->>UI: 200 OK (JSON)
        UI-->>Student: Displays status "Submitted - Awaiting Review"
    end

    %% ==========================================
    %% PHASE 3: TUTOR REVIEWS & PROVIDES FEEDBACK
    %% ==========================================
    rect rgb(245, 255, 245)
        note over Tutor, Student: PHASE 3: Tutor Review & Feedback
        Tutor->>UI: Opens Dashboard -> Clicks "Pending Homework to Correct"
        Tutor->>UI: Reads submission, writes pedagogical feedback
        Tutor->>UI: Clicks "Complete Review"
        UI->>API: PATCH /api/homework/{id}/review {teacher_feedback}
        API->>Ped: reviewHomework(id, tutorId, teacher_feedback)
        
        Ped->>DB: UPDATE homework SET teacher_feedback = ..., status = 'reviewed', reviewed_at = NOW() WHERE id = ...
        DB-->>Ped: Homework updated
        
        Ped-)Notif: emit HomeworkReviewedEvent(studentId, homeworkId)
        Notif--)Student: Shows in-platform cue that feedback is available
        
        Ped-->>API: 200 OK (ReviewedHomeworkDTO)
        API-->>UI: 200 OK (JSON)
        UI-->>Tutor: Dashboard updates (Pending review counter decremented)
    end
```

---

## 6. UML Sequence Diagram: Lesson Charges & Payment Allocation

<<<<<<< HEAD
This agreed flow replaces the old payment-confirmation sequence. **Completing a billable lesson creates its charge (a late cancellation by the student also creates one, see section 4); a payment does not create a charge.** The MVP uses USD only; currency fields and composite keys remain as groundwork for future multi-currency support. Students may optionally report payment details, but the tutor can record a payment directly by entering the verified amount. Verified credit settles charges FIFO, and only when it can cover a charge in full. Any amount that cannot cover the oldest open charge remains as unallocated student credit. Notifications are in-platform in the MVP; Google and Resend integrations are future scope.
=======
This agreed flow replaces the old payment-confirmation sequence. **Completing a billable lesson creates its charge (a late cancellation by the student also creates one, see section 4); a payment does not create a charge.** The MVP uses USD only; currency fields and composite keys remain as groundwork for future multi-currency support. Students may optionally report payment details, but the tutor can record a payment directly by entering the verified amount. Verified credit settles charges FIFO, and only when it can cover a charge in full. Any amount that cannot cover the oldest open charge remains as unallocated student credit. A payment recorded with wrong data is never edited: the tutor voids it and records the correct payment (phase 3). Notifications are in-platform in the MVP; Google and Resend integrations are future scope.
>>>>>>> origin/main

File: [06-sequence-charge-payment-allocation.mmd](./06-sequence-charge-payment-allocation.mmd)

```mermaid
sequenceDiagram
    autonumber
    actor Tutor as Tutor (Browser)
    participant UI as Angular SPA (Frontend)
    participant API as API Gateway / Router
    participant Sched as Scheduling Module
    participant Bill as Billing Module
    participant DB as PostgreSQL Database
    participant Notif as Notification Service
    actor Student as Student (Browser)

    rect rgb(245, 255, 245)
        note over Tutor, Student: PHASE 1: Complete a Lesson and Create Its Charge
        Tutor->>UI: Marks lesson complete and submits recap
        UI->>API: POST /api/lessons/{id}/complete {summary, vocab_items, homework}
        API->>Sched: completeLesson(id, completionData)
        Sched->>DB: BEGIN transaction, lock lesson, confirm it is scheduled and its end time has passed
        DB-->>Sched: Lesson is eligible for completion
        Sched->>DB: UPDATE lesson status = 'completed' and save recap
        Sched->>Bill: createCharge(lesson, effectiveRate, USD)
        Note over Bill: No charge is created when the calculated amount is 0
        Bill->>DB: Lock or create USD billing account, INSERT charge (lesson_id, student_id, amount_due, currency = USD)
<<<<<<< HEAD
        Note over Bill, DB: MVP is USD-only; retain currency fields and composite keys for future multi-currency support
=======
        Note over Bill, DB: MVP is USD-only#59; retain currency fields and composite keys for future multi-currency support
>>>>>>> origin/main
        Bill->>DB: Settle oldest USD charges fully when USD credit covers each charge
        Bill->>DB: Persist allocations and decrement cached credit in the same transaction
        DB-->>Bill: Return settled charges and remaining unallocated credit
        Bill->>DB: COMMIT transaction
        Sched-->>API: 200 OK (CompletedLessonDTO, charge summary)
        API-->>UI: 200 OK (JSON)
        UI-->>Tutor: Shows lesson lifecycle and separate payment badge
        Sched-)Notif: emit LessonSummaryReadyEvent(studentId, lessonId)
        Notif--)Student: Shows in-platform cue for lesson recap and new vocabulary
    end

    rect rgb(240, 248, 255)
        note over Student, Tutor: PHASE 2: Optional Student Report and Tutor-Recorded Payment
        Note over Student: Student sends money off-platform (e.g. PayPal, Wise, Bank)
        opt Student chooses to report payment details
            Student->>UI: Optionally enters amount, payment method, and note (USD only)
            UI->>API: POST /api/payments/reports {reportedAmount?, currency: USD, paymentMethod?, note?}
            API->>Bill: reportPayment(optionalDetails, studentId)
            Bill->>DB: Save optional report details (status = 'pending')
            DB-->>Bill: Payment report created
            Bill-)Notif: emit PaymentReportedEvent(paymentReport)
            Notif--)Tutor: Shows in-platform cue to review the optional payment report
            Bill-->>API: 201 Created (PaymentReportDTO)
            API-->>UI: 201 Created (JSON)
            UI-->>Student: Displays report status
        end

        Tutor->>UI: Selects a student and opens a report or records a payment directly
        UI->>API: POST /api/students/{studentId}/payments {reportedPaymentId?, verifiedAmount, currency: USD, paymentMethod?, tutorNote?}
        API->>Bill: recordVerifiedPayment(studentId, tutorId, paymentDetails)
        Bill->>DB: BEGIN transaction, lock student billing account, report if selected, and relevant open charges
        alt Existing student report selected
            Bill->>DB: Create verified payment linked to report, mark report recorded
        else Tutor records payment without a student report
            Bill->>DB: Create verified payment with verified_amount and tutor
        end
        Bill->>DB: Add verified amount to student_billing_accounts.unallocated_credit
        Bill->>DB: Allocate payment portions FIFO only when pooled credit covers each charge in full
        Bill->>DB: Subtract allocations from cached credit and persist payment_allocations
        alt Credit covers the oldest open charge
            DB-->>Bill: Settle full charge and continue to the next oldest charge
        else Credit cannot cover the oldest open charge or no open charges remain
            DB-->>Bill: Retain remaining amount as unallocated student credit and leave any open charge unpaid
        end
        Bill->>DB: COMMIT transaction
        Bill-)Notif: emit PaymentRecordedEvent(paymentId, settledCharges, remainingCredit)
        Notif--)Student: Shows in-platform cue with settled charges and any remaining credit
        Bill-->>API: 200 OK (RecordedPaymentDTO)
        API-->>UI: 200 OK (JSON)
        UI-->>Tutor: Shows paid or unpaid charges, credit, and payment history
    end
<<<<<<< HEAD
=======

    rect rgb(255, 248, 240)
        note over Tutor, Student: PHASE 3: Void a Wrongly Recorded Payment and Record the Correct One
        Tutor->>UI: Opens payment history, selects the wrong payment and enters a void reason
        UI-->>Tutor: Warns which charges will become unpaid again
        Tutor->>UI: Confirms the void and enters the correct payment
        UI->>API: POST /api/payments/{paymentId}/void {reason}
        API->>Bill: voidPayment(paymentId, tutorId, reason)
        Bill->>DB: BEGIN transaction, lock student billing account
        Bill->>DB: DELETE payment_allocations funded by the payment
        Bill->>DB: INSERT payment_voids (payment_id, reason, voided_by_tutor_id)
        Note over DB: Triggers reject the void while allocations remain and block new allocations to a voided payment
        Bill->>DB: Recalculate unallocated_credit from non-voided payments and remaining allocations
        Bill->>DB: Re-run whole-charge FIFO with the remaining credit
        Bill->>DB: COMMIT transaction
        Bill-->>API: 200 OK (VoidedPaymentDTO, charges now unpaid)
        API-->>UI: 200 OK (JSON)
        UI->>API: POST /api/students/{studentId}/payments {verifiedAmount, currency: USD, ...}
        Note over UI, Bill: The correct amount follows the normal payment flow from phase 2
        Bill-)Notif: emit PaymentVoidedEvent(paymentId, unpaidCharges)
        Notif--)Student: Shows in-platform cue that a payment entry was corrected
    end
>>>>>>> origin/main
```

### Billing Invariants

1. **Charges:** Create at most one immutable base charge per lesson (`uq_charges_lesson`) and snapshot its amount and currency. `charge_type` is `completed_lesson` (created in the same transaction that completes the lesson) or `late_cancellation` (a student cancels or reschedules within the tutor's `paid_cancellation_cutoff_hours`, which is copied to the lesson at booking). Cancellations and reschedules started by the tutor create no charge.
2. **Optional reports:** Student-submitted payment details are optional and do not count as credit until the tutor confirms receipt.
<<<<<<< HEAD
3. **Confirmed payments:** Store only tutor-confirmed receipts in `payments`; `payment_report_id` is optional so a tutor can record a payment directly.
4. **Mutable credit summary:** Maintain `student_billing_accounts.unallocated_credit` in the same transaction as payment recording and allocation. Payment and allocation rows remain the audit trail and allow the summary to be reconciled.
5. **Whole-charge FIFO:** Allocate same-currency credit to the oldest charge only when enough credit exists to settle its net amount (`amount_due + SUM(charge_adjustments.amount_delta)`) fully. Stop if credit is insufficient; leave it unallocated and the charge unpaid.
6. **Concurrency:** Serialize billing changes per student and currency, by locking the `student_billing_accounts` row with `SELECT ... FOR UPDATE` inside a Prisma interactive transaction, so concurrent lesson completions, payment entries and adjustments cannot reuse credit.
7. **Corrections:** Charges and verified payments are never edited or deleted (triggers reject `UPDATE`, `DELETE` and `TRUNCATE` on `charges` and `charge_adjustments`). Corrections and reversals are append-only rows in `charge_adjustments`; a trigger rejects any adjustment that would make the net amount negative. To undo a lesson completed by mistake, return the lesson to `scheduled` and record a `reversal` that brings the net amount to zero, in one transaction. If an adjustment lowers a charge that is already paid, recalculate FIFO allocations in the same transaction and keep the released amount as unallocated credit.
=======
3. **Confirmed payments:** Store only tutor-confirmed receipts in `payments`; `payment_report_id` is optional so a tutor can record a payment directly. Payments are immutable.
4. **Mutable credit summary:** Maintain `student_billing_accounts.unallocated_credit` in the same transaction as payment recording, voiding and allocation. Payment, void and allocation rows remain the audit trail and allow the summary to be reconciled.
5. **Whole-charge FIFO:** Allocate same-currency credit to the oldest charge only when enough credit exists to settle its net amount (`amount_due + SUM(charge_adjustments.amount_delta)`) fully. Stop if credit is insufficient; leave it unallocated and the charge unpaid.
6. **Concurrency:** Serialize billing changes per student and currency, by locking the `student_billing_accounts` row with `SELECT ... FOR UPDATE` inside a Prisma interactive transaction, so concurrent lesson completions, payment entries, voids and adjustments cannot reuse credit.
7. **Corrections:** Charges and verified payments are never edited or deleted (triggers reject `UPDATE`, `DELETE` and `TRUNCATE` on `charges`, `charge_adjustments`, `payments` and `payment_voids`). Corrections and reversals are append-only rows in `charge_adjustments`; a trigger rejects any adjustment that would make the net amount negative. To undo a lesson completed by mistake, return the lesson to `scheduled` and record a `reversal` that brings the net amount to zero, in one transaction. If an adjustment lowers a charge that is already paid, recalculate FIFO allocations in the same transaction and keep the released amount as unallocated credit.
8. **Payment voids:** A payment recorded with wrong data is voided in `payment_voids` (once, permanently, with a reason) and the correct payment is recorded as a new row. In one transaction under the account lock, delete the payment's allocations, insert the void, recalculate the credit without it and re-run FIFO; charges that lose coverage become unpaid. Triggers reject a void while allocations remain, and an allocation to a voided payment.
>>>>>>> origin/main
