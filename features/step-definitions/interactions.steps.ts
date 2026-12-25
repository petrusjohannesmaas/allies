import { Given, Then, When } from '@wdio/cucumber-framework';
import { findContactId, insertContact, withDatabase } from './data';
import { chooseOption, typeInto } from './helpers';

const SCREEN = '[data-testid="screen-interactions"]';
const FORM = `${SCREEN} [data-testid="interaction-form"]`;

/** The description of every row the log shows, in the order it shows them. */
async function listedDescriptions(): Promise<string[]> {
  return browser.execute(
    (selector) =>
      [...document.querySelectorAll(`${selector} [data-testid="interaction-description-value"]`)].map(
        (description) => description.textContent?.trim() ?? '',
      ),
    SCREEN,
  );
}

async function waitForLog(predicate: (listed: string[]) => boolean, message: string) {
  await browser.waitUntil(async () => predicate(await listedDescriptions()), { timeout: 5_000, timeoutMsg: message });
}

Given('a contact named {string} has a call {string}', async (name: string, description: string) => {
  const [firstName, lastName = ''] = name.split(' ');
  insertContact({ firstName, lastName: lastName || undefined });
  const id = findContactId(name)!;
  withDatabase((db) =>
    db
      .prepare("INSERT INTO calls (contact_id, called_on, description) VALUES ($id, date('now', 'localtime'), $description)")
      .run({ $id: id, $description: description }),
  );
});

When('I add a message {string} for {string} on Interactions', async (description: string, name: string) => {
  await chooseOption(`${FORM} [data-testid="interaction-contact"]`, name);
  await chooseOption(`${FORM} [data-testid="interaction-kind"]`, 'Message');
  await typeInto(`${FORM} [data-testid="interaction-description"]`, description);
  await $(`${FORM} [data-testid="save-interaction"]`).click();
  await waitForLog((listed) => listed.includes(description), 'The message never showed up in the log');
});

When('I pick the {string} chip', async (label: string) => {
  await $(`${SCREEN} [data-testid="chip-${label.toLowerCase()}"]`).click();
});

When('I delete {string} from the log and confirm', async (description: string) => {
  const clicked = await browser.execute(
    (selector, wanted) => {
      const rows = [...document.querySelectorAll(`${selector} [data-testid="interaction-row"]`)];
      const row = rows.find(
        (candidate) =>
          candidate.querySelector('[data-testid="interaction-description-value"]')?.textContent?.trim() === wanted,
      );
      if (!row) return false;
      (row.querySelector('[data-testid="delete-interaction"]') as HTMLButtonElement).click();
      return true;
    },
    SCREEN,
    description,
  );
  if (!clicked) throw new Error(`No interaction reading "${description}" to delete`);
  await $(`${SCREEN} [data-testid="confirm-delete"]`).click();
});

Then('the log has a row reading {string}', async (description: string) => {
  await waitForLog((listed) => listed.includes(description), `The log showed no row reading "${description}"`);
});

Then('the log has no row reading {string}', async (description: string) => {
  // The log loads after the screen mounts, and before that it lists nothing at all.
  await $(`${SCREEN} [data-testid="interaction-row"], ${SCREEN} [data-testid="interactions-empty"]`).waitForExist({
    timeout: 5_000,
  });
  expect(await listedDescriptions()).not.toContain(description);
});

Then('the log shows only {string}', async (description: string) => {
  await waitForLog(
    (listed) => listed.length === 1 && listed[0] === description,
    `The log did not narrow to "${description}"`,
  );
});

Then('the log is empty', async () => {
  await $(`${SCREEN} [data-testid="interactions-empty"]`).waitForExist({ timeout: 5_000 });
  expect(await listedDescriptions()).toEqual([]);
});
