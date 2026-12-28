import { Then, When } from '@wdio/cucumber-framework';
import { today } from '../../src/lib/dates';
import { countRows } from './data';
import { typeInto } from './helpers';

const PANEL = '[data-testid="contact-panel"]';
const FORM = '[data-testid="screen-interactions"] [data-testid="interaction-form"]';

When('I click {string} in the panel', async (label: string) => {
  await $(`${PANEL} [data-testid="action-${label.toLowerCase()}"]`).click();
});

// An end-to-end build records the addresses it was asked to open instead of
// opening them.
Then('{string} was opened', async (url: string) => {
  await browser.waitUntil(
    async () => (await browser.execute(() => window.__alliesE2e?.opened ?? [])).includes(url),
    { timeout: 5_000, timeoutMsg: `Nothing opened ${url}` },
  );
});

Then(
  'the interaction form is filled in for {string} with {string} and today',
  async (name: string, kind: string) => {
    await $(FORM).waitForExist({ timeout: 5_000 });
    // Written without a named function, which the step loader wraps in a helper the page does not have.
    const filled = await browser.execute((selector) => {
      const [contact, chosenKind] = ['interaction-contact', 'interaction-kind'].map((testid) =>
        document.querySelector<HTMLSelectElement>(`${selector} [data-testid="${testid}"]`)?.selectedOptions[0]
          ?.textContent?.trim(),
      );
      const date = document.querySelector<HTMLInputElement>(`${selector} [data-testid="interaction-date"]`)?.value;
      return { contact, kind: chosenKind, date };
    }, FORM);
    expect(filled).toEqual({ contact: name, kind, date: today() });
  },
);

When('I cancel the interaction form', async () => {
  await $(`${FORM} [data-testid="cancel-interaction"]`).click();
});

Then('Home shows and nothing is logged', async () => {
  await $('[data-testid="screen-home"]').waitForExist({ timeout: 5_000 });
  expect(countRows('calls')).toBe(0);
});

When('I describe the interaction as {string} and save it', async (description: string) => {
  await typeInto(`${FORM} [data-testid="interaction-description"]`, description);
  await $(`${FORM} [data-testid="save-interaction"]`).click();
});
