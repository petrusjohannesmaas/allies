<script lang="ts">
  import { Select } from '$lib/components/shell';
  import { fullName, type Contact } from '$lib/repo/contacts';

  let {
    contacts,
    value = $bindable(),
    testid,
  }: { contacts: Contact[]; value: number | null; testid: string } = $props();
</script>

<Select aria-label="Contact" data-testid={testid} bind:value>
  <option value={null}>Choose a contact</option>
  {#each contacts as contact (contact.id)}
    <option value={contact.id}>{fullName(contact)}</option>
  {/each}
</Select>
