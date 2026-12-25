import { inYear, monthDays } from '../dates';
import type { Db } from '../db';

/** Every dated item, for the Calendar and later the bell. It never reads the clock. */

export interface AgendaItem {
  kind: 'birthday' | 'reminder' | 'mission';
  /** The date the item falls on, which for a yearly item is its date in that year. */
  day: string;
  contactId: number;
  contactName: string;
  text: string;
  /** The reminder's or mission's id, and the contact's for a birthday. */
  sourceId: number;
  /** Whether this date has been marked as done. */
  done: boolean;
}

export interface AgendaDay {
  day: string;
  items: AgendaItem[];
}

/** One row of the query below: a birthday, reminder or mission with its first date. */
interface Dated {
  kind: AgendaItem['kind'];
  source_id: number;
  contact_id: number;
  contact_name: string;
  text: string;
  day: string;
  yearly: number;
  /** A date marked as done for a birthday or reminder, and a timestamp for a mission. */
  done: string | null;
}

const NAME = "TRIM(c.first_name || ' ' || COALESCE(c.last_name, '')) AS contact_name";

const DATED = `
  SELECT 'birthday' AS kind, c.id AS source_id, c.id AS contact_id, ${NAME}, 'Birthday' AS text,
         c.birthday AS day, 1 AS yearly, c.birthday_done_on AS done
    FROM contacts c WHERE c.birthday IS NOT NULL
  UNION ALL
  SELECT 'reminder', r.id, c.id, ${NAME}, r.description, r.remind_on, r.repeats_yearly, r.done_on
    FROM reminders r JOIN contacts c ON c.id = r.contact_id
  UNION ALL
  SELECT 'mission', m.id, c.id, ${NAME}, m.description, m.due_date, 0, m.done_at
    FROM missions m JOIN contacts c ON c.id = m.contact_id WHERE m.due_date IS NOT NULL
  ORDER BY kind, source_id`;

/** The days of a month's grid, each with the items that fall on it. */
export async function listMonth(db: Db, month: string): Promise<AgendaDay[]> {
  const days: AgendaDay[] = monthDays(month).map((day) => ({ day, items: [] }));
  const byDay = new Map(days.map((day) => [day.day, day.items]));
  const years = [...new Set(days.map((day) => Number(day.day.slice(0, 4))))];

  for (const row of await db.select<Dated>(DATED)) {
    const dates = row.yearly ? years.map((year) => inYear(row.day, year)) : [row.day];
    for (const day of dates) {
      if (day < row.day) continue; // before the birth or the first date
      byDay.get(day)?.push({
        kind: row.kind,
        day,
        contactId: row.contact_id,
        contactName: row.contact_name,
        text: row.text,
        sourceId: row.source_id,
        done: row.kind === 'mission' ? row.done !== null : row.done === day,
      });
    }
  }
  return days;
}
