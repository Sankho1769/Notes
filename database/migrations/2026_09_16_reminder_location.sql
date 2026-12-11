-- Location support for reminders. Applied automatically by
-- ensure_reminder_board_schema() in app/config/database.php on next
-- request; this file is kept for reference / manual installs that prefer
-- running migrations by hand:
--   mysql -u USER -p boarding < database/migrations/2026_09_16_reminder_location.sql

USE boarding;

ALTER TABLE reminders
    ADD COLUMN IF NOT EXISTS location_name VARCHAR(255) NULL AFTER z_index;
