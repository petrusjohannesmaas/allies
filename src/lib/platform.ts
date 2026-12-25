// The only file that imports @tauri-apps/*. Everything else goes through the
// functions here, so the plugins' APIs are in one place.
import Database from '@tauri-apps/plugin-sql';
import { mkdir, readFile, remove, writeFile } from '@tauri-apps/plugin-fs';
import { appConfigDir, BaseDirectory, join } from '@tauri-apps/api/path';
import { invoke } from '@tauri-apps/api/core';
import { open, save } from '@tauri-apps/plugin-dialog';
import { LazyStore } from '@tauri-apps/plugin-store';
import { openUrl } from '@tauri-apps/plugin-opener';

/** A connection to the database the SQL plugin opened for the app. */
export type PluginDatabase = Database;

/**
 * Opens a connection. The plugin resolves a SQLite path against the app's
 * config folder, so `sqlite:allies.db` is `~/.config/privatelink.allies/allies.db`.
 */
export function loadSqlite(connection: string): Promise<PluginDatabase> {
  return Database.load(connection);
}

/** Profile pictures live beside the database, in this folder under the config folder. */
export const PICTURES_DIR = 'pictures';

/** The path of a picture inside the config folder, which is what the capability scopes. */
export function picturePath(name: string): string {
  return `${PICTURES_DIR}/${name}`;
}

export async function writePicture(name: string, bytes: Uint8Array): Promise<void> {
  await mkdir(PICTURES_DIR, { baseDir: BaseDirectory.AppConfig, recursive: true });
  await writeFile(picturePath(name), bytes, { baseDir: BaseDirectory.AppConfig });
}

export function readPicture(name: string): Promise<Uint8Array> {
  return readFile(picturePath(name), { baseDir: BaseDirectory.AppConfig });
}

/** Removes a picture. A file that is already gone is not an error. */
export async function removePicture(name: string): Promise<void> {
  try {
    await remove(picturePath(name), { baseDir: BaseDirectory.AppConfig });
  } catch (error) {
    if (!isMissingFile(error)) throw error;
  }
}

function isMissingFile(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return /not found|no such file/i.test(message);
}
export type SavedSettings = {
  theme?: unknown;
  accent?: unknown;
  profile?: unknown;
};

// The store opens on first use, at an absolute path in the config folder next
// to allies.db.
let store: LazyStore | undefined;

async function settingsStore(): Promise<LazyStore> {
  if (!store) {
    store = new LazyStore(await join(await appConfigDir(), 'settings.json'), { autoSave: false, defaults: {} });
  }
  return store;
}

export async function loadSettings(): Promise<SavedSettings> {
  const settingsFile = await settingsStore();
  const [theme, accent, profile] = await Promise.all(['theme', 'accent', 'profile'].map((key) => settingsFile.get(key)));
  return { theme, accent, profile };
}

/** A key that is left out keeps what the file holds. */
export async function saveSettings(values: { theme: string; accent: string; profile?: object }): Promise<void> {
  const settingsFile = await settingsStore();
  await settingsFile.set('theme', values.theme);
  await settingsFile.set('accent', values.accent);
  if (values.profile) await settingsFile.set('profile', values.profile);
  await settingsFile.save();
}

/** What an end-to-end build records on the page instead of leaving the app, for a scenario to read. */
export type AlliesE2e = {
  /** The addresses the app asked to open, oldest first. */
  opened: string[];
  /** What a save or open window would have chosen, set by a scenario. */
  path?: string;
};

declare global {
  interface Window {
    __alliesE2e?: AlliesE2e;
  }
}

/** Hands an address to the program that opens it. The capability allows WhatsApp links and email addresses only. */
export async function openLink(url: string): Promise<void> {
  if (import.meta.env.VITE_E2E) {
    window.__alliesE2e ??= { opened: [] };
    window.__alliesE2e.opened.push(url);
    return;
  }
  await openUrl(url);
}

/** Asks where to save a file. Null means the user closed the window without saving. */
export async function chooseSavePath(name: string, extension: string): Promise<string | null> {
  if (import.meta.env.VITE_E2E) return window.__alliesE2e?.path ?? null;
  return save({
    defaultPath: `${name}.${extension}`,
    filters: [{ name: `${extension.toUpperCase()} files`, extensions: [extension] }],
  });
}

/** Writes a contact file at the chosen path. The command refuses any path that does not end in `.vcf`. */
export async function writeTextFile(path: string, text: string): Promise<void> {
  await invoke('write_contact_file', { path, text });
}

/** Asks which file to open. Null means the user closed the window without choosing. */
export async function chooseOpenPath(extension: string): Promise<string | null> {
  if (import.meta.env.VITE_E2E) return window.__alliesE2e?.path ?? null;
  return open({ filters: [{ name: `${extension.toUpperCase()} files`, extensions: [extension] }] });
}

/** Saves the database, pictures and settings to one zip file. */
export async function backUp(path: string): Promise<void> {
  await invoke('back_up', { path });
}

/** Replaces the data with what the backup holds. The app restarts, so this returns only on a refusal, by throwing. */
export async function restoreBackup(path: string): Promise<void> {
  await invoke('restore', { path });
}
