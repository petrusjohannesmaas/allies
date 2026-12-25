import type { SettingsSectionId } from '$lib/components/shell';
import { monthOf, today } from '$lib/dates';

// The open screen, what it shows and the places behind it. Runes only work in a .svelte.ts file,
// which is why the shell's state lives here rather than in App.svelte.
//
// The sidebar reaches Home (the contacts), Missions, Interactions, Calendar
// and Settings. A contact opens from Home, the search box or Interactions, and
// a mission opens from Missions or its contact's page.
export type Screen = 'home' | 'contact' | 'mission' | 'missions' | 'interactions' | 'calendar' | 'settings';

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
  settingsSection: 'appearance' as SettingsSectionId,
  /** The month the Calendar shows, kept here so the way back returns to it. */
  month: monthOf(today()),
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
export function openContact(contactId: number) {
  if (navigation.screen !== 'contact') remember();
  navigation.contactId = contactId;
  navigation.screen = 'contact';
}

/** Opens a mission's screen. It keeps the contact, which the screen names. */
export function openMission(contactId: number, missionId: number) {
  remember();
  navigation.contactId = contactId;
  navigation.missionId = missionId;
  navigation.screen = 'mission';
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
