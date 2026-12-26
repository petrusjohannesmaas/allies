<script lang="ts">
  import { HomeHeader } from '$lib/components/shell';
  import { openSettings } from '$lib/navigation.svelte';
  import { settings } from '$lib/settings.svelte';
  import ContactForm from '../components/ContactForm.svelte';
  import ContactList from '../components/ContactList.svelte';
  import ContactPanel from '../components/ContactPanel.svelte';
  import FollowUps from '../components/FollowUps.svelte';
  import SearchBox from '../components/SearchBox.svelte';
  import { db } from '../lib/db';
  import { home, pickContact } from '../lib/home.svelte';
  import { chooseSavePath, writeTextFile } from '../lib/platform';
  import { contactsForExport, importContacts } from '../lib/repo/contact-import';
  import { IMAGE_EXTENSIONS, pictureStore, pictureUrl } from '../lib/repo/pictures';
  import {
    addContactWithPicture,
    getContactCard,
    listContacts,
    setFavourite,
    type Contact,
    type ContactCard,
    type ContactFormResult,
  } from '../lib/repo/contacts';
  import { decodeVcards, writeVcards } from '../lib/vcard';

  // Home is the contact list beside a panel that always shows one contact,
  // under the shared header.
  let contacts = $state<Contact[]>([]);
  let loaded = $state(false);
  let now = $state(new Date());
  let card = $state<ContactCard | null>(null);
  let mode = $state<'list' | 'add'>('list');
  let failure = $state('');
  // What the line under the header says: how the last import went, or why an
  // import, export or favourite mark failed.
  let homeMessage = $state('');
  let homeFailure = $state('');
  // The page the arrows asked for. It lives here so it survives the Add contact
  // form replacing the list, and null means the page that holds the panel's contact.
  let requestedPage = $state<number | null>(null);

  $effect(() => {
    void reload();
  });

  // The profile picture as a blob URL, handed back when the picture changes or
  // Home goes away. A file that cannot be read leaves the initials.
  let photoUrl = $state<string | null>(null);

  $effect(() => {
    const name = settings.profile.picture;
    if (!name) return;
    let url: string | undefined;
    let cancelled = false;
    pictureStore
      .read(name)
      .then((bytes) => {
        if (cancelled) return;
        url = pictureUrl(bytes, IMAGE_EXTENSIONS[name.split('.').pop() ?? ''] ?? 'application/octet-stream');
        photoUrl = url;
      })
      .catch(() => {});
    return () => {
      cancelled = true;
      photoUrl = null;
      if (url) URL.revokeObjectURL(url);
    };
  });

  // The panel's card follows the remembered contact.
  $effect(() => {
    const id = home.selectedId;
    if (id === null) {
      card = null;
      return;
    }
    void (async () => {
      const found = await getContactCard(await db(), id);
      if (id === home.selectedId) card = found;
    })();
  });

  async function reload() {
    const found = await listContacts(await db());
    now = new Date();
    contacts = found;
    // The panel's contact is picked once per app start, and again when the
    // remembered one is gone. The contacts change only here.
    home.selectedId = pickContact(found, home.selectedId)?.id ?? null;
    loaded = true;
  }

  async function save({ input, picture }: ContactFormResult) {
    failure = '';
    try {
      home.selectedId = await addContactWithPicture(await db(), input, picture);
      await reload();
      requestedPage = null;
      mode = 'list';
    } catch (error) {
      failure = error instanceof Error ? error.message : String(error);
    }
  }

  async function importFile(file: File) {
    homeMessage = '';
    homeFailure = '';
    try {
      const text = decodeVcards(new Uint8Array(await file.arrayBuffer()));
      const { added, skipped } = await importContacts(await db(), text);
      await reload();
      requestedPage = null;
      homeMessage = `${added} added and ${skipped} skipped.`;
    } catch (error) {
      homeFailure = error instanceof Error ? error.message : String(error);
    }
  }

  async function exportFile() {
    homeMessage = '';
    homeFailure = '';
    try {
      const path = await chooseSavePath('contacts', 'vcf');
      if (path === null) return;
      await writeTextFile(path, writeVcards(await contactsForExport(await db())));
    } catch (error) {
      homeFailure = error instanceof Error ? error.message : String(error);
    }
  }

  async function toggleFavourite(contact: Contact) {
    homeMessage = '';
    homeFailure = '';
    try {
      await setFavourite(await db(), contact.id, contact.is_favourite !== 1);
      await reload();
    } catch (error) {
      homeFailure = error instanceof Error ? error.message : String(error);
    }
  }

  function toggleTheme() {
    void settings.setTheme(settings.resolvedTheme === 'dark' ? 'light' : 'dark');
  }
</script>

<div class="flex h-full min-h-0 flex-col px-6 pt-6 pb-6" data-testid="screen-home">
  <HomeHeader
    dark={settings.resolvedTheme === 'dark'}
    ontoggletheme={toggleTheme}
    profile={{ name: settings.profile.name, subtitle: settings.profile.subtitle, photoUrl }}
    onopenprofile={() => openSettings('profile')}
  >
    {#snippet special()}
      <FollowUps {contacts} />
    {/snippet}
    <div class="w-full max-w-md">
      <SearchBox />
    </div>
  </HomeHeader>

  {#if homeFailure}
    <p class="mt-3 text-sm text-destructive" role="alert" data-testid="home-failure">{homeFailure}</p>
  {:else if homeMessage}
    <p class="mt-3 text-sm text-muted-foreground" role="status" data-testid="home-message">{homeMessage}</p>
  {/if}

  {#if loaded}
    <div class="mt-4 flex min-h-0 flex-1 gap-4">
      {#if mode === 'add'}
        <div class="min-w-0 flex-1">
          {#if failure}
            <p class="mb-3 text-sm text-destructive" role="alert" data-testid="contacts-failure">{failure}</p>
          {/if}
          <div class="max-w-sm">
            <ContactForm onsave={save} oncancel={() => (mode = 'list')} />
          </div>
        </div>
      {:else}
        <ContactList
          {contacts}
          selectedId={home.selectedId}
          {now}
          page={requestedPage}
          onselect={(id) => (home.selectedId = id)}
          onadd={() => (mode = 'add')}
          onpage={(page) => (requestedPage = page)}
          onchange={reload}
          onimport={importFile}
          onexport={exportFile}
          onfavourite={toggleFavourite}
        />
      {/if}
      <ContactPanel {card} />
    </div>
  {/if}
</div>
