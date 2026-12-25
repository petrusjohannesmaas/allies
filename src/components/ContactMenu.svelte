<script lang="ts">
  import { MoreHorizontal, Star, Trash2, User, X } from '@lucide/svelte';
  import { AlertDialog, DropdownMenu } from 'bits-ui';
  import { Button } from '$lib/components/ui/button';
  import { db } from '../lib/db';
  import { openContact } from '../lib/navigation.svelte';
  import { deleteContact, fullName, setFavourite, type Contact } from '../lib/repo/contacts';

  // The "⋯" on the selected row of Home.
  let { contact, onchange }: { contact: Contact; onchange: () => void | Promise<void> } = $props();

  let confirming = $state(false);
  let failure = $state('');

  const favourite = $derived(contact.is_favourite === 1);

  const item =
    'flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-sm outline-none data-highlighted:bg-accent [&>svg]:size-4';

  async function toggleFavourite() {
    await setFavourite(await db(), contact.id, !favourite);
    await onchange();
  }

  /** A failure in the database must say so rather than silently do nothing. */
  async function remove() {
    failure = '';
    try {
      await deleteContact(await db(), contact);
      confirming = false;
      await onchange();
    } catch (error) {
      failure = error instanceof Error ? error.message : String(error);
    }
  }
</script>

<!-- The row selects on click, so a click on the button stops here. -->
<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<span class="inline-flex shrink-0" onclick={(event) => event.stopPropagation()}>
  <DropdownMenu.Root>
    <DropdownMenu.Trigger>
      {#snippet child({ props })}
        <Button {...props} variant="ghost" size="icon" aria-label="More actions" title="More actions" data-testid="contact-row-menu">
          <MoreHorizontal aria-hidden="true" />
        </Button>
      {/snippet}
    </DropdownMenu.Trigger>
    <DropdownMenu.Portal>
      <DropdownMenu.Content
        side="bottom"
        align="end"
        sideOffset={4}
        class="z-50 min-w-52 rounded-xl border border-border bg-popover p-1 text-popover-foreground shadow-lg"
        data-testid="row-menu"
      >
        <DropdownMenu.Item class={item} data-testid="row-profile" onSelect={() => openContact(contact.id)}>
          <User aria-hidden="true" />View full profile
        </DropdownMenu.Item>
        <DropdownMenu.Item class={item} data-testid="row-favourite" onSelect={toggleFavourite}>
          <Star aria-hidden="true" />{favourite ? 'Remove from favourites' : 'Mark as favourite'}
        </DropdownMenu.Item>
        <DropdownMenu.Item class="{item} text-destructive" data-testid="row-delete" onSelect={() => (confirming = true)}>
          <Trash2 aria-hidden="true" />Delete
        </DropdownMenu.Item>
      </DropdownMenu.Content>
    </DropdownMenu.Portal>
  </DropdownMenu.Root>
</span>

<AlertDialog.Root bind:open={confirming} onOpenChange={() => (failure = '')}>
  <AlertDialog.Portal>
    <AlertDialog.Overlay class="fixed inset-0 z-50 bg-black/50" />
    <AlertDialog.Content
      class="fixed top-1/2 left-1/2 z-50 grid w-80 -translate-x-1/2 -translate-y-1/2 gap-4 rounded-xl border border-border bg-popover p-4 text-popover-foreground shadow-lg"
      data-testid="row-delete-dialog"
    >
      <AlertDialog.Title class="text-base font-semibold">Delete {fullName(contact)}?</AlertDialog.Title>
      {#if failure}
        <p class="text-sm text-destructive" role="alert">{failure}</p>
      {/if}
      <div class="flex justify-end gap-2">
        <AlertDialog.Cancel>
          {#snippet child({ props })}
            <Button {...props} variant="outline" data-testid="row-cancel-delete"><X aria-hidden="true" />Cancel</Button>
          {/snippet}
        </AlertDialog.Cancel>
        <Button variant="destructive" data-testid="row-confirm-delete" onclick={remove}><Trash2 aria-hidden="true" />Delete</Button>
      </div>
    </AlertDialog.Content>
  </AlertDialog.Portal>
</AlertDialog.Root>
