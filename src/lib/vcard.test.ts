import { describe, expect, it } from 'vitest';
import { decodeVcards, readVcards, writeVcards } from './vcard';

describe('writeVcards', () => {
  it('writes every field as vCard 3.0', () => {
    const written = writeVcards([
      {
        firstName: 'Zoë',
        lastName: "O'Neil",
        email: 'zoe@example.com',
        phone: '082 123 4567',
        birthday: '1990-04-15',
        category: 'colleague',
        tags: ['chess', 'books'],
        addresses: [{ street: '1 Long St; Unit 2', city: 'Cape Town', postalCode: '8001', country: 'South Africa', isHome: true }],
        note: '',
      },
      // A second card whose lines are long enough to fold.
      {
        firstName: 'Ben',
        lastName: '',
        email: '',
        phone: '',
        birthday: '',
        category: 'friend',
        tags: [`${'a'.repeat(63)}ë`, 'b,c'],
        addresses: [{ street: `Flat 4, ${'x'.repeat(70)}`, city: '', postalCode: '', country: '', isHome: false }],
        note: '',
      },
    ]);

    expect(written).toBe(
      [
        'BEGIN:VCARD',
        'VERSION:3.0',
        "N:O'Neil;Zoë;;;",
        "FN:Zoë O'Neil",
        'EMAIL;TYPE=INTERNET:zoe@example.com',
        'TEL;TYPE=CELL:082 123 4567',
        'BDAY:1990-04-15',
        'ADR;TYPE=HOME:;;1 Long St\\; Unit 2;Cape Town;;8001;South Africa',
        'CATEGORIES:chess,books',
        'X-ALLIES-CATEGORY:colleague',
        'END:VCARD',
        'BEGIN:VCARD',
        'VERSION:3.0',
        'N:;Ben;;;',
        'FN:Ben',
        // 6 + 9 + 60 bytes are the first 75. The other 10 x and the empty parts follow.
        `ADR:;;Flat 4\\, ${'x'.repeat(60)}`,
        ` ${'x'.repeat(10)};;;;`,
        // 11 + 63 bytes are 74, so the two bytes of the ë go to the next line.
        `CATEGORIES:${'a'.repeat(63)}`,
        ' ë,b\\,c',
        'X-ALLIES-CATEGORY:friend',
        'END:VCARD',
        '',
      ].join('\r\n'),
    );
  });
});

function card(...lines: string[]): string {
  return ['BEGIN:VCARD', ...lines, 'END:VCARD', ''].join('\r\n');
}

describe('readVcards', () => {
  it('reads files from Android, Google and vCard 4.0', () => {
    const android = card(
      'VERSION:2.1',
      'N;CHARSET=UTF-8;ENCODING=QUOTED-PRINTABLE:M=C3=BCller;J=C3=BCr=',
      'gen;;;',
      'TEL;CELL:082 123 4567',
      'EMAIL;HOME:jurgen@example.com',
    );
    const google = card(
      'VERSION:3.0',
      'FN:Grace Hopper',
      'N:Hopper;Grace;;;',
      'item1.EMAIL;TYPE=INTERNET:grace.hopper.of.the.',
      ' navy@example.com',
      'item1.X-ABLabel:Work',
      'TEL;TYPE=CELL:+27 83 000 0001',
    );
    const four = card(
      'VERSION:4.0',
      'FN:Ada Lovelace',
      'N:Lovelace;Ada;;;',
      'TEL;VALUE=uri:tel:+27-84-000-0002',
      'EMAIL:ada@example.com',
    );

    expect(readVcards(android)).toMatchObject([
      { firstName: 'Jürgen', lastName: 'Müller', email: 'jurgen@example.com', phone: '082 123 4567' },
    ]);
    expect(readVcards(google)).toMatchObject([
      { firstName: 'Grace', lastName: 'Hopper', email: 'grace.hopper.of.the.navy@example.com', phone: '+27 83 000 0001' },
    ]);
    expect(readVcards(four)).toMatchObject([
      { firstName: 'Ada', lastName: 'Lovelace', email: 'ada@example.com', phone: '+27-84-000-0002' },
    ]);
  });

  it('keeps what does not fit in a note', () => {
    const file = card(
      'VERSION:3.0',
      'N:Lovelace;Ada;;;',
      'TEL:082 123 4567',
      'TEL:083 000 0001',
      'EMAIL:ada@example.com',
      'EMAIL:ada@work.example.com',
      'BDAY:--04-15',
    );

    const [ada] = readVcards(file);

    expect(ada).toMatchObject({ phone: '082 123 4567', email: 'ada@example.com', birthday: '' });
    expect(ada.note).toContain('083 000 0001');
    expect(ada.note).toContain('ada@work.example.com');
    expect(ada.note).toContain('15 April');
  });

  it('puts an iPhone birthday with no year in the note', () => {
    const file = card('VERSION:3.0', 'N:Lovelace;Ada;;;', 'BDAY;VALUE=date;X-APPLE-OMIT-YEAR=1604:1604-04-15');

    const [ada] = readVcards(file);

    expect(ada.birthday).toBe('');
    expect(ada.note).toBe('Birthday: 15 April');
  });

  it('puts a birthday that does not exist in the note', () => {
    const [ada] = readVcards(card('VERSION:3.0', 'N:Lovelace;Ada;;;', 'BDAY:1990-02-31'));

    expect(ada.birthday).toBe('');
    expect(ada.note).toBe('Birthday: 1990-02-31');
  });

  it("keeps the card's own note before what does not fit", () => {
    const file = card(
      'VERSION:3.0',
      'N:Lovelace;Ada;;;',
      'NOTE:Met at the book fair\\, June.\\nLikes tea.',
      'TEL:082 123 4567',
      'TEL:083 000 0001',
    );

    const [ada] = readVcards(file);

    expect(ada.note).toBe('Met at the book fair, June.\nLikes tea.\nPhone: 083 000 0001');
  });

  it('leaves the note empty when there is nothing to keep', () => {
    const [ada] = readVcards(card('VERSION:3.0', 'N:Lovelace;Ada;;;', 'NOTE:'));

    expect(ada.note).toBe('');
  });
});

describe('readVcards on another file', () => {
  it('refuses a file that is not a vCard', () => {
    expect(() => readVcards('name,email')).toThrow('This is not a contact file (.vcf).');
  });
});

describe('decodeVcards', () => {
  it('reads a 2.1 file in the charset it names', () => {
    // Written as single bytes, as ISO-8859-1 holds them, so the ü is not UTF-8.
    const bytes = Buffer.from(card('VERSION:2.1', 'N;CHARSET=ISO-8859-1:Müller;Jürgen'), 'latin1');

    expect(readVcards(decodeVcards(bytes))).toMatchObject([{ firstName: 'Jürgen', lastName: 'Müller' }]);
  });
});
