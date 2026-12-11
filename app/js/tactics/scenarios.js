// Footy Tactics scenarios and skills. Positions are in metres on a 9v9 pitch, 73 m long
// and 46 m wide. x runs from your team's goal (0) to the other goal (73);
// y runs across the pitch, 0 being his team's left touchline.

// Moments of the game, in the order coaches use.
export const MOMENTS = [
  { id: 'in', label: 'In possession' },
  { id: 'lost', label: 'Just lost it' },
  { id: 'out', label: 'Defending' },
  { id: 'won', label: 'Just won it' },
];

// Skills a scenario trains, each linked to a drill in the app where there is one.
export const SKILLS = [
  { id: 'free', title: 'Find the free player', blurb: 'Who is not marked? Get the ball to him.', drill: null },
  { id: 'scan', title: 'Look before you receive', blurb: '"Look, look, ball." Know what is behind you.', drill: 'scan-wall-fingers' },
  { id: 'bounce', title: 'Bounce it when closed down', blurb: 'No time to turn? Pass it first time.', drill: 'left-wall' },
  { id: 'across', title: 'Receive across the body', blurb: 'Time and space? Open up and play forward.', drill: 'left-across' },
  { id: 'rotate', title: 'Rotate with your partner', blurb: 'One drops, the other pushes on.', drill: null },
  { id: 'spread', title: 'Spread the play', blurb: 'Switch it to the side they have left.', drill: 'lofted-target' },
  { id: 'press', title: 'Press, cover and call it', blurb: 'One presses, one covers. Tell them!', drill: 'voice-tv' },
  { id: 'disguise', title: 'Disguise your pass', blurb: 'Look one way, pass the other.', drill: 'left-late-call' },
];

const HOME_LABELS = {
  gk: 'your keeper', lcb: 'your left centre-back', cb: 'your centre-back', rcb: 'your right centre-back',
  partner: 'your partner', me: 'you', lwm: 'your left wide midfielder', rwm: 'your right wide midfielder', st: 'your striker',
};

// Scenario 1: goal kick against a mirror 3-4-1 that presses straight away.
const goalKickMirror = {
  id: 'gk-mirror',
  num: 1,
  moment: 'in',
  playable: true,
  title: 'Goal kick against a mirror 3-4-1',
  position: 'Pivot',
  skills: ['free', 'scan', 'bounce', 'across', 'rotate'],
  blurb: 'They play your shape and press straight away: their striker on your centre-backs, their wide midfielders jumping, their pivot pair marking yours.',
  goal: 'Get the ball to a teammate past their midfield line, facing forward, in {passes} passes or fewer.',
  passLimit: 8,
  turnLimit: 12,
  me: 'h-rcm',
  view: { from: 0, to: 50 }, // the camera shows their half only up to here
  players: [
    { id: 'h-gk', team: 'home', role: 'gk', num: 1, label: HOME_LABELS.gk, start: { x: 2.5, y: 23 }, behave: { type: 'keeper' } },
    { id: 'h-lcb', team: 'home', role: 'wcb', num: 3, label: HOME_LABELS.lcb, start: { x: 7.5, y: 8 }, behave: { type: 'support', base: { x: 7.5, y: 8 }, push: 0.3, slide: 0.15 } },
    { id: 'h-cb', team: 'home', role: 'cb', num: 5, label: HOME_LABELS.cb, start: { x: 6.5, y: 23 }, behave: { type: 'support', base: { x: 6.5, y: 23 }, push: 0.3, slide: 0.2 } },
    { id: 'h-rcb', team: 'home', role: 'wcb', num: 2, label: HOME_LABELS.rcb, start: { x: 7.5, y: 38 }, behave: { type: 'support', base: { x: 7.5, y: 38 }, push: 0.3, slide: 0.15 } },
    { id: 'h-lcm', team: 'home', role: 'pivot', num: 6, label: HOME_LABELS.partner, start: { x: 16, y: 18 }, behave: { type: 'pivot', base: { x: 16, y: 18 }, push: 0.45, slide: 0.25 } },
    { id: 'h-rcm', team: 'home', role: 'pivot', num: 8, label: HOME_LABELS.me, start: { x: 16, y: 29 }, behave: { type: 'me' } },
    { id: 'h-lwm', team: 'home', role: 'wm', num: 11, label: HOME_LABELS.lwm, start: { x: 24, y: 4 }, behave: { type: 'support', base: { x: 24, y: 4 }, push: 0.45, slide: 0.08 } },
    { id: 'h-rwm', team: 'home', role: 'wm', num: 7, label: HOME_LABELS.rwm, start: { x: 24, y: 42 }, behave: { type: 'support', base: { x: 24, y: 42 }, push: 0.45, slide: 0.08 } },
    { id: 'h-st', team: 'home', role: 'st', num: 9, label: HOME_LABELS.st, start: { x: 38, y: 23 }, behave: { type: 'support', base: { x: 38, y: 23 }, short: { x: 29, y: 23 }, push: 0.35, slide: 0.2 } },

    { id: 'a-gk', team: 'away', role: 'gk', line: 'gk', num: 1, label: 'their keeper', start: { x: 70, y: 23 }, behave: { type: 'keeper' } },
    { id: 'a-st', team: 'away', role: 'st', line: 'front', num: 9, label: 'their striker', start: { x: 31, y: 23 }, press: { x: 17.5, y: 23 }, behave: { type: 'lead', shadow: ['h-lcm', 'h-rcm'] } },
    { id: 'a-wmL', team: 'away', role: 'wm', line: 'mid', num: 7, label: 'their right wide midfielder', start: { x: 31, y: 9 }, press: { x: 16, y: 12 }, behave: { type: 'jump', watch: 'h-lcb', wide: 'h-lwm', hold: 0.45 } },
    { id: 'a-wmR', team: 'away', role: 'wm', line: 'mid', num: 11, label: 'their left wide midfielder', start: { x: 31, y: 37 }, press: { x: 16, y: 34 }, behave: { type: 'jump', watch: 'h-rcb', wide: 'h-rwm', hold: 0.45 } },
    { id: 'a-cmA', team: 'away', role: 'pivot', line: 'mid', num: 6, label: 'your marker', start: { x: 33, y: 28 }, press: { x: 18.5, y: 29.5 }, behave: { type: 'mark', mark: 'h-rcm', tight: 2.2, minX: 13 } },
    { id: 'a-cmB', team: 'away', role: 'pivot', line: 'mid', num: 8, label: "your partner's marker", start: { x: 33, y: 18 }, press: { x: 18.5, y: 17.5 }, behave: { type: 'mark', mark: 'h-lcm', tight: 2.2, minX: 13 } },
    { id: 'a-wcbL', team: 'away', role: 'wcb', line: 'back', num: 2, label: 'their right centre-back', start: { x: 44, y: 8 }, press: { x: 27, y: 6 }, behave: { type: 'mark', mark: 'h-lwm', tight: 2.6, minX: 26, stepOnBall: true } },
    { id: 'a-wcbR', team: 'away', role: 'wcb', line: 'back', num: 3, label: 'their left centre-back', start: { x: 44, y: 38 }, press: { x: 27, y: 40 }, behave: { type: 'mark', mark: 'h-rwm', tight: 2.6, minX: 26, stepOnBall: true } },
    { id: 'a-cb', team: 'away', role: 'cb', line: 'back', num: 5, label: 'their centre-back', start: { x: 50, y: 23 }, press: { x: 40.5, y: 23 }, behave: { type: 'mark', mark: 'h-st', tight: 1.8, minX: 30 } },
  ],
  // The lead-in: they push up to press, then the keeper plays it short to the left centre-back.
  leadIn: [
    { type: 'pressUp', dur: 1.3 },
    { type: 'pass', from: 'h-gk', to: 'h-lcb' },
  ],
};

// Scenario 7: their goal kick, your team presses. The mirror of scenario 1: they play the same
// 3-4-1 and build up towards your goal (x = 0); your team presses as they pressed you.
const pressGoalKick = {
  id: 'press-goal-kick',
  num: 7,
  moment: 'out',
  playable: true,
  mode: 'press',
  title: 'Press their goal kick',
  position: 'Pivot',
  skills: ['press', 'scan'],
  blurb: 'They play out from the back in your shape. Your team presses: striker on their centre-backs, wide midfielders jumping, pivots marking theirs.',
  goal: 'Win the ball back, or force a long kick, before they play through your midfield. They get {passes} passes.',
  passLimit: 7,
  me: 'h-rcm',
  myMan: 'a-pvB',
  view: { from: 23, to: 73, anchor: 'their' },
  players: [
    { id: 'h-gk', team: 'home', role: 'gk', num: 1, label: 'your keeper', start: { x: 3, y: 23 }, behave: { type: 'keeper' } },
    { id: 'h-cb', team: 'home', role: 'cb', line: 'back', num: 5, label: 'your centre-back', start: { x: 23, y: 23 }, press: { x: 32.5, y: 23 }, behave: { type: 'mark', mark: 'a-st', tight: 1.8 } },
    { id: 'h-lcb', team: 'home', role: 'wcb', line: 'back', num: 3, label: 'your left centre-back', start: { x: 29, y: 8 }, press: { x: 46, y: 6 }, behave: { type: 'mark', mark: 'a-wmT', tight: 2.4, maxX: 52 } },
    { id: 'h-rcb', team: 'home', role: 'wcb', line: 'back', num: 2, label: 'your right centre-back', start: { x: 29, y: 38 }, press: { x: 46, y: 40 }, behave: { type: 'mark', mark: 'a-wmB', tight: 2.4, maxX: 52 } },
    { id: 'h-lcm', team: 'home', role: 'pivot', line: 'mid', num: 6, label: 'your partner', start: { x: 40, y: 18 }, press: { x: 54.5, y: 16.5 }, behave: { type: 'mark', mark: 'a-pvT', tight: 2.0 } },
    { id: 'h-rcm', team: 'home', role: 'pivot', line: 'mid', num: 8, label: 'you', start: { x: 40, y: 28 }, press: { x: 54.5, y: 28.5 }, behave: { type: 'me' } },
    { id: 'h-lwm', team: 'home', role: 'wm', line: 'mid', num: 11, label: 'your left wide midfielder', start: { x: 42, y: 9 }, press: { x: 57, y: 12 }, behave: { type: 'jump', watch: 'a-wcbT', wide: 'a-wmT', hold: 0.45 } },
    { id: 'h-rwm', team: 'home', role: 'wm', line: 'mid', num: 7, label: 'your right wide midfielder', start: { x: 42, y: 37 }, press: { x: 57, y: 34 }, behave: { type: 'jump', watch: 'a-wcbB', wide: 'a-wmB', hold: 0.45 } },
    { id: 'h-st', team: 'home', role: 'st', line: 'front', num: 9, label: 'your striker', start: { x: 42, y: 23 }, press: { x: 55.5, y: 23 }, behave: { type: 'lead', shadow: ['a-pvT', 'a-pvB'] } },

    { id: 'a-gk', team: 'away', role: 'gk', num: 1, label: 'their keeper', start: { x: 70.5, y: 23 }, behave: { type: 'keeper' } },
    { id: 'a-cb', team: 'away', role: 'cb', num: 5, label: 'their centre-back', start: { x: 66.5, y: 23 }, behave: { type: 'support', base: { x: 66.5, y: 23 }, push: 0.3, slide: 0.2 } },
    { id: 'a-wcbT', team: 'away', role: 'wcb', num: 2, label: 'their right centre-back', start: { x: 65.5, y: 8 }, behave: { type: 'support', base: { x: 65.5, y: 8 }, push: 0.3, slide: 0.15 } },
    { id: 'a-wcbB', team: 'away', role: 'wcb', num: 3, label: 'their left centre-back', start: { x: 65.5, y: 38 }, behave: { type: 'support', base: { x: 65.5, y: 38 }, push: 0.3, slide: 0.15 } },
    { id: 'a-pvT', team: 'away', role: 'pivot', num: 8, label: "their other pivot", start: { x: 57, y: 17 }, behave: { type: 'support', base: { x: 57, y: 17 }, push: 0.45, slide: 0.25 } },
    { id: 'a-pvB', team: 'away', role: 'pivot', num: 6, label: 'your man (their 6)', start: { x: 57, y: 28 }, behave: { type: 'support', base: { x: 57, y: 28 }, push: 0.45, slide: 0.25 } },
    { id: 'a-wmT', team: 'away', role: 'wm', num: 7, label: 'their right wide midfielder', start: { x: 49, y: 4 }, behave: { type: 'support', base: { x: 49, y: 4 }, push: 0.45, slide: 0.08 } },
    { id: 'a-wmB', team: 'away', role: 'wm', num: 11, label: 'their left wide midfielder', start: { x: 49, y: 42 }, behave: { type: 'support', base: { x: 49, y: 42 }, push: 0.45, slide: 0.08 } },
    { id: 'a-st', team: 'away', role: 'st', num: 9, label: 'their striker', start: { x: 35, y: 23 }, behave: { type: 'support', base: { x: 35, y: 23 }, short: { x: 44, y: 23 }, push: 0.35, slide: 0.2 } },
  ],
  // They push up to press; their keeper plays it short (to a different player from round to round).
  leadIn: { from: 'a-gk', options: [{ to: 'a-wcbB', weight: 0.5 }, { to: 'a-cb', weight: 0.25 }, { to: 'a-wcbT', weight: 0.25 }] },
};

// The full library from the plan. Only playable ones can be started; the rest show as coming soon.
export const SCENARIOS = [
  goalKickMirror,
  { id: 'gk-all-out', num: 2, moment: 'in', title: 'Goal kick against an all-out press', position: 'Pivot or centre-back', skills: ['free', 'bounce', 'scan'], blurb: 'They push up and mark player for player across the pitch.' },
  { id: 'touchline-trap', num: 3, moment: 'in', title: 'Trapped on the touchline', position: 'Pivot or wide midfielder', skills: ['bounce', 'across', 'spread'], blurb: 'Their wide and central midfielders trap the ball near the line.' },
  { id: 'break-midfield', num: 4, moment: 'in', title: 'Breaking the midfield line', position: 'Pivot, the higher one', skills: ['rotate', 'scan', 'disguise'], blurb: 'A compact mid-block with their wide midfielders tucked in.' },
  { id: 'lone-striker', num: 5, moment: 'in', title: 'Supporting a lone striker', position: 'Pivot', skills: ['spread', 'disguise'], blurb: 'A deep block, wide midfielders dropped to make five.' },
  { id: 'lost-midfield', num: 6, moment: 'lost', title: 'Lost it in midfield', position: 'Pivot', skills: ['press'], blurb: 'They try to counter-attack. Win it back or stop the forward pass.' },
  pressGoalKick,
  { id: 'mid-block', num: 8, moment: 'out', title: 'Mid-block shape', position: 'Pivot', skills: ['press'], blurb: 'Screen the middle. One steps, one covers.' },
  { id: 'pressure-cover', num: 9, moment: 'out', title: 'Pressure, cover, balance', position: 'Centre-back or wide midfielder', skills: ['press'], blurb: 'Who presses, who covers, and when to call a back five.' },
  { id: 'close-down', num: 10, moment: 'out', title: 'Closing down their wide midfielder', position: 'Wide midfielder or wide centre-back', skills: ['press'], blurb: 'Show him outside and delay until cover arrives.' },
  { id: 'counter', num: 11, moment: 'won', title: 'Counter-attack', position: 'Pivot', skills: ['spread'], blurb: 'Caught high and recovering. First pass forward or wide.' },
  { id: 'no-counter', num: 12, moment: 'won', title: 'No counter on', position: 'Pivot', skills: ['free'], blurb: 'They recover fast. Keep it and reset.' },
];

export const scenarioById = (id) => SCENARIOS.find((s) => s.id === id);
export const skillById = (id) => SKILLS.find((s) => s.id === id);
