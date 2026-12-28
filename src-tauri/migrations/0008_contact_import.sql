-- Importing contacts. The view holds nothing: each row inserted into it is one
-- contact as JSON, which the trigger writes with its addresses, tags and note.
-- An import is one INSERT of many rows, so it adds every contact or none.
CREATE VIEW contact_import AS SELECT NULL AS contact;

CREATE TRIGGER contact_import_insert
INSTEAD OF INSERT ON contact_import
BEGIN
  INSERT INTO contacts (category, first_name, last_name, email, phone, birthday)
  VALUES (
    json_extract(NEW.contact, '$.category'),
    json_extract(NEW.contact, '$.firstName'),
    NULLIF(json_extract(NEW.contact, '$.lastName'), ''),
    NULLIF(json_extract(NEW.contact, '$.email'), ''),
    NULLIF(json_extract(NEW.contact, '$.phone'), ''),
    NULLIF(json_extract(NEW.contact, '$.birthday'), '')
  );

  -- The newest id is the contact the statement above added.
  INSERT INTO addresses (contact_id, street, city, postal_code, country, is_home)
  SELECT (SELECT MAX(id) FROM contacts),
         NULLIF(json_extract(value, '$.street'), ''),
         NULLIF(json_extract(value, '$.city'), ''),
         NULLIF(json_extract(value, '$.postalCode'), ''),
         NULLIF(json_extract(value, '$.country'), ''),
         json_extract(value, '$.isHome')
    FROM json_each(NEW.contact, '$.addresses');

  INSERT OR IGNORE INTO contact_tags (contact_id, tag)
  SELECT (SELECT MAX(id) FROM contacts), value FROM json_each(NEW.contact, '$.tags');

  INSERT INTO notes (contact_id, body)
  SELECT (SELECT MAX(id) FROM contacts), json_extract(NEW.contact, '$.note')
   WHERE json_extract(NEW.contact, '$.note') <> '';
END;
