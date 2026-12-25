import { beforeEach, describe, expect, it } from 'vitest';
import { migratedDb } from '../../test/sqlite-db';
import type { Db } from '../db';
import { listMonth } from './agenda';
import { addContact, blankInput } from './contacts';
import { addMission } from './missions';
import { addReminder } from './reminders';

let db: Db;

beforeEach(() => {
  db = migratedDb();
});

describe('listing a month', () => {
  it('December 2026 runs from Monday 30 November to Sunday 3 January', async () => {
    const days = await listMonth(db, '2026-12');

    expect(days).toHaveLength(35);
    expect(days[0].day).toBe('2026-11-30');
    expect(days.at(-1)!.day).toBe('2027-01-03');
  });

  it('each item falls on its day', async () => {
    const ada = await addContact(db, { ...blankInput(), firstName: 'Ada', birthday: '2000-02-29' });
    await addReminder(db, ada, '2027-02-10', 'Call', false);
    await addReminder(db, ada, '2026-02-12', 'Send a card', true);
    await addMission(db, ada, 'Send the photos', '2027-02-15');

    const listed = (await listMonth(db, '2027-02')).flatMap((day) => day.items.map((item) => [day.day, item.kind, item.text]));

    expect(listed).toEqual([
      ['2027-02-10', 'reminder', 'Call'],
      ['2027-02-12', 'reminder', 'Send a card'],
      ['2027-02-15', 'mission', 'Send the photos'],
      ['2027-02-28', 'birthday', 'Birthday'],
    ]);
  });

  it('a yearly reminder does not show before its first date', async () => {
    const ada = await addContact(db, { ...blankInput(), firstName: 'Ada' });
    await addReminder(db, ada, '2027-03-01', 'Send a card', true);

    expect((await listMonth(db, '2026-03')).flatMap((day) => day.items)).toEqual([]);
  });
});
