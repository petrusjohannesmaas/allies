import { describe, expect, it } from 'vitest';
import { goBack, navigation, open, openContact, openMission } from './navigation.svelte';

describe('the way back', () => {
  it('back returns through the places a page was opened from', () => {
    open('missions');
    openMission(7, 3);
    expect(navigation.screen).toBe('mission');
    expect(navigation.missionId).toBe(3);
    goBack();
    expect(navigation.screen).toBe('missions');

    open('calendar');
    openContact(7);
    openMission(7, 3);
    goBack();
    expect(navigation.screen).toBe('contact');
    expect(navigation.contactId).toBe(7);
    goBack();
    expect(navigation.screen).toBe('calendar');

    open('home');
    openContact(7);
    openContact(8); // their partner, from that page
    expect(navigation.contactId).toBe(8);
    goBack();
    expect(navigation.screen).toBe('home');
  });
});
