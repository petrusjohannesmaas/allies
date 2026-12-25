<script lang="ts">
  import { ImagePlus } from '@lucide/svelte';
  import { Button } from '$lib/components/ui/button';
  import { Input } from '$lib/components/ui/input';
  import { Label } from '$lib/components/ui/label';
  import { ACCEPTED_TYPES, imageTypeOf, pictureUrl, type ChosenFile } from '$lib/repo/pictures';
  import { settings } from '$lib/settings.svelte';
  import Avatar from '../components/Avatar.svelte';

  let name = $state(settings.profile.name);
  let subtitle = $state(settings.profile.subtitle);
  // What Save does to the picture: undefined keeps it and null removes it.
  let picture = $state<ChosenFile | null | undefined>(undefined);
  let preview = $state<string | null>(null);
  let fileInput = $state<HTMLInputElement>();
  let error = $state('');
  let saved = $state(false);
  let saving = $state(false);

  const savedPicture = $derived(picture === undefined ? settings.profile.picture : '');
  const hasPicture = $derived(Boolean(picture || savedPicture));

  $effect(() => {
    if (!picture) {
      preview = null;
      return;
    }
    const url = pictureUrl(picture.bytes, picture.type);
    preview = url;
    return () => URL.revokeObjectURL(url);
  });

  async function choosePhoto(event: Event) {
    const field = event.currentTarget as HTMLInputElement;
    const file = field.files?.[0];
    if (!file) return;
    // Cleared so that choosing the same file again is a change.
    field.value = '';
    saved = false;

    const bytes = new Uint8Array(await file.arrayBuffer());
    const type = imageTypeOf(bytes);
    if (!type) {
      error = `"${file.name}" is not a PNG, JPEG, WebP or GIF image.`;
      return;
    }
    error = '';
    picture = { name: file.name, type, bytes };
  }

  function removePhoto() {
    picture = null;
    error = '';
    saved = false;
  }

  async function save(event: SubmitEvent) {
    event.preventDefault();
    saving = true;
    error = '';
    saved = false;
    try {
      await settings.setProfile({ name: name.trim(), subtitle: subtitle.trim(), picture });
      error = settings.saveError;
      if (!error) {
        picture = undefined;
        saved = true;
      }
    } catch (value) {
      error = value instanceof Error ? value.message : String(value);
    } finally {
      saving = false;
    }
  }
</script>

<section class="max-w-2xl space-y-6" data-testid="profile-settings">
  <div>
    <h2 class="text-lg font-medium">Profile</h2>
    <p class="mt-1 text-sm text-muted-foreground">The name and picture in the Home header.</p>
  </div>

  <form class="space-y-5" onsubmit={save}>
    <div class="space-y-1.5">
      <Label for="profile-name">Name</Label>
      <Input id="profile-name" data-testid="profile-name" bind:value={name} autocomplete="off" placeholder="Your name" />
    </div>

    <div class="space-y-1.5">
      <Label for="profile-subtitle">Subtitle</Label>
      <Input
        id="profile-subtitle"
        data-testid="profile-subtitle"
        bind:value={subtitle}
        autocomplete="off"
        placeholder="Optional, such as Designer"
      />
    </div>

    <div class="space-y-2">
      <Label>Photo</Label>
      {#if preview}
        <img src={preview} alt="Your profile" class="size-20 rounded-full object-cover" data-testid="profile-photo-preview" />
      {:else if savedPicture}
        <Avatar picture={savedPicture} name={settings.profile.name} size={80} />
      {:else}
        <div
          class="grid size-20 place-items-center rounded-full border border-dashed border-border text-muted-foreground"
          data-testid="profile-photo-empty"
        >
          <ImagePlus class="size-6" aria-hidden="true" />
        </div>
      {/if}
      <input
        type="file"
        class="hidden"
        accept={ACCEPTED_TYPES.join(',')}
        data-testid="profile-picture"
        bind:this={fileInput}
        onchange={choosePhoto}
      />
      <div class="flex gap-2">
        <Button type="button" variant="outline" size="sm" data-testid="profile-choose-photo" onclick={() => fileInput?.click()}>
          {hasPicture ? 'Change photo' : 'Choose photo'}
        </Button>
        {#if hasPicture}
          <Button type="button" variant="outline" size="sm" data-testid="profile-remove-photo" onclick={removePhoto}>
            Remove photo
          </Button>
        {/if}
      </div>
    </div>

    {#if error}
      <p class="text-sm text-destructive" role="alert" data-testid="profile-error">{error}</p>
    {/if}

    <div class="flex items-center gap-3">
      <Button type="submit" data-testid="profile-save" disabled={saving}>Save</Button>
      {#if saved}
        <span class="text-sm text-muted-foreground" role="status" data-testid="profile-saved">Saved</span>
      {/if}
    </div>
  </form>
</section>
