import { readdirSync, readFileSync, readlinkSync, appendFileSync, existsSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { After, Then, When } from '@wdio/cucumber-framework';
import { APP_BINARY, configDir, EMBEDDED_PORT, IDENTIFIER, RELAUNCHED_PIDS } from './app';
import { contactRows } from './helpers';

const DATA = '[data-testid="screen-data"]';

// Beside the temporary config folder, outside the data folder, so they go when
// the run ends.
const outside = (name: string) => join(dirname(dirname(configDir())), name);
const backupFile = () => outside('backup.zip');
const textFile = () => outside('notes.txt');

async function openData() {
  await $('aside[data-testid="sidebar"] button[aria-label="Settings"]').click();
  await $('[data-testid="settings-tab-data"]').click();
  await $(DATA).waitForExist({ timeout: 5_000 });
}

// An end-to-end build has no file windows: it takes the path the page holds.
async function choosePath(path: string) {
  await browser.execute((next) => {
    const page = window as unknown as { __alliesE2e?: { opened: string[]; path?: string } };
    page.__alliesE2e ??= { opened: [] };
    page.__alliesE2e.path = next;
  }, path);
}

/** The processes running this build on this run's temporary data folder, and no others. */
function appProcesses(): number[] {
  const binary = realpathSync(APP_BINARY);
  const variable = `XDG_CONFIG_HOME=${process.env.XDG_CONFIG_HOME}`;
  return readdirSync('/proc')
    .filter((entry) => /^\d+$/.test(entry))
    .filter((pid) => {
      try {
        return readlinkSync(`/proc/${pid}/exe`) === binary && readFileSync(`/proc/${pid}/environ`, 'utf8').split('\0').includes(variable);
      } catch {
        return false; // Gone, or another user's.
      }
    })
    .map(Number);
}

async function restore(path: string) {
  // Nothing here may reach a real data folder.
  expect(configDir()).toContain('allies-e2e-');
  await openData();
  await choosePath(path);
  await $('[data-testid="restore"]').click();
  await $('[data-testid="restore-confirm"]').waitForExist({ timeout: 5_000 });
  // The app may restart before the driver gets its answer to this click, so a
  // lost connection is fine. Each caller waits for what the restore should do.
  await $('[data-testid="restore-confirm"]')
    .click()
    .catch(() => {});
}

When('I back up from Settings, Data', async () => {
  rmSync(backupFile(), { force: true });
  await openData();
  await choosePath(backupFile());
  await $('[data-testid="back-up"]').click();
});

Then('the page says where the backup is', async () => {
  const message = $('[data-testid="data-message"]');
  await message.waitForExist({ timeout: 10_000 });
  expect(await message.getText()).toContain(backupFile());
  expect(existsSync(backupFile())).toBe(true);
});

// The app restarts itself, so the steps did not start the new process. They
// find it, and record its id for stopRelaunchedApps.
When('I restore the backup', { timeout: 120_000 }, async () => {
  const before = appProcesses();
  expect(before.length).toBe(1);
  await restore(backupFile());

  let restarted: number | undefined;
  await browser.waitUntil(
    async () => {
      const now = appProcesses();
      restarted = now.find((pid) => !before.includes(pid));
      if (restarted === undefined || now.includes(before[0]!)) return false;
      try {
        return (await fetch(`http://127.0.0.1:${EMBEDDED_PORT}/status`)).ok;
      } catch {
        return false;
      }
    },
    { timeout: 60_000, interval: 200, timeoutMsg: 'The app did not restart' },
  );
  appendFileSync(RELAUNCHED_PIDS, `${restarted}\n`);
  await browser.reloadSession();
  await $('aside[data-testid="sidebar"]').waitForExist({ timeout: 20_000 });
});

Then('the app restarts and Home lists Ada Lovelace', async () => {
  await $('[data-testid="screen-home"]').waitForExist({ timeout: 10_000 });
  await browser.waitUntil(async () => (await contactRows()).includes('Ada Lovelace'), {
    timeout: 5_000,
    timeoutMsg: 'Home does not list Ada Lovelace',
  });
});

When('I restore a text file', async () => {
  writeFileSync(textFile(), 'Not a backup.\n');
  await restore(textFile());
});

Then('a message says it is not an Allies backup', async () => {
  const message = $('[data-testid="data-message"]');
  await message.waitForExist({ timeout: 10_000 });
  expect(await message.getText()).toContain('not an Allies backup');
});

// Only the folders a restore makes beside the end-to-end data folder.
After({ tags: '@backup' }, async () => {
  const parent = dirname(configDir());
  if (!parent.includes('allies-e2e-')) return;
  for (const name of readdirSync(parent)) {
    if (name.startsWith(`${IDENTIFIER}.restore`) || name.startsWith(`${IDENTIFIER}.before-restore-`)) {
      rmSync(join(parent, name), { recursive: true, force: true });
    }
  }
});
