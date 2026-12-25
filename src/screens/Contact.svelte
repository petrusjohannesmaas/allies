<script lang="ts">
  import { ArrowLeft, Trash2, X } from '@lucide/svelte';
  import { untrack } from 'svelte';
  import { Button } from '$lib/components/ui/button';
  import About from '../components/About.svelte';
  import Activities from '../components/Activities.svelte';
  import Addresses from '../components/Addresses.svelte';
  import Calls from '../components/Calls.svelte';
  import ContactHeader from '../components/ContactHeader.svelte';
  import Notes from '../components/Notes.svelte';
  import Reminders from '../components/Reminders.svelte';
  import { db, type Db } from '../lib/db';
  import { backLabel, goBack, navigation, type ContactPart } from '../lib/navigation.svelte';
  import { deleteContact, fullName, getContact, markViewed, updateContactWithPicture, type Contact, type ContactFormResult } from '../lib/repo/contacts';
  import { listTags } from '../lib/repo/details';

  let contact = $state<Contact | null>(null);
  let tags = $state<string[]>([]);
  let missing = $state(false);
  let confirming = $state(false);
  let failure = $state('');
  // The part the page was asked to open in edit mode.
  let part = $state<ContactPart | null>(null);

  // Opening a page is what counts as viewing a contact, which orders Home's
  // recent contacts. The effect reads only the id, so
  // it runs once per contact rather than on every reload.
  $effect(() => {
    const id = navigation.contactId;
    if (id === null) return;
    // Taken once, so coming back to the page does not reopen the editor.
    untrack(() => {
      part = navigation.edit;
      navigation.edit = null;
    });
    void (async () => {
      const connection = await db();
      await load(connection, id);
      await markViewed(connection, id);
    })();
  });

  async function load(connection: Db, id: number) {
    contact = await getContact(connection, id);
    tags = contact ? await listTags(connection, id) : [];
    missing = contact === null;
  }

  async function saveHeader({ input, picture }: ContactFormResult) {
    if (!contact) return;
    const connection = await db();
    await updateContactWithPicture(connection, contact, input, picture);
    await load(connection, contact.id);
  }

  /** A failure in the database must say so rather than silently do nothing. */
  async function remove() {
    if (!contact) return;
    failure = '';
    try {
      await deleteContact(await db(), contact);
      confirming = false;
      goBack();
    } catch (error) {
      failure = error instanceof Error ? error.message : String(error);
    }
  }
</script>

<section class="p-6" data-testid="screen-contact">
  {#if missing}
    <p class="text-sm text-muted-foreground" data-testid="contact-missing">That contact is gone.</p>
  {:else if contact}
    <div class="mb-4 flex items-center justify-between gap-2">
      <Button variant="outline" data-testid="back-to-contacts" onclick={goBack}><ArrowLeft aria-hidden="true" />{backLabel()}</Button>
      {#if confirming}
        <div class="flex items-center gap-2">
          <span class="text-sm">Delete {fullName(contact)}?</span>
          <Button variant="destructive" data-testid="confirm-delete" onclick={remove}><Trash2 aria-hidden="true" />Delete</Button>
          <Button variant="outline" data-testid="cancel-delete" onclick={() => (confirming = false)}><X aria-hidden="true" />Cancel</Button>
        </div>
      {:else}
        <Button variant="destructive" data-testid="delete-contact" onclick={() => (confirming = true)}><Trash2 aria-hidden="true" />Delete</Button>
      {/if}
    </div>
    {#if failure}
      <p class="mb-4 text-sm text-destructive" role="alert" data-testid="delete-failure">{failure}</p>
    {/if}

    <div class="mb-4">
      <ContactHeader {contact} {tags} onsave={saveHeader} startEditing={part === 'header'} />
    </div>

    <!-- The sketch's order, two cards to a row. The window is at least 1024 px wide, so there is no one-column layout. -->
    <div class="grid grid-cols-2 gap-4" data-testid="contact-grid">
      <About contactId={contact.id} />
      <Notes contactId={contact.id} startEditing={part === 'notes'} />
      <Calls contactId={contact.id} />
      <Activities contactId={contact.id} />
      <Addresses contactId={contact.id} />
      <Reminders contactId={contact.id} />
    </div>
  {/if}
</section>