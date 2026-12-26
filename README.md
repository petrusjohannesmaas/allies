<p align="center">
  <img src="src-tauri/icons/128x128@2x.png" alt="Allies logo" width="96" height="96">
</p>

<h1 align="center">Allies</h1>

<p align="center">A private contact manager for freelancers, for the people you work with and the work you plan with them.</p>

## What it does

Allies keeps what you know about each person, what you did together and what you plan to do next. It is for one person on one machine. It makes no network requests, needs no server and has no login.

- Home lists your contacts, with search. Each contact has a picture, a category, names, an email, a phone number, a birthday and tags. You can filter the list, sort it, mark favourites and switch to a grid.
- Message, Call and Video on Home open the contact's WhatsApp chat in your browser and a form to log it. Email opens your email program.
- The bell lists reminders, birthdays and missions that are due, until you mark them as done.
- Import adds contacts from a vCard file (`.vcf`), and Export writes all of them to one.
- A contact's page holds their partner and children (picked from your contacts), how you met, their work, food preferences, notes, addresses, reminders, and the calls and activities you logged.
- Missions belong to a contact. Each has a description, an optional due date and an ordered list of tasks you tick off. The Missions screen lists them all, open or done.
- Calendar shows birthdays, reminders and mission due dates by month.
- Interactions is one log of calls, video calls, activities, emails and messages across every contact, newest first. You can narrow it by kind, add to it and delete from it.
- Settings switches between system, light and dark mode, offers nine accent colours, holds your own name and picture, and backs up and restores your data.

## Install

Download the latest `.deb` from [Releases](https://github.com/petrusjohannesmaas/allies/releases/latest) and install it:

```bash
sudo apt install ./Allies_*_amd64.deb
```

## Your data

Everything is in one folder:

```
~/.config/privatelink.allies/
  allies.db       the SQLite database
  pictures/       one image file per picture
  settings.json   the theme, accent colour and your profile
```

To back up, open Settings, Data and click Back up. It saves the whole folder to one zip file, which is not encrypted. Restore, on the same page, replaces your data with a backup and restarts the app. The data it replaces stays in a dated folder beside this one.

## Build from source

You need Node.js, Rust and the Tauri build dependencies. On Debian or Ubuntu:

```bash
sudo apt install build-essential curl file libwebkit2gtk-4.1-dev libxdo-dev libssl-dev librsvg2-dev patchelf
```

Then:

```bash
npm install
npm run tauri dev                      # run the app with hot reload
npm run tauri build -- --bundles deb   # build a .deb in src-tauri/target/release/bundle/deb/
```

## Tests

```bash
npm test                                         # frontend and data tests on an in-memory database
npm run check                                    # type checks
npm run test:e2e                                 # the scenarios in features/, against a debug build
cargo test --manifest-path src-tauri/Cargo.toml  # Rust tests
```

The end-to-end tests open real windows and need `xvfb` when no display is available.

## Built with

- Tauri 2 and Rust, with SQLite
- Svelte 5 and TypeScript
- Tailwind CSS 4 and shadcn-svelte
- Vitest, WebdriverIO and Cucumber

`DESIGN.md` describes the architecture, the schema and the decisions behind them.

## Licence

See [LICENSE](LICENSE).
