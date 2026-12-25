-- Marking a contact as a favourite.
ALTER TABLE contacts ADD COLUMN is_favourite INTEGER NOT NULL DEFAULT 0 CHECK (is_favourite IN (0, 1));
