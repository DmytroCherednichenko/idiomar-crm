# IDIOMAR - Database Data Dictionary

This document provides the complete data dictionary for the relational database schema of **IDIOMAR** (PostgreSQL 14+). It defines table specifications, column data types, integrity constraints, and business domain rules.

The source of truth is the v2 review document [especificacion-modulos-der-diccionario.html](especificacion-modulos-der-diccionario.html) (module list, ERD and dictionary). The full DDL, triggers and indexes are in [esquema-fisico-ddl.html](esquema-fisico-ddl.html). Design decisions behind the changes are recorded in [registro-de-cambios.html](registro-de-cambios.html).

**MVP scope:** local email/password authentication only (Google sign-in is a future integration), an internal calendar with manually entered meeting URLs (Google Calendar and Meet are future integrations), and USD as the only currency.

---

## 1. Domain Enums & Value Sets

Each value set is a native PostgreSQL `ENUM` type (`CREATE TYPE ... AS ENUM`), generated from the Prisma schema, so the database rejects any value outside the list and the Prisma client exposes it as a TypeScript union. Currency codes are not an enum: they stay `VARCHAR(3)` with a `CHECK (currency = 'USD')` that can be relaxed for future multi-currency support.

| PostgreSQL Enum Type | Allowed Values | Description |
| :--- | :--- | :--- |
| `user_role` | `'tutor'`, `'student'` | Role assigned to the user, used by the RBAC authorization guards |
| `auth_provider` | `'local'`, `'google'` | Identity provider that validated the user's access (`'local'` only in the MVP) |
| `student_status` | `'active'`, `'archived'` | Management state of a student profile (active learner vs. archived) |
| `student_invitation_status` | `'pending'`, `'accepted'`, `'revoked'`, `'superseded'`, `'expired'` | Lifecycle state of an invitation to a student |
| `cefr_level` | `'A1'`, `'A2'`, `'B1'`, `'B2'`, `'C1'`, `'C2'` | Common European Framework of Reference for Languages |
| `lesson_status` | `'scheduled'`, `'completed'`, `'canceled'` | Lifecycle status of a booked lesson |
| `charge_type` | `'completed_lesson'`, `'late_cancellation'` | Origin of a charge: a completed lesson, or a late cancellation or reschedule started by the student |
| `charge_adjustment_type` | `'correction'`, `'reversal'` | Signed correction of a charge's net amount, or its complete reversal |
| `homework_status` | `'pending'`, `'submitted'`, `'reviewed'` | Progression status of an assigned homework |
| `payment_report_status` | `'pending'`, `'recorded'`, `'dismissed'` | State of an optional student-submitted payment report; confirmed payments are stored separately |
| `mastery_status` | `'new'`, `'learning'`, `'mastered'` | Learning retention level in the Glossary Deck |

---

## 2. Table Specifications

**Common rule for currency codes:** in the MVP, `tutor_profiles.default_currency`, `student_profiles.currency`, `student_invitations.currency`, `charges.currency`, `payment_reports.reported_currency`, `payments.currency`, `payment_allocations.currency` and `student_billing_accounts.currency` accept only `USD`; `reported_currency` may also be `NULL`. The backend normalizes the received code and rejects any other value, and PostgreSQL enforces the same rule with `CHECK` constraints. The currency columns and composite keys are kept as groundwork for future currencies. Multi-currency billing is out of the MVP; enabling it will require relaxing these constraints and adapting the business logic.

### 2.1 Table: `users`
**Description:** Central identity table storing credentials, basic contact information, role and timezone preferences. The MVP uses local password credentials; Google OAuth sign-in is reserved as a future integration.

| Column Name | Data Type | Nullable | Constraints | Default | Description / Business Rules |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `id` | `UUID` | No | `PRIMARY KEY` | `gen_random_uuid()` | Unique identifier for each user |
| `email` | `VARCHAR(255)` | No | `UNIQUE` | None | Login identifier; normalized the same way as `student_invitations.invitee_email` so invitations can be matched |
| `password_hash` | `VARCHAR(255)` | Yes | None | `NULL` | Argon2 or Bcrypt password hash; required for MVP local accounts |
| `google_id` | `VARCHAR(255)` | Yes | `UNIQUE` | `NULL` | Google's unique user ID (`sub`), reserved for future Google sign-in |
<<<<<<< HEAD
| `auth_provider` | `VARCHAR(20)` | No | `CHECK (auth_provider IN ('local', 'google'))` | `'local'` | Authentication method assigned to the account |
| `full_name` | `VARCHAR(150)` | No | None | None | Display name of the user |
| `role` | `VARCHAR(20)` | No | `CHECK (role IN ('tutor', 'student'))` | None | Assigned by the server at sign-up: `tutor` from the tutor form, `student` otherwise. It does not by itself link a student to a tutor or grant access without an accepted profile |
=======
| `auth_provider` | `auth_provider` (enum) | No | Enum type | `'local'` | Authentication method assigned to the account |
| `full_name` | `VARCHAR(150)` | No | None | None | Display name of the user |
| `role` | `user_role` (enum) | No | Enum type | None | Assigned by the server at sign-up: `tutor` from the tutor form, `student` otherwise. It does not by itself link a student to a tutor or grant access without an accepted profile |
>>>>>>> origin/main
| `timezone` | `VARCHAR(50)` | No | Valid IANA timezone | `'UTC'` | Timezone identifier (e.g. `'America/Argentina/Buenos_Aires'`) used for calendar rendering |
| `created_at` | `TIMESTAMPTZ` | No | None | `CURRENT_TIMESTAMP` | Account creation timestamp |
| `updated_at` | `TIMESTAMPTZ` | No | None | `CURRENT_TIMESTAMP` | Last profile update timestamp |

---

### 2.2 Table: `tutor_profiles`
**Description:** Profile extension storing teaching preferences, default rate, off-platform payment instructions and the cancellation policy. The Google Calendar fields are kept for a future integration outside the MVP.

| Column Name | Data Type | Nullable | Constraints | Default | Description / Business Rules |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `user_id` | `UUID` | No | `PRIMARY KEY`, `FK -> users(id) ON DELETE RESTRICT` | None | One-to-one relationship with `users` |
| `bio` | `TEXT` | Yes | None | `NULL` | Brief pedagogical bio or introduction |
| `default_hourly_rate` | `DECIMAL(10,2)` | Yes | `CHECK (default_hourly_rate IS NULL OR default_hourly_rate >= 0)` | `NULL` | Baseline rate used as a reference when onboarding new students |
| `default_currency` | `VARCHAR(3)` | No | `CHECK (default_currency = 'USD')` | `'USD'` | Default billing currency |
| `payment_instructions` | `TEXT` | Yes | None | `NULL` | Details shown to students (e.g. CBU/CVU, alias, PayPal, Wise) |
| `google_refresh_token` | `TEXT` | Yes | None | `NULL` | Reserved for future Google Calendar sync. If implemented, the backend encrypts the token with AES-256-GCM and stores the encrypted envelope here; the key is managed outside the database in a secrets manager or KMS. The integration clears the token and asks the tutor to reconnect on revocation or `invalid_grant`, but not on transient errors |
| `google_calendar_id` | `VARCHAR(255)` | Yes | None | `'primary'` | Google Calendar where lessons would be synced in a future phase; unused in the MVP |
| `paid_cancellation_cutoff_hours` | `SMALLINT` | No | `CHECK (paid_cancellation_cutoff_hours >= 0)` | `24` | Notice period, in hours, after which a cancellation started by a student is charged; copied to each lesson at booking |

---

### 2.3 Table: `student_profiles`
**Description:** Pedagogical and financial profile for each student, linking them to a specific tutor and an agreed lesson rate. Created only when the student accepts a valid invitation.

| Column Name | Data Type | Nullable | Constraints | Default | Description / Business Rules |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `user_id` | `UUID` | No | `PRIMARY KEY`, `FK -> users(id) ON DELETE RESTRICT` | None | One-to-one relationship with `users` |
| `tutor_id` | `UUID` | No | `FK -> tutor_profiles(user_id) ON DELETE RESTRICT` | None | The independent tutor mentoring this student. Reassigning a student to another tutor is out of scope for this version |
| `target_language` | `VARCHAR(50)` | No | None | None | Language the student is learning (e.g. Spanish, German) |
<<<<<<< HEAD
| `cefr_level` | `VARCHAR(2)` | Yes | `CHECK (cefr_level IN ('A1','A2','B1','B2','C1','C2'))` | `'A1'` | Assessed CEFR proficiency level |
| `hourly_rate` | `DECIMAL(10,2)` | No | `CHECK (hourly_rate >= 0)` | None | Agreed hourly rate used to calculate new charges. A rate change affects only charges created afterwards |
| `currency` | `VARCHAR(3)` | No | `CHECK (currency = 'USD')` | `'USD'` | Billing currency agreed with the tutor |
| `learning_goals` | `TEXT` | Yes | None | `NULL` | Student's motivation, target exams, or notes |
| `status` | `VARCHAR(20)` | No | `CHECK (status IN ('active', 'archived'))` | `'active'` | Archiving is organizational: it removes the student from the tutor's active lists but does not block new lessons or homework, change the student's access, or delete any history |
=======
| `cefr_level` | `cefr_level` (enum) | Yes | Enum type | `'A1'` | Assessed CEFR proficiency level |
| `hourly_rate` | `DECIMAL(10,2)` | No | `CHECK (hourly_rate >= 0)` | None | Agreed hourly rate used to calculate new charges. A rate change affects only charges created afterwards |
| `currency` | `VARCHAR(3)` | No | `CHECK (currency = 'USD')` | `'USD'` | Billing currency agreed with the tutor |
| `learning_goals` | `TEXT` | Yes | None | `NULL` | Student's motivation, target exams, or notes |
| `status` | `student_status` (enum) | No | Enum type | `'active'` | Archiving is organizational: it removes the student from the tutor's active lists but does not block new lessons or homework, change the student's access, or delete any history |
>>>>>>> origin/main

---

### 2.4 Table: `student_invitations`
**Description:** Invitation a tutor creates for a specific email address and shares with the student outside the platform. It expires 48 hours after creation. To accept it, a local account with the `student` role must enter the single-use code and its normalized email must match `invitee_email`; the MVP does not verify the email. Acceptance runs in one transaction: it creates the student profile with the values the tutor approved, marks the invitation `accepted`, and marks other pending invitations to the same email `superseded`. Each user can have only one student profile.

| Column Name | Data Type | Nullable | Constraints | Default | Description / Business Rules |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `id` | `UUID` | No | `PRIMARY KEY` | `gen_random_uuid()` | Unique invitation identifier |
| `tutor_id` | `UUID` | No | `FK -> tutor_profiles(user_id) ON DELETE RESTRICT` | None | Tutor who creates and manages the invitation |
| `invitee_email` | `VARCHAR(255)` | No | At most one `pending` invitation per tutor and email (partial unique index) | None | Normalized address the tutor shares the invitation with; must match the normalized email of the student's local account. Not verified by email in the MVP |
| `code_hash` | `VARCHAR(64)` | No | `UNIQUE` | None | SHA-256 hash of the random single-use code. The code is shown to the tutor only when the invitation is created; if it is lost, the tutor revokes the invitation and creates another |
| `target_language` | `VARCHAR(50)` | No | None | None | Target language copied to the profile on acceptance |
| `hourly_rate` | `DECIMAL(10,2)` | No | `CHECK (hourly_rate >= 0)` | None | Rate approved by the tutor, copied to the profile on acceptance |
| `currency` | `VARCHAR(3)` | No | `CHECK (currency = 'USD')` | None | Currency of the agreed rate, copied to the profile on acceptance |
<<<<<<< HEAD
| `status` | `VARCHAR(20)` | No | `CHECK (status IN ('pending','accepted','revoked','superseded','expired'))` | `'pending'` | Current state. An expired invitation cannot be accepted and is marked `expired` |
=======
| `status` | `student_invitation_status` (enum) | No | Enum type | `'pending'` | Current state. An expired invitation cannot be accepted and is marked `expired` |
>>>>>>> origin/main
| `created_at` | `TIMESTAMPTZ` | No | None | `CURRENT_TIMESTAMP` | When the invitation was created |
| `expires_at` | `TIMESTAMPTZ` | No | `CHECK (expires_at > created_at)` | `CURRENT_TIMESTAMP + INTERVAL '48 hours'` | Acceptance deadline, 48 hours after creation |
| `accepted_by_user_id` | `UUID` | Yes | `FK -> users(id) ON DELETE RESTRICT` | `NULL` | Authenticated local account that accepted the invitation |
| `accepted_at` | `TIMESTAMPTZ` | Yes | None | `NULL` | When the invitation was accepted |
| `updated_at` | `TIMESTAMPTZ` | No | None | `CURRENT_TIMESTAMP` | Last status transition, set by the service |

`chk_student_invitations_acceptance` requires `accepted_by_user_id` and `accepted_at` to be set exactly when `status = 'accepted'`.
<<<<<<< HEAD

---

### 2.5 Table: `lessons`
**Description:** Record of scheduled, completed and canceled lessons for each student. The lesson's tutor is derived from the student's profile (`lessons.student_id → student_profiles.tutor_id`); there is no `tutor_id` column, which avoids a transitive dependency and keeps the model in 3NF.

| Column Name | Data Type | Nullable | Constraints | Default | Description / Business Rules |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `id` | `UUID` | No | `PRIMARY KEY`, `UNIQUE (id, student_id)` | `gen_random_uuid()` | Unique lesson identifier; the composite unique key supports charge, homework and vocabulary ownership integrity |
| `student_id` | `UUID` | No | `FK -> student_profiles(user_id) ON DELETE RESTRICT` | None | Student attending the session |
| `rescheduled_from_lesson_id` | `UUID` | Yes | Composite `FK (rescheduled_from_lesson_id, student_id) -> lessons(id, student_id) ON DELETE RESTRICT`; at most one successor per lesson (partial unique index) | `NULL` | Earlier lesson that this booking replaces; must belong to the same student |
| `start_time` | `TIMESTAMPTZ` | No | None | None | Session start timestamp stored in UTC |
| `duration_minutes` | `INT` | No | `CHECK (duration_minutes IN (30, 45, 60, 90, 120))` | `60` | Class duration in minutes |
| `status` | `VARCHAR(20)` | No | `CHECK (status IN ('scheduled','completed','canceled'))` | `'scheduled'` | Current operational status |
| `paid_cancellation_cutoff_hours` | `SMALLINT` | No | `CHECK (paid_cancellation_cutoff_hours >= 0)` | Copied from the tutor profile at booking | Notice period frozen for this lesson; later changes to the tutor's setting affect only new bookings |
| `canceled_at` | `TIMESTAMPTZ` | Yes | Required when `status = 'canceled'` | `NULL` | When the lesson was canceled (UTC) |
| `canceled_by_user_id` | `UUID` | Yes | `FK -> users(id) ON DELETE RESTRICT`; required when `status = 'canceled'` | `NULL` | User who canceled the lesson |
| `cancellation_reason` | `TEXT` | Yes | Required when `status = 'canceled'` | `NULL` | Reason given by whoever canceled; a reschedule is identified by the new lesson's link to its predecessor |
| `meeting_url` | `VARCHAR(500)` | Yes | Valid URL | `NULL` | External meeting link entered manually by the tutor (e.g. Meet or Zoom); not generated automatically in the MVP |
| `google_event_id` | `VARCHAR(255)` | Yes | None | `NULL` | Google Calendar event ID, reserved for future sync; unused in the MVP |
| `lesson_summary` | `TEXT` | Yes | None | `NULL` | Pedagogical notes and recap logged by the tutor after class |
| `created_at` | `TIMESTAMPTZ` | No | None | `CURRENT_TIMESTAMP` | Booking timestamp |

**Lesson integrity rules:**
* `chk_lessons_cancellation_audit` requires `canceled_at`, `canceled_by_user_id` and `cancellation_reason` to be set exactly when `status = 'canceled'`. A canceled lesson is never deleted or overwritten.
* Rescheduling cancels the original lesson and inserts a new lesson linked through `rescheduled_from_lesson_id`, in one transaction.
* `trg_lessons_prevent_tutor_overlap` runs before inserting or updating a lesson. It derives the tutor from `student_profiles`, locks that tutor's `tutor_profiles` row to serialize concurrent bookings, and rejects any overlap with the tutor's other non-canceled lessons. Intervals are `[start, end)`, so back-to-back lessons are allowed. A conflict raises SQLSTATE `23P01`, which the backend maps to HTTP `409 Conflict`.
* A lesson can be marked `completed` only after its end time (`start_time` + `duration_minutes`). The backend enforces this rule using server time.
* A cancellation or reschedule started by the student is charged when `canceled_at >= start_time - paid_cancellation_cutoff_hours * INTERVAL '1 hour'`. Cancellations and reschedules started by the tutor are never charged.

---

=======

---

### 2.5 Table: `lessons`
**Description:** Record of scheduled, completed and canceled lessons for each student. The lesson's tutor is derived from the student's profile (`lessons.student_id → student_profiles.tutor_id`); there is no `tutor_id` column, which avoids a transitive dependency and keeps the model in 3NF.

| Column Name | Data Type | Nullable | Constraints | Default | Description / Business Rules |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `id` | `UUID` | No | `PRIMARY KEY`, `UNIQUE (id, student_id)` | `gen_random_uuid()` | Unique lesson identifier; the composite unique key supports charge, homework and vocabulary ownership integrity |
| `student_id` | `UUID` | No | `FK -> student_profiles(user_id) ON DELETE RESTRICT` | None | Student attending the session |
| `rescheduled_from_lesson_id` | `UUID` | Yes | Composite `FK (rescheduled_from_lesson_id, student_id) -> lessons(id, student_id) ON DELETE RESTRICT`; at most one successor per lesson (partial unique index) | `NULL` | Earlier lesson that this booking replaces; must belong to the same student |
| `start_time` | `TIMESTAMPTZ` | No | None | None | Session start timestamp stored in UTC |
| `duration_minutes` | `INT` | No | `CHECK (duration_minutes IN (30, 60, 90, 120))` | `60` | Class duration in minutes |
| `status` | `lesson_status` (enum) | No | Enum type | `'scheduled'` | Current operational status |
| `paid_cancellation_cutoff_hours` | `SMALLINT` | No | `CHECK (paid_cancellation_cutoff_hours >= 0)` | Copied from the tutor profile at booking | Notice period frozen for this lesson; later changes to the tutor's setting affect only new bookings |
| `canceled_at` | `TIMESTAMPTZ` | Yes | Required when `status = 'canceled'` | `NULL` | When the lesson was canceled (UTC) |
| `canceled_by_user_id` | `UUID` | Yes | `FK -> users(id) ON DELETE RESTRICT`; required when `status = 'canceled'` | `NULL` | User who canceled the lesson |
| `cancellation_reason` | `TEXT` | Yes | Required when `status = 'canceled'` | `NULL` | Reason given by whoever canceled; a reschedule is identified by the new lesson's link to its predecessor |
| `meeting_url` | `VARCHAR(500)` | Yes | Valid URL | `NULL` | External meeting link entered manually by the tutor (e.g. Meet or Zoom); not generated automatically in the MVP |
| `google_event_id` | `VARCHAR(255)` | Yes | None | `NULL` | Google Calendar event ID, reserved for future sync; unused in the MVP |
| `lesson_summary` | `TEXT` | Yes | None | `NULL` | Pedagogical notes and recap logged by the tutor after class |
| `created_at` | `TIMESTAMPTZ` | No | None | `CURRENT_TIMESTAMP` | Booking timestamp |

**Lesson integrity rules:**
* `chk_lessons_cancellation_audit` requires `canceled_at`, `canceled_by_user_id` and `cancellation_reason` to be set exactly when `status = 'canceled'`. A canceled lesson is never deleted or overwritten.
* Rescheduling cancels the original lesson and inserts a new lesson linked through `rescheduled_from_lesson_id`, in one transaction.
* `trg_lessons_prevent_tutor_overlap` runs before inserting or updating a lesson. It derives the tutor from `student_profiles`, locks that tutor's `tutor_profiles` row to serialize concurrent bookings, and rejects any overlap with the tutor's other non-canceled lessons. Intervals are `[start, end)`, so back-to-back lessons are allowed. A conflict raises SQLSTATE `23P01`, which the backend maps to HTTP `409 Conflict`.
* A lesson can be marked `completed` only after its end time (`start_time` + `duration_minutes`). The backend enforces this rule using server time.
* A cancellation or reschedule started by the student is charged when `canceled_at >= start_time - paid_cancellation_cutoff_hours * INTERVAL '1 hour'`. Cancellations and reschedules started by the tutor are never charged.

---

>>>>>>> origin/main
### 2.6 Table: `homework`
**Description:** Homework assignments created by the tutor, submitted by the student, and reviewed with pedagogical feedback.

| Column Name | Data Type | Nullable | Constraints | Default | Description / Business Rules |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `id` | `UUID` | No | `PRIMARY KEY` | `gen_random_uuid()` | Unique homework identifier |
| `lesson_id` | `UUID` | No | Composite `FK (lesson_id, student_id) -> lessons(id, student_id) ON DELETE RESTRICT` | None | Lesson the homework belongs to; must be a lesson of the same student |
| `student_id` | `UUID` | No | `FK -> student_profiles(user_id) ON DELETE RESTRICT` | None | Student responsible for the assignment |
| `title` | `VARCHAR(200)` | No | None | None | Title or subject of the assignment |
| `instructions` | `TEXT` | No | None | None | Markdown instructions provided by the tutor |
| `due_date` | `DATE` | No | None | None | Target completion date |
| `status` | `homework_status` (enum) | No | Enum type | `'pending'` | Homework lifecycle state |
| `student_submission` | `TEXT` | Yes | None | `NULL` | Student's answer or external link (Google Docs/Drive) |
| `teacher_feedback` | `TEXT` | Yes | None | `NULL` | Pedagogical comments and corrections from the tutor |
| `submitted_at` | `TIMESTAMPTZ` | Yes | None | `NULL` | When the student submitted the work |
| `reviewed_at` | `TIMESTAMPTZ` | Yes | None | `NULL` | When the tutor finalized feedback |
| `created_at` | `TIMESTAMPTZ` | No | None | `CURRENT_TIMESTAMP` | Assignment creation timestamp |

---

### 2.7 Table: `vocabulary_items`
**Description:** Vocabulary entries in a student's personal Glossary Deck. Review is manual: the student reviews terms with `mastery_status = 'learning'`, marks them `mastered` to remove them from the review list, and can return them to `learning`. There is no automatic spaced-repetition schedule.

| Column Name | Data Type | Nullable | Constraints | Default | Description / Business Rules |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `id` | `UUID` | No | `PRIMARY KEY` | `gen_random_uuid()` | Unique vocabulary entry identifier |
| `student_id` | `UUID` | No | `FK -> student_profiles(user_id) ON DELETE RESTRICT` | None | Student who owns this glossary card |
| `lesson_id` | `UUID` | No | Composite `FK (lesson_id, student_id) -> lessons(id, student_id) ON DELETE RESTRICT` | None | Lesson where the word was introduced; must be a lesson of the same student |
| `term` | `VARCHAR(150)` | No | None | None | Target language word, phrasal verb, or expression |
| `translation` | `VARCHAR(255)` | No | None | None | Native language translation or target language definition |
| `context_sentence` | `TEXT` | Yes | None | `NULL` | Example sentence demonstrating usage |
| `category` | `VARCHAR(50)` | Yes | None | `'General'` | Classification tag (e.g. `'Grammar'`, `'Business'`, `'Travel'`) |
<<<<<<< HEAD
| `mastery_status` | `VARCHAR(20)` | No | `CHECK (mastery_status IN ('new','learning','mastered'))` | `'new'` | Retention level for flashcard practice |
=======
| `mastery_status` | `mastery_status` (enum) | No | Enum type | `'new'` | Retention level for flashcard practice |
>>>>>>> origin/main
| `review_count` | `INT` | No | `CHECK (review_count >= 0)` | `0` | Times reviewed; does not determine review dates or intervals |
| `created_at` | `TIMESTAMPTZ` | No | None | `CURRENT_TIMESTAMP` | When the word was added to the deck |

---

### 2.8 Table: `charges`
**Description:** Immutable charge for a completed lesson, or for a late cancellation or reschedule started by the student. The amount and currency are snapshotted when the charge is created (`hourly_rate × duration_minutes / 60`, using the rate in the student's profile at that moment), so later rate changes do not alter billing history. If the calculated amount is zero (a student with a $0 rate), no charge is created and the lesson is completed or canceled normally.

| Column Name | Data Type | Nullable | Constraints | Default | Description / Business Rules |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `id` | `UUID` | No | `PRIMARY KEY`, `UNIQUE (id, student_id, currency)` | `gen_random_uuid()` | Unique charge identifier; the composite unique key supports allocation integrity |
| `lesson_id` | `UUID` | No | `UNIQUE` (`uq_charges_lesson`), composite `FK (lesson_id, student_id) -> lessons(id, student_id) ON DELETE RESTRICT` | None | At most one base charge per lesson |
| `student_id` | `UUID` | No | `FK -> student_profiles(user_id) ON DELETE RESTRICT` | None | Student responsible for the charge; the composite FK ensures it matches the lesson |
<<<<<<< HEAD
| `charge_type` | `VARCHAR(30)` | No | `CHECK (charge_type IN ('completed_lesson','late_cancellation'))` | None | Whether the charge comes from a completed lesson or a late cancellation or reschedule by the student |
=======
| `charge_type` | `charge_type` (enum) | No | Enum type | None | Whether the charge comes from a completed lesson or a late cancellation or reschedule by the student |
>>>>>>> origin/main
| `amount_due` | `DECIMAL(10,2)` | No | `CHECK (amount_due > 0)` | None | Immutable base amount; the net amount due adds the recorded adjustments |
| `currency` | `VARCHAR(3)` | No | `CHECK (currency = 'USD')` | None | Currency of this charge; must match allocations |
| `charged_at` | `TIMESTAMPTZ` | No | None | `CURRENT_TIMESTAMP` | FIFO order for charges; use `id` as a stable tie-breaker |

A `completed_lesson` charge is inserted in the same SQL transaction that sets the lesson to `completed`; a `late_cancellation` charge is inserted in the same transaction as the cancellation. Triggers `trg_charges_immutable` and `trg_charges_no_truncate` reject `UPDATE`, `DELETE` and `TRUNCATE`.

---

### 2.9 Table: `charge_adjustments`
**Description:** Append-only ledger of corrections and reversals of charges. It never modifies or deletes the base charge. The net amount of a charge is `charges.amount_due + SUM(charge_adjustments.amount_delta)`.

| Column Name | Data Type | Nullable | Constraints | Default | Description / Business Rules |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `id` | `UUID` | No | `PRIMARY KEY` | `gen_random_uuid()` | Unique adjustment identifier |
| `charge_id` | `UUID` | No | `FK -> charges(id) ON DELETE RESTRICT` | None | Charge whose net amount is corrected |
<<<<<<< HEAD
| `adjustment_type` | `VARCHAR(20)` | No | `CHECK (adjustment_type IN ('correction','reversal'))` | None | `reversal` cancels the current net amount; `correction` raises or lowers the amount due |
=======
| `adjustment_type` | `charge_adjustment_type` (enum) | No | Enum type | None | `reversal` cancels the current net amount; `correction` raises or lowers the amount due |
>>>>>>> origin/main
| `amount_delta` | `DECIMAL(10,2)` | No | `CHECK (amount_delta <> 0)`; negative for a reversal | None | Signed change added to the base charge |
| `reason` | `TEXT` | No | None | None | Audit reason, e.g. lesson completed by mistake or rate correction |
| `created_by_tutor_id` | `UUID` | No | `FK -> tutor_profiles(user_id) ON DELETE RESTRICT` | None | Tutor who authorized the adjustment |
| `created_at` | `TIMESTAMPTZ` | No | None | `CURRENT_TIMESTAMP` | When the adjustment was recorded |

`trg_charge_adjustments_validate` locks the charge row, computes the current net amount, requires a `reversal` to negate it exactly, and rejects any adjustment that would make it negative. Triggers reject `UPDATE`, `DELETE` and `TRUNCATE` on this table. To undo a lesson completed by mistake, the tutor returns it to `scheduled` and records a reversal in one transaction; if the lesson is later completed correctly, a positive correction restores the amount without creating a second base charge. The same applies if the reverted lesson ends in a late cancellation by the student: a positive correction, with that reason and recorded under the student's tutor, restores the full price. The base charge keeps the type `completed_lesson`.

---

### 2.10 Table: `payment_reports`
**Description:** Optional details a student chooses to submit about an off-platform transfer. A report is not a confirmed payment and never changes credit by itself. A tutor can also record a confirmed payment without any report.

| Column Name | Data Type | Nullable | Constraints | Default | Description / Business Rules |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `id` | `UUID` | No | `PRIMARY KEY`, `UNIQUE (id, student_id)` | `gen_random_uuid()` | Unique report identifier; the composite unique key supports payment ownership integrity |
| `student_id` | `UUID` | No | `FK -> student_profiles(user_id) ON DELETE RESTRICT` | None | Student who submitted the report |
| `reported_amount` | `DECIMAL(10,2)` | Yes | `CHECK (reported_amount IS NULL OR reported_amount > 0)` | `NULL` | Amount the student says they sent; may be omitted |
| `reported_currency` | `VARCHAR(3)` | Yes | `CHECK (reported_currency IS NULL OR reported_currency = 'USD')` | `NULL` | Reported currency; may be omitted |
| `payment_method` | `VARCHAR(50)` | Yes | None | `NULL` | Reported transfer channel (e.g. PayPal, bank, Wise); may be omitted |
| `student_note` | `VARCHAR(255)` | Yes | None | `NULL` | Optional reference or note |
<<<<<<< HEAD
| `status` | `VARCHAR(20)` | No | `CHECK (status IN ('pending','recorded','dismissed'))` | `'pending'` | `recorded` when linked to a confirmed payment; `dismissed` when not accepted |
=======
| `status` | `payment_report_status` (enum) | No | Enum type | `'pending'` | `recorded` when linked to a confirmed payment; `dismissed` when not accepted |
>>>>>>> origin/main
| `created_at` | `TIMESTAMPTZ` | No | None | `CURRENT_TIMESTAMP` | When the student submitted the report |
| `resolved_at` | `TIMESTAMPTZ` | Yes | None | `NULL` | When the tutor recorded or dismissed the report |
| `resolved_by_tutor_id` | `UUID` | Yes | `FK -> tutor_profiles(user_id) ON DELETE RESTRICT` | `NULL` | Tutor who resolved the report |
| `tutor_note` | `VARCHAR(255)` | Yes | None | `NULL` | Optional internal note when dismissing or resolving the report |

Do not create a report when the student chooses not to submit one. If all report fields are empty, treat the interaction as no report.

---

### 2.11 Table: `payments`
**Description:** Ledger of funds the tutor has confirmed were received. Every row is verified; student reports are optional and stored separately.

| Column Name | Data Type | Nullable | Constraints | Default | Description / Business Rules |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `id` | `UUID` | No | `PRIMARY KEY`, `UNIQUE (id, student_id, currency)` | `gen_random_uuid()` | Unique confirmed payment identifier; the composite unique key supports allocation integrity |
| `student_id` | `UUID` | No | `FK -> student_profiles(user_id) ON DELETE RESTRICT` | None | Student whose payment was received |
| `payment_report_id` | `UUID` | Yes | `UNIQUE`, composite `FK (payment_report_id, student_id) -> payment_reports(id, student_id) ON DELETE RESTRICT` | `NULL` | Optional report being verified; null for direct tutor entry. `RESTRICT` keeps the audit link: a verified report cannot be deleted |
| `verified_amount` | `DECIMAL(10,2)` | No | `CHECK (verified_amount > 0)` | None | Amount the tutor confirms was received |
| `currency` | `VARCHAR(3)` | No | `CHECK (currency = 'USD')` | None | Confirmed currency |
| `payment_method` | `VARCHAR(50)` | Yes | None | `NULL` | Confirmed transfer channel, if known |
| `verified_by_tutor_id` | `UUID` | No | `FK -> tutor_profiles(user_id) ON DELETE RESTRICT` | None | Tutor who recorded and confirmed receipt |
| `verified_at` | `TIMESTAMPTZ` | No | None | `CURRENT_TIMESTAMP` | When the tutor confirmed receipt |
| `tutor_note` | `VARCHAR(255)` | Yes | None | `NULL` | Optional note for a directly recorded or verified payment |

<<<<<<< HEAD
Payments are immutable financial facts. Corrections are made on the charge side through `charge_adjustments`, never by changing a verified amount.

---

### 2.12 Table: `payment_allocations`
**Description:** Current projection of which verified funds settle which charges (many-to-many). Allocations can be recalculated in a transaction when an adjustment changes a charge's net amount.
=======
Payments are immutable financial facts: triggers `trg_payments_immutable` and `trg_payments_no_truncate` reject `UPDATE`, `DELETE` and `TRUNCATE`. A wrong charge is corrected on the charge side through `charge_adjustments`. A payment recorded with wrong data, such as a mistyped amount, is voided in `payment_voids` and the correct payment is recorded as a new row.

---

### 2.12 Table: `payment_voids`
**Description:** Append-only record of payments voided because they were recorded with wrong data. It never modifies or deletes the voided payment.

| Column Name | Data Type | Nullable | Constraints | Default | Description / Business Rules |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `payment_id` | `UUID` | No | `PRIMARY KEY`, `FK -> payments(id) ON DELETE RESTRICT` | None | Voided payment; the primary key allows at most one void per payment |
| `reason` | `TEXT` | No | None | None | Audit reason, e.g. amount entered incorrectly |
| `voided_by_tutor_id` | `UUID` | No | `FK -> tutor_profiles(user_id) ON DELETE RESTRICT` | None | Tutor who voided the payment |
| `voided_at` | `TIMESTAMPTZ` | No | None | `CURRENT_TIMESTAMP` | When the payment was voided |

A void is total, permanent and allowed once per payment; a payment voided by mistake is recorded again as a new payment. The void runs in one transaction under the billing account lock: the service deletes the allocations funded by the payment, inserts the void, recalculates `unallocated_credit` and re-runs FIFO with the remaining credit. Charges that lose their coverage become unpaid again, so the UI warns the tutor before confirming. A voided payment no longer counts towards the student's credit.

`trg_payment_voids_validate` locks the payment row (`FOR UPDATE`) and rejects the void while the payment still has allocations. `trg_payment_allocations_reject_voided` locks the same row (`FOR KEY SHARE`) and rejects allocations to a voided payment. The two locks conflict, so a concurrent void and allocation on the same payment cannot both commit. Triggers reject `UPDATE`, `DELETE` and `TRUNCATE` on this table.

If the voided payment came from a `payment_report`, the report keeps the status `recorded` and the replacement payment is stored without `payment_report_id`, because `uq_payments_report` links each report to a single payment.

---

### 2.13 Table: `payment_allocations`
**Description:** Current projection of which verified, non-voided funds settle which charges (many-to-many). Allocations can be recalculated in a transaction when an adjustment changes a charge's net amount.
>>>>>>> origin/main

| Column Name | Data Type | Nullable | Constraints | Default | Description / Business Rules |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `payment_id` | `UUID` | No | `PK`, composite `FK (payment_id, student_id, currency) -> payments(id, student_id, currency) ON DELETE RESTRICT` | None | Confirmed payment providing these funds |
| `charge_id` | `UUID` | No | `PK`, composite `FK (charge_id, student_id, currency) -> charges(id, student_id, currency) ON DELETE RESTRICT` | None | Charge settled by these funds |
| `student_id` | `UUID` | No | Part of both composite FKs | None | Ensures payment and charge belong to the same student |
| `currency` | `VARCHAR(3)` | No | Part of both composite FKs, `CHECK (currency = 'USD')` | None | Ensures payment and charge currencies match |
| `amount_applied` | `DECIMAL(10,2)` | No | `CHECK (amount_applied > 0)` | None | Portion of this payment applied to this charge |
| `allocated_at` | `TIMESTAMPTZ` | No | None | `CURRENT_TIMESTAMP` | When the allocation was first recorded |
| `updated_at` | `TIMESTAMPTZ` | No | None | `CURRENT_TIMESTAMP` | Last change to the allocation when balances are recalculated after an adjustment |

The composite primary key is `(payment_id, charge_id)`. The composite foreign keys ensure allocations never cross students or currencies. Create allocations only when pooled credit can fully cover the net amount of the oldest open charge; in the same transaction, record all contributing payment portions so committed allocations for the charge sum to its full net amount.

---

<<<<<<< HEAD
### 2.13 Table: `student_billing_accounts`
**Description:** Transactionally maintained summary of a student's unallocated credit for one currency, including amounts released when a paid charge is corrected. Payment, allocation and adjustment rows remain the auditable source of truth; this table provides a fast balance read.
=======
### 2.14 Table: `student_billing_accounts`
**Description:** Transactionally maintained summary of a student's unallocated credit for one currency, including amounts released when a paid charge is corrected. Payment, void, allocation and adjustment rows remain the auditable source of truth; this table provides a fast balance read.
>>>>>>> origin/main

| Column Name | Data Type | Nullable | Constraints | Default | Description / Business Rules |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `student_id` | `UUID` | No | `PK`, `FK -> student_profiles(user_id) ON DELETE RESTRICT` | None | Student owning this billing account |
| `currency` | `VARCHAR(3)` | No | `PK`, `CHECK (currency = 'USD')` | None | Credit is kept separately for each currency |
<<<<<<< HEAD
| `unallocated_credit` | `DECIMAL(10,2)` | No | `CHECK (unallocated_credit >= 0)` | `0.00` | Verified payments minus current allocations |
| `updated_at` | `TIMESTAMPTZ` | No | None | `CURRENT_TIMESTAMP` | Last balance update |

The composite primary key is `(student_id, currency)`. Before changing adjustments or allocations, the service creates the account row if it is missing and locks it with `SELECT ... FOR UPDATE` inside a Prisma interactive transaction (`$queryRaw` with a tagged template and parameterized values, never `*Unsafe` variants). Locks are held until commit; operations take the account lock first and then process charges in FIFO order. Do not combine this value with outstanding charges into one net balance.
=======
| `unallocated_credit` | `DECIMAL(10,2)` | No | `CHECK (unallocated_credit >= 0)` | `0.00` | Non-voided verified payments minus current allocations |
| `updated_at` | `TIMESTAMPTZ` | No | None | `CURRENT_TIMESTAMP` | Last balance update |

The composite primary key is `(student_id, currency)`. Before changing adjustments, payment voids or allocations, the service creates the account row if it is missing and locks it with `SELECT ... FOR UPDATE` inside a Prisma interactive transaction (`$queryRaw` with a tagged template and parameterized values, never `*Unsafe` variants). Locks are held until commit; operations take the account lock first and then process charges in FIFO order. Do not combine this value with outstanding charges into one net balance.
>>>>>>> origin/main

---

## 3. Deletion and Personal Data

Tutor and student profiles are never deleted (`ON DELETE RESTRICT` from `users`, and from lessons, homework, vocabulary and billing tables), so the financial history and its audit links are preserved, in line with Argentina's Ley 25.326 on personal data protection and ARCA/AFIP obligations. A student's personally identifiable data is erased through an "Erase Student Data" transaction (`anonymizeStudent`) that anonymizes it without deleting financial history.

---

## 4. Financial Ledger and Cached Credit

The net amount of each charge is `charges.amount_due + SUM(charge_adjustments.amount_delta)`. A charge is **paid** when its current allocations cover that net amount; otherwise it is **unpaid**. This status is derived, not stored. A fully reversed charge (net amount zero) has no payment status. There is no overdue status in the MVP, because charges have no due date. Allocation runs FIFO by `charged_at` (then `id`) and only settles a charge when the available same-currency credit can cover its net amount in full. If credit is insufficient for the oldest open charge, stop and retain all remaining credit as unallocated. If a correction lowers a charge below what is already allocated, the billing flow recalculates FIFO allocations in the same transaction and records any remainder as `unallocated_credit`.

<<<<<<< HEAD
`student_billing_accounts.unallocated_credit` is the mutable operational balance, maintained atomically with the immutable payment records. Reconcile it, and detect over-allocated or negative charges, with:

```sql
WITH payment_totals AS (
    SELECT student_id, currency, SUM(verified_amount) AS total_verified
    FROM payments
    GROUP BY student_id, currency
=======
`student_billing_accounts.unallocated_credit` is the mutable operational balance, maintained atomically with the immutable payment records. Voided payments are excluded from the calculated credit. Reconcile it, and detect over-allocated or negative charges, with:

```sql
WITH payment_totals AS (
    SELECT payment.student_id, payment.currency, SUM(payment.verified_amount) AS total_verified
    FROM payments payment
    WHERE NOT EXISTS (
        SELECT 1 FROM payment_voids void WHERE void.payment_id = payment.id
    )
    GROUP BY payment.student_id, payment.currency
>>>>>>> origin/main
),
allocation_totals AS (
    SELECT student_id, currency, SUM(amount_applied) AS total_allocated
    FROM payment_allocations
    GROUP BY student_id, currency
),
charge_adjustment_totals AS (
    SELECT charge_id, SUM(amount_delta) AS total_adjustments
    FROM charge_adjustments
    GROUP BY charge_id
),
net_charge_balances AS (
    SELECT
        charge.id,
        charge.student_id,
        charge.currency,
        charge.amount_due + COALESCE(adjustment.total_adjustments, 0) AS net_amount_due
    FROM charges charge
    LEFT JOIN charge_adjustment_totals adjustment
        ON adjustment.charge_id = charge.id
),
charge_allocation_totals AS (
    SELECT charge_id, SUM(amount_applied) AS total_allocated
    FROM payment_allocations
    GROUP BY charge_id
),
allocation_exceptions AS (
    SELECT balance.student_id, balance.currency, COUNT(*) AS exception_count
    FROM net_charge_balances balance
    LEFT JOIN charge_allocation_totals allocation
        ON allocation.charge_id = balance.id
    WHERE balance.net_amount_due < 0
       OR COALESCE(allocation.total_allocated, 0) > balance.net_amount_due
    GROUP BY balance.student_id, balance.currency
)
SELECT
    account.student_id,
    account.currency,
    account.unallocated_credit AS stored_credit,
    COALESCE(payment.total_verified, 0) - COALESCE(allocation.total_allocated, 0)
        AS calculated_credit,
    CASE
        WHEN account.unallocated_credit = (
                COALESCE(payment.total_verified, 0) - COALESCE(allocation.total_allocated, 0)
            )
            AND COALESCE(allocation_issue.exception_count, 0) = 0
        THEN 'CONCILIADO'
        ELSE 'DESCUADRADO'
    END AS audit_status
FROM student_billing_accounts account
LEFT JOIN payment_totals payment
    ON payment.student_id = account.student_id AND payment.currency = account.currency
LEFT JOIN allocation_totals allocation
    ON allocation.student_id = account.student_id AND allocation.currency = account.currency
LEFT JOIN allocation_exceptions allocation_issue
    ON allocation_issue.student_id = account.student_id
   AND allocation_issue.currency = account.currency;
```

`CONCILIADO` means the stored and calculated credit match and no charge is negative or over-allocated; `DESCUADRADO` means one of those checks failed.
