import { existsSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { Then, When } from '@wdio/cucumber-framework';
import { configDir } from './app';
import { contactRows } from './helpers';

const FIELD = '[data-testid="import-contacts-file"]';

// Inside the temporary config folder, so it goes when the run ends.
const savedFile = () => join(configDir(), 'export.vcf');

function card(name: string): string {
  const [given, family = ''] = name.split(' ');
  return ['BEGIN:VCARD', 'VERSION:3.0', `N:${family};${given};;;`, `FN:${name}`, 'END:VCARD', ''].join('\r\n');
}

// The driver cannot send a file from disk, so the step puts the text on the
// input itself, as the picture step does with its bytes.
When(/^I import a contact file with "([^"]+)" and "([^"]+)"$/, async (first: string, second: string) => {
  await $(FIELD).waitForExist({ timeout: 5_000 });
  await browser.execute(
    (selector, text) => {
      const input = document.querySelector(selector) as HTMLInputElement;
      const transfer = new DataTransfer();
      transfer.items.add(new File([text], 'contacts.vcf', { type: 'text/vcard' }));
      input.files = transfer.files;
      input.dispatchEvent(new Event('change', { bubbles: true }));
    },
    FIELD,
    card(first) + card(second),
  );
});

Then(/^Home says (\d+) added and (\d+) skipped$/, async (added: string, skipped: string) => {
  const message = $('[data-testid="contact-file-message"]');
  await message.waitForExist({ timeout: 5_000 });
  expect((await message.getText()).trim()).toBe(`${added} added and ${skipped} skipped.`);
});

Then(/^Home lists the contacts "([^"]+)" and "([^"]+)"$/, async (first: string, second: string) => {
  await browser.waitUntil(async () => (await contactRows()).length === 2, { timeout: 5_000, timeoutMsg: 'Home does not list two contacts' });
  expect((await contactRows()).sort()).toEqual([first, second].sort());
});

// An end-to-end build has no save window: it saves to the path the page holds.
When('I export the contacts', async () => {
  rmSync(savedFile(), { force: true });
  await browser.execute((path) => {
    const page = window as unknown as { __alliesE2e?: { opened: string[]; path?: string } };
    page.__alliesE2e ??= { opened: [] };
    page.__alliesE2e.path = path;
  }, savedFile());
  await $('[data-testid="export-contacts"]').click();
});

Then(/^the saved contact file holds "([^"]+)" and "([^"]+)"$/, async (first: string, second: string) => {
  await browser.waitUntil(() => existsSync(savedFile()) && readFileSync(savedFile(), 'utf8').includes('END:VCARD'), {
    timeout: 5_000,
    timeoutMsg: 'No contact file was saved',
  });
  const text = readFileSync(savedFile(), 'utf8');
  expect(text).toContain(`FN:${first}\r\n`);
  expect(text).toContain(`FN:${second}\r\n`);
});
