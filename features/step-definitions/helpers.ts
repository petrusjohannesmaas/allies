// Native date inputs take a value the driver cannot type into, so the field is
// set from the page and sent the change event the screen listens for.
export async function setFieldValue(selector: string, value: string) {
  const field = await $(selector);
  await field.waitForDisplayed({ timeout: 5_000 });
  await browser.execute(
    (element, next) => {
      const input = element as unknown as HTMLInputElement;
      input.value = next;
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new Event('change', { bubbles: true }));
    },
    field,
    value,
  );
}

export async function typeInto(selector: string, value: string) {
  const field = await $(selector);
  await field.waitForDisplayed({ timeout: 5_000 });
  await field.click();
  await field.setValue(value);
}

// The driver's own option click does not always send the change event the
// screen listens for, so the value is set and the event sent.
export async function chooseOption(selector: string, text: string) {
  const field = await $(selector);
  await field.waitForDisplayed({ timeout: 5_000 });
  const found = await browser.execute(
    (element, wanted) => {
      const select = element as unknown as HTMLSelectElement;
      const option = [...select.options].find((candidate) => candidate.textContent?.trim() === wanted);
      if (!option) return false;
      select.value = option.value;
      select.dispatchEvent(new Event('change', { bubbles: true }));
      return true;
    },
    field,
    text,
  );
  if (!found) throw new Error(`No option "${text}" in the dropdown`);
}

export async function textOf(selector: string): Promise<string> {
  const element = await $(selector);
  await element.waitForExist({ timeout: 5_000 });
  return (await element.getText()).trim();
}

/** The rows of the contacts list, each with its data-contact-name. */
export async function contactRows(): Promise<string[]> {
  return browser.execute(() =>
    [...document.querySelectorAll('[data-testid="contact-row"]')].map((row) => row.getAttribute('data-contact-name') ?? ''),
  );
}

/**
 * "today", "yesterday", "tomorrow", "3 days ago" or "in 10 days" as a
 * YYYY-MM-DD string, so a scenario can say how long ago or how long ahead
 * something happens without fixing the day it runs on.
 */
export function dayFromNow(phrase: string): string {
  const when = new Date();
  const ago = /^(\d+) days? ago$/.exec(phrase);
  const ahead = /^in (\d+) days?$/.exec(phrase);
  if (ago) when.setDate(when.getDate() - Number(ago[1]));
  else if (ahead) when.setDate(when.getDate() + Number(ahead[1]));
  else if (phrase === 'yesterday') when.setDate(when.getDate() - 1);
  else if (phrase === 'tomorrow') when.setDate(when.getDate() + 1);
  else if (phrase !== 'today') throw new Error(`No step reads the date "${phrase}"`);
  return when.toLocaleDateString('en-CA');
}

/** Clicks a row on Home, which shows that contact in the panel. */
export async function clickRow(name: string) {
  const row = $(`[data-testid="contact-row"][data-contact-name="${name}"]`);
  await row.waitForExist({ timeout: 5_000 });
  await row.click();
  await $(`[data-testid="contact-row"][data-contact-name="${name}"][aria-current="true"]`).waitForExist({ timeout: 5_000 });
}

/** Opens a contact from Home: the row, then View full profile, and waits for its page. */
export async function selectContact(name: string) {
  await clickRow(name);
  await $('[data-testid="contact-panel"] [data-testid="view-full-profile"]').click();
  await $('[data-testid="screen-contact"] [data-testid="contact-header"]').waitForExist({ timeout: 5_000 });
}

/**
 * Opens a card's editor with its pencil, unless it is open already. The pencil
 * says "Discard changes to ..." while its card is in edit mode.
 */
export async function openCardEditor(testid: string) {
  const pencil = $(`[data-testid^="screen-"] [data-testid="${testid}"] [data-testid="edit-card"]`);
  await pencil.waitForExist({ timeout: 5_000 });
  const label = (await pencil.getAttribute('aria-label')) ?? '';
  if (label.startsWith('Discard')) return;
  await pencil.click();
  await browser.waitUntil(async () => ((await pencil.getAttribute('aria-label')) ?? '').startsWith('Discard'), {
    timeout: 5_000,
    timeoutMsg: `The ${testid} card never opened its editor`,
  });
}

/** Sets the window's inner size and waits until the page reports it. */
export async function resizeWindow(width: number, height: number) {
  // withGlobalTauri puts the window API on the page, and the wdio build grants
  // the permission to resize.
  await browser.executeAsync(
    (w: number, h: number, done: (result: string) => void) => {
      const { window: tauriWindow } = (
        globalThis as unknown as {
          __TAURI__: {
            window: { getCurrentWindow(): { setSize(size: unknown): Promise<void> }; LogicalSize: new (w: number, h: number) => unknown };
          };
        }
      ).__TAURI__;
      tauriWindow
        .getCurrentWindow()
        .setSize(new tauriWindow.LogicalSize(w, h))
        .then(() => done('ok'), (error: unknown) => done(String(error)));
    },
    width,
    height,
  );
  let seen = '';
  await browser.waitUntil(
    async () => {
      const size = await browser.execute(() => ({ width: window.innerWidth, height: window.innerHeight }));
      seen = `${size.width} by ${size.height}`;
      return size.width === width && size.height === height;
    },
    { timeout: 10_000, timeoutMsg: `The window never became ${width} by ${height}, it was ${seen}` },
  );
}

// An end-to-end build has no file windows: it takes the path the page holds.
export async function choosePath(path: string) {
  await browser.execute((next) => {
    window.__alliesE2e ??= { opened: [] };
    window.__alliesE2e.path = next;
  }, path);
}
