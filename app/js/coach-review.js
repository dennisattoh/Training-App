// Coach review (in Grown-ups): every lesson Footy Tactics teaches, where it comes from, and which
// numbers are the game's own estimates, for a coach to agree with or change. Answers stay on this
// device; "Send to Claude" shares them as text so the game can be adjusted.
import { kvGet, kvSet } from './db.js';
import { view, esc, toast } from './ui.js';

const S = {
  jordet: { label: 'Jordet et al. 2020: scanning and passing (Frontiers in Psychology)', kind: 'Research', url: 'https://www.frontiersin.org/articles/10.3389/fpsyg.2020.553813/text' },
  faPossession: { label: 'The FA: the in-possession principles of play', kind: 'The FA', url: 'https://community.thefa.com/coaching/b/insights-analysis-blogs/posts/crafting-the-attack-the-in-possession-principles-of-play' },
  faDefend: { label: 'The FA: how to defend like England, roles and responsibilities', kind: 'The FA', url: 'https://www.thefa.com/bootroom/resources/coaching/how-to-defend-like-england-roles-and-responsibilities' },
  faSpotlight: { label: 'The FA: spotlight on pressing', kind: 'The FA', url: 'https://www.thefa.com/bootroom/resources/coaching/spotlight-on-pressing' },
  faCoachcast: { label: 'The FA Coachcast: pressing with Chris Welburn', kind: 'The FA', url: 'https://community.thefa.com/coaching/podcasts/w/coachcast-transcripts/1207/episode-five-pressing-with-chris-welburn' },
  huntsFa: { label: 'Huntingdonshire FA: programme of work', kind: 'County FA', url: 'https://thefa.com/-/media/cfa/huntsfa/files/coaching/documents/programme-of-work.ashx' },
  fifaPCB: { label: 'FIFA Training Centre: pressure, cover, balance', kind: 'FIFA', url: 'https://www.fifatrainingcentre.com/en/practice/talent-coach-programme/zonal-defending/from-principles-to-practice-using-a-progressive-methodology.php' },
  plNo6: { label: 'Premier League: the No 6', kind: 'Premier League', url: 'https://www.premierleague.com/en/news/4244293' },
  svPress: { label: 'Spielverlagerung: pressing traps in a 3-4-3', kind: 'Analysis site', url: 'https://spielverlagerung.com/?p=10905' },
  callsSite: { label: 'Coaching American Soccer: on-field calls', kind: 'Coaching site', url: 'https://coachingamericansoccer.com/?p=313' },
  callsBook: { label: "Let's Talk Soccer (Bennion Kearny): game calls", kind: 'Coaching book', url: 'https://www.bennionkearny.com/?p=2488' },
  efFormat: { label: 'England Football: U11 and U12 football', kind: 'The FA', url: 'https://www.northeurope.englandfootball.com/play/youth-football/Youth-Club-Football/U11-U12' },
  coachReport: { label: "The coach's mid-season report (rotating with the other central midfielder)", kind: 'Your coach' },
};

// est: what is the game's own estimate (a number or a judgement), for the coach to correct.
export const LESSON_GROUPS = [
  { id: 'look', title: 'Looking', items: [
    { id: 'scan-receive', lesson: 'Look over your shoulder before the ball comes to you.', game: 'Players behind him stay hidden until he taps Look. Receiving without looking costs a mark.', sources: ['jordet', 'plNo6'], est: 'His blind side is everything more than 110° from where he faces.' },
    { id: 'scan-move', lesson: 'On Medium and Hard, look before every move as well, not only before receiving.', game: 'Players behind him are hidden before each move. Moving without looking costs a mark, and the coach\'s view shows who had moved.', sources: ['jordet'], est: 'Looking before moving is the game\'s extension of the research, which measured looking before receiving.' },
  ] },
  { id: 'ball', title: 'On the ball', items: [
    { id: 'first-touch', lesson: 'Time and space: open up across your body and face forward. Closed down fast: bounce it first time, or shield it.', game: 'He picks his first touch as the ball arrives. Turning with a defender close gets him tackled.', sources: ['huntsFa'], est: 'Opening up comes from the county FA plan; bouncing or shielding when closed down is common coaching practice. Turning is safe with 1.6 m or more of room.' },
    { id: 'free-player', lesson: 'Find the free player. In build-up the keeper can be the spare player.', game: 'Passes to the keeper count when he is the free player, and the coach says so.', sources: ['faPossession', 'huntsFa'] },
    { id: 'lofted', lesson: 'Only lift the ball when you have time to do it.', game: 'A lofted pass needs 12 to 25 m and no defender within 2.5 m. A defender within 2.2 m of where it lands wins it in the air.', sources: [], est: 'All three distances are the game\'s estimates.' },
  ] },
  { id: 'move', title: 'Moving off the ball', items: [
    { id: 'anticipate', lesson: 'Before you move, read where everyone is heading and where the space will be.', game: 'With hints on, arrows show where every player he can see will go if he runs to the spot he is dragging. They redraw as he drags, so a longer run shows everyone moving further.', sources: ['plNo6', 'jordet'], est: 'The arrows are exact: the game plays the move on a copy first. Real players can only estimate this, so it is easier than a match.' },
    { id: 'show', lesson: 'Show for the ball where a pass can reach you: step out of a defender\'s shadow.', game: 'Moving to "Get the ball" works only if the lane from the ball to him is clear.', sources: ['svPress'] },
    { id: 'make-space', lesson: 'Against man-to-man marking, showing for the ball often fails. Pull your marker away to free a teammate.', game: 'When no spot lets the ball reach him, the coach says making space was the better idea: about 1 move in 5 on Easy and Medium, and 1 in 3 on Hard. The best spot is often dropping between the centre-backs.', sources: ['faPossession', 'plNo6'], est: 'Which idea is "better" is the game\'s judgement: it compares the best pass his team has after each run.' },
    { id: 'next-pass', lesson: 'Get ready for the pass after next: support the player who will get the ball.', game: '"Next pass" works if a teammate who can receive next could then find him.', sources: ['faPossession'] },
  ] },
  { id: 'talk', title: 'Talking and rotating', items: [
    { id: 'calls', lesson: 'Tell a teammate who receives with his back to goal what is behind him: "Man on!" (shield it), "Turn!" (room to turn), "Time!" (lots of room: turn and run with it).', game: 'On a forward pass he picks the call, and the teammate acts on it. A wrong call loses the ball. With no call, on Medium and Hard the teammate only sees in front of him.', sources: ['callsSite', 'callsBook', 'faDefend'], est: 'Man on under 2 m, Turn from 2 to 4 m, Time from 4 m. These are common coaching calls; no FA definition was found.' },
    { id: 'swap', lesson: 'Rotate with your partner in midfield: one drops, one goes, timed to each other\'s movement.', game: '"Swap" sends his partner to the spot he leaves, and both markers hesitate for a moment.', sources: ['plNo6', 'coachReport'], est: 'That markers hesitate (0.5 s, or 0.8 s if the runs cross) is the game\'s estimate.' },
  ] },
  { id: 'press', title: 'Pressing (scenario 7)', items: [
    { id: 'press-cover', lesson: 'One presses, the others cover, and you tell each other.', game: 'Each run comes with a call to his partner: "I\'ll press, you cover" or "You press, I\'ll cover". The call is marked.', sources: ['faDefend', 'fifaPCB'] },
    { id: 'press-trigger', lesson: 'Press on a cue, such as a player receiving with his back to you or turning back towards his own goal. If you can\'t get there in time, block a pass or mark your man instead.', game: 'A tackle only wins the ball from behind a player with his back to you. Pressing too late is marked down, with a tip to block or mark instead.', sources: ['faCoachcast', 'faSpotlight'], est: 'A tackle needs him within 1.3 m before the player releases the ball. Pressing counts within 2.5 m.' },
    { id: 'cover-shadow', lesson: 'Block passing lanes with your body (a cover shadow) while you press or cover.', game: 'His team\'s striker presses their centre-back while keeping their pivot in his shadow. Blocking a lane is one of his three ideas.', sources: ['svPress'] },
    { id: 'goal-side', lesson: 'When you mark, stay goal-side of your man and close to him.', game: '"Mark my man" works only if he is between his man and his own goal, within 5 m, and the pass to his man is not on.', sources: [], est: 'Common coaching practice, not found in the pages checked. 5 m is the game\'s estimate.' },
    { id: 'double-up', lesson: 'Two players on the ball win it only if he has no safe pass out. If he escapes, the press is broken.', game: 'Two of his team within 2 m win the ball only when every pass out is blocked.', sources: ['svPress'], est: 'The 2 m distance and what counts as a safe pass are the game\'s estimates.' },
    { id: 'long-ball', lesson: 'Forcing them to kick it long is a win for the press.', game: 'A forced long kick ends the round as a win, worth 2 stars at most.', sources: ['faSpotlight'], est: 'Counting it as a win is the game\'s scoring choice.' },
  ] },
  { id: 'judge', title: 'How the game marks decisions', items: [
    { id: 'marks', lesson: 'Marks out of 10 compare his choice with the other options.', game: 'For a move it tries about 60 spots; for a pass, every pass. Each is scored on progress, room and risk. 9 or 10 is the best option, 2 means he lost the ball.', sources: [], est: 'How progress, room and risk are weighed is the game\'s own judgement.' },
    { id: 'through', lesson: 'Getting "through their press" means a teammate past their midfield line, facing forward, with room.', game: 'He needs 1.5 m facing forward, 5 m with his back to goal, or 3 m after turning on a call.', sources: [], est: 'All three distances are the game\'s estimates.' },
    { id: 'speeds', lesson: 'How fast players are, by level.', game: 'Their defenders run 4.3, 4.5 or 4.85 m/s (Easy, Medium, Hard) and react in 0.45, 0.42 or 0.33 s. The ball travels 11 m/s on the ground. He can run 9 m per move. The player on the ball always takes at least 0.7 s before passing, so everyone moves even if he stays put, and the further he runs, the longer everyone has.', sources: [], est: 'All speeds are the game\'s estimates for players aged 11 to 12.' },
    { id: 'limits', lesson: 'How many passes each round allows.', game: 'Scenario 1: 12, 11 or 9 passes to get through. Scenario 7: they get 8, 7 or 6 passes before they count as keeping the ball.', sources: ['efFormat'], est: 'The pass limits are the game\'s choices. The pitch is a 9v9 pitch (73 × 46 m).' },
  ] },
];

const ALL = LESSON_GROUPS.flatMap((g) => g.items.map((i) => Object.assign({ group: g.title }, i)));
const VERDICTS = [['agree', 'Agree'], ['change', 'Change'], ['unsure', 'Not sure']];

export async function loadReview() {
  const r = (await kvGet('coachReview')) || {};
  return Object.assign({ reviewer: '', items: {}, updatedAt: null }, r);
}
async function saveReview(r) {
  r.updatedAt = Date.now();
  await kvSet('coachReview', r);
}
export function reviewProgress(r) {
  const done = ALL.filter((i) => r.items[i.id] && r.items[i.id].verdict).length;
  return { done, total: ALL.length };
}

function reviewText(r) {
  const when = r.updatedAt ? new Date(r.updatedAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '';
  const p = reviewProgress(r);
  const by = (v) => ALL.filter((i) => (r.items[i.id] || {}).verdict === v);
  const line = (i) => {
    const a = r.items[i.id] || {};
    return `- [${i.id}] ${i.lesson}${a.note ? `\n  Coach: ${a.note.trim()}` : ''}`;
  };
  const block = (title, list) => (list.length ? `\n${title} (${list.length})\n${list.map(line).join('\n')}\n` : '');
  return `Footy Tactics coach review${r.reviewer ? ` by ${r.reviewer}` : ''}${when ? `, ${when}` : ''}
Checked ${p.done} of ${p.total}: ${by('agree').length} agree, ${by('change').length} change, ${by('unsure').length} not sure.
${block('CHANGE', by('change'))}${block('NOT SURE', by('unsure'))}${block('AGREE', by('agree'))}`.trim();
}

function sourceHtml(i) {
  const list = (i.sources || []).map((k) => S[k]).filter(Boolean);
  const links = list.map((s) => `<li>${s.url ? `<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.label)}</a>` : esc(s.label)} <span class="cr-kind">${esc(s.kind)}</span></li>`).join('');
  return `${links ? `<ul class="cr-sources">${links}</ul>` : '<p class="cr-nosource">No published source: this is the game\'s own choice.</p>'}
    ${i.est ? `<p class="cr-est"><b>Game's estimate:</b> ${esc(i.est)}</p>` : ''}`;
}

function itemHtml(i, a) {
  const v = a.verdict || '';
  return `<div class="card cr-item ${v ? `cr-${v}` : ''}" data-id="${i.id}">
    <p class="cr-lesson">${esc(i.lesson)}</p>
    <p class="cr-game"><b>In the game:</b> ${esc(i.game)}</p>
    ${sourceHtml(i)}
    <div class="seg wide cr-verdict" role="radiogroup" aria-label="Your verdict">${VERDICTS.map(([k, t]) => `<button role="radio" aria-checked="${v === k}" class="${v === k ? 'on' : ''}" data-v="${k}">${t}</button>`).join('')}</div>
    <textarea class="cr-note" rows="2" placeholder="${v === 'change' ? 'What should it teach instead?' : 'A note (optional)'}" ${v && v !== 'agree' ? '' : (a.note ? '' : 'hidden')}>${esc(a.note || '')}</textarea>
  </div>`;
}

export async function renderCoachReview() {
  const r = await loadReview();
  const progressText = () => { const p = reviewProgress(r); return `${p.done} of ${p.total} checked`; };
  view.innerHTML = `<div class="stack cr-page">
    <div class="spread"><div><div class="eyebrow">Grown-ups · Footy Tactics</div><h1>Coach review</h1></div><a class="btn" href="#/parent">Back</a></div>
    <div class="card stack" style="gap:10px">
      <p>These are the lessons Footy Tactics teaches. Ask your coach to check each one: <b>Agree</b>, or <b>Change</b> with a note on what it should teach instead. Sources are linked; anything marked <b>Game's estimate</b> is a number or judgement the game makes up, and most needs a coach's eye.</p>
      <p class="muted">When you're done, tap <b>Send to Claude</b> and paste it into the chat, and the game will be changed to match.</p>
      <label class="field">Reviewed by<input id="cr-name" maxlength="40" placeholder="Coach's name" value="${esc(r.reviewer)}"></label>
      <div class="cr-progress" id="cr-progress">${progressText()}</div>
    </div>
    ${LESSON_GROUPS.map((g) => `<section class="stack" style="gap:10px"><h2>${esc(g.title)}</h2>${g.items.map((i) => itemHtml(i, r.items[i.id] || {})).join('')}</section>`).join('')}
    <div class="card stack" style="gap:10px">
      <h3>Send the review</h3>
      <div class="row"><button class="btn primary big" id="cr-send">Send to Claude</button><button class="btn" id="cr-clear">Clear answers</button></div>
      <textarea id="cr-text" rows="8" readonly hidden></textarea>
    </div>
  </div>`;

  const setProgress = () => { view.querySelector('#cr-progress').textContent = progressText(); };
  let timer = 0;
  const saveSoon = () => { clearTimeout(timer); timer = setTimeout(() => saveReview(r), 400); };

  view.querySelector('#cr-name').addEventListener('input', (e) => { r.reviewer = e.target.value; saveSoon(); });
  view.querySelectorAll('.cr-item').forEach((card) => {
    const id = card.dataset.id;
    const note = card.querySelector('.cr-note');
    card.querySelectorAll('[data-v]').forEach((b) => b.addEventListener('click', async () => {
      const a = r.items[id] || (r.items[id] = {});
      a.verdict = a.verdict === b.dataset.v ? '' : b.dataset.v;
      card.className = `card cr-item ${a.verdict ? `cr-${a.verdict}` : ''}`;
      card.querySelectorAll('[data-v]').forEach((x) => { const on = x.dataset.v === a.verdict; x.classList.toggle('on', on); x.setAttribute('aria-checked', String(on)); });
      note.hidden = !(a.verdict === 'change' || a.verdict === 'unsure' || a.note);
      note.placeholder = a.verdict === 'change' ? 'What should it teach instead?' : 'A note (optional)';
      if (a.verdict === 'change' && !a.note) note.focus();
      setProgress();
      await saveReview(r);
    }));
    note.addEventListener('input', () => { (r.items[id] || (r.items[id] = {})).note = note.value; saveSoon(); });
  });
  view.querySelector('#cr-send').addEventListener('click', async () => {
    clearTimeout(timer);
    await saveReview(r);
    const text = reviewText(r);
    const box = view.querySelector('#cr-text');
    box.value = text; box.hidden = false;
    if (navigator.share) {
      try { await navigator.share({ title: 'Footy Tactics coach review', text }); return; } catch (e) { if (e && e.name === 'AbortError') return; }
    }
    try { await navigator.clipboard.writeText(text); toast('Copied. Paste it into the chat with Claude.'); } catch (e) {
      box.focus(); box.select(); toast('Select the text below and copy it.');
    }
  });
  view.querySelector('#cr-clear').addEventListener('click', async () => {
    if (!confirm('Clear all the answers in this review?')) return;
    r.items = {};
    await saveReview(r);
    renderCoachReview();
  });
}

export { reviewText as coachReviewText, ALL as COACH_LESSONS };
