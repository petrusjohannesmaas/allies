import { fireEvent, render, screen, waitFor, within } from '@testing-library/svelte';
import { describe, expect, it } from 'vitest';
import Calendar from './Calendar.svelte';
import { today } from '$lib/dates';
import { db } from '$lib/db';
import { addContact, blankInput } from '$lib/repo/contacts';
import { addReminder } from '$lib/repo/reminders';

describe('the Calendar', () => {
  it('a crowded day opens all its items', async () => {
    const connection = await db();
    const ada = await addContact(connection, { ...blankInput(), firstName: 'Ada' });
    for (let number = 1; number <= 5; number += 1) await addReminder(connection, ada, today(), `Reminder ${number}`, false);

    render(Calendar);
    const cell = () => screen.getAllByTestId('calendar-day').find((day) => day.getAttribute('data-day') === today())!;
    await waitFor(() => expect(within(cell()).getAllByTestId('calendar-item').length).toBeGreaterThan(0));

    expect(within(cell()).getAllByTestId('calendar-item')).toHaveLength(3);
    await fireEvent.click(within(cell()).getByRole('button', { name: '+2 more' }));

    expect(within(cell()).getAllByTestId('calendar-item').map((item) => item.textContent)).toEqual(
      [1, 2, 3, 4, 5].map((number) => expect.stringContaining(`Reminder ${number}`)),
    );
  });
});
