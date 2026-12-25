<script lang="ts">
  import { Plus, X } from '@lucide/svelte';
  import { untrack } from 'svelte';
  import { Button } from '$lib/components/ui/button';
  import { Input } from '$lib/components/ui/input';
  import { Textarea } from '$lib/components/ui/textarea';
  import { ACTIVITY_CATEGORIES } from '$lib/activity-categories';
  import { labelFor } from '$lib/categories';
  import { today } from '$lib/dates';
  import { fieldClass } from '$lib/field';
  import type { InteractionDraft } from '$lib/navigation.svelte';
  import type { Contact } from '$lib/repo/contacts';
  import { INTERACTION_KINDS, KIND_LABELS, type InteractionInput, type InteractionKind } from '$lib/repo/interactions';
  import ContactSelect from './ContactSelect.svelte';

  let {
    contacts,
    onsave,
    filled = null,
    oncancel,
  }: {
    contacts: Contact[];
    onsave: (input: InteractionInput) => Promise<void>;
    /** What the form starts with. Later changes to it are ignored. */
    filled?: InteractionDraft | null;
    /** Given only when the form can be cancelled, which shows the button. */
    oncancel?: () => void;
  } = $props();

  let contactId = $state<number | null>(untrack(() => filled?.contactId ?? null));
  let kind = $state<InteractionKind>(untrack(() => filled?.kind ?? 'call'));
  let date = $state(today());
  let category = $state<string>(ACTIVITY_CATEGORIES[0]);
  let description = $state('');
  let failure = $state('');

  async function save() {
    if (contactId === null || date === '' || description.trim() === '') return;
    failure = '';
    try {
      await onsave({ contactId, kind, date, description, category });
      description = '';
      date = today();
    } catch (error) {
      failure = error instanceof Error ? error.message : String(error);
    }
  }
</script>

{#if failure}<p class="error mt-2" data-testid="interaction-failure">{failure}</p>{/if}

<form
  class="mt-3 grid grid-cols-3 gap-2"
  data-testid="interaction-form"
  onsubmit={(event) => {
    event.preventDefault();
    void save();
  }}
>
  <ContactSelect {contacts} testid="interaction-contact" bind:value={contactId} />
  <select class={fieldClass} aria-label="Kind" data-testid="interaction-kind" bind:value={kind}>
    {#each INTERACTION_KINDS as option (option)}
      <option value={option}>{KIND_LABELS[option]}</option>
    {/each}
  </select>
  <Input type="date" aria-label="Date" data-testid="interaction-date" bind:value={date} />
  {#if kind === 'activity'}
    <select class="{fieldClass} col-span-3" aria-label="Category" data-testid="interaction-category" bind:value={category}>
      {#each ACTIVITY_CATEGORIES as option (option)}
        <option value={option}>{labelFor(option)}</option>
      {/each}
    </select>
  {/if}
  <Textarea class="col-span-3" rows={2} aria-label="Description" data-testid="interaction-description" placeholder="What happened?" bind:value={description} />
  <div class="col-span-3 flex gap-2">
    <Button type="submit" data-testid="save-interaction"><Plus aria-hidden="true" />Add</Button>
    {#if oncancel}
      <Button variant="outline" data-testid="cancel-interaction" onclick={oncancel}><X aria-hidden="true" />Cancel</Button>
    {/if}
  </div>
</form>
