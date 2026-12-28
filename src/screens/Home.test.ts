import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/svelte';
import { tick } from 'svelte';
import { beforeEach, describe, expect, it } from 'vitest';
import Home from './Home.svelte';
import { today } from '$lib/dates';
import { db } from '$lib/db';
import { home } from '$lib/home.svelte';
import { addContact, blankInput } from '$lib/repo/contacts';
import { addReminder } from '$lib/repo/reminders';

async function reset() {
  const connection = await db();
  await connection.execute('DELETE FROM contacts');
  home.selectedId = null;
  home.chip = 'all';
  return connection;
}

beforeEach(() => {
  document.body.innerHTML = '';
});

function rowOf(name: string): HTMLElement {
  return screen.getAllByTestId('contact-row').find((row) => row.getAttribute('data-contact-name') === name)!;
}

describe('the contact list and the panel', () => {
  it('Clicking a row shows that contact and leaves its last view alone', async () => {
    const connection = await reset();
    const ada = await addContact(connection, { ...blankInput(), firstName: 'Ada', lastName: 'Lovelace' });
    await addContact(connection, { ...blankInput(), firstName: 'Grace', lastName: 'Hopper' });
    const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000).toISOString();
    await connection.execute('UPDATE contacts SET last_viewed_at = $1 WHERE id = $2', [fiveMinutesAgo, ada]);
    home.selectedId = ada;

    render(Home);
    await waitFor(() => expect(screen.getByTestId('panel-name').textContent).toBe('Ada Lovelace'));
    await fireEvent.click(rowOf('Grace Hopper'));

    await waitFor(() => expect(screen.getByTestId('panel-name').textContent).toBe('Grace Hopper'));
    expect(rowOf('Grace Hopper').getAttribute('aria-current')).toBe('true');
    expect(within(rowOf('Grace Hopper')).getByTestId('contact-row-menu')).toBeTruthy();
    expect(within(rowOf('Ada Lovelace')).getByTestId('contact-row-chevron')).toBeTruthy();
    expect(rowOf('Ada Lovelace').getAttribute('aria-current')).toBeNull();

    // Reading Home again shows the rows as the click left them: Ada still at
    // the time she was viewed before the click, and Grace still never viewed,
    // so the click recorded no view for either.
    await tick();
    cleanup();
    render(Home);
    await waitFor(() => expect(within(rowOf('Ada Lovelace')).getByTestId('contact-row-time').textContent).toBe('5m ago'));
    expect(within(rowOf('Grace Hopper')).getByTestId('contact-row-time').textContent).toBe('');
  });

  it('The panel shows placeholders for missing values', async () => {
    const connection = await reset();
    await addContact(connection, { ...blankInput(), firstName: 'Ada' });

    render(Home);

    const panel = await screen.findByTestId('contact-panel');
    await waitFor(() => expect(panel.textContent).toContain('No phone'));
    expect(panel.textContent).toContain('No email');
    expect(panel.textContent).toContain('No location');
    expect(panel.textContent).toContain('No notes yet');
  });

  it('Add contact swaps the list for the form', async () => {
    const connection = await reset();
    await addContact(connection, { ...blankInput(), firstName: 'Ada' });

    render(Home);
    await screen.findByTestId('contacts-list');
    await fireEvent.click(screen.getByTestId('add-contact'));

    expect(screen.getByTestId('contact-form')).toBeTruthy();
    expect(screen.queryByTestId('contacts-list')).toBeNull();

    await fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.getByTestId('contacts-list').textContent).toContain('Ada'));
    expect(screen.queryByTestId('contact-form')).toBeNull();

    await fireEvent.click(screen.getByTestId('add-contact'));
    await fireEvent.input(screen.getByTestId('contact-first-name'), { target: { value: 'Grace' } });
    await fireEvent.click(screen.getByTestId('save-contact'));

    await waitFor(() => expect(screen.getByTestId('contacts-list')).toBeTruthy());
    await waitFor(() => expect(screen.getByTestId('panel-name').textContent).toBe('Grace'));
  });
});

describe('the chips', () => {
  it('an empty Favourites says so and keeps the panel', async () => {
    const connection = await reset();
    home.selectedId = await addContact(connection, { ...blankInput(), firstName: 'Ada' });

    render(Home);
    await waitFor(() => expect(screen.getByTestId('panel-name').textContent).toBe('Ada'));
    await fireEvent.click(screen.getByRole('button', { name: 'Favourites' }));

    expect(screen.getByTestId('contacts-list').textContent?.trim()).toBe('No favourites yet');
    expect(screen.getByTestId('panel-name').textContent).toBe('Ada');
  });
});

describe('the row menu', () => {
  it('a favourite that cannot be stored says so', async () => {
    const connection = await reset();
    await addContact(connection, { ...blankInput(), firstName: 'Ada' });
    await connection.execute(
      "CREATE TEMP TRIGGER refuse_favourite BEFORE UPDATE OF is_favourite ON contacts BEGIN SELECT RAISE(ABORT, 'refused'); END",
    );

    render(Home);
    await fireEvent.keyDown(await screen.findByTestId('contact-row-menu'), { key: 'Enter' });
    await fireEvent.keyDown(await screen.findByTestId('row-favourite'), { key: 'Enter' });

    await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('refused'));
    expect(within(rowOf('Ada')).queryByTestId('contact-row-star')).toBeNull();
    await connection.execute('DROP TRIGGER refuse_favourite');
  });
});

describe('the bell', () => {
  it('deleting a contact takes their follow-ups off the bell', async () => {
    const connection = await reset();
    const ada = await addContact(connection, { ...blankInput(), firstName: 'Ada' });
    await addReminder(connection, ada, today(), 'Send the notes', false);

    render(Home);
    await screen.findByTestId('notifications-dot');
    await fireEvent.keyDown(await screen.findByTestId('contact-row-menu'), { key: 'Enter' });
    await fireEvent.keyDown(await screen.findByTestId('row-delete'), { key: 'Enter' });
    await fireEvent.click(await screen.findByTestId('row-confirm-delete'));

    await screen.findByTestId('contacts-empty');
    await waitFor(() => expect(screen.queryByTestId('notifications-dot')).toBeNull());
  });

  it('a follow-up that cannot be marked as done says so and stays listed', async () => {
    const connection = await reset();
    const ada = await addContact(connection, { ...blankInput(), firstName: 'Ada' });
    await addReminder(connection, ada, today(), 'Send the notes', false);
    await connection.execute(
      "CREATE TEMP TRIGGER refuse_done BEFORE UPDATE ON reminders BEGIN SELECT RAISE(ABORT, 'refused'); END",
    );

    render(Home);
    await screen.findByTestId('notifications-dot');
    await fireEvent.click(screen.getByTestId('notifications'));
    await fireEvent.click(await screen.findByTestId('follow-up-done'));

    const list = screen.getByTestId('follow-ups');
    await waitFor(() => expect(within(list).getByRole('alert').textContent).toContain('refused'));
    expect(within(list).getByTestId('follow-up-text').textContent).toBe('Send the notes');
    await connection.execute('DROP TRIGGER refuse_done');
  });

  it('an imported birthday shows on the bell', async () => {
    await reset();
    const day = today().slice(4);
    const year = day === '-02-29' ? '1992' : '1990';
    const card = ['BEGIN:VCARD', 'VERSION:3.0', 'N:Hopper;Grace;;;', `BDAY:${year}${day}`, 'END:VCARD', ''].join('\r\n');

    render(Home);
    await screen.findByTestId('contacts-empty');
    expect(screen.queryByTestId('notifications-dot')).toBeNull();
    await fireEvent.change(screen.getByTestId('import-contacts-file'), {
      target: { files: [new File([card], 'contacts.vcf')] },
    });

    await waitFor(() => expect(screen.getByTestId('home-message').textContent).toBe('1 added and 0 skipped.'));
    await screen.findByTestId('notifications-dot');
  });
});
