-- Interactions replaces the journal. The journal entries and day ratings go
-- with it, without an export. Calls and activities stay.
DROP VIEW journal;
DROP TABLE journal_entries;
DROP TABLE day_ratings;

ALTER TABLE calls ADD COLUMN is_video INTEGER NOT NULL DEFAULT 0 CHECK (is_video IN (0, 1));

CREATE TABLE correspondence (
  id INTEGER PRIMARY KEY,
  contact_id INTEGER NOT NULL REFERENCES contacts (id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('email', 'message')),
  sent_on TEXT NOT NULL,
  description TEXT NOT NULL
);

CREATE INDEX correspondence_by_contact ON correspondence (contact_id);

-- Every interaction as one set of rows. Nothing is stored twice, so a
-- source_id is unique only within its table and a delete needs the kind too.
CREATE VIEW interactions AS
  SELECT CASE WHEN is_video = 1 THEN 'video' ELSE 'call' END AS kind,
         id AS source_id,
         contact_id,
         called_on AS day,
         description
    FROM calls
  UNION ALL
  SELECT 'activity', id, contact_id, happened_on, description
    FROM activities
  UNION ALL
  SELECT kind, id, contact_id, sent_on, description
    FROM correspondence;
