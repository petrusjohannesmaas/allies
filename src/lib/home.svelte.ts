import { CATEGORIES, labelFor } from './categories';

// Home remembers which contact its panel shows until the app closes, also
// while another screen is open.
export const home = $state({
  selectedId: null as number | null,
  chip: 'all' as Filter,
  sort: 'viewed' as Sort,
  layout: 'list' as Layout,
});

export const ROW_HEIGHT = 56;
export const CARD_WIDTH = 180;
export const CARD_HEIGHT = 160;

export type Filter = 'all' | 'recent' | 'favourites' | 'groups';

export type Sort = 'viewed' | 'name' | 'added';

export type Layout = 'list' | 'grid';

const RECENT_MS = 30 * 24 * 60 * 60 * 1000;

/** A heading, or the contacts that stand side by side: one in the list, several in the grid. */
export type Line<T> = { heading: string } | { contacts: T[] };

export interface HomeView<T> {
  lines: Line<T>[];
  /** How many contacts stand side by side. Infinity is a grid not measured yet. */
  columns: number;
  /** How many contacts the filter keeps, on every page. */
  count: number;
  selected: T | null;
  rows: T[];
  page: number;
  pages: number;
  perPage: number;
}

interface HomeOptions {
  /** The height in pixels of the space the rows fill. Infinity keeps one page. */
  listHeight?: number;
  /** The width in pixels of that space, which only the grid uses. */
  listWidth?: number;
  layout?: Layout;
  /** The page asked for, or null for the page that holds the selected contact. */
  page?: number | null;
  filter?: Filter;
  sort?: Sort;
  now?: Date;
}

/** The contact the panel shows: the remembered one, else a random one, else none. */
export function pickContact<T extends { id: number }>(
  contacts: T[],
  selectedId: number | null,
  random: () => number = Math.random,
): T | null {
  const remembered = contacts.find((contact) => contact.id === selectedId);
  if (remembered) return remembered;
  return contacts.length === 0 ? null : contacts[Math.floor(random() * contacts.length)];
}

// The contacts arrive in name order, and the sort is stable, so equal times
// stay by name. ISO times compare as text, and a never-viewed contact has the
// empty one, which puts it last.
function sorted<T extends { id: number; last_viewed_at?: string | null; created_at?: string }>(contacts: T[], sort: Sort): T[] {
  if (sort === 'name') return contacts;
  if (sort === 'added') {
    return [...contacts].sort((a, b) => (b.created_at ?? '').localeCompare(a.created_at ?? '') || b.id - a.id);
  }
  return [...contacts].sort((a, b) => (b.last_viewed_at ?? '').localeCompare(a.last_viewed_at ?? ''));
}

// A page takes lines until the next one would not fit, and always takes at
// least one. A heading never ends a page, and a group that runs on gets its
// heading again.
function paginate<T>(
  groups: { heading: string | null; members: T[] }[],
  listHeight: number,
  columns: number,
  lineHeight: number,
): Line<T>[][] {
  const pages: Line<T>[][] = [[]];
  let used = 0;
  for (const { heading, members } of groups) {
    for (let start = 0; start < members.length; start += columns) {
      let lines = pages[pages.length - 1];
      const headed = heading !== null && (start === 0 || lines.length === 0);
      if (lines.length > 0 && used + lineHeight + (headed ? ROW_HEIGHT : 0) > listHeight) {
        pages.push((lines = []));
        used = 0;
      }
      if (heading !== null && (start === 0 || lines.length === 0)) {
        lines.push({ heading });
        used += ROW_HEIGHT;
      }
      lines.push({ contacts: members.slice(start, start + columns) });
      used += lineHeight;
    }
  }
  return pages;
}

export function homeView<T extends { id: number; last_viewed_at?: string | null; created_at?: string; category?: string; is_favourite?: number }>(
  contacts: T[],
  selectedId: number | null,
  { listHeight = Infinity, listWidth = Infinity, layout = 'list', page = null, filter = 'all', sort = 'viewed', now = new Date() }: HomeOptions = {},
): HomeView<T> {
  const selected = contacts.find((contact) => contact.id === selectedId) ?? null;

  const keeps: Record<Filter, (contact: T) => boolean> = {
    all: () => true,
    recent: (contact) => Boolean(contact.last_viewed_at) && now.getTime() - Date.parse(contact.last_viewed_at!) <= RECENT_MS,
    favourites: (contact) => contact.is_favourite === 1,
    groups: () => true,
  };
  const shown = sorted(contacts.filter(keeps[filter]), sort);

  const groups =
    filter === 'groups'
      ? CATEGORIES.map((category) => ({ heading: labelFor(category), members: shown.filter((contact) => contact.category === category) }))
      : [{ heading: null, members: shown }];

  const columns = layout === 'grid' ? Math.max(1, Math.floor(listWidth / CARD_WIDTH)) : 1;
  const lineHeight = layout === 'grid' ? CARD_HEIGHT : ROW_HEIGHT;
  const paged = paginate(groups, listHeight, columns, lineHeight);
  const pages = paged.length;
  const holding = paged.findIndex((lines) => lines.some((line) => 'contacts' in line && line.contacts.some((contact) => contact === selected))) + 1;
  const current = Math.min(pages, Math.max(1, page ?? holding));
  const lines = paged[current - 1];
  const rows = lines.flatMap((line) => ('contacts' in line ? line.contacts : []));
  const perPage = Math.max(1, Math.floor(listHeight / lineHeight));
  return { selected, lines, rows, columns, count: shown.length, page: current, pages, perPage };
}
