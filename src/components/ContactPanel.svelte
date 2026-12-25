<script lang="ts">
  import { Calendar, Info, Mail, MapPin, MessageSquare, Pencil, Phone, StickyNote, User, Video } from '@lucide/svelte';
  import { Button } from '$lib/components/ui/button';
  import * as Card from '$lib/components/ui/card';
  import { labelFor } from '../lib/categories';
  import { dayOf, formatDate } from '../lib/dates';
  import { openContact, openInteractionForm } from '../lib/navigation.svelte';
  import { openLink } from '../lib/platform';
  import { fullName, type Contact, type ContactCard } from '../lib/repo/contacts';
  import type { InteractionKind } from '../lib/repo/interactions';
  import { whatsappLink } from '../lib/whatsapp';
  import Avatar from './Avatar.svelte';
  import IconButton from './IconButton.svelte';

  let { card }: { card: ContactCard | null } = $props();

  /** The buttons that open the WhatsApp chat, each with the kind of interaction it is logged as. */
  const chatActions: { label: string; icon: typeof Mail; kind: InteractionKind }[] = [
    { label: 'Message', icon: MessageSquare, kind: 'message' },
    { label: 'Call', icon: Phone, kind: 'call' },
    { label: 'Video', icon: Video, kind: 'video' },
  ];

  /** Why the last link did not open, kept with its contact so it goes when the panel changes. */
  let failure = $state<{ contactId: number; message: string } | null>(null);

  /** A button of the panel. It is disabled when there is nothing to open, and says why. */
  interface Action {
    label: string;
    icon: typeof Mail;
    reason: string | undefined;
    run: () => void;
  }

  function actionsFor(contact: Contact): Action[] {
    const chat = contact.phone ? whatsappLink(contact.phone) : null;
    const noChat = !contact.phone
      ? 'No phone number. Add one with its country code.'
      : chat === null
        ? 'This number needs a country code. Start it with +, 00 or 0.'
        : undefined;
    return [
      ...chatActions.map(({ label, icon, kind }) => ({
        label,
        icon,
        reason: noChat,
        run: () => void openThen(contact.id, chat!, () => openInteractionForm({ contactId: contact.id, kind })),
      })),
      {
        label: 'Email',
        icon: Mail,
        reason: contact.email ? undefined : 'No email address',
        run: () => void openThen(contact.id, `mailto:${contact.email}`),
      },
    ];
  }

  async function openThen(contactId: number, url: string, then?: () => void) {
    failure = null;
    try {
      await openLink(url);
      then?.();
    } catch (error) {
      failure = { contactId, message: error instanceof Error ? error.message : String(error) };
    }
  }
</script>

<aside class="flex h-full min-h-0 w-80 shrink-0 flex-col gap-3" aria-label="Selected contact">
  {#if card === null}
    <Card.Root class="items-center p-6 text-center" data-testid="contact-panel-empty">
      <User class="size-8 text-muted-foreground" aria-hidden="true" />
      <p class="text-sm text-muted-foreground">No contact to show. Add one to see their details here.</p>
    </Card.Root>
  {:else}
    {@const contact = card.contact}
    <div class="flex min-h-0 flex-col gap-3 overflow-y-auto [&>*]:shrink-0" data-testid="contact-panel">
      <Card.Root class="relative items-center gap-2 p-4">
        <div class="absolute top-2 right-2"><IconButton label="Edit contact" onclick={() => openContact(contact.id, 'header')}><Pencil aria-hidden="true" /></IconButton></div>
        <Avatar picture={contact.picture} name={fullName(contact)} size={96} />
        <h2 class="text-lg font-semibold" data-testid="panel-name">{fullName(contact)}</h2>
        <p class="text-sm text-muted-foreground">{contact.email ?? 'No email'}</p>
        <span class="rounded-full bg-accent px-3 py-0.5 text-xs font-medium" data-testid="panel-category">{labelFor(contact.category)}</span>
        <div class="mt-2 grid w-full grid-cols-4 gap-2">
          {#each actionsFor(contact) as action (action.label)}
            <!-- A disabled button takes no pointer events, so the wrapper carries the tooltip. -->
            <span class="grid" title={action.reason}>
              <Button
                variant="outline"
                class="h-14 flex-col gap-1 text-xs"
                data-testid="action-{action.label.toLowerCase()}"
                disabled={action.reason !== undefined}
                onclick={action.run}
              >
                <action.icon aria-hidden="true" />{action.label}
              </Button>
            </span>
          {/each}
        </div>
        {#if failure?.contactId === contact.id}
          <p class="text-sm text-destructive" role="alert" data-testid="panel-failure">{failure.message}</p>
        {/if}
      </Card.Root>

      <Card.Root class="gap-2 p-4">
        <div class="flex items-center justify-between">
          <h3 class="flex items-center gap-2 text-sm font-semibold"><Info class="size-4" aria-hidden="true" />About</h3>
          <IconButton label="Edit About" onclick={() => openContact(contact.id, 'header')}><Pencil aria-hidden="true" /></IconButton>
        </div>
        <dl class="grid gap-2 text-sm">
          <div class="flex gap-3"><User class="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" /><div class="min-w-0"><dt class="text-xs text-muted-foreground">Full name</dt><dd class="truncate">{fullName(contact)}</dd></div></div>
          <div class="flex gap-3"><Mail class="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" /><div class="min-w-0"><dt class="text-xs text-muted-foreground">Email</dt><dd class="truncate">{contact.email ?? 'No email'}</dd></div></div>
          <div class="flex gap-3"><Phone class="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" /><div class="min-w-0"><dt class="text-xs text-muted-foreground">Phone</dt><dd class="truncate">{contact.phone ?? 'No phone'}</dd></div></div>
          <div class="flex gap-3"><MapPin class="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" /><div class="min-w-0"><dt class="text-xs text-muted-foreground">Location</dt><dd class="truncate">{card.location ?? 'No location'}</dd></div></div>
          <div class="flex gap-3"><Calendar class="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" /><div class="min-w-0"><dt class="text-xs text-muted-foreground">Joined</dt><dd>{formatDate(dayOf(contact.created_at))}</dd></div></div>
        </dl>
      </Card.Root>

      <Card.Root class="gap-2 p-4">
        <div class="flex items-center justify-between">
          <h3 class="flex items-center gap-2 text-sm font-semibold"><StickyNote class="size-4" aria-hidden="true" />Notes</h3>
          <IconButton label="Edit Notes" onclick={() => openContact(contact.id, 'notes')}><Pencil aria-hidden="true" /></IconButton>
        </div>
        <p class="line-clamp-4 text-sm {card.note ? '' : 'text-muted-foreground italic'}" data-testid="panel-note">{card.note ?? 'No notes yet'}</p>
      </Card.Root>

      <Button data-testid="view-full-profile" onclick={() => card && openContact(card.contact.id)}>View full profile</Button>
    </div>
  {/if}
</aside>
