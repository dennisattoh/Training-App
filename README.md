# Training App

A football training app for young players, built first for one player and his family.
Cartoon-animated drills, hands-free filming, side-by-side review and a player card that improves as he hits his targets.

## Where things are

| Address | What it is |
| --- | --- |
| `/` | Phase 0 camera test: checks a device can film, keep and play back clips |
| `/app/` | Phase 1 preview of the app itself |

## How it works

- A web app that installs to the home screen and works offline. No app store, no logins.
- Hosted free on GitHub Pages from this repository.
- Videos and progress stay on the device. Nothing personal is ever stored in this repository: the player's name, look and clips are entered in the app and kept on the device.

## Phase 1 (in `/app/`)

- First-run setup: name, shirt number, a cartoon player to match his look, and a PIN for grown-ups.
- Player card with six ratings that rise as targets are hit, XP levels and a weekly streak (3 sessions a week; rest days never break it).
- Today's session alternates Session A (shoulder checks and left foot) and Session B (lofted passing and power), as in the training book.
- Each drill: cartoon demo with spoken steps, a hit-or-miss tapper for the partner, hands-free filming, then review next to the demo in slow motion.
- Drill library with stages that unlock as targets are hit.
- Grown-ups area: voice and sound settings, recording method, storage, clips, player details, export and reset.

## Footy Tactics (the Tactics tab in `/app/`)

A turn-based decision game: learn a skill in a drill, then use it in a match situation.

- Scenario 1 is playable: a 9v9 goal kick against a mirror 3-4-1 that presses straight away. The player is the right-sided midfielder in a double pivot.
- Each turn: move yourself (inside a circle), then choose the pass. Both teams react after every action.
- When the ball comes to you: look over your shoulder (your blind side is hidden until you do), then choose your first touch: open up, bounce it first time, or shield it.
- Passes are settled by who reaches the ball first, so results are predictable and the lesson is the decision.
- Every decision is graded against the other options, with a tip; a replay shows the best option and the players who were behind you.
- Stars and XP feed the player card. Scenarios can be browsed by moment of the game or by skill, each skill linked to its drill. The other eleven scenarios show as coming soon.

## Code

Plain JavaScript modules, no build step.

| File | What it is |
| --- | --- |
| `index.html`, `app.js`, `styles.css`, `sw.js` | The camera test |
| `app/js/main.js` | Screens and navigation |
| `app/js/session.js` | The training session flow |
| `app/js/state.js` | Progress, XP, ratings, stages and streaks |
| `app/js/drills.js` | The drill library |
| `app/js/demo.js` | Cartoon drill animations |
| `app/js/avatar.js` | The cartoon player |
| `app/js/media.js` | Voice cues and camera recording |
| `app/js/db.js` | On-device storage |
| `app/js/tactics/engine.js` | Footy Tactics rules: movement, who reaches the ball first, grading |
| `app/js/tactics/scenarios.js` | Footy Tactics scenarios and skills |
| `app/js/tactics/pitch.js` | The top-down pitch |
| `app/js/tactics/screens.js` | Footy Tactics menu, game, summary and replay |
| `icons/` | Home-screen icons |
