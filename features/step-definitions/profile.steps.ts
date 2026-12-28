import { Given, Then, When } from '@wdio/cucumber-framework';
import { typeInto } from './helpers';

const PROFILE = '[data-testid="profile-settings"]';
const CARD = '[data-testid="profile-card"]';

Given('I have opened Settings, Profile', async () => {
  await $('aside[data-testid="sidebar"] button[aria-label="Settings"]').click();
  await $('[data-testid="settings-tab-profile"]').click();
  await $(PROFILE).waitForExist({ timeout: 5_000 });
});

When('I save the name {string} and the subtitle {string}', async (name: string, subtitle: string) => {
  await typeInto(`${PROFILE} [data-testid="profile-name"]`, name);
  await typeInto(`${PROFILE} [data-testid="profile-subtitle"]`, subtitle);
  await $(`${PROFILE} [data-testid="profile-save"]`).click();
  // Shown once the write has finished, so the restart cannot cut it off.
  await $(`${PROFILE} [data-testid="profile-saved"]`).waitForExist({ timeout: 5_000 });
});

Then(
  'the profile menu shows {string}, {string} and the initials {string}',
  async (name: string, subtitle: string, letters: string) => {
    await $('[data-testid="screen-home"]').waitForExist({ timeout: 10_000 });
    await $('[data-testid="profile-menu"]').click();
    await $(CARD).waitForDisplayed({ timeout: 5_000 });
    expect(await $(`${CARD} [data-testid="profile-name"]`).getText()).toBe(name);
    expect(await $(`${CARD} [data-testid="profile-subtitle"]`).getText()).toBe(subtitle);
    expect(await $(`${CARD} [data-testid="profile-initials"]`).getText()).toBe(letters);
  },
);
