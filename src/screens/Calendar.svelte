<script lang="ts">
  import { Button } from '$lib/components/ui/button';
  import * as Card from '$lib/components/ui/card';
  import { addMonths, formatMonth, monthOf, today } from '$lib/dates';
  import { db } from '$lib/db';
  import { navigation, openContact, openMission } from '$lib/navigation.svelte';
  import { listMonth, type AgendaDay, type AgendaItem } from '$lib/repo/agenda';

  const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

  /** How many items a day's cell shows before the rest go behind "+N more". */
  const SHOWN = 3;

  const now = today();
  let days = $state<AgendaDay[]>([]);

  /** The day whose items are all listed. */
  let expanded = $state('');

  $effect(() => {
    void reload(navigation.month);
  });

  async function reload(wanted: string) {
    const listed = await listMonth(await db(), wanted);
    // A click on to another month may have overtaken this one.
    if (wanted === navigation.month) days = listed;
  }

  function step(months: number) {
    navigation.month = monthOf(addMonths(`${navigation.month}-01`, months));
  }

  function openItem(item: AgendaItem) {
    if (item.kind === 'mission') openMission(item.contactId, item.sourceId);
    else openContact(item.contactId);
  }
</script>

<section class="p-6" data-testid="screen-calendar">
  <h1 class="text-xl font-semibold">Calendar</h1>
  <p class="mt-2 text-sm text-muted-foreground">Birthdays, reminders and mission due dates.</p>

  <div class="mt-4 grid gap-4">
    <Card.Root class="px-4">
      <div class="flex items-center gap-2">
        <h2 class="section-title mr-auto" data-testid="calendar-month">{formatMonth(navigation.month)}</h2>
        <Button variant="outline" data-testid="calendar-previous" onclick={() => step(-1)}>Previous</Button>
        <Button variant="outline" data-testid="calendar-today" onclick={() => (navigation.month = monthOf(now))}>Today</Button>
        <Button variant="outline" data-testid="calendar-next" onclick={() => step(1)}>Next</Button>
      </div>
      <div class="grid grid-cols-7 gap-1">
        {#each WEEKDAYS as weekday (weekday)}
          <span class="text-xs text-muted-foreground">{weekday}</span>
        {/each}
        {#each days as { day, items } (day)}
          <div
            class={['min-h-24 min-w-0 rounded-lg border p-1', day === now ? 'border-primary' : 'border-border']}
            aria-current={day === now ? 'date' : undefined}
            data-testid="calendar-day"
            data-day={day}
          >
            <span class={['text-xs', day === now && 'text-primary font-semibold', monthOf(day) !== navigation.month && 'text-muted-foreground']}>
              {Number(day.slice(8))}
            </span>
            <ul class="grid gap-1">
              {#each expanded === day ? items : items.slice(0, SHOWN) as item (`${item.kind}-${item.sourceId}`)}
                <li class="min-w-0">
                  <button
                    type="button"
                    class={['hover:bg-accent block w-full cursor-pointer truncate rounded px-1 text-left text-xs', item.done && 'text-muted-foreground']}
                    title="{item.contactName}: {item.text}"
                    data-testid="calendar-item"
                    data-contact-name={item.contactName}
                    onclick={() => openItem(item)}
                  >
                    {item.contactName}: {item.text}
                  </button>
                </li>
              {/each}
            </ul>
            {#if expanded !== day && items.length > SHOWN}
              <button type="button" class="cursor-pointer px-1 text-xs text-muted-foreground" onclick={() => (expanded = day)}>
                +{items.length - SHOWN} more
              </button>
            {/if}
          </div>
        {/each}
      </div>
    </Card.Root>
  </div>
</section>
