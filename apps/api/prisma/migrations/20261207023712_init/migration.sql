-- CreateEnum
CREATE TYPE "user_role" AS ENUM ('tutor', 'student');

-- CreateEnum
CREATE TYPE "auth_provider" AS ENUM ('local', 'google');

-- CreateEnum
CREATE TYPE "student_status" AS ENUM ('active', 'archived');

-- CreateEnum
CREATE TYPE "student_invitation_status" AS ENUM ('pending', 'accepted', 'revoked', 'superseded', 'expired');

-- CreateEnum
CREATE TYPE "cefr_level" AS ENUM ('A1', 'A2', 'B1', 'B2', 'C1', 'C2');

-- CreateEnum
CREATE TYPE "lesson_status" AS ENUM ('scheduled', 'completed', 'canceled');

-- CreateEnum
CREATE TYPE "charge_type" AS ENUM ('completed_lesson', 'late_cancellation');

-- CreateEnum
CREATE TYPE "charge_adjustment_type" AS ENUM ('correction', 'reversal');

-- CreateEnum
CREATE TYPE "homework_status" AS ENUM ('pending', 'submitted', 'reviewed');

-- CreateEnum
CREATE TYPE "payment_report_status" AS ENUM ('pending', 'recorded', 'dismissed');

-- CreateEnum
CREATE TYPE "mastery_status" AS ENUM ('new', 'learning', 'mastered');

-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "email" VARCHAR(255) NOT NULL,
    "password_hash" VARCHAR(255),
    "google_id" VARCHAR(255),
    "auth_provider" "auth_provider" NOT NULL DEFAULT 'local',
    "full_name" VARCHAR(150) NOT NULL,
    "role" "user_role" NOT NULL,
    "timezone" VARCHAR(50) NOT NULL DEFAULT 'UTC',
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tutor_profiles" (
    "user_id" UUID NOT NULL,
    "bio" TEXT,
    "default_hourly_rate" DECIMAL(10,2),
    "default_currency" VARCHAR(3) NOT NULL DEFAULT 'USD',
    "payment_instructions" TEXT,
    "google_refresh_token" TEXT,
    "google_calendar_id" VARCHAR(255) DEFAULT 'primary',
    "paid_cancellation_cutoff_hours" SMALLINT NOT NULL DEFAULT 24,

    CONSTRAINT "tutor_profiles_pkey" PRIMARY KEY ("user_id")
);

-- CreateTable
CREATE TABLE "student_profiles" (
    "user_id" UUID NOT NULL,
    "tutor_id" UUID NOT NULL,
    "target_language" VARCHAR(50) NOT NULL,
    "cefr_level" "cefr_level" DEFAULT 'A1',
    "hourly_rate" DECIMAL(10,2) NOT NULL,
    "currency" VARCHAR(3) NOT NULL DEFAULT 'USD',
    "learning_goals" TEXT,
    "status" "student_status" NOT NULL DEFAULT 'active',

    CONSTRAINT "student_profiles_pkey" PRIMARY KEY ("user_id")
);

-- CreateTable
CREATE TABLE "student_invitations" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tutor_id" UUID NOT NULL,
    "invitee_email" VARCHAR(255) NOT NULL,
    "code_hash" VARCHAR(64) NOT NULL,
    "target_language" VARCHAR(50) NOT NULL,
    "hourly_rate" DECIMAL(10,2) NOT NULL,
    "currency" VARCHAR(3) NOT NULL,
    "status" "student_invitation_status" NOT NULL DEFAULT 'pending',
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expires_at" TIMESTAMPTZ NOT NULL DEFAULT (CURRENT_TIMESTAMP + '48:00:00'::interval),
    "accepted_by_user_id" UUID,
    "accepted_at" TIMESTAMPTZ,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "student_invitations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lessons" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "student_id" UUID NOT NULL,
    "rescheduled_from_lesson_id" UUID,
    "start_time" TIMESTAMPTZ NOT NULL,
    "duration_minutes" INTEGER NOT NULL DEFAULT 60,
    "status" "lesson_status" NOT NULL DEFAULT 'scheduled',
    "paid_cancellation_cutoff_hours" SMALLINT NOT NULL,
    "canceled_at" TIMESTAMPTZ,
    "canceled_by_user_id" UUID,
    "cancellation_reason" TEXT,
    "meeting_url" VARCHAR(500),
    "google_event_id" VARCHAR(255),
    "lesson_summary" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lessons_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "homework" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "lesson_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "instructions" TEXT NOT NULL,
    "due_date" DATE NOT NULL,
    "status" "homework_status" NOT NULL DEFAULT 'pending',
    "student_submission" TEXT,
    "teacher_feedback" TEXT,
    "submitted_at" TIMESTAMPTZ,
    "reviewed_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "homework_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "vocabulary_items" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "student_id" UUID NOT NULL,
    "lesson_id" UUID NOT NULL,
    "term" VARCHAR(150) NOT NULL,
    "translation" VARCHAR(255) NOT NULL,
    "context_sentence" TEXT,
    "category" VARCHAR(50) DEFAULT 'General',
    "mastery_status" "mastery_status" NOT NULL DEFAULT 'new',
    "review_count" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "vocabulary_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "charges" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "lesson_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "charge_type" "charge_type" NOT NULL,
    "amount_due" DECIMAL(10,2) NOT NULL,
    "currency" VARCHAR(3) NOT NULL,
    "charged_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "charges_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "charge_adjustments" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "charge_id" UUID NOT NULL,
    "adjustment_type" "charge_adjustment_type" NOT NULL,
    "amount_delta" DECIMAL(10,2) NOT NULL,
    "reason" TEXT NOT NULL,
    "created_by_tutor_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "charge_adjustments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payment_reports" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "student_id" UUID NOT NULL,
    "reported_amount" DECIMAL(10,2),
    "reported_currency" VARCHAR(3),
    "payment_method" VARCHAR(50),
    "student_note" VARCHAR(255),
    "status" "payment_report_status" NOT NULL DEFAULT 'pending',
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resolved_at" TIMESTAMPTZ,
    "resolved_by_tutor_id" UUID,
    "tutor_note" VARCHAR(255),

    CONSTRAINT "payment_reports_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payments" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "student_id" UUID NOT NULL,
    "payment_report_id" UUID,
    "verified_amount" DECIMAL(10,2) NOT NULL,
    "currency" VARCHAR(3) NOT NULL,
    "payment_method" VARCHAR(50),
    "verified_by_tutor_id" UUID NOT NULL,
    "verified_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "tutor_note" VARCHAR(255),

    CONSTRAINT "payments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payment_allocations" (
    "payment_id" UUID NOT NULL,
    "charge_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "currency" VARCHAR(3) NOT NULL,
    "amount_applied" DECIMAL(10,2) NOT NULL,
    "allocated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "pk_payment_allocations" PRIMARY KEY ("payment_id","charge_id")
);

-- CreateTable
CREATE TABLE "payment_voids" (
    "payment_id" UUID NOT NULL,
    "reason" TEXT NOT NULL,
    "voided_by_tutor_id" UUID NOT NULL,
    "voided_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "payment_voids_pkey" PRIMARY KEY ("payment_id")
);

-- CreateTable
CREATE TABLE "student_billing_accounts" (
    "student_id" UUID NOT NULL,
    "currency" VARCHAR(3) NOT NULL,
    "unallocated_credit" DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "pk_student_billing_accounts" PRIMARY KEY ("student_id","currency")
);

-- CreateIndex
CREATE UNIQUE INDEX "uq_users_email" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "uq_users_google_id" ON "users"("google_id");

-- CreateIndex
CREATE INDEX "idx_users_role" ON "users"("role");

-- CreateIndex
CREATE INDEX "idx_student_profiles_tutor" ON "student_profiles"("tutor_id");

-- CreateIndex
CREATE INDEX "idx_student_profiles_status" ON "student_profiles"("status");

-- CreateIndex
CREATE UNIQUE INDEX "uq_student_invitations_code_hash" ON "student_invitations"("code_hash");

-- CreateIndex
CREATE INDEX "idx_student_invitations_email_status_expiry" ON "student_invitations"("invitee_email", "status", "expires_at");

-- CreateIndex
CREATE UNIQUE INDEX "uq_student_invitations_pending_tutor_email" ON "student_invitations"("tutor_id", "invitee_email") WHERE (status = 'pending'::student_invitation_status);

-- CreateIndex
CREATE INDEX "idx_lessons_student_start" ON "lessons"("student_id", "start_time");

-- CreateIndex
CREATE INDEX "idx_lessons_status" ON "lessons"("status");

-- CreateIndex
CREATE INDEX "idx_lessons_google_event" ON "lessons"("google_event_id") WHERE (google_event_id IS NOT NULL);

-- CreateIndex
CREATE UNIQUE INDEX "uq_lessons_id_student" ON "lessons"("id", "student_id");

-- CreateIndex
CREATE UNIQUE INDEX "uq_lessons_single_reschedule" ON "lessons"("rescheduled_from_lesson_id") WHERE (rescheduled_from_lesson_id IS NOT NULL);

-- CreateIndex
CREATE INDEX "idx_homework_student_status" ON "homework"("student_id", "status");

-- CreateIndex
CREATE INDEX "idx_vocabulary_student_mastery" ON "vocabulary_items"("student_id", "mastery_status");

-- CreateIndex
CREATE UNIQUE INDEX "uq_charges_lesson" ON "charges"("lesson_id");

-- CreateIndex
CREATE INDEX "idx_charges_student_fifo" ON "charges"("student_id", "currency", "charged_at");

-- CreateIndex
CREATE UNIQUE INDEX "uq_charges_id_student_currency" ON "charges"("id", "student_id", "currency");

-- CreateIndex
CREATE INDEX "idx_charge_adjustments_charge_created" ON "charge_adjustments"("charge_id", "created_at");

-- CreateIndex
CREATE INDEX "idx_payment_reports_status" ON "payment_reports"("status");

-- CreateIndex
CREATE UNIQUE INDEX "uq_payment_reports_id_student" ON "payment_reports"("id", "student_id");

-- CreateIndex
CREATE UNIQUE INDEX "uq_payments_report" ON "payments"("payment_report_id");

-- CreateIndex
CREATE INDEX "idx_payments_student" ON "payments"("student_id", "currency");

-- CreateIndex
CREATE UNIQUE INDEX "uq_payments_id_student_currency" ON "payments"("id", "student_id", "currency");

-- CreateIndex
CREATE INDEX "idx_allocations_charge" ON "payment_allocations"("charge_id");

-- AddForeignKey
ALTER TABLE "tutor_profiles" ADD CONSTRAINT "fk_tutor_profiles_user" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "student_profiles" ADD CONSTRAINT "fk_student_profiles_user" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "student_profiles" ADD CONSTRAINT "fk_student_profiles_tutor" FOREIGN KEY ("tutor_id") REFERENCES "tutor_profiles"("user_id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "student_invitations" ADD CONSTRAINT "fk_student_invitations_tutor" FOREIGN KEY ("tutor_id") REFERENCES "tutor_profiles"("user_id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "student_invitations" ADD CONSTRAINT "fk_student_invitations_accepted_by" FOREIGN KEY ("accepted_by_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "lessons" ADD CONSTRAINT "fk_lessons_student" FOREIGN KEY ("student_id") REFERENCES "student_profiles"("user_id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "lessons" ADD CONSTRAINT "fk_lessons_rescheduled_from" FOREIGN KEY ("rescheduled_from_lesson_id", "student_id") REFERENCES "lessons"("id", "student_id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "lessons" ADD CONSTRAINT "fk_lessons_canceled_by" FOREIGN KEY ("canceled_by_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "homework" ADD CONSTRAINT "fk_homework_lesson" FOREIGN KEY ("lesson_id", "student_id") REFERENCES "lessons"("id", "student_id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "homework" ADD CONSTRAINT "fk_homework_student" FOREIGN KEY ("student_id") REFERENCES "student_profiles"("user_id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "vocabulary_items" ADD CONSTRAINT "fk_vocabulary_student" FOREIGN KEY ("student_id") REFERENCES "student_profiles"("user_id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "vocabulary_items" ADD CONSTRAINT "fk_vocabulary_lesson" FOREIGN KEY ("lesson_id", "student_id") REFERENCES "lessons"("id", "student_id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "charges" ADD CONSTRAINT "fk_charges_lesson" FOREIGN KEY ("lesson_id", "student_id") REFERENCES "lessons"("id", "student_id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "charges" ADD CONSTRAINT "fk_charges_student" FOREIGN KEY ("student_id") REFERENCES "student_profiles"("user_id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "charge_adjustments" ADD CONSTRAINT "fk_charge_adjustments_charge" FOREIGN KEY ("charge_id") REFERENCES "charges"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "charge_adjustments" ADD CONSTRAINT "fk_charge_adjustments_tutor" FOREIGN KEY ("created_by_tutor_id") REFERENCES "tutor_profiles"("user_id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "payment_reports" ADD CONSTRAINT "fk_payment_reports_student" FOREIGN KEY ("student_id") REFERENCES "student_profiles"("user_id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "payment_reports" ADD CONSTRAINT "fk_payment_reports_tutor" FOREIGN KEY ("resolved_by_tutor_id") REFERENCES "tutor_profiles"("user_id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "fk_payments_student" FOREIGN KEY ("student_id") REFERENCES "student_profiles"("user_id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "fk_payments_report" FOREIGN KEY ("payment_report_id", "student_id") REFERENCES "payment_reports"("id", "student_id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "fk_payments_tutor" FOREIGN KEY ("verified_by_tutor_id") REFERENCES "tutor_profiles"("user_id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "payment_allocations" ADD CONSTRAINT "fk_allocations_payment" FOREIGN KEY ("payment_id", "student_id", "currency") REFERENCES "payments"("id", "student_id", "currency") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "payment_allocations" ADD CONSTRAINT "fk_allocations_charge" FOREIGN KEY ("charge_id", "student_id", "currency") REFERENCES "charges"("id", "student_id", "currency") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "payment_voids" ADD CONSTRAINT "fk_payment_voids_payment" FOREIGN KEY ("payment_id") REFERENCES "payments"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "payment_voids" ADD CONSTRAINT "fk_payment_voids_tutor" FOREIGN KEY ("voided_by_tutor_id") REFERENCES "tutor_profiles"("user_id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "student_billing_accounts" ADD CONSTRAINT "fk_billing_accounts_student" FOREIGN KEY ("student_id") REFERENCES "student_profiles"("user_id") ON DELETE RESTRICT ON UPDATE NO ACTION;
