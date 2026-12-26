// vCard text in and out. Nothing here knows about the database. Export writes
// vCard 3.0, and the Allies category travels as X-ALLIES-CATEGORY.
import { isCategory, type Category } from './categories';
import { formatDayAndMonth, isRealDate } from './dates';

export interface VcardAddress {
  street: string;
  city: string;
  postalCode: string;
  country: string;
  isHome: boolean;
}

export interface VcardContact {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  /** YYYY-MM-DD, or ''. */
  birthday: string;
  category: Category;
  tags: string[];
  addresses: VcardAddress[];
  /** The file's own note, then what has no field. Export does not write it. */
  note: string;
}

export function writeVcards(contacts: readonly VcardContact[]): string {
  return contacts
    .flatMap(cardLines)
    .map((line) => `${fold(line)}\r\n`)
    .join('');
}

function cardLines(contact: VcardContact): string[] {
  const { firstName, lastName, email, phone, birthday, category, tags, addresses } = contact;
  const lines = [
    'BEGIN:VCARD',
    'VERSION:3.0',
    `N:${escape(lastName)};${escape(firstName)};;;`,
    `FN:${escape([firstName, lastName].filter(Boolean).join(' '))}`,
  ];
  if (email) lines.push(`EMAIL;TYPE=INTERNET:${escape(email)}`);
  if (phone) lines.push(`TEL;TYPE=CELL:${escape(phone)}`);
  if (birthday) lines.push(`BDAY:${birthday}`);
  for (const address of addresses) {
    const parts = ['', '', address.street, address.city, '', address.postalCode, address.country];
    lines.push(`ADR${address.isHome ? ';TYPE=HOME' : ''}:${parts.map(escape).join(';')}`);
  }
  if (tags.length > 0) lines.push(`CATEGORIES:${tags.map(escape).join(',')}`);
  lines.push(`X-ALLIES-CATEGORY:${category}`, 'END:VCARD');
  return lines;
}

function escape(value: string): string {
  return value.replace(/[\\;,]/g, '\\$&').replace(/\r\n|\r|\n/g, '\\n');
}

// A line holds 75 bytes at most, and a continuation starts with a space, which
// counts. A character is never split between two lines.
function fold(line: string): string {
  const encoder = new TextEncoder();
  const lines = [''];
  let bytes = 0;
  for (const character of line) {
    const size = encoder.encode(character).length;
    if (bytes + size > 75) {
      lines.push(' ');
      bytes = 1;
    }
    lines[lines.length - 1] += character;
    bytes += size;
  }
  return lines.join('\r\n');
}

/** A file's text: UTF-8, or else the charset a vCard 2.1 file names. */
export function decodeVcards(bytes: Uint8Array): string {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    const charset = /CHARSET=([\w-]+)/i.exec(new TextDecoder().decode(bytes))?.[1];
    // With none named, or UTF-8 named and broken, the bad bytes show as such.
    return decoder(charset ?? 'utf-8').decode(bytes);
  }
}

interface Property {
  /** In capitals, without a group such as `item1.`. */
  name: string;
  /** In capitals. vCard 2.1 writes a bare word, such as `HOME`. */
  params: string[];
  /** Still escaped, so a list can be split on its separators. */
  value: string;
}

export function readVcards(text: string): VcardContact[] {
  const cards: Property[][] = [];
  let card: Property[] | null = null;
  for (const line of logicalLines(text)) {
    const property = parseLine(line);
    if (!property) continue;
    if (property.name === 'BEGIN' && property.value.toUpperCase() === 'VCARD') card = [];
    else if (property.name === 'END' && property.value.toUpperCase() === 'VCARD' && card) {
      cards.push(card);
      card = null;
    } else card?.push(property);
  }
  // No card at all, or one that stops half way, so the file cannot be read whole.
  if (cards.length === 0 || card) throw new Error('This is not a contact file (.vcf).');
  return cards.map(readCard);
}

/** Joins folded lines, and the lines a quoted-printable value was broken into. */
function logicalLines(text: string): string[] {
  const lines: string[] = [];
  let open = false;
  for (const line of text.replace(/^\uFEFF/, '').split(/\r\n|\r|\n/)) {
    if (open) lines[lines.length - 1] += line;
    else if (/^[ \t]/.test(line) && lines.length > 0) lines[lines.length - 1] += line.slice(1);
    else lines.push(line);

    const last = lines[lines.length - 1];
    open = last.endsWith('=') && /^[^:]*QUOTED-PRINTABLE/i.test(last);
    if (open) lines[lines.length - 1] = last.slice(0, -1);
  }
  return lines;
}

function parseLine(line: string): Property | null {
  // A parameter in quotes may hold a colon.
  const match = /^((?:[^:"]|"[^"]*")+):(.*)$/.exec(line);
  if (!match) return null;
  const [name, ...params] = match[1].split(';').map((part) => part.toUpperCase());
  let value = match[2];
  if (params.some((param) => param.endsWith('QUOTED-PRINTABLE'))) {
    const charset = params.find((param) => param.startsWith('CHARSET='))?.slice(8);
    value = decodeQuotedPrintable(value, charset ?? 'utf-8');
  }
  return { name: name.slice(name.lastIndexOf('.') + 1), params, value };
}

function decodeQuotedPrintable(value: string, charset: string): string {
  const encoder = new TextEncoder();
  // The pieces at odd places are the two hex digits of one byte.
  const bytes = value
    .split(/=([0-9A-Fa-f]{2})/)
    .flatMap((piece, index) => (index % 2 === 1 ? [parseInt(piece, 16)] : [...encoder.encode(piece)]));
  return decoder(charset).decode(new Uint8Array(bytes));
}

function decoder(charset: string): TextDecoder {
  try {
    return new TextDecoder(charset);
  } catch {
    return new TextDecoder();
  }
}

/** Splits a value on a separator that no backslash escapes, and unescapes the pieces. */
function split(value: string, separator: ';' | ','): string[] {
  const pieces = [''];
  for (const [token] of value.matchAll(/\\[\s\S]|[\s\S]/g)) {
    if (token === separator) pieces.push('');
    else pieces[pieces.length - 1] += token.length === 2 ? unescaped(token[1]) : token;
  }
  return pieces.map((piece) => piece.trim());
}

function unescaped(character: string): string {
  return character === 'n' || character === 'N' ? '\n' : character;
}

function unescapeText(value: string): string {
  return value.replace(/\\([\s\S])/g, (_, character: string) => unescaped(character)).trim();
}

function readCard(card: Property[]): VcardContact {
  const all = (name: string) => card.filter((property) => property.name === name);
  const first = (name: string) => all(name)[0]?.value ?? '';

  const [family = '', given = '', middle = ''] = split(first('N'), ';');
  let firstName = [given, middle].filter(Boolean).join(' ');
  let lastName = family;
  if (!firstName) {
    firstName = lastName || unescapeText(first('FN'));
    lastName = '';
  }

  const emails = all('EMAIL').map((property) => unescapeText(property.value)).filter(Boolean);
  const phones = all('TEL').map((property) => unescapeText(property.value).replace(/^tel:/i, '').split(';')[0]).filter(Boolean);

  // A card with no name takes its company, email or phone as its name.
  firstName ||= split(first('ORG'), ';')[0] || emails[0] || phones[0] || '';

  let hasHome = false;
  const addresses = all('ADR')
    .map((property) => {
      const [box = '', extended = '', street = '', city = '', region = '', postalCode = '', country = ''] = split(property.value, ';');
      const isHome = !hasHome && property.params.some((param) => /(^|=|,)HOME($|,)/.test(param));
      hasHome ||= isHome;
      const join = (...parts: string[]) => parts.filter(Boolean).join(', ');
      return { street: join(box, extended, street), city: join(city, region), postalCode, country, isHome };
    })
    .filter(({ street, city, postalCode, country }) => street || city || postalCode || country);

  const category = unescapeText(first('X-ALLIES-CATEGORY')).toLowerCase();

  const notes = [
    ...all('NOTE').map((property) => unescapeText(property.value)).filter(Boolean),
    ...phones.slice(1).map((phone) => `Phone: ${phone}`),
    ...emails.slice(1).map((email) => `Email: ${email}`),
  ];

  // "1990-04-15", "19900415" and either with a time. "--04-15" has no year, and
  // nor has an iPhone's date in the year X-APPLE-OMIT-YEAR names.
  const born = unescapeText(first('BDAY'));
  const dated = /^(?<year>\d{4})-?(?<month>\d{2})-?(?<day>\d{2})(?:T|$)/.exec(born)?.groups;
  const omitted = !!dated && !!all('BDAY')[0]?.params.includes(`X-APPLE-OMIT-YEAR=${dated.year}`);
  const parts = omitted ? dated : /^--(?<month>\d{2})-?(?<day>\d{2})$/.exec(born)?.groups;
  const yearless = parts ? { month: Number(parts.month), day: Number(parts.day) } : null;
  const date = dated && !omitted ? `${dated.year}-${dated.month}-${dated.day}` : '';
  const birthday = date && isRealDate(date) ? date : '';
  if (born && !birthday) notes.push(`Birthday: ${yearless ? formatDayAndMonth(yearless.month, yearless.day) : born}`);

  return {
    firstName,
    lastName,
    email: emails[0] ?? '',
    phone: phones[0] ?? '',
    birthday,
    category: isCategory(category) ? category : 'acquaintance',
    tags: all('CATEGORIES').flatMap((property) => split(property.value, ',')).filter(Boolean),
    addresses,
    note: notes.join('\n'),
  };
}
