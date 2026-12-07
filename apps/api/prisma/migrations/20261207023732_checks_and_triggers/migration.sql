-- Hand-written: what Prisma cannot express in schema.prisma.
-- Copied from docs/esquema-fisico-ddl.html; keep the two in sync.

-- =============================================================================
-- UNIQUE constraints
-- =============================================================================
-- Prisma creates @unique / @@unique as unique indexes. The DDL declares these nine as
-- UNIQUE constraints, so attach a constraint to each existing index (same name).
-- The partial unique indexes stay indexes: PostgreSQL has no partial UNIQUE constraint.

ALTER TABLE users ADD CONSTRAINT uq_users_email UNIQUE USING INDEX uq_users_email;
ALTER TABLE users ADD CONSTRAINT uq_users_google_id UNIQUE USING INDEX uq_users_google_id;
ALTER TABLE student_invitations ADD CONSTRAINT uq_student_invitations_code_hash UNIQUE USING INDEX uq_student_invitations_code_hash;
ALTER TABLE lessons ADD CONSTRAINT uq_lessons_id_student UNIQUE USING INDEX uq_lessons_id_student;
ALTER TABLE charges ADD CONSTRAINT uq_charges_lesson UNIQUE USING INDEX uq_charges_lesson;
ALTER TABLE charges ADD CONSTRAINT uq_charges_id_student_currency UNIQUE USING INDEX uq_charges_id_student_currency;
ALTER TABLE payment_reports ADD CONSTRAINT uq_payment_reports_id_student UNIQUE USING INDEX uq_payment_reports_id_student;
ALTER TABLE payments ADD CONSTRAINT uq_payments_report UNIQUE USING INDEX uq_payments_report;
ALTER TABLE payments ADD CONSTRAINT uq_payments_id_student_currency UNIQUE USING INDEX uq_payments_id_student_currency;

-- =============================================================================
-- CHECK constraints
-- =============================================================================

-- tutor_profiles
ALTER TABLE tutor_profiles ADD CONSTRAINT chk_tutor_profiles_default_currency CHECK (default_currency = 'USD');
ALTER TABLE tutor_profiles ADD CONSTRAINT chk_tutor_default_hourly_rate CHECK (default_hourly_rate IS NULL OR default_hourly_rate >= 0);
ALTER TABLE tutor_profiles ADD CONSTRAINT chk_tutor_cancellation_cutoff CHECK (paid_cancellation_cutoff_hours >= 0);

-- student_profiles
ALTER TABLE student_profiles ADD CONSTRAINT chk_student_profiles_currency CHECK (currency = 'USD');
ALTER TABLE student_profiles ADD CONSTRAINT chk_student_profiles_hourly_rate CHECK (hourly_rate >= 0);

-- student_invitations
ALTER TABLE student_invitations ADD CONSTRAINT chk_student_invitations_currency CHECK (currency = 'USD');
ALTER TABLE student_invitations ADD CONSTRAINT chk_student_invitations_hourly_rate CHECK (hourly_rate >= 0);
ALTER TABLE student_invitations ADD CONSTRAINT chk_student_invitations_expiry CHECK (expires_at > created_at);
ALTER TABLE student_invitations ADD CONSTRAINT chk_student_invitations_acceptance CHECK (
    (status = 'accepted' AND accepted_by_user_id IS NOT NULL AND accepted_at IS NOT NULL)
    OR
    (status <> 'accepted' AND accepted_by_user_id IS NULL AND accepted_at IS NULL)
);

-- lessons
ALTER TABLE lessons ADD CONSTRAINT chk_lessons_duration CHECK (duration_minutes IN (30, 45, 60, 90, 120));
ALTER TABLE lessons ADD CONSTRAINT chk_lessons_cancellation_cutoff CHECK (paid_cancellation_cutoff_hours >= 0);
ALTER TABLE lessons ADD CONSTRAINT chk_lessons_cancellation_audit CHECK (
    (status = 'canceled'
        AND canceled_at IS NOT NULL
        AND canceled_by_user_id IS NOT NULL
        AND cancellation_reason IS NOT NULL)
    OR
    (status <> 'canceled'
        AND canceled_at IS NULL
        AND canceled_by_user_id IS NULL
        AND cancellation_reason IS NULL)
);

-- vocabulary_items
ALTER TABLE vocabulary_items ADD CONSTRAINT chk_vocabulary_review_count CHECK (review_count >= 0);

-- charges
ALTER TABLE charges ADD CONSTRAINT chk_charges_currency CHECK (currency = 'USD');
ALTER TABLE charges ADD CONSTRAINT chk_charges_amount_due CHECK (amount_due > 0);

-- charge_adjustments
ALTER TABLE charge_adjustments ADD CONSTRAINT chk_charge_adjustments_nonzero CHECK (amount_delta <> 0);
ALTER TABLE charge_adjustments ADD CONSTRAINT chk_charge_adjustments_reversal CHECK (
    adjustment_type <> 'reversal' OR amount_delta < 0
);

-- payment_reports
ALTER TABLE payment_reports ADD CONSTRAINT chk_payment_reports_reported_currency CHECK (
    reported_currency IS NULL OR reported_currency = 'USD'
);
ALTER TABLE payment_reports ADD CONSTRAINT chk_payment_reports_amount CHECK (reported_amount IS NULL OR reported_amount > 0);

-- payments
ALTER TABLE payments ADD CONSTRAINT chk_payments_currency CHECK (currency = 'USD');
ALTER TABLE payments ADD CONSTRAINT chk_payments_verified_amount CHECK (verified_amount > 0);

-- payment_allocations
ALTER TABLE payment_allocations ADD CONSTRAINT chk_payment_allocations_currency CHECK (currency = 'USD');
ALTER TABLE payment_allocations ADD CONSTRAINT chk_allocations_amount CHECK (amount_applied > 0);

-- student_billing_accounts
ALTER TABLE student_billing_accounts ADD CONSTRAINT chk_student_billing_accounts_currency CHECK (currency = 'USD');
ALTER TABLE student_billing_accounts ADD CONSTRAINT chk_billing_accounts_credit CHECK (unallocated_credit >= 0);

-- =============================================================================
-- Trigger functions and triggers
-- =============================================================================

-- Reject overlapping non-canceled lessons for the same tutor.
CREATE OR REPLACE FUNCTION prevent_tutor_lesson_overlap()
RETURNS TRIGGER
LANGUAGE plpgsql
VOLATILE
AS $$
DECLARE
    v_tutor_id UUID;
    v_conflicting_lesson_id UUID;
BEGIN
    SELECT sp.tutor_id
    INTO v_tutor_id
    FROM student_profiles sp
    WHERE sp.user_id = NEW.student_id
    FOR SHARE;

    IF NOT FOUND THEN
        RAISE EXCEPTION USING
            ERRCODE = '23503',
            MESSAGE = 'Lesson requires an existing student profile';
    END IF;

    PERFORM 1
    FROM tutor_profiles tp
    WHERE tp.user_id = v_tutor_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION USING
            ERRCODE = '23503',
            MESSAGE = 'Student profile references an unavailable tutor profile';
    END IF;

    IF NEW.status IS DISTINCT FROM 'canceled' THEN
        SELECT existing.id
        INTO v_conflicting_lesson_id
        FROM lessons existing
        JOIN student_profiles existing_student
            ON existing_student.user_id = existing.student_id
        WHERE existing_student.tutor_id = v_tutor_id
          AND existing.status IS DISTINCT FROM 'canceled'
          AND existing.id IS DISTINCT FROM NEW.id
          AND existing.start_time < NEW.start_time
              + NEW.duration_minutes * INTERVAL '1 minute'
          AND NEW.start_time < existing.start_time
              + existing.duration_minutes * INTERVAL '1 minute'
        LIMIT 1;

        IF FOUND THEN
            RAISE EXCEPTION USING
                ERRCODE = '23P01',
                MESSAGE = 'Tutor already has a lesson during this interval',
                DETAIL = format('Conflicting lesson id: %s', v_conflicting_lesson_id);
        END IF;
    END IF;

    RETURN NEW;
END;
$$;

CREATE TRIGGER trg_lessons_prevent_tutor_overlap
BEFORE INSERT OR UPDATE OF student_id, start_time, duration_minutes, status
ON lessons
FOR EACH ROW
EXECUTE FUNCTION prevent_tutor_lesson_overlap();

-- Serialize adjustments per charge and prevent a negative net amount.
CREATE OR REPLACE FUNCTION validate_charge_adjustment()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_original_amount DECIMAL(10,2);
    v_previous_adjustments DECIMAL(10,2);
    v_current_net DECIMAL(10,2);
BEGIN
    SELECT amount_due
    INTO v_original_amount
    FROM charges
    WHERE id = NEW.charge_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION USING
            ERRCODE = '23503',
            MESSAGE = 'Charge adjustment requires an existing charge';
    END IF;

    SELECT COALESCE(SUM(amount_delta), 0)
    INTO v_previous_adjustments
    FROM charge_adjustments
    WHERE charge_id = NEW.charge_id;

    v_current_net := v_original_amount + v_previous_adjustments;

    IF NEW.adjustment_type = 'reversal'
       AND NEW.amount_delta <> -v_current_net THEN
        RAISE EXCEPTION USING
            ERRCODE = '23514',
            MESSAGE = 'A reversal must negate the current net charge';
    END IF;

    IF v_current_net + NEW.amount_delta < 0 THEN
        RAISE EXCEPTION USING
            ERRCODE = '23514',
            MESSAGE = 'Charge adjustments cannot make the net amount negative';
    END IF;

    RETURN NEW;
END;
$$;

CREATE TRIGGER trg_charge_adjustments_validate
BEFORE INSERT ON charge_adjustments
FOR EACH ROW
EXECUTE FUNCTION validate_charge_adjustment();

CREATE OR REPLACE FUNCTION reject_ledger_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    RAISE EXCEPTION '% records are append-only', TG_TABLE_NAME
        USING ERRCODE = '55000';
    RETURN NULL;
END;
$$;

CREATE TRIGGER trg_charges_immutable
BEFORE UPDATE OR DELETE ON charges
FOR EACH ROW
EXECUTE FUNCTION reject_ledger_mutation();

CREATE TRIGGER trg_charges_no_truncate
BEFORE TRUNCATE ON charges
FOR EACH STATEMENT
EXECUTE FUNCTION reject_ledger_mutation();

CREATE TRIGGER trg_charge_adjustments_immutable
BEFORE UPDATE OR DELETE ON charge_adjustments
FOR EACH ROW
EXECUTE FUNCTION reject_ledger_mutation();

CREATE TRIGGER trg_charge_adjustments_no_truncate
BEFORE TRUNCATE ON charge_adjustments
FOR EACH STATEMENT
EXECUTE FUNCTION reject_ledger_mutation();

-- Payments are immutable; a wrongly recorded payment is voided in payment_voids.
CREATE TRIGGER trg_payments_immutable
BEFORE UPDATE OR DELETE ON payments
FOR EACH ROW
EXECUTE FUNCTION reject_ledger_mutation();

CREATE TRIGGER trg_payments_no_truncate
BEFORE TRUNCATE ON payments
FOR EACH STATEMENT
EXECUTE FUNCTION reject_ledger_mutation();

-- A payment can be voided only after its allocations have been released.
-- FOR UPDATE on the payment conflicts with the FOR KEY SHARE taken by allocation inserts.
CREATE OR REPLACE FUNCTION validate_payment_void()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    PERFORM 1
    FROM payments
    WHERE id = NEW.payment_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION USING
            ERRCODE = '23503',
            MESSAGE = 'Payment void requires an existing payment';
    END IF;

    IF EXISTS (
        SELECT 1
        FROM payment_allocations
        WHERE payment_id = NEW.payment_id
    ) THEN
        RAISE EXCEPTION USING
            ERRCODE = '23514',
            MESSAGE = 'A payment with allocations cannot be voided; release them first';
    END IF;

    RETURN NEW;
END;
$$;

CREATE TRIGGER trg_payment_voids_validate
BEFORE INSERT ON payment_voids
FOR EACH ROW
EXECUTE FUNCTION validate_payment_void();

CREATE TRIGGER trg_payment_voids_immutable
BEFORE UPDATE OR DELETE ON payment_voids
FOR EACH ROW
EXECUTE FUNCTION reject_ledger_mutation();

CREATE TRIGGER trg_payment_voids_no_truncate
BEFORE TRUNCATE ON payment_voids
FOR EACH STATEMENT
EXECUTE FUNCTION reject_ledger_mutation();

-- A voided payment cannot fund new allocations.
CREATE OR REPLACE FUNCTION reject_allocation_to_voided_payment()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    PERFORM 1
    FROM payments
    WHERE id = NEW.payment_id
    FOR KEY SHARE;

    IF EXISTS (
        SELECT 1
        FROM payment_voids
        WHERE payment_id = NEW.payment_id
    ) THEN
        RAISE EXCEPTION USING
            ERRCODE = '23514',
            MESSAGE = 'A voided payment cannot fund allocations';
    END IF;

    RETURN NEW;
END;
$$;

CREATE TRIGGER trg_payment_allocations_reject_voided
BEFORE INSERT OR UPDATE OF payment_id ON payment_allocations
FOR EACH ROW
EXECUTE FUNCTION reject_allocation_to_voided_payment();
