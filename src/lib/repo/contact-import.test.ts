import { beforeEach, describe, expect, it } from 'vitest';
import { migratedDb } from '../../test/sqlite-db';
import type { Db } from '../db';
import { contactsForExport, importContacts } from './contact-import';

let db: Db;

beforeEach(() => {
  db = migratedDb();
});

function card(...lines: string[]): string {
  return ['BEGIN:VCARD', 'VERSION:3.0', ...lines, 'END:VCARD', ''].join('\r\n');
}

describe('importContacts', () => {
  it('adds new contacts with their addresses, tags and note', async () => {
    const file =
      card(
        'N:Lovelace;Ada;;;',
        'TEL:082 123 4567',
        'TEL:083 000 0001',
        'ADR;TYPE=HOME:;;1 Long St;Cape Town;;8001;South Africa',
        'CATEGORIES:chess,books',
      ) +
      card('N:Hopper;Grace;;;', 'EMAIL:grace@example.com') +
      card('TITLE:Nobody in particular');

    expect(await importContacts(db, file)).toEqual({ added: 2, skipped: 1 });

    const [ada] = await db.select<{ id: number; category: string; phone: string }>(
      "SELECT id, category, phone FROM contacts WHERE first_name = 'Ada' AND last_name = 'Lovelace'",
    );
    expect(ada).toMatchObject({ category: 'acquaintance', phone: '082 123 4567' });
    expect(await db.select('SELECT street, city, postal_code, country, is_home FROM addresses WHERE contact_id = $1', [ada.id])).toEqual([
      { street: '1 Long St', city: 'Cape Town', postal_code: '8001', country: 'South Africa', is_home: 1 },
    ]);
    expect(await db.select('SELECT tag FROM contact_tags WHERE contact_id = $1 ORDER BY tag', [ada.id])).toEqual([
      { tag: 'books' },
      { tag: 'chess' },
    ]);
    expect(await db.select('SELECT body FROM notes WHERE contact_id = $1', [ada.id])).toEqual([{ body: 'Phone: 083 000 0001' }]);
  });

  it('skips contacts that are already in Allies', async () => {
    await db.execute("INSERT INTO contacts (category, first_name, last_name, phone) VALUES ('friend', 'Ada', 'Lovelace', '082 123 4567')");
    await db.execute("INSERT INTO contacts (category, first_name, last_name) VALUES ('friend', 'Alan', 'Turing')");
    await db.execute("INSERT INTO contacts (category, first_name, last_name, email) VALUES ('friend', 'Grace', 'Hopper', 'grace@example.com')");
    const before = await db.select('SELECT * FROM contacts ORDER BY id');
    const file =
      card('N:lovelace;ada;;;', 'TEL:+27 82 123 4567') +
      card('N:Turing;Alan;;;') +
      card('N:Hopper;Grace;;;', 'EMAIL:hopper@example.com');

    expect(await importContacts(db, file)).toEqual({ added: 1, skipped: 2 });

    const after = await db.select<{ email: string | null }>('SELECT * FROM contacts ORDER BY id');
    expect(after.slice(0, 3)).toEqual(before);
    expect(after.slice(3).map((contact) => contact.email)).toEqual(['hopper@example.com']);
  });

  it('a failed import adds nobody', async () => {
    await db.execute(
      "CREATE TRIGGER refuse_grace BEFORE INSERT ON contacts WHEN NEW.first_name = 'Grace' BEGIN SELECT RAISE(ABORT, 'refused'); END",
    );

    await expect(importContacts(db, card('N:Lovelace;Ada;;;') + card('N:Hopper;Grace;;;'))).rejects.toThrow('refused');

    expect(await db.select('SELECT id FROM contacts')).toEqual([]);
  });
});

describe('contactsForExport', () => {
  it('gives every contact with its own addresses and tags', async () => {
    const file =
      card('N:Lovelace;Ada;;;', 'BDAY:1990-04-15', 'ADR;TYPE=HOME:;;1 Long St;Cape Town;;8001;South Africa', 'CATEGORIES:chess') +
      card('N:Hopper;Grace;;;', 'X-ALLIES-CATEGORY:mentor');
    await importContacts(db, file);

    expect(await contactsForExport(db)).toMatchObject([
      { lastName: 'Hopper', category: 'mentor', birthday: '', tags: [], addresses: [] },
      {
        lastName: 'Lovelace',
        category: 'acquaintance',
        birthday: '1990-04-15',
        tags: ['chess'],
        addresses: [{ street: '1 Long St', city: 'Cape Town', postalCode: '8001', country: 'South Africa', isHome: true }],
      },
    ]);
  });
});
