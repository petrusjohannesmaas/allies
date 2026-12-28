<script lang="ts">
  import { ArchiveRestore, Download, X } from '@lucide/svelte';
  import { AlertDialog } from 'bits-ui';
  import { Button } from '$lib/components/ui/button';
  import { today } from '../lib/dates';
  import { backUp, chooseOpenPath, chooseSavePath, restoreBackup } from '../lib/platform';

  // The file chosen for a restore, which waits here for the confirmation.
  let chosen = $state<string | null>(null);
  let busy = $state(false);
  let message = $state('');
  let failed = $state(false);

  /** Every failure says so on the page rather than silently doing nothing. */
  async function run(work: () => Promise<void>) {
    busy = true;
    message = '';
    failed = false;
    try {
      await work();
    } catch (error) {
      failed = true;
      message = error instanceof Error ? error.message : String(error);
    }
    busy = false;
  }

  const saveBackup = () =>
    run(async () => {
      const path = await chooseSavePath(`allies-backup-${today()}`, 'zip');
      if (!path) return;
      await backUp(path);
      message = `Backup saved to ${path}`;
    });

  const chooseBackup = () =>
    run(async () => {
      chosen = await chooseOpenPath('zip');
    });

  function restore() {
    const path = chosen;
    chosen = null;
    if (path) run(() => restoreBackup(path));
  }
</script>

<section class="max-w-xl" data-testid="screen-data">
  <p class="text-sm text-muted-foreground">
    A backup is one file with your contacts, pictures and settings. Backups are not encrypted, so anyone who has the file
    can read it.
  </p>
  <div class="mt-4 flex flex-wrap gap-2">
    <Button disabled={busy} data-testid="back-up" onclick={saveBackup}><Download aria-hidden="true" />Back up</Button>
    <Button variant="outline" disabled={busy} data-testid="restore" onclick={chooseBackup}>
      <ArchiveRestore aria-hidden="true" />Restore
    </Button>
  </div>
  {#if message}
    <p
      class="mt-4 text-sm break-all {failed ? 'text-destructive' : ''}"
      role={failed ? 'alert' : 'status'}
      data-testid="data-message"
    >
      {message}
    </p>
  {/if}
</section>

<AlertDialog.Root bind:open={() => chosen !== null, (open) => (chosen = open ? chosen : null)}>
  <AlertDialog.Portal>
    <AlertDialog.Overlay class="fixed inset-0 z-50 bg-black/50" />
    <AlertDialog.Content
      class="fixed top-1/2 left-1/2 z-50 grid w-80 -translate-x-1/2 -translate-y-1/2 gap-4 rounded-xl border border-border bg-popover p-4 text-popover-foreground shadow-lg"
      data-testid="restore-dialog"
    >
      <AlertDialog.Title class="text-base font-semibold">Restore this backup?</AlertDialog.Title>
      <AlertDialog.Description class="text-sm">
        Your current data will be replaced with what the backup holds, and the app will restart.
      </AlertDialog.Description>
      <div class="flex justify-end gap-2">
        <AlertDialog.Cancel>
          {#snippet child({ props })}
            <Button {...props} variant="outline" data-testid="restore-cancel"><X aria-hidden="true" />Cancel</Button>
          {/snippet}
        </AlertDialog.Cancel>
        <Button variant="destructive" data-testid="restore-confirm" onclick={restore}>
          <ArchiveRestore aria-hidden="true" />Restore
        </Button>
      </div>
    </AlertDialog.Content>
  </AlertDialog.Portal>
</AlertDialog.Root>
