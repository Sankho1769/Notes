-- Sticky-note board support.
-- Safe to run against an existing "boarding" database that was created from
-- an earlier version of database/schema.sql. Run once:
--   mysql -u USER -p boarding < database/migrations/2026_09_10_sticky_note_board.sql

USE boarding;

-- Free-form board position + stacking order for each reminder's sticky note.
-- NULL x/y means "no saved position yet" -- the frontend falls back to a
-- deterministic cascade layout for those until the user drags the note,
-- at which point a real position is saved.
ALTER TABLE reminders
    ADD COLUMN IF NOT EXISTS position_x INT NULL AFTER is_system,
    ADD COLUMN IF NOT EXISTS position_y INT NULL AFTER position_x,
    ADD COLUMN IF NOT EXISTS z_index INT NOT NULL DEFAULT 0 AFTER position_y;

-- Add a 5th "No Urgency" priority level alongside the existing
-- low / normal / high / critical values. Existing rows and their values
-- are left completely untouched by this widening ALTER.
ALTER TABLE reminders
    MODIFY COLUMN priority ENUM('none','low','normal','high','critical') NOT NULL DEFAULT 'normal';
