<script lang="ts">
  import {
    ChevronDown,
    ChevronLeft,
    ChevronRight,
    Clock,
    Download,
    LayoutGrid,
    List,
    Plus,
    Star,
    Upload,
    Users,
    UserPlus,
  } from '@lucide/svelte';
  import { DropdownMenu } from 'bits-ui';
  import { Button } from '$lib/components/ui/button';
  import { formatTimeSince } from '../lib/dates';
  import {
    CARD_HEIGHT,
    CARD_WIDTH,
    home,
    homeView,
    ROW_HEIGHT,
    type Filter,
    type Layout,
    type Sort,
  } from '../lib/home.svelte';
  import { fullName, type Contact } from '../lib/repo/contacts';
  import Avatar from './Avatar.svelte';
  import ContactMenu from './ContactMenu.svelte';
  import IconButton from './IconButton.svelte';

  let {
    contacts,
    selectedId,
    now,
    page,
    onselect,
    onadd,
    onpage,
    onchange,
    onimport,
    onexport,
    onfavourite,
  }: {
    contacts: Contact[];
    selectedId: number | null;
    now: Date;
    page: number | null;
    onselect: (id: number) => void;
    onadd: () => void;
    onpage: (page: number | null) => void;
    /** A row's menu changed a contact, so the list is read again. */
    onchange: () => void | Promise<void>;
    onimport: (file: File) => void | Promise<void>;
    onexport: () => void | Promise<void>;
    onfavourite: (contact: Contact) => void | Promise<void>;
  } = $props();

  let importField = $state<HTMLInputElement | null>(null);

  function picked(event: Event) {
    const field = event.currentTarget as HTMLInputElement;
    const file = field.files?.[0];
    // Cleared, so choosing the same file again imports it again.
    field.value = '';
    if (file) void onimport(file);
  }

  // The list measures itself, so a page holds as many rows or cards as fit. A
  // size of 0 means the list is not laid out yet, so everything shows until it
  // is. Home owns the page the arrows asked for, and null means the page that
  // holds the panel's contact. A new size, chip, sort or layout asks for that
  // page again.
  let measuredHeight = $state(0);
  let measuredWidth = $state(0);

  const view = $derived(
    homeView(contacts, selectedId, {
      listHeight: measuredHeight || Infinity,
      listWidth: measuredWidth || Infinity,
      filter: home.chip,
      sort: home.sort,
      layout: home.layout,
      now,
      page,
    }),
  );

  function measuredTall(height: number) {
    if (measuredHeight !== 0 && height !== measuredHeight) onpage(null);
    measuredHeight = height;
  }

  // Only the grid's pages depend on the width.
  function measuredWide(width: number) {
    if (home.layout === 'grid' && measuredWidth !== 0 && width !== measuredWidth) onpage(null);
    measuredWidth = width;
  }

  function pickChip(chip: Filter) {
    home.chip = chip;
    onpage(null);
  }

  function pickSort(sort: Sort) {
    home.sort = sort;
    onpage(null);
  }

  function pickLayout(layout: Layout) {
    home.layout = layout;
    onpage(null);
  }

  const chips = [
    { id: 'all', label: 'All', icon: Users, empty: '' },
    { id: 'recent', label: 'Recent', icon: Clock, empty: 'No contacts viewed in the last 30 days' },
    { id: 'favourites', label: 'Favourites', icon: Star, empty: 'No favourites yet' },
    { id: 'groups', label: 'Groups', icon: Users, empty: '' },
  ] as const;

  const chip = $derived(chips.find(({ id }) => id === home.chip)!);

  const sorts = [
    { id: 'viewed', label: 'Recently viewed' },
    { id: 'name', label: 'Name' },
    { id: 'added', label: 'Recently added' },
  ] as const;

  const sortLabel = $derived(sorts.find(({ id }) => id === home.sort)!.label);
</script>

{#snippet importButton()}
  <Button variant="outline" data-testid="import-contacts" onclick={() => importField?.click()}><Download aria-hidden="true" />Import</Button>
{/snippet}

{#snippet star(contact: Contact)}
  {#if contact.is_favourite === 1}
    <Star class="size-3.5 shrink-0 fill-current text-primary" aria-label="Favourite" data-testid="contact-row-star" />
  {/if}
{/snippet}

<section class="flex min-h-0 min-w-0 flex-1 flex-col" data-testid="contacts-column">
  <input type="file" accept=".vcf" class="hidden" data-testid="import-contacts-file" bind:this={importField} onchange={picked} />
  {#if contacts.length === 0}
    <div class="flex flex-1 flex-col items-start gap-3" data-testid="contacts-empty">
      <p class="text-sm text-muted-foreground">No contacts yet. Add the first one.</p>
      <div class="flex gap-2">
        <Button data-testid="add-contact" onclick={onadd}><Plus aria-hidden="true" />Add contact</Button>
        {@render importButton()}
      </div>
    </div>
  {:else}
    <div class="mb-3 flex items-center gap-2">
      {#each chips as option (option.id)}
        <Button
          variant={home.chip === option.id ? 'secondary' : 'ghost'}
          aria-pressed={home.chip === option.id}
          data-testid="chip-{option.id}"
          onclick={() => pickChip(option.id)}
        >
          <option.icon aria-hidden="true" />{option.label}
        </Button>
      {/each}
      <div class="ml-auto flex items-center gap-1">
        <IconButton label="List view" variant={home.layout === 'list' ? 'secondary' : 'ghost'} aria-pressed={home.layout === 'list'} onclick={() => pickLayout('list')}>
          <List aria-hidden="true" />
        </IconButton>
        <IconButton label="Grid view" variant={home.layout === 'grid' ? 'secondary' : 'ghost'} aria-pressed={home.layout === 'grid'} onclick={() => pickLayout('grid')}>
          <LayoutGrid aria-hidden="true" />
        </IconButton>
      </div>
    </div>

    <div class="mb-2 flex items-center justify-between">
      <h2 class="text-base font-semibold">{home.chip === 'all' ? 'All contacts' : chip.label} ({view.count})</h2>
      <DropdownMenu.Root>
        <DropdownMenu.Trigger>
          {#snippet child({ props })}
            <Button {...props} variant="outline" size="sm" data-testid="sort">Sort: {sortLabel}<ChevronDown aria-hidden="true" /></Button>
          {/snippet}
        </DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content
            side="bottom"
            align="end"
            sideOffset={4}
            class="z-50 min-w-44 rounded-xl border border-border bg-popover p-1 text-popover-foreground shadow-lg"
            data-testid="sort-menu"
          >
            {#each sorts as option (option.id)}
              <DropdownMenu.Item
                class="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-sm outline-none data-highlighted:bg-accent"
                data-testid="sort-{option.id}"
                onSelect={() => pickSort(option.id)}
              >
                {option.label}
              </DropdownMenu.Item>
            {/each}
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
    </div>

    <ul
      class="min-h-0 flex-1 overflow-hidden"
      data-testid="contacts-list"
      bind:clientHeight={null, measuredTall}
      bind:clientWidth={null, measuredWide}
    >
      {#if view.count === 0}
        <li class="text-sm text-muted-foreground">{chip.empty}</li>
      {/if}
      {#each view.lines as line ('heading' in line ? line.heading : line.contacts[0].id)}
        {#if 'heading' in line}
          <li class="flex items-end px-3 pb-2" style:height="{ROW_HEIGHT}px">
            <h3 class="text-sm font-semibold text-muted-foreground" data-testid="group-heading">{line.heading}</h3>
          </li>
        {:else if home.layout === 'list'}
          {@const contact = line.contacts[0]}
          {@const selected = contact.id === selectedId}
          <!-- The row's own button gives the keyboard a way in. The row also takes the click, so the whole width selects. -->
          <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
          <li
            class="border-border flex cursor-pointer items-center gap-3 rounded-lg border px-3 transition-colors hover:bg-accent {selected
              ? 'bg-accent border-primary'
              : 'border-transparent'}"
            style:height="{ROW_HEIGHT}px"
            data-testid="contact-row"
            data-contact-name={fullName(contact)}
            aria-current={selected ? 'true' : undefined}
            onclick={() => onselect(contact.id)}
          >
            <button type="button" class="flex min-w-0 flex-1 cursor-pointer items-center gap-3 text-left">
              <Avatar picture={contact.picture} name={fullName(contact)} size={40} />
              <span class="min-w-0 flex-1">
                <span class="flex items-center gap-1">
                  <span class="truncate text-sm font-medium">{fullName(contact)}</span>
                  {@render star(contact)}
                </span>
                <span class="block truncate text-xs text-muted-foreground" data-testid="contact-row-email">{contact.email ?? ''}</span>
              </span>
              <span class="shrink-0 text-xs text-muted-foreground" data-testid="contact-row-time">{formatTimeSince(contact.last_viewed_at, now)}</span>
            </button>
            {#if selected}
              <ContactMenu {contact} {onchange} {onfavourite} />
            {:else}
              <ChevronRight class="size-4 shrink-0 text-muted-foreground" aria-hidden="true" data-testid="contact-row-chevron" />
            {/if}
          </li>
        {:else}
          <li
            class="grid"
            style:height="{CARD_HEIGHT}px"
            style:grid-template-columns={Number.isFinite(view.columns)
              ? `repeat(${view.columns}, minmax(0, 1fr))`
              : `repeat(auto-fill, minmax(${CARD_WIDTH}px, 1fr))`}
          >
            {#each line.contacts as contact (contact.id)}
              {@const selected = contact.id === selectedId}
              <div class="min-w-0 p-1">
                <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
                <div
                  class="relative h-full cursor-pointer rounded-lg border transition-colors hover:bg-accent {selected
                    ? 'bg-accent border-primary'
                    : 'border-border'}"
                  data-testid="contact-card"
                  data-contact-name={fullName(contact)}
                  aria-current={selected ? 'true' : undefined}
                  onclick={() => onselect(contact.id)}
                >
                  <button type="button" class="flex h-full w-full cursor-pointer flex-col items-center justify-center gap-1 px-3">
                    <Avatar picture={contact.picture} name={fullName(contact)} size={48} />
                    <span class="flex max-w-full items-center gap-1">
                      <span class="truncate text-sm font-medium">{fullName(contact)}</span>
                      {@render star(contact)}
                    </span>
                    <span class="block max-w-full truncate text-xs text-muted-foreground">{contact.email ?? ''}</span>
                    <span class="text-xs text-muted-foreground">{formatTimeSince(contact.last_viewed_at, now)}</span>
                  </button>
                  {#if selected}
                    <span class="absolute top-1 right-1"><ContactMenu {contact} {onchange} {onfavourite} /></span>
                  {/if}
                </div>
              </div>
            {/each}
          </li>
        {/if}
      {/each}
    </ul>

    <div class="mt-3 flex items-center gap-2">
      <span class="text-sm text-muted-foreground" data-testid="contact-count">{contacts.length} {contacts.length === 1 ? 'contact' : 'contacts'}</span>
      <Button variant="outline" data-testid="add-contact" onclick={onadd}><UserPlus aria-hidden="true" />Add contact</Button>
      {@render importButton()}
      <Button variant="outline" data-testid="export-contacts" onclick={onexport}><Upload aria-hidden="true" />Export</Button>
      <div class="ml-auto flex items-center gap-1">
        <IconButton label="Previous page" disabled={view.page <= 1} onclick={() => onpage(view.page - 1)}><ChevronLeft aria-hidden="true" /></IconButton>
        <span class="px-2 text-sm" data-testid="pager">{view.page} / {view.pages}</span>
        <IconButton label="Next page" disabled={view.page >= view.pages} onclick={() => onpage(view.page + 1)}><ChevronRight aria-hidden="true" /></IconButton>
      </div>
    </div>
  {/if}
</section>
