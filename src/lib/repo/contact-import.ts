import type { Db } from '../db';
import { readVcards, type VcardContact } from '../vcard';
import { whatsappLink } from '../whatsapp';
import { fullName, listContacts, parseTags } from './contacts';
import { listAddresses, listTags } from './details';

export interface ImportResult {
  added: number;
  skipped: number;
}

/** What says whether two contacts are the same person. */
interface Identity {
  name: string;
  email: string;
  phone: string;
}

function identity(first: string, last: string | null, email: string | null, phone: string | null): Identity {
  const number = phone?.trim() ?? '';
  return {
    name: fullName({ first_name: first.trim(), last_name: last?.trim() ?? null }).toLowerCase(),
    email: email?.trim().toLowerCase() ?? '',
    // 082 and +27 82 are one number. One with no country is compared by its digits.
    phone: whatsappLink(number) ?? number.replace(/\D/g, ''),
  };
}

// The name, and the email or the phone. The name alone does when neither side
// has either of those.
function samePerson(a: Identity, b: Identity): boolean {
  if (a.name !== b.name) return false;
  if (!a.email && !a.phone && !b.email && !b.phone) return true;
  return (a.email !== '' && a.email === b.email) || (a.phone !== '' && a.phone === b.phone);
}

/**
 * Adds the new contacts of a vCard file. A card is skipped when it has nothing
 * to name it by, or when Allies or an earlier card already has the person.
 */
export async function importContacts(db: Db, text: string): Promise<ImportResult> {
  const cards = readVcards(text);
  const known = (await listContacts(db)).map((c) => identity(c.first_name, c.last_name, c.email, c.phone));
  const fresh = cards.filter((card) => {
    if (card.firstName === '') return false;
    const person = identity(card.firstName, card.lastName, card.email, card.phone);
    if (known.some((other) => samePerson(person, other))) return false;
    known.push(person);
    return true;
  });

  // One statement, so it adds every contact or none.
  const rows = fresh.map((card) => ({ ...card, tags: parseTags(card.tags) }));
  await db.execute('INSERT INTO contact_import (contact) SELECT value FROM json_each($1)', [JSON.stringify(rows)]);

  return { added: fresh.length, skipped: cards.length - fresh.length };
}

/** Every contact with its addresses and tags, as a vCard file holds it. */
export async function contactsForExport(db: Db): Promise<VcardContact[]> {
  const contacts = await listContacts(db);
  return Promise.all(
    contacts.map(async (contact) => ({
      firstName: contact.first_name,
      lastName: contact.last_name ?? '',
      email: contact.email ?? '',
      phone: contact.phone ?? '',
      birthday: contact.birthday ?? '',
      category: contact.category,
      tags: await listTags(db, contact.id),
      addresses: (await listAddresses(db, contact.id)).map((address) => ({
        street: address.street ?? '',
        city: address.city ?? '',
        postalCode: address.postal_code ?? '',
        country: address.country ?? '',
        isHome: address.is_home === 1,
      })),
      note: '',
    })),
  );
}
