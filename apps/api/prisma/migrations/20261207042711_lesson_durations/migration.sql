-- Hand-written. Lessons last half a lesson (30), a full lesson (60), one and a half (90)
-- or a double lesson (120) minutes; 45 is no longer offered (Aclaración 2.11).
-- Keep in sync with docs/esquema-fisico-ddl.html.
ALTER TABLE lessons DROP CONSTRAINT chk_lessons_duration;
ALTER TABLE lessons ADD CONSTRAINT chk_lessons_duration CHECK (duration_minutes IN (30, 60, 90, 120));
