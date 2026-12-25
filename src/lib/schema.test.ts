import { beforeEach, describe, expect, it } from 'vitest';
import { migratedDb, migrationFiles, steppedDb } from '../test/sqlite-db';
import type { Db } from './db';

const CATEGORIES = [
  'family',
  'friend',
  'colleague',
  'acquaintance',
  'mentor',
  'community',
  'stranger',
  'online',
];

let db: Db;

beforeEach(() => {
  db = migratedDb();
});

async function addContact(firstName: string, category = 'friend'): Promise<number> {
  const result = await db.execute('INSERT INTO contacts (category, first_name) VALUES ($1, $2)', [
    category,
    firstName,
  ]);
  return result.lastInsertId;
}

async function counts(): Promise<Record<string, number>> {
  const tables = [
    'notes',
    'addresses',
    'contact_children',
    'contact_tags',
    'missions',
    'tasks',
    'calls',
    'activities',
    'reminders',
  ];
  const out: Record<string, number> = {};
  for (const table of tables) {
    const rows = await db.select<{ n: number }>(`SELECT COUNT(*) AS n FROM ${table}`);
    out[table] = rows[0].n;
  }
  return out;
}

describe('the migration', () => {
  it('runs with foreign keys on, so the cascades fire', async () => {
    const contact = await addContact('Ada');
    await db.execute('INSERT INTO notes (contact_id, body) VALUES ($1, $2)', [contact, 'Met at a conference']);
    await db.execute('DELETE FROM contacts WHERE id = $1', [contact]);
    expect(await db.select('SELECT * FROM notes')).toEqual([]);
  });

  it('runs the migration files the app ships', () => {
    const files = migrationFiles();
    expect(files.length).toBeGreaterThan(0);
    expect(files.join('\n')).toContain('CREATE TABLE contacts');
    expect(files.join('\n')).toContain('CREATE VIEW interactions');
  });
});

describe('the contacts table', () => {
  it.each(CATEGORIES)('accepts the %s category', async (category) => {
    await expect(addContact('Ada', category)).resolves.toBeTypeOf('number');
  });

  it('refuses a category outside the list', async () => {
    await expect(addContact('Ada', 'coworker')).rejects.toThrow(/CHECK constraint failed/);
  });

  it('needs a first name', async () => {
    await expect(db.execute('INSERT INTO contacts (category, first_name) VALUES ($1, $2)', ['friend', null])).rejects.toThrow(
      /NOT NULL constraint failed/,
    );
  });

  it('records the timestamps a contact row carries', async () => {
    const contact = await addContact('Ada');
    const rows = await db.select<{ created_at: string; birthday: string | null }>(
      'SELECT created_at, birthday FROM contacts WHERE id = $1',
      [contact],
    );
    expect(rows[0].created_at).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    expect(rows[0].birthday).toBeNull();
  });
});

describe('the addresses table', () => {
  it('allows one home address per contact', async () => {
    const contact = await addContact('Ada');
    await db.execute('INSERT INTO addresses (contact_id, city, is_home) VALUES ($1, $2, 1)', [contact, 'Cape Town']);
    await expect(
      db.execute('INSERT INTO addresses (contact_id, city, is_home) VALUES ($1, $2, 1)', [contact, 'Johannesburg']),
    ).rejects.toThrow(/UNIQUE constraint failed/);
  });

  it('allows several addresses that are not home', async () => {
    const contact = await addContact('Ada');
    await db.execute('INSERT INTO addresses (contact_id, city, is_home) VALUES ($1, $2, 0)', [contact, 'Cape Town']);
    await db.execute('INSERT INTO addresses (contact_id, city, is_home) VALUES ($1, $2, 0)', [contact, 'Joburg']);
    const rows = await db.select<{ n: number }>('SELECT COUNT(*) AS n FROM addresses WHERE contact_id = $1', [contact]);
    expect(rows[0].n).toBe(2);
  });

  it('gives each contact its own home address', async () => {
    const first = await addContact('Ada');
    const second = await addContact('Grace');
    await db.execute('INSERT INTO addresses (contact_id, city, is_home) VALUES ($1, $2, 1)', [first, 'Cape Town']);
    await expect(db.execute('INSERT INTO addresses (contact_id, city, is_home) VALUES ($1, $2, 1)', [second, 'Joburg'])).resolves.toBeTruthy();
  });
});

describe('the contact children table', () => {
  it('refuses a contact that is its own child', async () => {
    const contact = await addContact('Ada');
    await expect(db.execute('INSERT INTO contact_children (parent_id, child_id) VALUES ($1, $1)', [contact])).rejects.toThrow(
      /CHECK constraint failed/,
    );
  });

  it('refuses the same child twice', async () => {
    const parent = await addContact('Ada');
    const child = await addContact('Grace');
    await db.execute('INSERT INTO contact_children (parent_id, child_id) VALUES ($1, $2)', [parent, child]);
    await expect(db.execute('INSERT INTO contact_children (parent_id, child_id) VALUES ($1, $2)', [parent, child])).rejects.toThrow(
      /UNIQUE constraint failed/,
    );
  });
});

describe('deleting a contact', () => {
  it('deletes its rows in every table that references it', async () => {
    const contact = await addContact('Ada');
    const child = await addContact('Grace');
    await addContact('Alan');

    await db.execute('INSERT INTO notes (contact_id, body) VALUES ($1, $2)', [contact, 'A note']);
    await db.execute('INSERT INTO addresses (contact_id, city, is_home) VALUES ($1, $2, 1)', [contact, 'Cape Town']);
    await db.execute('INSERT INTO contact_children (parent_id, child_id) VALUES ($1, $2)', [contact, child]);
    await db.execute('INSERT INTO contact_tags (contact_id, tag) VALUES ($1, $2)', [contact, 'chess']);
    const mission = (await db.execute('INSERT INTO missions (contact_id, description) VALUES ($1, $2)', [contact, 'Send the photos']))
      .lastInsertId;
    await db.execute('INSERT INTO tasks (mission_id, description, position) VALUES ($1, $2, 1)', [mission, 'Pick photos']);
    await db.execute('INSERT INTO calls (contact_id, called_on, description) VALUES ($1, $2, $3)', [contact, '2026-10-01', 'Chat']);
    await db.execute('INSERT INTO activities (contact_id, category, happened_on, description) VALUES ($1, $2, $3, $4)', [
      contact,
      'did sport together',
      '2026-10-02',
      'Ran 10 km',
    ]);
    await db.execute('INSERT INTO reminders (contact_id, remind_on, description) VALUES ($1, $2, $3)', [contact, '2026-11-01', 'Call']);

    await db.execute('DELETE FROM contacts WHERE id = $1', [contact]);

    expect(await counts()).toEqual({
      notes: 0,
      addresses: 0,
      contact_children: 0,
      contact_tags: 0,
      missions: 0,
      tasks: 0,
      calls: 0,
      activities: 0,
      reminders: 0,
    });
  });

  it('deleting a contact deletes their emails and messages', async () => {
    const ada = await addContact('Ada');
    await db.execute("INSERT INTO correspondence (contact_id, kind, sent_on, description) VALUES ($1, 'email', '2026-12-02', 'Invoice')", [ada]);
    await db.execute("INSERT INTO correspondence (contact_id, kind, sent_on, description) VALUES ($1, 'message', '2026-12-05', 'See you')", [ada]);

    await db.execute('DELETE FROM contacts WHERE id = $1', [ada]);

    expect(await db.select('SELECT * FROM correspondence')).toEqual([]);
  });

  it('sets another contact\'s significant other to null and leaves the contact', async () => {
    const ada = await addContact('Ada');
    const alan = await addContact('Alan');
    await db.execute('UPDATE contacts SET significant_other_id = $1 WHERE id = $2', [ada, alan]);

    await db.execute('DELETE FROM contacts WHERE id = $1', [ada]);

    const rows = await db.select<{ id: number; significant_other_id: number | null }>(
      'SELECT id, significant_other_id FROM contacts WHERE id = $1',
      [alan],
    );
    expect(rows).toHaveLength(1);
    expect(rows[0].significant_other_id).toBeNull();
  });

  it('takes the child link with it when the child goes', async () => {
    const parent = await addContact('Ada');
    const child = await addContact('Grace');
    await db.execute('INSERT INTO contact_children (parent_id, child_id) VALUES ($1, $2)', [parent, child]);

    await db.execute('DELETE FROM contacts WHERE id = $1', [child]);

    const rows = await db.select('SELECT * FROM contact_children');
    expect(rows).toEqual([]);
    expect(await db.select('SELECT id FROM contacts WHERE id = $1', [parent])).toHaveLength(1);
  });
});

describe('the phone migration', () => {
  it('the phone migration keeps the first number', async () => {
    const { db, applyMigration } = steppedDb();
    applyMigration(0);
    await db.execute("INSERT INTO contacts (id, category, first_name) VALUES (1, 'friend', 'Ada')");
    await db.execute("INSERT INTO phone_numbers (contact_id, label, number) VALUES (1, 'mobile', '082 123 4567')");
    await db.execute("INSERT INTO phone_numbers (contact_id, label, number) VALUES (1, 'work', '021 555 0000')");

    applyMigration(1);

    const rows = await db.select<{ phone: string | null }>('SELECT phone FROM contacts WHERE id = 1');
    expect(rows[0].phone).toBe('082 123 4567');
    const tables = await db.select("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'phone_numbers'");
    expect(tables).toEqual([]);
  });
});

describe('deleting a mission', () => {
  it('deletes its tasks', async () => {
    const contact = await addContact('Ada');
    const mission = (await db.execute('INSERT INTO missions (contact_id, description) VALUES ($1, $2)', [contact, 'Send the photos']))
      .lastInsertId;
    await db.execute('INSERT INTO tasks (mission_id, description, position) VALUES ($1, $2, 1)', [mission, 'Pick photos']);

    await db.execute('DELETE FROM missions WHERE id = $1', [mission]);

    expect(await db.select('SELECT * FROM tasks')).toEqual([]);
  });
});

describe('migration 0005', () => {
  it('migration 0005 drops the journal and keeps calls and activities', async () => {
    const { db, applyMigration } = steppedDb();
    for (const index of [0, 1, 2, 3]) applyMigration(index);
    await db.execute("INSERT INTO contacts (id, category, first_name) VALUES (1, 'friend', 'Ada')");
    await db.execute("INSERT INTO journal_entries (entry_date, body) VALUES ('2026-12-01', 'A quiet day')");
    await db.execute("INSERT INTO day_ratings (day, face) VALUES ('2026-12-01', 3)");
    await db.execute("INSERT INTO calls (contact_id, called_on, description) VALUES (1, '2026-12-02', 'Caught up')");
    await db.execute(
      "INSERT INTO activities (contact_id, category, happened_on, description) VALUES (1, 'did sport together', '2026-12-03', 'Ran 10 km')",
    );

    applyMigration(4);

    expect(await db.select("SELECT name FROM sqlite_master WHERE name IN ('journal', 'journal_entries', 'day_ratings')")).toEqual([]);
    expect(await db.select('SELECT id, contact_id, called_on, description FROM calls')).toEqual([
      { id: 1, contact_id: 1, called_on: '2026-12-02', description: 'Caught up' },
    ]);
    expect(await db.select('SELECT * FROM activities')).toEqual([
      { id: 1, contact_id: 1, category: 'did sport together', happened_on: '2026-12-03', description: 'Ran 10 km' },
    ]);
  });
});

describe('migration 0006', () => {
  it('migration 0006 marks nothing as done', async () => {
    const { db, applyMigration } = steppedDb();
    for (const index of [0, 1, 2, 3, 4]) applyMigration(index);
    await db.execute("INSERT INTO contacts (id, category, first_name, birthday) VALUES (1, 'friend', 'Ada', '1990-12-10')");
    await db.execute("INSERT INTO missions (id, contact_id, description, due_date) VALUES (1, 1, 'Quote', '2027-01-10')");
    await db.execute("INSERT INTO reminders (id, contact_id, description, remind_on) VALUES (1, 1, 'Call Ada', '2027-01-12')");
    const rows = async () => [
      await db.select('SELECT * FROM contacts'),
      await db.select('SELECT * FROM missions'),
      await db.select('SELECT * FROM reminders'),
    ];
    const [contacts, missions, reminders] = await rows();

    applyMigration(5);

    expect(await rows()).toEqual([
      [{ ...(contacts[0] as object), birthday_done_on: null }],
      [{ ...(missions[0] as object), done_at: null }],
      [{ ...(reminders[0] as object), done_on: null }],
    ]);
  });
});
