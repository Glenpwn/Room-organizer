# Room Organizer

Room Organizer is a standalone Windows 11 desktop app for PC repair technicians. It helps you map physical storage first, photograph the items you need to put away, then work through one clear put-away step at a time.

The guided flow is:

1. **Map Storage** — photograph or manually add each bin, set drawer counts and grids, then drag bins into place on the room canvas.
2. **Upload Items** — photograph one item or a pile, identify them with optional vision AI or the offline Quick-Pick list, then drag each card onto a recommended bin or drawer.
3. **Scan Room** — photograph a whole desk, bench, floor, or corner. Optional vision AI spots loose items and recommends a real bin and drawer for each one.
4. **Put Away** — one task at a time, with the item photo beside the destination bin photo and highlighted drawer.
5. **Find Anything** — search for an item and see its photo, bin photo, and exact drawer number.

The app works fully offline. Settings can enable xAI / Grok Vision, OpenAI Vision, or local Ollama Vision to count drawers and identify unknown cords, adapters, and parts. Keys stay in local app config.

## Download the ready-to-run `.exe`

You do not need Node.js or any other runtime on the repair PC.

1. Open the [Actions](https://github.com/Glenpwn/Room-organizer/actions) tab for this repository.
2. Open the latest **Build Windows** run on `main` or on a pull request.
3. Download the **RoomOrganizer-windows-x64** artifact and unzip it.
4. Run `RoomOrganizer-1.0.0-portable.exe`.

Tagged releases (`v1.0.0` and later) also attach the same portable `.exe` on the [Releases](https://github.com/Glenpwn/Room-organizer/releases) page.

Windows SmartScreen may warn the first time because the build is unsigned. Choose **More info → Run anyway** if you trust this repository.

## Where data is stored

All organizers, items, placement rules, the put-away queue, and copied photos live in:

- Windows: `%APPDATA%\RoomOrganizer`
- Linux development fallback: `~/.local/share/RoomOrganizer`
- macOS development fallback: `~/Library/Application Support/RoomOrganizer`

Use **Settings → Export JSON backup** to save a portable backup, including photos.

## Build locally on Windows 11

Requirements: [Node.js 22](https://nodejs.org/) and Git.

```powershell
git clone https://github.com/Glenpwn/Room-organizer.git
cd Room-organizer
npm ci
npm test
npm run dist
```

The portable executable is written to `release\RoomOrganizer-1.0.0-portable.exe`.

For a live development window:

```powershell
npm run dev
```

## Tests

```powershell
npm test
```

The suite covers the smart placement engine, brain-dump parser, put-away queue, drawer mapping, search, local persistence, vision response parsing, placement feedback, room canvas coordinates, and drag-and-drop assignment.
