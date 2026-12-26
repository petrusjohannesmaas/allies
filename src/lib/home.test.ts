import { describe, expect, it } from 'vitest';
import { CARD_HEIGHT, CARD_WIDTH, homeView, pickContact, ROW_HEIGHT, type Line } from './home.svelte';

const contacts = (...ids: number[]) => ids.map((id) => ({ id }));

/** The contacts on a page, in the order the lines hold them. */
const onPage = <T>(view: { lines: Line<T>[] }) => view.lines.flatMap((line) => ('contacts' in line ? line.contacts : []));

describe('pickContact', () => {
  it('picks a random contact when none is remembered', () => {
    expect(pickContact(contacts(1, 2, 3, 4), null, () => 0.5)?.id).toBe(3);
  });

  it('keeps the remembered contact', () => {
    expect(pickContact(contacts(1, 2, 3, 4), 2, () => 0.99)?.id).toBe(2);
  });

  it('picks again when the remembered contact is gone', () => {
    expect(pickContact(contacts(1, 3, 4), 2, () => 0)?.id).toBe(1);
  });

  it('has nothing selected with no contacts', () => {
    expect(pickContact([], null, () => 0.5)).toBeNull();
  });
});

describe('homeView', () => {
  const many = (n: number) => contacts(...Array.from({ length: n }, (_, index) => index + 1));
  const ids = (rows: { id: number }[]) => rows.map((row) => row.id);
  const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, index) => from + index);

  it('fits rows to the list height', () => {
    const view = homeView(many(25), 1, { listHeight: 560, page: null });
    expect(view.pages).toBe(3);
    expect(ids(onPage(view))).toEqual(range(1, 10));
  });

  it("opens on the selected contact's page", () => {
    const view = homeView(many(25), 23, { listHeight: 560, page: null });
    expect(view.page).toBe(3);
    expect(ids(onPage(view))).toEqual(range(21, 25));
  });

  it('shows the page asked for', () => {
    const view = homeView(many(25), 23, { listHeight: 560, page: 2 });
    expect(ids(onPage(view))).toEqual(range(11, 20));
  });

  it('keeps the page in range', () => {
    expect(homeView(many(25), 1, { listHeight: 560, page: 7 }).page).toBe(3);
    expect(ids(onPage(homeView(many(25), 1, { listHeight: 30, page: null })))).toEqual([1]);
    const empty = homeView([], null, { listHeight: 560, page: null });
    expect([empty.page, empty.pages]).toEqual([1, 1]);
  });
});

describe('homeView chips and sort', () => {
  const now = new Date(2026, 11, 25, 12, 0);
  const daysAgo = (days: number) => new Date(now.getTime() - days * 24 * 60 * 60 * 1000).toISOString();

  it('Recent holds the contacts viewed in the last 30 days', () => {
    const list = [
      { id: 1, last_viewed_at: daysAgo(30) },
      { id: 2, last_viewed_at: daysAgo(31) },
      { id: 3, last_viewed_at: null },
    ];
    const view = homeView(list, null, { filter: 'recent', now });
    expect(onPage(view).map((row) => row.id)).toEqual([1]);
  });

  it('Groups shows a heading per category that has contacts', () => {
    const list = [
      { id: 1, category: 'colleague' },
      { id: 2, category: 'family' },
      { id: 3, category: 'family' },
    ];
    const view = homeView(list, null, { filter: 'groups', now });
    expect(view.lines.map((line) => ('heading' in line ? line.heading : line.contacts.map((contact) => contact.id)))).toEqual([
      'Family',
      [2],
      [3],
      'Colleague',
      [1],
    ]);
  });

  it('each sort gives its order', () => {
    // In name order, as listContacts returns them.
    const list = [
      { id: 2, name: 'Grace', created_at: '2026-01-02T00:00:00.000Z', last_viewed_at: daysAgo(2) },
      { id: 1, name: 'Ada', created_at: '2026-01-01T00:00:00.000Z', last_viewed_at: daysAgo(1) },
      { id: 3, name: 'Alan', created_at: '2026-01-03T00:00:00.000Z', last_viewed_at: null },
    ];
    const order = (sort: 'viewed' | 'name' | 'added') => onPage(homeView(list, null, { sort, now })).map((row) => row.name);
    expect(order('viewed')).toEqual(['Ada', 'Grace', 'Alan']);
    expect(order('name')).toEqual(['Grace', 'Ada', 'Alan']);
    expect(order('added')).toEqual(['Alan', 'Grace', 'Ada']);
  });

  it('headings count towards the page and repeat on the next one', () => {
    const list = [1, 2, 3, 4].map((id) => ({ id, category: 'family' }));
    const page = (wanted: number) =>
      homeView(list, null, { filter: 'groups', listHeight: 3 * ROW_HEIGHT, page: wanted, now }).lines.map((line) =>
        'heading' in line ? line.heading : line.contacts.map((contact) => contact.id),
      );
    expect(page(1)).toEqual(['Family', [1], [2]]);
    expect(page(2)).toEqual(['Family', [3], [4]]);
  });

  it('a grid page holds only the cards that fit', () => {
    const list = [1, 2, 3, 4, 5, 6, 7].map((id) => ({ id }));
    const size = { listWidth: 3 * CARD_WIDTH, listHeight: 2 * CARD_HEIGHT };
    const view = homeView(list, null, { layout: 'grid', ...size, now });
    expect(onPage(view).map((row) => row.id)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(view.pages).toBe(2);
  });

  it('Favourites holds the marked contacts', () => {
    const list = [
      { id: 1, is_favourite: 0 },
      { id: 2, is_favourite: 1 },
    ];
    expect(onPage(homeView(list, null, { filter: 'favourites', now })).map((row) => row.id)).toEqual([2]);
  });
});
