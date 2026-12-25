import type { Db } from '../db';
import type { Category } from '../categories';
import { deletePicture, pictureStore, savePicture } from './pictures';

/** A contact as the contacts table holds it. */
export interface Contact {
  id: number;
  category: Category;
  first_name: string;
  last_name: string | null;
  email: string | null;
  phone: string | null;
  birthday: string | null;
  picture: string | null;
  last_viewed_at: string | null;
  /** 1 for a favourite, else 0. */
  is_favourite: number;
  created_at: string;
}

/** What the form collects. An empty field is stored as null, not as ''. */
export interface ContactInput {
  category: Category;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  birthday: string;
  tags: string[];
}

/** What the contact form hands back: the fields, and a picture only when the user picked a new one. */
export interface ContactFormResult {
  input: ContactInput;
  picture: { type: string; bytes: Uint8Array } | null;
}

export function blankInput(): ContactInput {
  return { category: 'friend', firstName: '', lastName: '', email: '', phone: '', birthday: '', tags: [] };
}

export function toInput(contact: Contact, tags: string[] = []): ContactInput {
  return {
    category: contact.category,
    firstName: contact.first_name,
    lastName: contact.last_name ?? '',
    email: contact.email ?? '',
    phone: contact.phone ?? '',
    birthday: contact.birthday ?? '',
    tags,
  };
}

/** What the list and the contact page need: the name as one string. */
export function fullName(contact: Pick<Contact, 'first_name' | 'last_name'>): string {
  return [contact.first_name, contact.last_name].filter(Boolean).join(' ');
}

const COLUMNS = 'id, category, first_name, last_name, email, phone, birthday, picture, last_viewed_at, is_favourite, created_at';

// A contact known by one name sorts under that name, so the list reads the way
// the user wrote it down.
const ORDER_TERMS = `COALESCE(NULLIF(last_name, ''), first_name) COLLATE NOCASE, first_name COLLATE NOCASE, id`;

/** Every contact, by last name and then first name. */
export async function listContacts(db: Db): Promise<Contact[]> {
  return db.select<Contact>(`SELECT ${COLUMNS} FROM contacts ORDER BY ${ORDER_TERMS}`);
}

/** Every contact, the most recently viewed first, then the never-viewed ones by name. */
export async function listContactsByLastViewed(db: Db): Promise<Contact[]> {
  return db.select<Contact>(
    `SELECT ${COLUMNS} FROM contacts ORDER BY last_viewed_at IS NULL, last_viewed_at DESC, ${ORDER_TERMS}`,
  );
}

/** A contact with what Home's panel shows beside it. */
export interface ContactCard {
  contact: Contact;
  location: string | null;
  note: string | null;
}

export async function getContactCard(db: Db, id: number): Promise<ContactCard | null> {
  const rows = await db.select<Contact & { city: string | null; country: string | null; note: string | null }>(
    `SELECT ${COLUMNS.split(', ').map((column) => `c.${column}`).join(', ')},
            a.city AS city, a.country AS country,
            (SELECT body FROM notes WHERE contact_id = c.id ORDER BY is_favourite DESC, created_at DESC, id DESC LIMIT 1) AS note
       FROM contacts c
       LEFT JOIN addresses a ON a.contact_id = c.id AND a.is_home = 1
      WHERE c.id = $1`,
    [id],
  );
  if (rows.length === 0) return null;

  const { city, country, note, ...contact } = rows[0];
  const location = [city, country].filter((part) => part && part.trim() !== '').join(', ');
  return { contact, location: location === '' ? null : location, note };
}

export async function getContact(db: Db, id: number): Promise<Contact | null> {
  const rows = await db.select<Contact>(`SELECT ${COLUMNS} FROM contacts WHERE id = $1`, [id]);
  return rows[0] ?? null;
}

export async function addContact(db: Db, input: ContactInput): Promise<number> {
  const result = await db.execute(
    'INSERT INTO contacts (category, first_name, last_name, email, phone, birthday) VALUES ($1, $2, $3, $4, $5, $6)',
    [input.category, trimmed(input.firstName), empty(input.lastName), empty(input.email), empty(input.phone), empty(input.birthday)],
  );
  const id = result.lastInsertId;
  if (input.tags.length > 0) await updateContact(db, id, input);
  return id;
}

/** Trims each tag, drops the blank ones and keeps the first of any repeat. */
export function parseTags(tags: readonly string[]): string[] {
  return [...new Set(tags.map((tag) => tag.trim()).filter((tag) => tag !== ''))];
}

/** Saves the header fields and replaces the contact's tags, in one statement. */
export async function updateContact(db: Db, id: number, input: ContactInput): Promise<void> {
  await db.execute(
    `UPDATE contact_header
        SET category = $1, first_name = $2, last_name = $3, email = $4, phone = $5, birthday = $6, tags = $7
      WHERE id = $8`,
    [
      input.category,
      trimmed(input.firstName),
      empty(input.lastName),
      empty(input.email),
      empty(input.phone),
      empty(input.birthday),
      JSON.stringify(parseTags(input.tags)),
      id,
    ],
  );
}

/** Points the contact row at a picture, or takes the picture away. */
export async function setPicture(db: Db, id: number, picture: string | null): Promise<void> {
  await db.execute('UPDATE contacts SET picture = $1 WHERE id = $2', [picture, id]);
}

/** Marks the contact as a favourite, or takes the mark away. */
export async function setFavourite(db: Db, id: number, favourite: boolean): Promise<void> {
  await db.execute('UPDATE contacts SET is_favourite = $1 WHERE id = $2', [favourite ? 1 : 0, id]);
}

/**
 * Adds a contact and gives it the picture the user picked. The file name needs
 * the new contact's id, so the row is written first, then the file, then the
 * row's picture column. A file that cannot be written leaves the contact there
 * without a picture, which the user can pick again.
 */
export async function addContactWithPicture(
  db: Db,
  input: ContactInput,
  picture: { type: string; bytes: Uint8Array } | null,
): Promise<number> {
  const id = await addContact(db, input);
  if (!picture) return id;

  const name = await savePicture(pictureStore, id, { name: '', type: picture.type, bytes: picture.bytes }, null, new Date());
  await setPicture(db, id, name);
  return id;
}

/** Changes a contact's fields and, when a new picture was picked, its picture. */
export async function updateContactWithPicture(
  db: Db,
  contact: Contact,
  input: ContactInput,
  picture: { type: string; bytes: Uint8Array } | null,
): Promise<void> {
  await updateContact(db, contact.id, input);
  if (!picture) return;

  const name = await savePicture(pictureStore, contact.id, { name: '', type: picture.type, bytes: picture.bytes }, contact.picture, new Date());
  await setPicture(db, contact.id, name);
}

/** Removes the contact, and then its picture file. */
export async function deleteContact(db: Db, contact: Contact): Promise<void> {
  await db.execute('DELETE FROM contacts WHERE id = $1', [contact.id]);
  await deletePicture(pictureStore, contact.picture);
}

/**
 * Contacts whose first name, last name or whole name holds `text`. The search
 * runs on every keystroke against a local database, so there is no delay and
 * no need for one.
 *
 * SQLite's LIKE ignores letter case for ASCII letters, which is enough for
 * names here. The user's text is escaped, so a `%` in it matches a literal
 * percent sign rather than everything.
 */
export async function searchContacts(db: Db, text: string): Promise<Contact[]> {
  const trimmed = text.trim();
  if (trimmed === '') return [];

  const pattern = `%${escapeLike(trimmed)}%`;
  return db.select<Contact>(
    `SELECT ${COLUMNS} FROM contacts
     WHERE first_name LIKE $1 ESCAPE '\\'
        OR last_name LIKE $1 ESCAPE '\\'
        OR (first_name || ' ' || COALESCE(last_name, '')) LIKE $1 ESCAPE '\\'
     ORDER BY ${ORDER_TERMS}
     LIMIT 8`,
    [pattern],
  );
}

/** Keeps LIKE's own wildcards from acting as wildcards. */
function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (character) => `\\${character}`);
}

/** Records that the user opened this contact, which orders Home's recent contacts. */
export async function markViewed(db: Db, id: number): Promise<void> {
  await db.execute("UPDATE contacts SET last_viewed_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = $1", [id]);
}

/** The number of contacts. */
export async function countContacts(db: Db): Promise<number> {
  const rows = await db.select<{ n: number }>('SELECT COUNT(*) AS n FROM contacts');
  return rows[0].n;
}

function trimmed(value: string): string {
  return value.trim();
}

/** An empty field becomes null, so the database holds no blank strings. */
function empty(value: string): string | null {
  const cleaned = value.trim();
  return cleaned === '' ? null : cleaned;
}