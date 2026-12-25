import { render, screen } from '@testing-library/svelte';
import { describe, expect, it } from 'vitest';
import ContactPanel from './ContactPanel.svelte';
import { db } from '$lib/db';
import { addContact, blankInput, getContactCard } from '$lib/repo/contacts';

describe("the panel's contact buttons", () => {
  it('buttons without a usable number or address are disabled and say why', async () => {
    const connection = await db();
    const id = await addContact(connection, { ...blankInput(), firstName: 'Ada', phone: '821234567' });
    render(ContactPanel, { props: { card: await getContactCard(connection, id) } });

    const button = (name: string) => screen.getByRole('button', { name }) as HTMLButtonElement;
    const reason = (name: string) => button(name).closest('[title]')?.getAttribute('title');

    for (const name of ['Message', 'Call', 'Video', 'Email']) expect(button(name).disabled, name).toBe(true);
    for (const name of ['Message', 'Call', 'Video']) expect(reason(name), name).toContain('country code');
    expect(reason('Email')).toBe('No email address');
  });
});
