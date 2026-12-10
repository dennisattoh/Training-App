# Training App

A football training app for young players, built first for one player and his family.
Cartoon-animated drills, hands-free filming, side-by-side review and a player card that improves as he hits his targets.

**Status: Phase 0, camera test.** The page in this repository checks whether the family's iPad and Android devices can record, keep and play back drill clips before anything else is built on top.

## How it works

- A web app that installs to the home screen and works offline. No app store, no logins.
- Hosted free on GitHub Pages from this repository.
- Videos and progress stay on the device. Nothing personal is ever stored in this repository: the player's name, photo and details are entered in the app and kept on the device.

## Files

| File | What it is |
| --- | --- |
| `index.html` | The camera test page |
| `app.js` | The test logic: camera, recording, voice, on-device storage |
| `styles.css` | Look and layout |
| `sw.js` | Lets the app open offline |
| `manifest.webmanifest` | Name, icon and colours for the home-screen install |
| `icons/` | Home-screen icons |
