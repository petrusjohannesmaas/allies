<script lang="ts">
  import { showPicture } from '$lib/repo/pictures';

  let {
    picture,
    name,
    size = 48,
  }: { picture: string | null; name: string; size?: number } = $props();

  let url = $state<string | null>(null);

  const initials = $derived(
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join(''),
  );

  // The bytes come from the app's own folder and are shown through a blob URL,
  // so the asset protocol stays off. Every URL is handed back when it is
  // replaced or the avatar goes away.
  $effect(() => {
    if (!picture) {
      url = null;
      return;
    }

    return showPicture(picture, (next) => (url = next));
  });
</script>

{#if url}
  <img src={url} alt={name} class="rounded-full object-cover" style="width: {size}px; height: {size}px" data-testid="avatar-picture" />
{:else}
  <span
    class="bg-primary/15 text-[var(--accent-text)] flex items-center justify-center rounded-full text-sm font-semibold"
    style="width: {size}px; height: {size}px"
    data-testid="avatar-initials"
    aria-hidden="true"
  >
    {initials || '?'}
  </span>
{/if}