import { beforeEach, describe, expect, it } from 'vitest';
import { migratedDb } from '../../test/sqlite-db';
import type { Db } from '../db';
import { listFollowUps, listMonth, markDone } from './agenda';
import { addContact, blankInput } from './contacts';
import { addMission, setMissionDone } from './missions';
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

describe('listing the follow-ups', () => {
  it('lists due items oldest first, without future or done ones', async () => {
    const ada = await addContact(db, { ...blankInput(), firstName: 'Ada' });
    await addReminder(db, ada, '2026-12-24', 'Call', false);
    await addReminder(db, ada, '2026-12-26', 'Visit', false);
    await addMission(db, ada, 'Send the quote', '2026-12-25');
    await setMissionDone(db, await addMission(db, ada, 'Send the photos', '2026-12-20'), true);

    const listed = (await listFollowUps(db, '2026-12-25')).map((item) => [item.day, item.kind, item.text]);

    expect(listed).toEqual([
      ['2026-12-24', 'reminder', 'Call'],
      ['2026-12-25', 'mission', 'Send the quote'],
    ]);
  });

  it('a yearly reminder comes back after it is marked as done', async () => {
    const ada = await addContact(db, { ...blankInput(), firstName: 'Ada' });
    await addReminder(db, ada, '2025-12-24', 'Send a card', true);

    await markDone(db, (await listFollowUps(db, '2026-12-25'))[0]);

    expect(await listFollowUps(db, '2026-12-25')).toEqual([]);
    expect((await listFollowUps(db, '2027-12-24')).map((item) => item.day)).toEqual(['2027-12-24']);
  });

  it('a birthday stays for seven days', async () => {
    await addContact(db, { ...blankInput(), firstName: 'Ada', birthday: '1990-12-18' });

    expect((await listFollowUps(db, '2026-12-25')).map((item) => item.day)).toEqual(['2026-12-18']);
    expect(await listFollowUps(db, '2026-12-26')).toEqual([]);
  });

  it('a birthday late in December is still listed in January', async () => {
    await addContact(db, { ...blankInput(), firstName: 'Ada', birthday: '1990-12-30' });

    expect((await listFollowUps(db, '2027-01-03')).map((item) => item.day)).toEqual(['2026-12-30']);
  });

  it('a yearly reminder is not listed before its first date', async () => {
    const ada = await addContact(db, { ...blankInput(), firstName: 'Ada' });
    await addReminder(db, ada, '2027-03-01', 'Send a card', true);

    expect(await listFollowUps(db, '2026-12-25')).toEqual([]);
  });
});
