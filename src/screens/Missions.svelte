<script lang="ts">
  import { Button } from '$lib/components/ui/button';
  import * as Card from '$lib/components/ui/card';
  import Avatar from '../components/Avatar.svelte';
  import MissionForm from '../components/MissionForm.svelte';
  import { db } from '$lib/db';
  import { openMission } from '$lib/navigation.svelte';
  import { listContacts, type Contact } from '$lib/repo/contacts';
  import { addMission, listAllMissions, type ListedMission } from '$lib/repo/missions';

  type Status = 'open' | 'done';

  const chips: { status: Status; label: string }[] = [
    { status: 'open', label: 'Open' },
    { status: 'done', label: 'Done' },
  ];

  let contacts = $state<Contact[] | null>(null);
  let rows = $state<ListedMission[] | null>(null);
  let status = $state<Status>('open');
  /** Goes up after each added mission, which gives the form a clean start. */
  let added = $state(0);
  let failure = $state('');

  $effect(() => {
    void (async () => {
      contacts = await listContacts(await db());
    })();
  });

  $effect(() => {
    void reload(status);
  });

  async function reload(wanted: Status) {
    rows = await listAllMissions(await db(), wanted);
  }

  async function add(description: string, dueDate: string, contactId: number | null) {
    if (contactId === null) return;
    failure = '';
    try {
      await addMission(await db(), contactId, description, dueDate);
      added += 1;
      await reload(status);
    } catch (error) {
      failure = error instanceof Error ? error.message : String(error);
    }
  }
</script>

<section class="p-6" data-testid="screen-missions">
  <h1 class="text-xl font-semibold">Missions</h1>
  <p class="mt-2 text-sm text-muted-foreground">Every mission, soonest due date first.</p>

  <div class="mt-4 grid gap-4">
    {#if contacts?.length === 0}
      <p class="text-sm text-muted-foreground" data-testid="missions-no-contacts">Add a contact first, then plan a mission for them.</p>
    {:else if contacts}
      <Card.Root class="px-4">
        <h2 class="section-title">Add a mission</h2>
        {#if failure}<p class="error" data-testid="missions-failure">{failure}</p>{/if}
        {#key added}
          <MissionForm {contacts} onsave={add} />
        {/key}
      </Card.Root>
    {/if}

    <div class="flex items-center gap-2">
      {#each chips as chip (chip.status)}
        <Button
          variant={status === chip.status ? 'secondary' : 'ghost'}
          aria-pressed={status === chip.status}
          data-testid="chip-{chip.status}"
          onclick={() => (status = chip.status)}
        >
          {chip.label}
        </Button>
      {/each}
    </div>

    {#if rows?.length === 0}
      <p class="text-sm text-muted-foreground" data-testid="missions-empty">No {status} missions.</p>
    {:else if rows}
      <Card.Root class="px-4">
        <ul class="grid gap-1" data-testid="mission-list">
          {#each rows as mission (mission.id)}
            <li data-testid="mission-row">
              <button
                type="button"
                class="border-border hover:bg-accent flex w-full cursor-pointer items-center gap-3 rounded-lg border px-2 py-2 text-left transition-colors"
                data-testid="open-mission"
                onclick={() => openMission(mission.contact_id, mission.id)}
              >
                <Avatar picture={mission.picture} name={mission.contact_name} size={40} />
                <span class="min-w-0 flex-1">
                  <span class="block truncate text-sm" data-testid="mission-text">{mission.description}</span>
                  <span class="block text-xs text-muted-foreground" data-testid="mission-contact-name">{mission.contact_name}</span>
                </span>
                <span class="shrink-0 text-xs text-muted-foreground" data-testid="mission-due">
                  {#if mission.due_date}Due {mission.due_date}{:else}No due date{/if}
                </span>
                <span class="shrink-0 text-xs text-muted-foreground" data-testid="mission-progress">{mission.done} of {mission.total}</span>
              </button>
            </li>
          {/each}
        </ul>
      </Card.Root>
    {/if}
  </div>
</section>
