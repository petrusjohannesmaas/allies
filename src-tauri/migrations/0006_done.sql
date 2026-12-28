-- Marking a mission, reminder or birthday as done.
ALTER TABLE missions ADD COLUMN done_at TEXT;
ALTER TABLE reminders ADD COLUMN done_on TEXT;
ALTER TABLE contacts ADD COLUMN birthday_done_on TEXT;
