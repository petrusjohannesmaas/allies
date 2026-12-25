import { Given, Then, When } from '@wdio/cucumber-framework';
import { insertMission, insertReminder } from './data';
import { dayFromNow, textOf } from './helpers';

const BELL = '[data-testid="notifications"]';
const DOT = '[data-testid="notifications-dot"]';
const LIST = '[data-testid="follow-ups"]';

const itemOf = (text: string) => `${LIST} [data-testid="follow-up"][data-text="${text}"]`;

Given(/^"([^"]+)" has a reminder "([^"]+)" due (today|yesterday)$/, async (name: string, text: string, day: string) => {
  insertReminder(name, text, dayFromNow(day));
});

Given(/^"([^"]+)" has a mission "([^"]+)" due (today|yesterday)$/, async (name: string, text: string, day: string) => {
  insertMission(name, text, dayFromNow(day));
});

Then('the bell has a dot', async () => {
  await $(DOT).waitForExist({ timeout: 5_000 });
});

Then('the bell has no dot', async () => {
  await $(DOT).waitForExist({ reverse: true, timeout: 5_000 });
});

When('I open the bell', async () => {
  await $(BELL).click();
  await $(LIST).waitForDisplayed({ timeout: 5_000 });
});

When('I click {string} in the bell', async (text: string) => {
  await $(`${itemOf(text)} [data-testid="open-follow-up"]`).click();
});

Then('the mission {string} opens', async (text: string) => {
  expect(await textOf('[data-testid="screen-mission"] [data-testid="mission-title"]')).toBe(text);
});

When('I mark {string} as done in the bell', async (text: string) => {
  await $(`${itemOf(text)} [data-testid="follow-up-done"]`).click();
  await $(itemOf(text)).waitForExist({ reverse: true, timeout: 5_000 });
});

Then('the bell reads {string}', async (words: string) => {
  expect(await textOf(`${LIST} [data-testid="follow-ups-empty"]`)).toBe(words);
});
