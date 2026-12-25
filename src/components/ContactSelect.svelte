<script lang="ts">
  import { fieldClass } from '$lib/field';
  import { fullName, type Contact } from '$lib/repo/contacts';

  let {
    contacts,
    value = $bindable(),
    testid,
  }: { contacts: Contact[]; value: number | null; testid: string } = $props();
</script>

<select class={fieldClass} aria-label="Contact" data-testid={testid} bind:value>
  <option value={null}>Choose a contact</option>
  {#each contacts as contact (contact.id)}
    <option value={contact.id}>{fullName(contact)}</option>
  {/each}
</select>
