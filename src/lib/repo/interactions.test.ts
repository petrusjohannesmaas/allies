import { beforeEach, describe, expect, it } from 'vitest';
import { migratedDb } from '../../test/sqlite-db';
import type { Db } from '../db';
import { addActivity } from './activities';
import { addCall, listCalls } from './calls';
import { addContact, blankInput } from './contacts';
import { addInteraction, deleteInteraction, listInteractions } from './interactions';

let db: Db;
let ada: number;
let grace: number;

beforeEach(async () => {
  db = migratedDb();
  ada = await addContact(db, { ...blankInput(), firstName: 'Ada', lastName: 'Lovelace' });
  grace = await addContact(db, { ...blankInput(), firstName: 'Grace', lastName: 'Hopper' });
});

/** One of each kind, each on its own day. */
async function oneOfEach() {
  await db.execute("INSERT INTO calls (contact_id, called_on, description) VALUES ($1, '2026-12-01', 'Caught up')", [ada]);
  await db.execute(
    "INSERT INTO correspondence (contact_id, kind, sent_on, description) VALUES ($1, 'message', '2026-12-05', 'See you')",
    [ada],
  );
  await db.execute("INSERT INTO calls (contact_id, called_on, description, is_video) VALUES ($1, '2026-12-04', 'Demo', 1)", [grace]);
  await db.execute(
    "INSERT INTO activities (contact_id, category, happened_on, description) VALUES ($1, 'did sport together', '2026-12-03', 'Ran 10 km')",
    [grace],
  );
  await db.execute(
    "INSERT INTO correspondence (contact_id, kind, sent_on, description) VALUES ($1, 'email', '2026-12-02', 'Invoice')",
    [grace],
  );
}

describe('the interactions log', () => {
  it("lists every kind newest first with the contact's name", async () => {
    await oneOfEach();

    const rows = await listInteractions(db);

    expect(rows.map((row) => row.kind)).toEqual(['message', 'video', 'activity', 'email', 'call']);
    expect(rows[0]).toEqual(expect.objectContaining({ contact_name: 'Ada Lovelace' }));
  });

  it('Calls holds calls and video calls, Emails only emails', async () => {
    await oneOfEach();

    expect((await listInteractions(db, 'calls')).map((row) => row.kind)).toEqual(['video', 'call']);
    expect((await listInteractions(db, 'emails')).map((row) => row.kind)).toEqual(['email']);
  });

  it("a video call added here is in the contact's calls", async () => {
    await addInteraction(db, { contactId: ada, kind: 'video', date: '2026-12-05', description: 'Planning' });

    expect(await listCalls(db, ada)).toEqual([expect.objectContaining({ description: 'Planning', is_video: 1 })]);
  });

  it('deleting a call keeps the activity with the same id', async () => {
    const call = await addCall(db, ada, '2026-12-05', 'Caught up');
    const activity = await addActivity(db, ada, 'did sport together', '2026-12-04', 'Ran 10 km');
    expect([call, activity]).toEqual([1, 1]);

    await deleteInteraction(db, 'call', call);

    expect((await listInteractions(db)).map((row) => row.kind)).toEqual(['activity']);
  });
});
