<script lang="ts">
  import { Trash2, X } from '@lucide/svelte';
  import { Button } from '$lib/components/ui/button';
  import * as Card from '$lib/components/ui/card';
  import IconButton from '../components/IconButton.svelte';
  import InteractionForm from '../components/InteractionForm.svelte';
  import { db } from '$lib/db';
  import { formatDate, formatMonth, monthOf } from '$lib/dates';
  import { goBack, navigation, openContact } from '$lib/navigation.svelte';
  import { listContacts, type Contact } from '$lib/repo/contacts';
  import {
    addInteraction,
    deleteInteraction,
    KIND_LABELS,
    listInteractions,
    type Interaction,
    type InteractionFilter,
    type InteractionInput,
  } from '$lib/repo/interactions';

  const chips: { filter: InteractionFilter; label: string }[] = [
    { filter: 'all', label: 'All' },
    { filter: 'calls', label: 'Calls' },
    { filter: 'activities', label: 'Activities' },
    { filter: 'emails', label: 'Emails' },
    { filter: 'messages', label: 'Messages' },
  ];

  let contacts = $state<Contact[] | null>(null);
  let rows = $state<Interaction[] | null>(null);
  let filter = $state<InteractionFilter>('all');
  /** The row whose delete button was clicked, waiting for the answer. */
  let confirming = $state('');
  let failure = $state('');

  $effect(() => {
    void (async () => {
      contacts = await listContacts(await db());
    })();
  });

  $effect(() => {
    void reload(filter);
  });

  async function reload(wanted: InteractionFilter) {
    rows = await listInteractions(await db(), wanted);
  }

  async function add(input: InteractionInput) {
    await addInteraction(await db(), input);
    // A form a contact button filled in is now logged, so it is no longer to be cancelled.
    navigation.interaction = null;
    await reload(filter);
  }

  async function remove(row: Interaction) {
    failure = '';
    try {
      await deleteInteraction(await db(), row.kind, row.source_id);
      confirming = '';
      await reload(filter);
    } catch (error) {
      failure = error instanceof Error ? error.message : String(error);
    }
  }

  const keyOf = (row: Interaction) => `${row.kind}-${row.source_id}`;
</script>

<section class="p-6" data-testid="screen-interactions">
  <h1 class="text-xl font-semibold">Interactions</h1>
  <p class="mt-2 text-sm text-muted-foreground">Every call, activity, email and message, newest first.</p>

  <div class="mt-4 grid gap-4">
    {#if contacts?.length === 0}
      <p class="text-sm text-muted-foreground" data-testid="interactions-no-contacts">Add a contact first, then log what you did together.</p>
    {:else if contacts}
      <Card.Root class="px-4">
        <h2 class="section-title">Add an interaction</h2>
        <InteractionForm {contacts} onsave={add} filled={navigation.interaction} oncancel={navigation.interaction ? goBack : undefined} />
      </Card.Root>
    {/if}

    <div class="flex items-center gap-2">
      {#each chips as chip (chip.filter)}
        <Button
          variant={filter === chip.filter ? 'secondary' : 'ghost'}
          aria-pressed={filter === chip.filter}
          data-testid="chip-{chip.filter}"
          onclick={() => (filter = chip.filter)}
        >
          {chip.label}
        </Button>
      {/each}
    </div>

    {#if failure}<p class="error" data-testid="interactions-failure">{failure}</p>{/if}

    {#if rows?.length === 0}
      <p class="text-sm text-muted-foreground" data-testid="interactions-empty">No interactions to show.</p>
    {:else if rows}
      <Card.Root class="px-4">
        <ul data-testid="interaction-list">
          {#each rows as row, index (keyOf(row))}
            {#if index === 0 || monthOf(rows[index - 1].day) !== monthOf(row.day)}
              <li class="text-sm font-semibold" data-testid="interaction-month">{formatMonth(monthOf(row.day))}</li>
            {/if}
            <li class="border-border flex items-start gap-3 border-t py-3" data-testid="interaction-row" data-kind={row.kind}>
              <div class="min-w-0 flex-1">
                <p class="text-xs text-muted-foreground" data-testid="interaction-kind-value">{KIND_LABELS[row.kind]}</p>
                <p class="mt-1 text-sm" data-testid="interaction-description-value">{row.description}</p>
                <p class="mt-1 text-xs text-muted-foreground" data-testid="interaction-date-value">{formatDate(row.day)}</p>
              </div>
              <Button variant="outline" size="sm" data-testid="interaction-contact-name" onclick={() => openContact(row.contact_id)}>
                {row.contact_name}
              </Button>
              {#if confirming === keyOf(row)}
                <span class="flex shrink-0 items-center gap-2">
                  <span class="text-sm">Delete?</span>
                  <Button variant="destructive" size="sm" data-testid="confirm-delete" onclick={() => remove(row)}><Trash2 aria-hidden="true" />Delete</Button>
                  <Button variant="outline" size="sm" data-testid="cancel-delete" onclick={() => (confirming = '')}><X aria-hidden="true" />Cancel</Button>
                </span>
              {:else}
                <IconButton
                  class="shrink-0 text-destructive hover:text-destructive"
                  label="Delete this interaction"
                  data-testid="delete-interaction"
                  onclick={() => (confirming = keyOf(row))}
                >
                  <Trash2 aria-hidden="true" />
                </IconButton>
              {/if}
            </li>
          {/each}
        </ul>
      </Card.Root>
    {/if}
  </div>
</section>
