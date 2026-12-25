<p align="center">
  <img src="src-tauri/icons/128x128@2x.png" alt="Allies logo" width="96" height="96">
</p>

<h1 align="center">Allies</h1>

<p align="center">A private contact manager for freelancers, for the people you work with and the work you plan with them.</p>

## What it does

Allies keeps what you know about each person, what you did together and what you plan to do next. It is for one person on one machine. It makes no network requests, needs no server and has no login.

- Home lists your contacts, with search. Each contact has a picture, a category, names, an email, a phone number, a birthday and tags.
- A contact's page holds their partner and children (picked from your contacts), how you met, their work, food preferences, notes, addresses, reminders, and the calls and activities you logged.
- Missions belong to a contact. Each has a description, an optional due date and an ordered list of tasks you tick off.
- Interactions is one log of calls, video calls, activities, emails and messages across every contact, newest first. You can narrow it by kind, add to it and delete from it.
- Settings switches between system, light and dark mode and offers nine accent colours.

## Install

Download the latest `.deb` from [Releases](https://github.com/petrusjohannesmaas/allies/releases/latest) and install it:

```bash
sudo apt install ./Allies_*_amd64.deb
```

## Your data

Everything is in one folder:

```
~/.config/privatelink.allies/
  allies.db     the SQLite database
  pictures/     one image file per contact picture
```

To back up, copy the folder. To restore, close the app and copy the backup back in its place.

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
