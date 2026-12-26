<script lang="ts">
  import { Bell } from '@lucide/svelte';
  import { Popover } from 'bits-ui';
  import { HeaderButton } from '$lib/components/shell';
  import { Button } from '$lib/components/ui/button';
  import { openContact, openMission } from '$lib/navigation.svelte';
  import { formatDate, today } from '../lib/dates';
  import { db } from '../lib/db';
  import { listFollowUps, markDone, type AgendaItem } from '../lib/repo/agenda';
  import type { Contact } from '../lib/repo/contacts';

  // The bell on Home. It has a dot while something is due and not marked as
  // done, and a click lists those items, the oldest first.
  let { contacts }: { contacts: Contact[] } = $props();

  let items = $state<AgendaItem[]>([]);
  let loaded = $state(false);
  let open = $state(false);
  let failure = $state('');
  let anchor = $state<HTMLElement | null>(null);

  $effect(() => {
    // Read again when the contacts change, which can add or remove an item.
    void contacts;
    void reload();
  });

  async function reload() {
    items = await listFollowUps(await db(), today());
    loaded = true;
  }

  /** A failure in the database must say so rather than silently do nothing. */
  async function done(item: AgendaItem) {
    failure = '';
    try {
      await markDone(await db(), item);
      await reload();
    } catch (error) {
      failure = error instanceof Error ? error.message : String(error);
    }
  }

  function toggle() {
    failure = '';
    open = !open;
  }

  function show(item: AgendaItem) {
    open = false;
    if (item.kind === 'mission') openMission(item.contactId, item.sourceId);
    else openContact(item.contactId);
  }

  // The bell closes the list itself, so a click on it is not a click outside.
  function keepOpenOnBell(event: Event) {
    if (anchor?.contains(event.target as Node)) event.preventDefault();
  }
</script>

<span bind:this={anchor} class="inline-flex">
  <HeaderButton label="Notifications" testid="notifications" dot={items.length > 0} onclick={toggle}>
    <Bell size={20} strokeWidth={1.8} aria-hidden="true" />
  </HeaderButton>
</span>

<Popover.Root bind:open>
  <Popover.Portal>
    <Popover.Content
      customAnchor={anchor}
      onInteractOutside={keepOpenOnBell}
      side="bottom"
      align="end"
      sideOffset={8}
      class="z-50 max-h-96 w-80 overflow-y-auto rounded-xl border border-border bg-popover p-2 text-popover-foreground shadow-lg"
      data-testid="follow-ups"
    >
      {#if failure}
        <p class="px-2 py-1.5 text-sm text-destructive" role="alert">{failure}</p>
      {/if}
      {#if items.length > 0}
        <ul>
          {#each items as item (`${item.kind}-${item.sourceId}`)}
            <li class="flex items-center gap-2" data-testid="follow-up" data-text={item.text}>
              <button
                type="button"
                class="min-w-0 flex-1 cursor-pointer rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-(color:--accent-bg)/12"
                data-testid="open-follow-up"
                onclick={() => show(item)}
              >
                <span class="block truncate text-sm font-medium" data-testid="follow-up-contact">{item.contactName}</span>
                <span class="block truncate text-sm" data-testid="follow-up-text">{item.text}</span>
                <span class="block text-xs text-muted-foreground" data-testid="follow-up-date">{formatDate(item.day)}</span>
              </button>
              <Button variant="outline" size="sm" data-testid="follow-up-done" onclick={() => done(item)}>Done</Button>
            </li>
          {/each}
        </ul>
      {:else if loaded}
        <p class="px-2 py-1.5 text-sm text-muted-foreground" data-testid="follow-ups-empty">Nothing to follow up</p>
      {/if}
    </Popover.Content>
  </Popover.Portal>
</Popover.Root>
