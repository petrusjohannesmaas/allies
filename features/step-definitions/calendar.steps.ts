import { Given, Then, When } from '@wdio/cucumber-framework';
import { formatMonth, monthOf } from '../../src/lib/dates';
import { insertContact } from './data';
import { textOf } from './helpers';

const CALENDAR = '[data-testid="screen-calendar"]';

/** The 15th of next month as YYYY-MM-DD, worked out from the day the scenario runs. */
function fifteenthOfNextMonth(): string {
  const when = new Date();
  when.setDate(1);
  when.setMonth(when.getMonth() + 1);
  when.setDate(15);
  return when.toLocaleDateString('en-CA');
}

const itemOf = (name: string) =>
  `${CALENDAR} [data-testid="calendar-day"][data-day="${fifteenthOfNextMonth()}"] [data-testid="calendar-item"][data-contact-name="${name}"]`;

Given('a contact named {string} has a birthday on the 15th of next month', async (name: string) => {
  const [firstName, lastName = ''] = name.split(' ');
  // 1990 and the month and day of the 15th next month.
  insertContact({ firstName, lastName: lastName || undefined, birthday: `1990${fifteenthOfNextMonth().slice(4)}` });
});

When('I click Next on the Calendar', async () => {
  await $(`${CALENDAR} [data-testid="calendar-next"]`).click();
});

Then('the birthday of {string} shows on the 15th of next month', async (name: string) => {
  await $(itemOf(name)).waitForDisplayed({ timeout: 5_000 });
});

When('I click the birthday of {string} on the Calendar', async (name: string) => {
  await $(itemOf(name)).click();
});

Then('the contact page is for {string}', async (name: string) => {
  const header = $('[data-testid="screen-contact"] [data-testid="contact-header"]');
  await header.waitForExist({ timeout: 5_000 });
  await browser.waitUntil(async () => (await header.getText()).includes(name), {
    timeout: 5_000,
    timeoutMsg: `The contact page never showed ${name}`,
  });
});

When('I go back to the Calendar', async () => {
  await $('[data-testid="back-to-contacts"]').click();
  await $(CALENDAR).waitForExist({ timeout: 5_000 });
});

Then('the Calendar shows next month', async () => {
  expect(await textOf(`${CALENDAR} [data-testid="calendar-month"]`)).toBe(formatMonth(monthOf(fifteenthOfNextMonth())));
});
