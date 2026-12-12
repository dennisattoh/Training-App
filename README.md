# Training App

A football training app for young players, built first for one player and his family.
Cartoon-animated drills, hands-free filming, side-by-side review and a player card that improves as he hits his targets.

## Where things are

| Address | What it is |
| --- | --- |
| `/` | Phase 0 camera test: checks a device can film, keep and play back clips |
| `/app/` | Phase 1 preview of the app itself |
| `/legends/` | Legends XI, a separate pick-your-team football game with its own home-screen icon |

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
- Coach review (in Grown-ups): every lesson Footy Tactics teaches, with links to its sources (The FA, FIFA, the Premier League, research) and the numbers that are the game's own estimates. A coach marks each one Agree, Change (with a note) or Not sure; answers stay on the device, and "Send to Claude" shares them as text so the game can be adjusted.

## Phase 2: rewards, calendar and match day

- **Session rating** out of 10 for every session; 8.5 or more is Player of the session.
- **XP levels** that need a little more XP each time, unlocking rewards: card styles, a captain's armband and new boots.
- **Card tiers** by overall rating: Bronze, Silver (65), Gold (75), Elite (85).
- **26 badges**, most with Bronze, Silver and Gold tiers, for consistency, skills, matches, reviewing, records and Footy Tactics.
- **Weekly challenge** every Monday, worth 100 XP.
- **Calendar** of sessions and matches. The day before a match becomes a light session.
- **Match day**: pick one focus before kick-off, then log the match with the car-ride questions, calls and focus scores.
- Nothing is ever taken away: no lost streaks, XP or ratings.

## Footy Tactics (the Tactics tab in `/app/`)

A turn-based decision game: learn a skill in a drill, then use it in a match situation.

- Scenario 1 is playable: a 9v9 goal kick against a mirror 3-4-1 that presses straight away. The player is the right-sided midfielder in a double pivot.
- Each turn: move yourself (inside a circle), then choose the pass. Both teams react after every action.
- When the ball comes to you: look over your shoulder (your blind side is hidden until you do), then choose your first touch: open up, bounce it first time, or shield it.
- On Medium and Hard you also look before every move: players behind you are hidden (shown as "?" where you last saw them) until you tap Look. Moving without looking costs a mark, and the coach's view shows where they had really gone.
- Passes are settled by who reaches the ball first, so results are predictable and the lesson is the decision.
- Every decision is graded against the other options and gets a mark out of 10, with a tip; each round ends with a match rating (the average mark). A replay shows the best option and the players who were behind you.
- **Where everyone will go:** with hints on, arrows show where every player you can see will move while the player on the ball gets ready to pass (he always takes at least 0.7 s), and they redraw as you drag your spot: the further you run, the further they move. Picking a pass shows where they will be when it arrives. A hint also points out when a lofted pass gets over players blocking every pass along the ground.
- Every move asks why: **Get the ball** (so they can pass to you), **Make space** (pull your marker away) or **Next pass** (ready for the one after). The game checks whether the run did what you said, and whether another idea was better here.
- **Calls:** a forward pass to a teammate who will have his back to goal asks what to shout: **Man on!** (a defender within 2 m: shield it), **Turn!** (room to turn), **Time!** (4 m or more: turn and run with it) or **Just pass**. He acts on it: a wrong call loses the ball. Say nothing on Easy and he works it out; on Medium and Hard he only sees what is in front of him.
- **Swap:** before a move, call a swap and your partner fills the spot you leave while the two players marking you hesitate. Calls and swaps are marked too, and right calls raise the Voice rating on the player card.
- When a mark is 6 or less, the **coach's view** freezes the moment of the decision: blue is what you did, green the best spot or pass, gold a better idea. "Show me" opens it for any decision.
- Three difficulties, all open from the start: **Easy** (slower, looser marking, 12 passes), **Medium** (closer marking, 11 passes, players behind you hidden until you look) and **Hard** (a quicker, tighter press, 9 passes). Stars are kept for each one, and a win offers the next level up.
- **Scenario 7, Press their goal kick** (out of possession), the mirror of scenario 1: they build up in your shape and your team presses. As each of their passes travels, you choose your run (**Press him**, **Block a pass** or **Mark my man**) and tell your partner (**I'll press, you cover** or **You press, I'll cover**). Win the ball (a tackle on a player with his back to you, an interception, or two of you crowding him with no safe pass out) or force a long kick before they play through your midfield or keep the ball. Their passing gets sharper with the level: on Hard they are quick, careful and spot a trap.
- Stars and XP feed the player card, levels and three badges (Through the press, Perfect plan, Pressure proof for wins on Hard); a win on Medium or Hard earns bonus XP. Stats appear in Trophies. Scenarios can be browsed by moment of the game or by skill, each skill linked to its drill. The other ten scenarios show as coming soon.

## Legends XI (in `/legends/`)

A separate game for the whole family, installed as its own app. Two to six players pass one device round.

- **Pick a team:** choose one of seven formations, then sign footballers from the 1950s to today (about 350 of them) within the same budget, plus up to three substitutes. Lucky dip fills the gaps. Ratings and prices are the game's own rough estimates.
- **Play it out:** matches are simulated and shown on a top-down pitch with numbered dots, live commentary, a goal flash, sound (whistles and crowd, can be switched off), stats and a player of the match. Speed up or skip at any time; a skipped match gives the same result as a watched one.
- **Tactics and changes:** mentality (defensive, balanced, attacking) and pressing (sit back, normal, high press) before kick-off; at half-time, change them, change formation or make up to three substitutions. Players tire, so fresh legs matter.
- **Formats:** two teams play a single match (a draw goes to penalties); three or more play a league, a home-and-away league or a knockout cup with byes and penalties.
- **Family players:** add yourselves as players. Everyone starts at 80 (a solid pro; the legends run from 78 to 98) and costs £15m. Training logged in the game, confirmed with a grown-up PIN, raises the skill practised (up to two sessions a day). Goals, assists and player-of-the-match awards in the game add a little.
- **Link to the training app:** because both apps are on this site, Legends XI can read the training app's player card on the same device. Card ratings above 60 and Footy Tactics stars become extra points for the family player linked to it. It only reads, and never creates the training app's data.
- **Private:** names, teams, results and training stay on the device. Nothing personal is in this repository.

| File | What it is |
| --- | --- |
| `legends/js/data.js` | The players, prices, attributes and family players |
| `legends/js/engine.js` | The match engine: shape, passing, dribbling, tackles, shots, set pieces, tactics, tiredness, substitutions, penalties |
| `legends/js/ui.js` | Screens, the training-app link, sound and the pitch drawing |

## Code

Plain JavaScript modules, no build step.

| File | What it is |
| --- | --- |
| `index.html`, `app.js`, `styles.css`, `sw.js` | The camera test |
| `app/js/main.js` | Screens and navigation |
| `app/js/session.js` | The training session flow |
| `app/js/state.js` | Progress, XP, ratings, stages and streaks |
| `app/js/rewards.js` | Badges, card tiers, level rewards, session rating, weekly challenge, match logging |
| `app/js/trophies.js` | Trophy cabinet and medals |
| `app/js/calendar.js` | Calendar and match-day mode |
| `app/js/card.js` | The player card |
| `app/js/drills.js` | The drill library |
| `app/js/demo.js` | Cartoon drill animations |
| `app/js/avatar.js` | The cartoon player |
| `app/js/media.js` | Voice cues and camera recording |
| `app/js/db.js` | On-device storage |
| `app/js/tactics/engine.js` | Footy Tactics rules: movement, who reaches the ball first, grading |
| `app/js/tactics/scenarios.js` | Footy Tactics scenarios and skills |
| `app/js/tactics/pitch.js` | The top-down pitch |
| `app/js/tactics/screens.js` | Footy Tactics menu, game, summary and replay |
| `app/js/coach-review.js` | The coach review: lessons, sources, estimates and the coach's answers |
| `app/js/tactics/press.js` | Footy Tactics pressing rules: their build-up, your team's press, judging your runs |
| `app/js/tactics/press-screen.js` | The pressing game screen, summary and replay |
| `icons/` | Home-screen icons |
