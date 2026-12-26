import type { SettingsSectionId } from '$lib/components/shell';
import { monthOf, today } from '$lib/dates';
import type { InteractionKind } from '$lib/repo/interactions';

// The open screen, what it shows and the places behind it. Runes only work in a .svelte.ts file,
// which is why the shell's state lives here rather than in App.svelte.
//
// The sidebar reaches Home (the contacts), Missions, Interactions, Calendar
// and Settings. Home's contact buttons also open Interactions. A contact opens from Home, the search box,
// Interactions, Calendar, the bell or another contact's page, and a mission opens from Missions,
// Calendar, the bell or its contact's page.
export type Screen = 'home' | 'contact' | 'mission' | 'missions' | 'interactions' | 'calendar' | 'settings';

/** What the add form on Interactions starts with when a contact button on Home opened it. */
export interface InteractionDraft {
  contactId: number;
  kind: InteractionKind;
}

/** The part of a contact's page that can open in edit mode. */
export type ContactPart = 'header' | 'notes';

/** A screen and what it shows, so that back can return to it. */
interface Place {
  screen: Screen;
  contactId: number | null;
  missionId: number | null;
}

export const navigation = $state({
  screen: 'home' as Screen,
  contactId: null as number | null,
  missionId: null as number | null,
  /** The part the contact page opens in edit mode. The page clears it once used. */
  edit: null as ContactPart | null,
  settingsSection: 'appearance' as SettingsSectionId,
  /** The month the Calendar shows, kept here so the way back returns to it. */
  month: monthOf(today()),
  /** The interaction being filled in, until it is saved or another screen is opened from the sidebar. */
  interaction: null as InteractionDraft | null,
  /** Counts sidebar clicks. App re-opens the screen on each one. */
  visit: 0,
  /** The places a contact or mission page was opened from, the latest last. */
  behind: [] as Place[],
});

/**
 * A sidebar click. Every click counts as a visit, so opening the screen that
 * is already showing reloads it rather than leaving old data on screen.
 */
export function open(screen: Screen) {
  navigation.screen = screen;
  navigation.visit += 1;
  navigation.behind = [];
  navigation.interaction = null;
  if (screen === 'calendar') navigation.month = monthOf(today());
  if (screen === 'settings') navigation.settingsSection = 'appearance';
}

/** Opens Settings on one section, as the profile menu does for Profile. */
export function openSettings(section: SettingsSectionId) {
  navigation.settingsSection = section;
  navigation.screen = 'settings';
}

function remember() {
  const { screen, contactId, missionId } = navigation;
  navigation.behind.push({ screen, contactId, missionId });
}

/**
 * Opens a contact's page, which is the one screen the sidebar has no button for.
 * A contact opened from another contact's page takes that page's place.
 */
export function openContact(contactId: number, edit: ContactPart | null = null) {
  if (navigation.screen !== 'contact') remember();
  navigation.contactId = contactId;
  navigation.edit = edit;
  navigation.screen = 'contact';
}

/** Opens a mission's screen. It keeps the contact, which the screen names. */
export function openMission(contactId: number, missionId: number) {
  remember();
  navigation.contactId = contactId;
  navigation.missionId = missionId;
  navigation.screen = 'mission';
}

/** Opens Interactions with its add form filled in, from a contact button on Home. */
export function openInteractionForm(draft: InteractionDraft) {
  remember();
  navigation.interaction = draft;
  navigation.screen = 'interactions';
}

/** Returns to the place behind, or Home when there is none. */
export function goBack() {
  const place = navigation.behind.pop() ?? { screen: 'home' as Screen, contactId: null, missionId: null };
  navigation.contactId = place.contactId;
  navigation.missionId = place.missionId;
  navigation.screen = place.screen;
}

const BACK_LABELS: Record<Exclude<Screen, 'contact' | 'mission'>, string> = {
  home: 'All contacts',
  missions: 'Back to Missions',
  interactions: 'Back to Interactions',
  calendar: 'Back to Calendar',
  settings: 'Back to Settings',
};

/**
 * What the back button reads. A contact's page is only ever behind one of that
 * contact's missions, so the mission screen passes the name in.
 */
export function backLabel(contactName = ''): string {
  const screen = navigation.behind.at(-1)?.screen ?? 'home';
  return screen === 'contact' || screen === 'mission' ? `Back to ${contactName}` : BACK_LABELS[screen];
}
