import type { Db } from '../db';
import { addActivity, deleteActivity } from './activities';
import { addCall, deleteCall } from './calls';
import { CONTACT_NAME } from './contacts';

/** Calls, activities, emails and messages, read as one log from the view. */

export const INTERACTION_KINDS = ['call', 'video', 'activity', 'email', 'message'] as const;

export type InteractionKind = (typeof INTERACTION_KINDS)[number];

export const KIND_LABELS: Record<InteractionKind, string> = {
  call: 'Call',
  video: 'Video call',
  activity: 'Activity',
  email: 'Email',
  message: 'Message',
};

export interface Interaction {
  kind: InteractionKind;
  source_id: number;
  contact_id: number;
  contact_name: string;
  day: string;
  description: string;
}

/** What the log can be narrowed to, and the kinds each choice holds. */
const FILTER_KINDS = {
  all: INTERACTION_KINDS,
  calls: ['call', 'video'],
  activities: ['activity'],
  emails: ['email'],
  messages: ['message'],
} as const;

export type InteractionFilter = keyof typeof FILTER_KINDS;

/** Newest day first, and inside a day the kinds in a fixed order. */
export async function listInteractions(db: Db, filter: InteractionFilter = 'all'): Promise<Interaction[]> {
  const kinds: readonly InteractionKind[] = FILTER_KINDS[filter];
  const rows = await db.select<Interaction>(
    `SELECT i.kind, i.source_id, i.contact_id, i.day, i.description,
            ${CONTACT_NAME} AS contact_name
     FROM interactions i JOIN contacts c ON c.id = i.contact_id
     ORDER BY i.day DESC, i.kind, i.source_id DESC`,
  );
  return rows.filter((row) => kinds.includes(row.kind));
}

export interface InteractionInput {
  contactId: number;
  kind: InteractionKind;
  date: string;
  description: string;
  /** Only an activity has one. */
  category?: string;
}

export async function addInteraction(db: Db, input: InteractionInput): Promise<void> {
  const { contactId, kind, date, description, category = '' } = input;
  if (kind === 'call' || kind === 'video') {
    await addCall(db, contactId, date, description, kind === 'video');
  } else if (kind === 'activity') {
    await addActivity(db, contactId, category, date, description);
  } else {
    await db.execute('INSERT INTO correspondence (contact_id, kind, sent_on, description) VALUES ($1, $2, $3, $4)', [
      contactId,
      kind,
      date,
      description.trim(),
    ]);
  }
}

/** An id is unique only within its table, so the kind says which table it is in. */
export async function deleteInteraction(db: Db, kind: InteractionKind, id: number): Promise<void> {
  if (kind === 'call' || kind === 'video') await deleteCall(db, id);
  else if (kind === 'activity') await deleteActivity(db, id);
  else await db.execute('DELETE FROM correspondence WHERE id = $1', [id]);
}
