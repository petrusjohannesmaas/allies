# Allies design

Allies is a desktop app for one person on one machine. It keeps contacts, what the user did with them, and dates to remember. Monica 1.6.0 is the reference for structure.

## Stack

- Tauri 2 with a plain Vite and Svelte 5 frontend (runes only, no SvelteKit), Tailwind 4, shadcn-svelte components (bits-ui, tailwind-variants), `@lucide/svelte` and Geist bundled through `@fontsource-variable/geist`. Target is Debian 13.
- SQLite through `tauri-plugin-sql` (sqlx). Profile pictures go through `tauri-plugin-fs`. The theme, accent and profile go through `tauri-plugin-store`. File windows go through `tauri-plugin-dialog`, and WhatsApp and email links through `tauri-plugin-opener`.
- The app makes no network request. It hands `https://wa.me/` links to the browser and `mailto:` links to the email program, and the capability allows no other address. `tauri.conf.json` sets a content security policy that allows only the app's own origin, `blob:` images and Tauri's IPC. It also allows inline styles, because the avatar sets its size in a `style` attribute.
- Package and binary name `allies`, product name Allies, identifier `privatelink.allies`. The identifier never changes, because the data folder follows it.

## Layout

```
src/
  main.ts                 loads the settings, then mounts App
  App.svelte              the shared shell (sidebar and content panel) with the open screen
  assets/logo.png         the logo shown in the sidebar and Settings, Info (96 px, a Lanczos resize of ~/Code/app-shell/logos/allies.png, so the edges stay smooth)
  app.css                 Tailwind, the colour variables mapped to Tailwind, the focus ring
  themes/                 light.css, dark.css and index.ts
  lib/platform.ts         the only file that imports @tauri-apps/*
  lib/db.ts               the Db interface (select, execute) and the plugin-backed Db
  lib/dates.ts            date strings, yearly dates, month grids, the time since a contact was viewed
  lib/navigation.svelte.ts  the open screen, what it was opened with, and the way back
  lib/whatsapp.ts         turns a phone number into a WhatsApp link, or none
  lib/vcard.ts            writes vCard 3.0 and reads 2.1, 3.0 and 4.0
  lib/home.svelte.ts      Home's selected contact for the session, `pickContact`, which picks the panel's contact, and `homeView`, which filters, sorts, groups and pages the list
  lib/settings.svelte.ts  the theme and accent, applied to <html>, and the profile, all saved through platform.ts
  lib/accents.ts          the nine accents and the colours worked out from them
  lib/utils.ts            `cn`, used by the shadcn-svelte components
  lib/field.ts            the Input classes for the picture file picker
  lib/components/ui/      the shadcn-svelte components
  lib/categories.ts       the eight contact categories
  lib/activity-categories.ts  the activity categories
  lib/contact-validation.ts  the contact form rules
  lib/repo/               one module per table group: contacts, notes, missions, interactions and so on. agenda.ts owns every dated item: the Calendar's days and the bell's follow-ups
  screens/                Home, Contact, Mission, Missions, Interactions, Calendar, Settings, Appearance, Profile, Data
  components/             shared pieces, including SearchBox, IconButton and FieldLabel
  lib/components/shell/   the shared sidebar, Home header and Settings frame, copied from ~/Code/app-shell
  lib/app-info.ts         the name, description, logo and logo credit (from logo-attribution.txt)
  test/                   Vitest setup, the node:sqlite Db used by data tests, and fake-store.ts, which answers the store plugin's IPC calls
features/                 Gherkin files, with step definitions in features/step-definitions/
scripts/install-desktop.sh  npm run desktop:install
vite.config.ts            Vite, the Tailwind and Svelte plugins, and the Vitest settings
svelte.config.js          Svelte compiler settings
wdio.conf.ts              the WebdriverIO configuration
src-tauri/
  icons/                  generated from assets/logo.png with `tauri icon`
  migrations/*.sql        the schema, one file per version
  src/lib.rs              plugins, commands and the migration list
  src/backup.rs           writes a backup, checks and stages a restore, and swaps it in at start-up
  capabilities/           default.json, and wdio.json for end-to-end builds only
  tauri.conf.json
  tauri.wdio.json         merged into end-to-end builds only
```

## Screens

The window is the shared shell from `~/Code/app-shell`: a sidebar on the left and a content panel. The sidebar is always collapsed, about 120 px wide, on the grey `--secondary` colour. From the top it holds the logo, then Home, Missions, Interactions and Calendar as icon buttons with tooltips, and at the bottom Settings and a Log out button that is disabled. The open screen's button has a light accent tint. The content panel has rounded left corners where it meets the sidebar.

The screens are home, contact, mission, missions, interactions, calendar and settings. Home is the shared Home header (the title, the search box with its Ctrl+K hint, the bell, the light/dark button and the profile menu) over two columns that follow `allies-home.webp`. Search results open under the search box, and Ctrl+K focuses it. Missions lists every mission, open or done. Interactions is one log of calls, activities, emails and messages. Calendar is a month grid that starts on Monday. The bell lists the follow-ups. Settings has the tabs Appearance, Email, Info, Profile and Data, and Email is a placeholder. `navigation.svelte.ts` holds the open screen, what it shows and a stack of the places behind it. Opening a contact or mission pushes the current place, `goBack` returns to it, and a sidebar click empties the stack. A contact opened from another contact's page takes that page's place, so back still leaves the contact pages. There is no router. The window is at least 1024 px wide.

Home's middle column holds the filter chips, the list/grid toggle, "All contacts (N)" with Sort, the contact rows and a bottom bar with the count, Add contact, Import, Export and the pager. Its right column is a fixed-width panel that always shows one contact: avatar, name, email, a category pill, four square buttons, an About card, a Notes card (the favourite note, else the latest) and View full profile. The chips are All, Recent (viewed in the last 30 days), Favourites and Groups (a heading per category). Sort offers Recently viewed, Name and Recently added. The chip, the sort and the list or grid choice last until the app closes. The "⋯" offers View full profile, the favourite mark and Delete. The pencils open the contact's page with that part in edit mode. Message, Call and Video open the contact's WhatsApp chat and a filled-in form on Interactions, and Email opens the email program. Recently viewed sorts by `last_viewed_at`, newest first, then never-viewed contacts by name, and rows show the time since the last view, worked out when Home loads. Only opening the contact page sets `last_viewed_at`, so selecting a row does not move it. The panel picks a random contact once per app start, and `lib/home.svelte.ts` remembers the selection until the app closes, falling back to another random contact if that one is deleted. Rows and group headings are 56 px high, and a page holds as many as fit the column's height, so neither the list nor the grid scrolls. Home opens on the page that holds the panel's contact, and the pager can move to other pages. In a window shorter than the panel, the panel scrolls inside itself. Add contact shows the contact form in the middle column, and a saved contact becomes the selected one.

The contact page follows the sketch in `preview.webp`. Its top line has "All contacts" on the left and Delete on the right, which asks "Delete NAME?" and then returns to Home. A header holds the picture, name, category, email, phone, birthday and tags, with the Missions box on its right. Below it a grid of cards, always two to a row, holds About, Notes, Phone calls, Activities, Address and Reminders in that order. About holds significant other, children, how they met, work and food preferences.

Every block on the contact and mission screens uses `EditableCard.svelte`. It is read-only until its pencil is clicked. A field block (the header, About, the mission details) shows Save only once a value differs, and the pencil again, Cancel, Escape or leaving the page discards the draft without asking. A list card in edit mode shows its add form and row controls, and each of those saves at once. The tick box on a task works without edit mode.

Contact and activity categories are stored in lower case and shown through `labelFor()` in `lib/categories.ts`, which capitalises the first letter.

## Theming

- `src/themes/light.css` and `dark.css` set shadcn-svelte's colour variables (`--background`, `--foreground`, `--card`, `--primary`, `--muted-foreground`, `--border` and the rest) on `:root[data-theme="<id>"]`. These are the app's only colour variables, and `app.css` maps them to Tailwind colours, so screens use `bg-background`, `text-muted-foreground` and so on. Dark's background is `#1e1e1e`. Light is Zaimu's neutral light palette.
- `app.css` declares `@custom-variant dark (&:is([data-theme='dark'] *))`, so `dark:` classes follow `data-theme`.
- The theme setting is `system`, `light` or `dark`, default `system`. For `system`, the app follows `prefers-color-scheme` and switches when the system does. `data-theme` on `<html>` always holds the theme in use, `light` or `dark`.
- The accent is one of the nine libadwaita colours Zaimu uses (blue, teal, green, yellow, orange, red, pink, purple, slate), default blue. The settings code sets `--accent-bg` on `<html>` to the accent's fill, and `--primary` and `--ring` take it, so primary buttons, focus rings and the Appearance swatches use it. The sidebar's open item is the accent at 18% over the grey, with its icon in `--accent-text`. The fill (`accentFillHex` in `lib/accents.ts`) is the accent with its OKLab lightness lowered in steps of 0.005 until white text reaches 4.5:1, or the accent itself when white already does. `--primary-foreground` is always white. `--accent-text` is the accent made darker in Light and lighter in Dark, for accent-coloured text and icons. shadcn's own `--accent` is a hover background, not the user's accent.
- A change applies at once and is then saved. Saves run one after another. A failed save keeps the change for the session and shows a message on the Appearance screen. A failed load at start-up uses the defaults and shows a message above the content.
- `main.ts` loads the settings before it mounts the app, so the first frame has the right theme and accent.

## Controls

- Buttons, text fields, text areas, labels, cards, tooltips and separators are shadcn-svelte components in `src/lib/components/ui/`. Dropdowns are `Select` from the shared shell, a native `<select>` styled like the Input. Never write a bare `<select>`, because WebKitGTK cuts off the text of one with its native look, and `shell.test.ts` fails if one appears.
- Buttons come in two sizes and an icon-only size. Every clickable element shows a pointer cursor and changes colour on hover. Disabled controls do not.
- Primary actions show an icon and their text. Row controls (delete, move up, move down) show only an icon through `IconButton.svelte`, which gives the button its `aria-label` and a tooltip from one `label`.
- Card titles are normal-case headings with a Lucide icon. Field labels are `FieldLabel.svelte`: small and muted, with a Lucide icon in front. A placeholder for an empty field is muted and italic.

## Data

Foreign keys are on. Every table has an integer `id` primary key unless stated.

| Table | Columns and rules |
|---|---|
| `contacts` | `category` (one of family, friend, colleague, acquaintance, mentor, community, stranger, online), `first_name` (required), `last_name`, `email`, `phone`, `birthday`, `picture` (file name), `significant_other_id` (contact, set to null when that contact is deleted), `how_met`, `work`, `food_preferences`, `last_viewed_at`, `is_favourite`, `birthday_done_on`, `created_at` |
| `notes` | `contact_id`, `body`, `is_favourite`, `created_at`, `updated_at` |
| `addresses` | `contact_id`, `street`, `city`, `postal_code`, `country`, `is_home`. A partial unique index allows one home address per contact. |
| `contact_children` | `parent_id` and `child_id`, both contacts, primary key on the pair, and a check that they differ |
| `contact_tags` | `contact_id` and `tag`, primary key on the pair |
| `missions` | `contact_id`, `description`, `due_date`, `done_at` (null while open) |
| `tasks` | `mission_id`, `description`, `is_done`, `position`. Deleted with their mission. No unique index on `position`, for the reason in the home-address decision below. |
| `calls` | `contact_id`, `called_on`, `description`, `is_video` |
| `correspondence` | `contact_id`, `kind` (`email` or `message`), `sent_on`, `description` |
| `activities` | `contact_id`, `category`, `happened_on`, `description` |
| `reminders` | `contact_id`, `remind_on`, `description`, `repeats_yearly`, `done_on` |

`done_on` and `birthday_done_on` hold the date that was marked as done, not the day the user marked it. A later yearly date is therefore open again.

Every table that has a `contact_id` deletes its rows with the contact (`ON DELETE CASCADE`). `contact_children` deletes the pair when either contact goes.

The `contact_header` and `contact_about` views each have an `INSTEAD OF UPDATE` trigger. Saving the header writes the contact row and replaces its tags from a JSON array. Saving About writes the profile text and significant other and replaces the children from a JSON array of ids. Each save is one `UPDATE` on the view, so it succeeds or fails as a whole.

The `interactions` view lists calls, activities, emails and messages as one set of rows with `kind` (`call`, `video`, `activity`, `email` or `message`), `source_id`, `contact_id`, `day` and `description`. Nothing is stored twice. A `source_id` is unique only within its table, so a delete needs the kind too.

The `contact_import` view has an `INSTEAD OF INSERT` trigger that adds a contact with its addresses, tags and note from JSON. An import is one `INSERT ... SELECT` from a JSON array, so it adds every contact or none.

The plugin pools connections, and a pooled call can use a different connection each time. A transaction across calls is not safe. Each user action must therefore be one SQL statement, which is why cascades and the view do the multi-table work.

A migration that has run on the user's machine is never edited. A change is a new, higher-numbered file in `src-tauri/migrations/`, because sqlx refuses a database whose applied migration has changed.

## Data location

The plugin resolves a SQLite path against the app's config folder, not the data folder. Everything therefore lives in `~/.config/privatelink.allies/`: `allies.db`, the `pictures/` folder and `settings.json`. The store plugin resolves a path against the data folder, so `platform.ts` passes it the absolute path of `settings.json` in the config folder, which replaces the data folder in Tauri's path join. `scripts/install-desktop.sh` backs up that folder.

A backup is one unencrypted zip with a `VACUUM INTO` copy of the database, `pictures/` and `settings.json`. A restore checks the zip, unpacks it to `privatelink.allies.restore` beside the data folder and restarts the app. A plugin registered before the SQL and store plugins then swaps the folders before either opens a file, and keeps the old one as `privatelink.allies.before-restore-<time>`. If the app stops between the two renames, the next start finishes the swap.

End-to-end builds set `XDG_CONFIG_HOME` to a temporary folder, so a test run never touches the real data.

## Dates

A date is a local-time string `YYYY-MM-DD`, and `lib/dates.ts` is the only code that does date arithmetic. Every function that needs today takes it as an argument, so tests fix the date.

- A birthday or yearly reminder shows on its date in each year, from its first date on. A 29 February date falls on 28 February in a year with no 29 February.
- A follow-up is a reminder, birthday or mission due date that is today or earlier and not marked as done. A yearly item counts only its latest date, and a birthday drops off after seven days.
- The time since a contact was viewed reads "Just now" under a minute, then "Nm ago", "Nh ago" and "Nd ago" for fewer than seven days, then the local date such as "8 November 2026".

## Pictures

The contact form reads the chosen file from an `<input type="file">` and writes it to `pictures/<contact id>-<time>.<extension>` through `tauri-plugin-fs`. The capability allows read, write and remove only inside `$APPCONFIG/pictures/**`. The screen reads the file and shows it through a `blob:` URL, so the asset protocol stays off. A replaced or deleted picture's file is removed. The profile picture is stored the same way under the id 0, which no contact has.

## Testing

| Layer | Tool and command |
|---|---|
| Rust | `cargo test --manifest-path src-tauri/Cargo.toml` |
| Frontend and data | `npm test` (Vitest, jsdom, `mockIPC`). Data tests run the real migration files on an in-memory `node:sqlite` database behind the same `Db` interface. |
| Types | `npm run check` |
| End to end | `npm run test:e2e`. WebdriverIO with `@wdio/tauri-service` and Cucumber against a debug build, headless under `xvfb-run -a` on a 1920 × 1080 screen. Steps resize the window through Tauri's window API, which only the end-to-end capability allows. Restart scenarios relaunch the app themselves through `launchApp()` and wait up to 60 s for it. |

Scenario dates are computed from today in the step definitions, so no scenario needs a fake clock. `data-settings-saving` on `<html>` is `true` while a settings save is pending; the Appearance steps wait for it before they restart the app, so the restart never races the write. WebdriverIO packages stay on 9.x. End-to-end builds set `VITE_E2E`, and `platform.ts` then takes the chosen path from `window.__alliesE2e` and records opened links there, because WebDriver cannot drive the system's file windows or the browser.

## Decisions

- 16 October 2026. SQLite through `tauri-plugin-sql`, not the store plugin. A contact owns about a dozen kinds of related rows, and the app needs joins, cascades and date filters.
- 16 October 2026. The identifier is `privatelink.allies`, with no `com.` prefix, so the app claims no domain.
- 16 October 2026. All user data lives in the config folder, because the SQL plugin puts the database there. One folder keeps backup and restore to one step.
- 16 October 2026. Marking the home address is two statements, not the single `UPDATE ... SET is_home = (id = $1)` the index seems to allow. SQLite checks the one-home-address index row by row as it updates, so one statement that moves the mark onto an earlier row collides with the row it has not cleared yet. Each statement commits on its own, so a failure on the second leaves the contact with no home address.
- 16 October 2026. Where a detail is not settled elsewhere, the app matches Monica 1.6.0.
- 18 October 2026. The logo is imported with `?no-inline`, so the build emits it as a file. The content security policy has no `data:` in `img-src`, and Vite would otherwise inline a small image as a `data:` URL. The desktop icons are regenerated from `src/assets/logo.png` with `tauri icon`. Only the desktop icons are kept, since the app targets Debian.
- 10 November 2026. The sketch in `preview.webp` is the reference for the contact page and the mission screen, ahead of Monica.
- 10 November 2026. A contact has one phone number with no label. Migration 0002 kept each contact's first number and dropped `phone_numbers`.
- 10 November 2026. A save that writes more than one table goes through a view with an `INSTEAD OF UPDATE` trigger, so it stays one statement under the pooled-connection rule.
- 10 November 2026. Tasks move with up and down buttons, not drag and drop. `moveTask` swaps positions with the neighbour in one `UPDATE`.
- 11 November 2026. Creating a contact with tags is two statements: the `INSERT` into `contacts`, then the save through `contact_header`, the same way a new contact's picture is already saved after its row. The tags need the new contact's id, and SQLite's `last_insert_rowid()` reverts to its old value once an `INSTEAD OF INSERT` trigger on a view ends, so a single insert through the view cannot hand that id back. If the second statement fails, the contact is saved without its tags and the user can add them from the header.
- 13 November 2026. The theme and accent are saved in `settings.json` through `tauri-plugin-store`, as in Zaimu, but in the config folder through an absolute path. The install script's backup then covers it, and end-to-end runs, which set `XDG_CONFIG_HOME` to a temporary folder, never touch the real file.
- 13 November 2026. Allies uses shadcn-svelte and shadcn's colour variable names, as Zaimu and Taskflow do, so the three apps' controls and themes match.
- 13 November 2026. Text on the accent is always white, and the accent fill is darkened just enough for 4.5:1. No single text colour reaches 4.5:1 on all nine of Zaimu's accents: `#1e1e1e` fails on six of them and black fails on purple. Zaimu's accent hex values stay unchanged.
- 13 November 2026. The contact page's cards are always two to a row. The 1024 px minimum window width leaves the content panel at about 784 px or more, so the one-column layout from #19 could no longer be reached.
- 18 November 2026. The sidebar, Home header and Settings frame are shared with Zaimu and Taskflow. They live in `~/Code/app-shell` and `scripts/sync.sh` there copies them into `src/lib/components/shell/`. A change goes into app-shell and is synced, never edited in this copy.
- 18 November 2026. The dashboard is removed. Upcoming birthdays and reminders move to the Calendar, and recently viewed contacts move to Home.
- 25 December 2026. Interactions replaces the journal. Migration 0005 drops journal entries and day ratings without an export, as the user chose.
- 25 December 2026. WhatsApp opens through `https://wa.me/<number>`. A number that starts with 0 gets country code 27, one with + or 00 is used as it is, and any other is refused, so the app never guesses its way to a stranger's chat.
- 25 December 2026. `backup.rs` uses the sqlx version `tauri-plugin-sql` already brings in, because a second SQLite library would clash with it when linking.
- 25 December 2026. Contact files are vCard 3.0, which phones and Google Contacts read. Import also reads 2.1, because Android phones export it, and 4.0.
