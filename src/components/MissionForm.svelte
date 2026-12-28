<script lang="ts">
  import FieldLabel from './FieldLabel.svelte';
  import { Label } from '$lib/components/ui/label';
  import { AlignLeft, CalendarDays, Plus, Save, User, X } from '@lucide/svelte';
  import { Button } from '$lib/components/ui/button';
  import { Input } from '$lib/components/ui/input';
  import type { Contact } from '$lib/repo/contacts';
  import { hasText, type Mission } from '$lib/repo/missions';
  import ContactSelect from './ContactSelect.svelte';

  // With a mission the form edits it. With contacts instead it adds one, for
  // the contact picked in the form.
  let {
    mission,
    contacts,
    onsave,
    oncancel,
  }: {
    mission?: Mission;
    contacts?: Contact[];
    onsave: (description: string, dueDate: string, contactId: number | null) => void | Promise<void>;
    oncancel?: () => void;
  } = $props();

  // The form lives only while the card is in edit mode, so the draft starts
  // from the saved values each time the pencil opens it.
  function initial() {
    return { description: mission?.description ?? '', due: mission?.due_date ?? '' };
  }

  const saved = initial();
  let description = $state(initial().description);
  let due = $state(initial().due);
  let contactId = $state<number | null>(null);

  const changed = $derived(description.trim() !== saved.description || due.trim() !== saved.due);
</script>

<form
  class={['grid gap-2', mission && 'pr-12']}
  data-testid="mission-details-form"
  onsubmit={(event) => {
    event.preventDefault();
    if (!hasText(description) || (contacts && contactId === null)) return;
    void onsave(description, due, contactId);
  }}
>
  {#if contacts}
    <Label class="block text-sm">
      <FieldLabel as="span" icon={User}>Contact</FieldLabel>
      <ContactSelect {contacts} testid="mission-contact" bind:value={contactId} />
    </Label>
  {/if}
  <Label class="block text-sm">
    <FieldLabel as="span" icon={AlignLeft}>Description</FieldLabel>
    <Input data-testid="mission-details-description" autocomplete="off" bind:value={description} />
  </Label>
  <Label class="block text-sm">
    <FieldLabel as="span" icon={CalendarDays}>Due date</FieldLabel>
    <Input type="date" data-testid="mission-details-due" bind:value={due} />
  </Label>
  <div class="flex gap-2">
    {#if contacts}
      <Button type="submit" data-testid="save-mission-details"><Plus aria-hidden="true" />Add mission</Button>
    {:else if changed && hasText(description)}
      <Button type="submit" data-testid="save-mission-details"><Save aria-hidden="true" />Save</Button>
    {/if}
    {#if oncancel}
      <Button variant="outline" data-testid="cancel-mission-details" onclick={oncancel}><X aria-hidden="true" />Cancel</Button>
    {/if}
  </div>
</form>
