// The drill library, taken from the training book. Each drill has stages that
// unlock one after another when the player hits the stage's target.

export const RATINGS = [
  { id: 'vision', label: 'Vision', short: 'VIS' },
  { id: 'leftFoot', label: 'Left foot', short: 'LFT' },
  { id: 'range', label: 'Range', short: 'RNG' },
  { id: 'power', label: 'Power', short: 'PWR' },
  { id: 'voice', label: 'Voice', short: 'VOI' },
  { id: 'focus', label: 'Focus', short: 'FOC' },
];

export const MISSIONS = [
  { id: 1, title: 'Check your shoulder', blurb: 'Look twice before the ball arrives.' },
  { id: 2, title: 'Lefty', blurb: '2 left touches for every 1 right.' },
  { id: 3, title: 'Ping it long', blurb: 'Longer lofted passes, both feet.' },
  { id: 4, title: 'Voice of the midfield', blurb: 'Talk, organise and lift your team.' },
];

// Modes for the "Do it" step:
//  outOf     - rounds of N reps, tap hit or miss; target = hits in a round
//  inARow    - count passes in a row; a miss ends the attempt; target = best streak
//  count     - record attempts (e.g. kick-ups); target = beat your record
//  time      - stopwatch attempts; target = beat your first time
//  twoFeet   - 10 strikes per foot into a target square that moves back
//  checklist - tick off items (power circuit)
export const DRILLS = [
  {
    id: 'scan-wall-fingers', mission: 1, bookLevel: 1, title: 'Wall and fingers', rating: 'vision', demo: 'wallFingers',
    needs: 'A wall and a partner',
    steps: [
      'Stand 5 metres from a wall. Your partner stands 5 to 8 metres behind you.',
      'Pass at the wall.',
      'Look over your shoulder while the ball comes back.',
      'Your partner holds up fingers. Shout the number before your first touch.',
      'Then your partner points left or right. Turn that way with your first touch.',
    ],
    stages: [
      { mode: 'outOf', reps: 10, rounds: 3, target: 8, goal: 'Right number 8 times out of 10', note: 'Two touches. Last round left foot only.' },
      { mode: 'outOf', reps: 10, rounds: 3, target: 8, goal: '8 out of 10 with one touch and a turn', note: 'One touch, then turn where your partner points.' },
    ],
    hitLabel: 'Right number', missLabel: 'Wrong or late',
    points: [
      { text: 'I looked before the ball came back', rating: 'vision' },
      { text: 'I shouted the number', rating: 'voice' },
      { text: 'My first touch set me up for the next pass', rating: 'vision' },
    ],
  },
  {
    id: 'scan-open-gate', mission: 1, bookLevel: 2, title: 'Find the open gate', rating: 'vision', demo: 'openGate',
    unlock: { drill: 'scan-wall-fingers', stage: 2 },
    needs: 'A wall, a partner and 4 cones',
    steps: [
      'Set two gates of cones, 2 metres wide, about 6 metres behind you: one left, one right.',
      'Pass at the wall. As it comes back, your partner steps into one gate.',
      'Look, spot the blocked gate, and turn out through the open one with your first touch.',
    ],
    stages: [
      { mode: 'outOf', reps: 10, rounds: 3, target: 8, goal: '8 clean turns out of 10', note: 'Harder: faster passes, later steps, left foot only.' },
    ],
    hitLabel: 'Clean turn', missLabel: 'Wrong way',
    points: [
      { text: 'I looked before the ball arrived', rating: 'vision' },
      { text: 'I turned away from the blocked gate', rating: 'vision' },
      { text: 'I called what I saw', rating: 'voice' },
    ],
  },
  {
    id: 'left-wall', mission: 2, bookLevel: 1, title: 'Wall passing', rating: 'leftFoot', demo: 'leftWall',
    needs: 'A wall',
    steps: [
      'Stand 4 to 5 metres from a wall.',
      'Left foot only.',
      'Receive the ball, then pass it back. Count how many in a row.',
    ],
    stages: [
      { mode: 'inARow', target: 30, goal: '30 in a row with two touches', note: 'Receive, then pass.' },
      { mode: 'inARow', target: 30, goal: '30 in a row with one touch', note: 'Pass first time.' },
    ],
    hitLabel: 'Good pass', missLabel: 'Missed',
    points: [
      { text: 'I only used my left foot', rating: 'leftFoot' },
      { text: 'My ankle was locked and the pass was firm', rating: 'leftFoot' },
      { text: 'My first touch was soft', rating: 'leftFoot' },
    ],
  },
  {
    id: 'left-across', mission: 2, bookLevel: 1, title: 'Across the body', rating: 'leftFoot', demo: 'across',
    needs: 'A partner and 2 cones',
    steps: [
      'Your partner passes to your right side.',
      'Let it come across you and take it with your left foot.',
      'Open up and play forward through the gate.',
    ],
    stages: [
      { mode: 'outOf', reps: 10, rounds: 2, target: 8, goal: '8 out of 10 clean', note: 'Take your time.' },
      { mode: 'outOf', reps: 10, rounds: 2, target: 8, goal: '8 out of 10 at speed', note: 'Your partner passes harder.' },
    ],
    hitLabel: 'Clean', missLabel: 'Not clean',
    points: [
      { text: 'I took it with my left', rating: 'leftFoot' },
      { text: 'My touch opened me up to play forward', rating: 'vision' },
    ],
  },
  {
    // One-bounce kick-ups: the ball bounces once on the ground between each left-foot touch.
    // The id stays 'left-juggle' so saved records, badges and challenges carry on.
    id: 'left-juggle', mission: 2, bookLevel: 1, title: 'One-bounce kick-ups', rating: 'leftFoot', demo: 'juggle',
    needs: 'A ball',
    steps: [
      'Drop the ball and let it bounce once.',
      'Tap it back up with your left foot. Keep your ankle locked.',
      'Let it bounce once between every touch.',
      'Count your best go.',
    ],
    stages: [{ mode: 'count', goal: 'Beat your record', note: '3 minutes. Count your left-foot touches in each go.' }],
    hitLabel: '', missLabel: '',
    points: [{ text: 'One bounce, then a small left tap', rating: 'leftFoot' }],
  },
  {
    id: 'left-slalom', mission: 2, bookLevel: 1, title: 'Cone slalom', rating: 'leftFoot', demo: 'slalom',
    needs: '6 cones, 1 metre apart',
    steps: ['Weave through 6 cones, 1 metre apart.', 'Left foot only: inside, outside and sole.', 'Time each go.'],
    stages: [{ mode: 'time', goal: 'Beat your first time', note: 'Your partner times you.' }],
    hitLabel: '', missLabel: '',
    points: [{ text: 'Only my left foot', rating: 'leftFoot' }, { text: 'The ball stayed close', rating: 'leftFoot' }],
  },
  {
    id: 'left-late-call', mission: 2, bookLevel: 2, title: 'The late call', rating: 'leftFoot', demo: 'lateCall',
    unlock: { drill: 'left-wall', stage: 2 },
    needs: 'A partner and 4 cones',
    steps: [
      'Two gates 10 metres away: one left, one right.',
      'Your partner shouts "left" or "right", late.',
      'Look at one gate and pass into the other. Mostly left foot.',
    ],
    stages: [{ mode: 'outOf', reps: 10, rounds: 2, target: 8, goal: '8 out of 10 into the called gate', note: 'Open your hips and look at the fake target.' }],
    hitLabel: 'In the gate', missLabel: 'Missed',
    points: [{ text: 'I looked at the fake target', rating: 'vision' }, { text: 'I passed with my left', rating: 'leftFoot' }],
  },
  {
    id: 'lofted-target', mission: 3, bookLevel: 1, title: 'Target zone', rating: 'range', demo: 'lofted',
    needs: '4 cones for a square, and a tape measure',
    steps: [
      'Mark a 4 metre square about 15 metres away.',
      'Come in at an angle. Plant your foot beside the ball.',
      'Lean back a little. Strike the bottom half with your laces.',
      'Follow through up towards the target. Ten with each foot.',
    ],
    stages: [{ mode: 'twoFeet', reps: 10, target: 6, goal: '6 out of 10 in the square, each foot', note: 'Hit 6 and the square moves back 3 metres.' }],
    hitLabel: 'In the square', missLabel: 'Missed',
    points: [
      { text: 'I came in at an angle', rating: 'range' },
      { text: 'My plant foot was beside the ball', rating: 'range' },
      { text: 'I leaned back and hit under the ball', rating: 'range' },
      { text: 'I followed through up', rating: 'power' },
    ],
  },
  {
    id: 'power-circuit', mission: 3, bookLevel: 1, title: 'Spring in your legs', rating: 'power', demo: 'power',
    needs: 'Some space and a skipping rope',
    steps: ['Warm up first.', 'Land soft and quiet, knees over toes.', 'Not the day before a match. Stop if anything hurts.'],
    stages: [{
      mode: 'checklist', goal: 'Finish the circuit', note: 'Measure your best standing long jump.',
      items: ['Squat jumps 2 × 6', 'Standing long jump 2 × 4', 'Forward lunges 2 × 8 each leg', 'Hops on one leg 2 × 5 each leg', 'Skipping 2 × 30 seconds', 'Glute bridges 2 × 10'],
      measure: { label: 'Best long jump', unit: 'cm' },
    }],
    hitLabel: '', missLabel: '',
    points: [{ text: 'I landed soft every time', rating: 'power' }],
  },
  {
    id: 'voice-tv', mission: 4, bookLevel: 1, title: 'Coach the TV', rating: 'voice', demo: 'voiceTv',
    needs: 'A match on TV',
    steps: ['Pick one midfielder.', 'Coach him out loud for 5 minutes.', 'Use your calls: SWAP!, TUCK IN!, PRESS NOW!, GREAT BALL!'],
    stages: [{ mode: 'checklist', goal: 'Coach for 5 minutes', note: 'Loud and clear.', items: ['Picked one midfielder', 'Coached him for 5 minutes', 'Used at least 3 different calls'] }],
    hitLabel: '', missLabel: '',
    points: [{ text: 'My calls were short and loud', rating: 'voice' }],
  },
];

export const drillById = (id) => DRILLS.find((d) => d.id === id);
export const missionById = (id) => MISSIONS.find((m) => m.id === id);
