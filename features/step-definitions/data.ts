import { existsSync, rmSync } from 'node:fs';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { configDir } from './app';

export const DATABASE_PATH = join(configDir(), 'allies.db');

/** Where the app keeps contact pictures, which the fs plugin scopes to. */
export const PICTURES_PATH = join(configDir(), 'pictures');

// A step may read or write the database while the app has it open, which is
// how a scenario sets up what it needs and checks what was saved. The app may
// be writing at that moment, so a locked database is waited on for up to this
// long before the step fails with "database is locked".
const LOCK_WAIT_MS = 10_000;

export function withDatabase<T>(work: (db: DatabaseSync) => T): T {
  const db = new DatabaseSync(DATABASE_PATH, { timeout: LOCK_WAIT_MS });
  try {
    db.exec('PRAGMA foreign_keys = ON;');
    return work(db);
  } finally {
    db.close();
  }
}

/** Every table the app owns, emptied of its rows. The views hold nothing of their own. */
const TABLES = [
  'correspondence',
  'activities',
  'calls',
  'reminders',
  'tasks',
  'missions',
  'contact_tags',
  'contact_children',
  'addresses',
  'notes',
  'contacts',
];

export function emptyDatabase(): void {
  withDatabase((db) => {
    db.exec('PRAGMA foreign_keys = OFF;');
    for (const table of TABLES) db.exec(`DELETE FROM "${table}";`);
  });
  rmSync(PICTURES_PATH, { recursive: true, force: true });
}

export function pictureFiles(): string[] {
  if (!existsSync(PICTURES_PATH)) return [];
  return readdirSync(PICTURES_PATH).sort();
}

export function insertContact(fields: {
  category?: string;
  firstName: string;
  lastName?: string;
  email?: string;
  phone?: string;
  birthday?: string;
  picture?: string;
  lastViewedAt?: string;
}): number {
  return withDatabase((db) => {
    const result = db
      .prepare(
        `INSERT INTO contacts (category, first_name, last_name, email, phone, birthday, picture, last_viewed_at)
         VALUES ($category, $first, $last, $email, $phone, $birthday, $picture, $viewed)`,
      )
      .run({
        $category: fields.category ?? 'friend',
        $first: fields.firstName,
        $last: fields.lastName ?? null,
        $email: fields.email ?? null,
        $phone: fields.phone ?? null,
        $birthday: fields.birthday ?? null,
        $picture: fields.picture ?? null,
        $viewed: fields.lastViewedAt ?? null,
      });
    return Number(result.lastInsertRowid);
  });
}

export function countRows(table: string): number {
  return withDatabase((db) => (db.prepare(`SELECT COUNT(*) AS n FROM "${table}"`).get() as { n: number }).n);
}

/** The id of the contact whose name reads as `name`, which is how the list shows it. */
export function findContactId(name: string): number | undefined {
  return withDatabase((db) => {
    const row = db
      .prepare(`SELECT id FROM contacts WHERE TRIM(first_name || ' ' || COALESCE(last_name, '')) = $name`)
      .get({ $name: name }) as { id: number } | undefined;
    return row?.id;
  });
}

/** One column of one contact, found by the name the list shows. */
export function contactValue(
  name: string,
  column: 'category' | 'email' | 'birthday' | 'picture' | 'last_viewed_at',
): unknown {
  const id = findContactId(name);
  if (id === undefined) return undefined;
  return withDatabase(
    (db) => (db.prepare(`SELECT ${column} FROM contacts WHERE id = $id`).get({ $id: id }) as Record<string, unknown>)[column],
  );
}

/** Sets one column of an existing contact, found by the name the list shows. */
export function setContactValue(name: string, column: 'email' | 'phone' | 'category' | 'last_viewed_at', value: string): void {
  const id = findContactId(name);
  if (id === undefined) throw new Error(`No contact named ${name}`);
  withDatabase((db) => db.prepare(`UPDATE contacts SET ${column} = $value WHERE id = $id`).run({ $value: value, $id: id }));
}

/** Gives a contact a home address. */
export function insertHomeAddress(name: string, city: string, country: string): void {
  const id = findContactId(name);
  if (id === undefined) throw new Error(`No contact named ${name}`);
  withDatabase((db) =>
    db
      .prepare('INSERT INTO addresses (contact_id, city, country, is_home) VALUES ($id, $city, $country, 1)')
      .run({ $id: id, $city: city, $country: country }),
  );
}

/** Gives a contact a note. */
export function insertNote(name: string, body: string, favourite: boolean): void {
  const id = findContactId(name);
  if (id === undefined) throw new Error(`No contact named ${name}`);
  withDatabase((db) =>
    db
      .prepare('INSERT INTO notes (contact_id, body, is_favourite) VALUES ($id, $body, $favourite)')
      .run({ $id: id, $body: body, $favourite: favourite ? 1 : 0 }),
  );
}

/** Gives a contact a reminder that does not repeat. */
export function insertReminder(name: string, description: string, day: string): void {
  const id = findContactId(name);
  if (id === undefined) throw new Error(`No contact named ${name}`);
  withDatabase((db) =>
    db
      .prepare('INSERT INTO reminders (contact_id, description, remind_on) VALUES ($id, $description, $day)')
      .run({ $id: id, $description: description, $day: day }),
  );
}

/** Gives a contact a mission with a due date. */
export function insertMission(name: string, description: string, due: string): void {
  const id = findContactId(name);
  if (id === undefined) throw new Error(`No contact named ${name}`);
  withDatabase((db) =>
    db
      .prepare('INSERT INTO missions (contact_id, description, due_date) VALUES ($id, $description, $due)')
      .run({ $id: id, $description: description, $due: due }),
  );
}
