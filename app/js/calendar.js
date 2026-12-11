// Calendar of sessions and matches, and match-day mode: pick a focus before kick-off,
// then log the match afterwards with the car-ride questions.
import { state, dayKey, allSessions, streakWeeks, sessionsThisWeek } from './state.js';
import { drillById } from './drills.js';
import { addMatch, removeMatch, setMatchFocus, logMatch, FOCUS_OPTIONS, MATCH_XP } from './rewards.js';
import { badgeEvent } from './trophies.js';
import { view, esc, toast, confetti, formatDate } from './ui.js';
import { speak } from './media.js';

let monthOffset = 0;
let selected = null;

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

function keyOf(y, m, d) { return `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`; }

export async function renderCalendar() {
  const today = dayKey();
  if (!selected) selected = today;
  const base = new Date();
  const first = new Date(base.getFullYear(), base.getMonth() + monthOffset, 1);
  const y = first.getFullYear(); const mo = first.getMonth();
  const daysIn = new Date(y, mo + 1, 0).getDate();
  const lead = (first.getDay() + 6) % 7;
  const sessions = await allSessions();
  const byDay = {};
  sessions.forEach((s) => { (byDay[s.date] = byDay[s.date] || []).push(s); });
  const matches = {};
  state.progress.matches.forEach((m) => { matches[m.date] = m; });

  let cells = '';
  for (let i = 0; i < lead; i += 1) cells += '<div class="cal-cell empty"></div>';
  for (let d = 1; d <= daysIn; d += 1) {
    const k = keyOf(y, mo, d);
    const ss = byDay[k] || [];
    const m = matches[k];
    cells += `<button class="cal-cell ${k === today ? 'today' : ''} ${k === selected ? 'sel' : ''}" data-day="${k}" aria-label="${formatDate(k)}${ss.length ? `, ${ss.length} session${ss.length > 1 ? 's' : ''}` : ''}${m ? ', match' : ''}">
      <span class="cal-num">${d}</span>
      <span class="cal-marks">${ss.map((s) => `<i class="cal-dot">${esc((s.type || '1').slice(0, 1) === 's' ? '1' : (s.type || '').slice(0, 1))}</i>`).join('')}${m ? '<i class="cal-ball"></i>' : ''}</span>
    </button>`;
  }

  const upcoming = state.progress.matches.filter((m) => m.date >= today).slice(0, 4);
  view.innerHTML = `<div class="stack"><h1>Calendar</h1>
    <div class="card spread"><div><div class="eyebrow">This week</div><b class="display" style="font-size:26px">${sessionsThisWeek()} of 3 sessions</b></div><div style="text-align:right"><div class="eyebrow">Streak</div><b class="display" style="font-size:26px">${streakWeeks()} ${streakWeeks() === 1 ? 'week' : 'weeks'}</b></div></div>
    <div class="card stack" style="gap:10px">
      <div class="spread"><button class="iconbtn" id="prev" aria-label="Previous month"><svg viewBox="0 0 24 24"><path d="M15 5 L8 12 L15 19"/></svg></button>
        <h2>${MONTHS[mo]} ${y}</h2>
        <button class="iconbtn" id="next" aria-label="Next month"><svg viewBox="0 0 24 24"><path d="M9 5 L16 12 L9 19"/></svg></button></div>
      <div class="cal-grid cal-head">${['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d) => `<span>${d}</span>`).join('')}</div>
      <div class="cal-grid">${cells}</div>
      <div class="row muted" style="font-size:13.5px;gap:14px"><span><i class="cal-dot" style="display:inline-flex">A</i> Session</span><span><i class="cal-ball" style="display:inline-block"></i> Match</span></div>
    </div>
    <div id="day"></div>
    <div class="card stack" style="gap:8px"><h3>Upcoming matches</h3>
      ${upcoming.length ? upcoming.map((m) => `<a class="spread match-row" href="#/match/${m.id}"><span><b>${formatDate(m.date)}</b>${m.opponent ? ` · vs ${esc(m.opponent)}` : ''}</span><span class="chip ${m.focus ? '' : 'orange'}">${m.focus ? esc(FOCUS_OPTIONS.find((f) => f.id === m.focus).cue) : 'Pick a focus'}</span></a>`).join('') : '<p class="muted">No matches added yet. Tap a day to add one.</p>'}
    </div>
  </div>`;

  view.querySelector('#prev').addEventListener('click', () => { monthOffset -= 1; renderCalendar(); });
  view.querySelector('#next').addEventListener('click', () => { monthOffset += 1; renderCalendar(); });
  view.querySelectorAll('[data-day]').forEach((b) => b.addEventListener('click', () => { selected = b.dataset.day; renderCalendar(); }));
  renderDay(selected, byDay[selected] || [], matches[selected]);
}

function renderDay(k, sessions, match) {
  const today = dayKey();
  const box = view.querySelector('#day');
  box.innerHTML = `<div class="card stack" style="gap:10px"><h3>${formatDate(k)}${k === today ? ' · today' : ''}</h3>
    ${sessions.map((s) => `<div class="day-session"><div class="spread"><b>${esc(s.label || (s.type === 'A' ? 'Session A' : s.type === 'B' ? 'Session B' : 'Session'))}</b><span class="row" style="gap:6px">${s.rating ? `<span class="chip">${s.rating.toFixed(1)}</span>` : ''}<span class="chip orange">+${s.xp} XP</span></span></div>
      ${s.drills.map((x) => `<p class="muted" style="font-size:14.5px">${x.hit ? '✓ ' : ''}${esc((drillById(x.drillId) || {}).title || x.drillId)}: ${esc(x.headline)}</p>`).join('')}</div>`).join('')}
    ${match ? `<div class="day-match"><div class="spread"><b>Match${match.opponent ? ` vs ${esc(match.opponent)}` : ''}</b>${match.log ? '<span class="chip">Logged</span>' : ''}</div>
        ${match.focus ? `<p>Focus: <b>${esc(FOCUS_OPTIONS.find((f) => f.id === match.focus).cue)}</b></p>` : ''}
        <div class="row"><a class="btn primary" href="#/match/${match.id}">${match.log ? 'See match' : k <= today ? 'Log the match' : 'Match plan'}</a>${match.log ? '' : '<button class="btn ghost" id="remove">Remove match</button>'}</div></div>`
      : `${!sessions.length ? '<p class="muted">Nothing on this day.</p>' : ''}
        <div class="stack" style="gap:8px"><label class="field">Opponent (optional)<input id="opp" maxlength="24" placeholder="e.g. Dubai City"></label>
        <button class="btn" id="add">Add a match on this day</button></div>`}
  </div>`;
  const add = box.querySelector('#add');
  if (add) add.addEventListener('click', async () => {
    await addMatch(k, box.querySelector('#opp').value.trim());
    toast('Match added');
    renderCalendar();
  });
  const rm = box.querySelector('#remove');
  if (rm) rm.addEventListener('click', async () => { if (!confirm('Remove this match?')) return; await removeMatch(match.id); renderCalendar(); });
}

// ---------- match day ----------
export function renderMatch(id) {
  const m = state.progress.matches.find((x) => x.id === id);
  if (!m) { location.hash = '#/calendar'; return; }
  const today = dayKey();
  if (m.log) { renderMatchLog(m); return; }
  const focus = FOCUS_OPTIONS.find((f) => f.id === m.focus);
  view.innerHTML = `<div class="stack">
    <div class="row"><a class="iconbtn" href="#/calendar" aria-label="Back"><svg viewBox="0 0 24 24"><path d="M15 5 L8 12 L15 19"/></svg></a><div><div class="eyebrow">${formatDate(m.date)}${m.opponent ? ` · vs ${esc(m.opponent)}` : ''}</div><h1>${m.date === today ? 'Match day!' : m.date > today ? 'Match plan' : 'How did it go?'}</h1></div></div>
    ${focus ? `<div class="focus-hero"><div class="eyebrow" style="color:#D3EEDD">Your focus</div><div class="focus-cue">${esc(focus.cue)}</div><p>${esc(focus.text)}</p></div>` : ''}
    <div class="card stack" style="gap:10px"><h3>${focus ? 'Change your focus' : 'Pick ONE focus for this match'}</h3>
      <div class="focus-grid">${FOCUS_OPTIONS.map((f) => `<button class="focus-btn ${m.focus === f.id ? 'on' : ''}" data-focus="${f.id}"><b>${esc(f.cue)}</b><span>${esc(f.text)}</span></button>`).join('')}</div></div>
    ${m.date <= today ? `<button class="btn orange big block" id="log">After the game: log it (+${MATCH_XP} XP)</button>` : '<p class="muted">Come back after the game to log it and earn XP.</p>'}
    <p class="muted">The day before a match, today's session switches to a light one, and there's no power work.</p>
  </div>`;
  view.querySelectorAll('[data-focus]').forEach((b) => b.addEventListener('click', async () => {
    await setMatchFocus(m.id, b.dataset.focus);
    speak(`Your focus: ${FOCUS_OPTIONS.find((f) => f.id === b.dataset.focus).cue}`);
    renderMatch(id);
  }));
  const log = view.querySelector('#log');
  if (log) log.addEventListener('click', () => matchForm(m));
}

function matchForm(m) {
  const a = { enjoy: '', focusWent: null, focus1: 0, focus2: 0, organising: null, praise: null, next: '', goals: 0, assists: 0 };
  const seg = (key, opts) => `<div class="seg wide">${opts.map(([v, t]) => `<button data-k="${key}" data-v="${v}" class="${String(a[key]) === String(v) ? 'on' : ''}">${t}</button>`).join('')}</div>`;
  const stars = (key) => `<div class="stars">${[1, 2, 3, 4, 5].map((n) => `<button data-k="${key}" data-v="${n}" class="${a[key] >= n ? 'on' : ''}" aria-label="${n} out of 5">★</button>`).join('')}</div>`;
  const draw = () => {
    const keep = { enjoy: (view.querySelector('#enjoy') || {}).value, next: (view.querySelector('#nexttime') || {}).value };
    if (keep.enjoy != null) a.enjoy = keep.enjoy;
    if (keep.next != null) a.next = keep.next;
    view.innerHTML = `<div class="stack">
      <div class="row"><button class="iconbtn" id="back" aria-label="Back"><svg viewBox="0 0 24 24"><path d="M15 5 L8 12 L15 19"/></svg></button><div><div class="eyebrow">After the game</div><h1>Log your match</h1></div></div>
      <div class="card stack"><label class="field">1. What did you enjoy most?<textarea id="enjoy" rows="2" maxlength="200">${esc(a.enjoy)}</textarea></label></div>
      <div class="card stack"><b>2. Did your focus go well?</b>${seg('focusWent', [['lots', 'Lots'], ['some', 'Sometimes'], ['not', 'Not much']])}</div>
      <div class="card stack"><b>How switched on were you?</b><div class="spread"><span>First half</span>${stars('focus1')}</div><div class="spread"><span>Second half</span>${stars('focus2')}</div></div>
      <div class="card stack"><b>Your calls this match</b><span class="muted">Organising: SWAP!, TUCK IN!, PRESS NOW!</span>${seg('organising', [[0, '0'], [1, '1'], [2, '2'], [3, '3+']])}
        <span class="muted">Praise: GREAT BALL!, YES! AGAIN!</span>${seg('praise', [[0, '0'], [1, '1'], [2, '2'], [3, '3+']])}</div>
      <div class="card stack"><label class="field">3. What will you try next time?<textarea id="nexttime" rows="2" maxlength="200">${esc(a.next)}</textarea></label></div>
      <div class="card stack"><b>Just for fun</b>
        <div class="spread"><span>Goals</span><span class="row"><button class="iconbtn" data-step="goals" data-d="-1" aria-label="One fewer goal">−</button><b class="display" style="font-size:26px;min-width:30px;text-align:center">${a.goals}</b><button class="iconbtn" data-step="goals" data-d="1" aria-label="One more goal">+</button></span></div>
        <div class="spread"><span>Assists</span><span class="row"><button class="iconbtn" data-step="assists" data-d="-1" aria-label="One fewer assist">−</button><b class="display" style="font-size:26px;min-width:30px;text-align:center">${a.assists}</b><button class="iconbtn" data-step="assists" data-d="1" aria-label="One more assist">+</button></span></div></div>
      <button class="btn primary big block" id="save">Save match (+${MATCH_XP} XP)</button>
    </div>`;
    view.querySelector('#back').addEventListener('click', () => renderMatch(m.id));
    view.querySelectorAll('[data-k]').forEach((b) => b.addEventListener('click', () => {
      const v = b.dataset.v;
      a[b.dataset.k] = Number.isNaN(Number(v)) ? v : Number(v);
      draw();
    }));
    view.querySelectorAll('[data-step]').forEach((b) => b.addEventListener('click', () => {
      a[b.dataset.step] = Math.max(0, a[b.dataset.step] + Number(b.dataset.d)); draw();
    }));
    view.querySelector('#save').addEventListener('click', async () => {
      a.enjoy = view.querySelector('#enjoy').value.trim();
      a.next = view.querySelector('#nexttime').value.trim();
      if (!a.focus1 || !a.focus2) { toast('Give each half a focus score first'); return; }
      const res = await logMatch(m.id, {
        enjoy: a.enjoy, focusWent: a.focusWent, focus1: a.focus1, focus2: a.focus2,
        organising: a.organising || 0, praise: a.praise || 0, next: a.next, goals: a.goals, assists: a.assists,
      });
      matchDone(m, res);
    });
  };
  draw();
}

function matchDone(m, res) {
  const events = [];
  if (res.newCard) events.push(`<div class="event big">New ${esc(res.newCard.name)} card!</div>`);
  if (res.levelUp) events.push(`<div class="event big">Level up! You're now level ${res.levelUp}</div>`);
  res.rewards.forEach((r) => events.push(`<div class="event big">Reward unlocked: ${esc(r.name)}</div>`));
  view.innerHTML = `<div class="stack">
    <div class="summary-hero"><div class="eyebrow">Match logged</div><h1>Well played, ${esc(state.profile.name)}!</h1><div class="summary-xp">+${res.xp} XP</div></div>
    ${events.join('')}
    ${res.badges.map(badgeEvent).join('')}
    ${m.log.next ? `<div class="card"><div class="eyebrow">Next time</div><p style="font-weight:700">${esc(m.log.next)}</p></div>` : ''}
    <a class="btn primary big block" href="#/home">Back to my card</a>
  </div>`;
  window.scrollTo(0, 0);
  confetti();
  speak(`Well played, ${state.profile.name}!`);
}

function renderMatchLog(m) {
  const L = m.log;
  const focus = FOCUS_OPTIONS.find((f) => f.id === m.focus);
  const starsText = (n) => '★'.repeat(n) + '☆'.repeat(5 - n);
  view.innerHTML = `<div class="stack">
    <div class="row"><a class="iconbtn" href="#/calendar" aria-label="Back"><svg viewBox="0 0 24 24"><path d="M15 5 L8 12 L15 19"/></svg></a><div><div class="eyebrow">${formatDate(m.date)}</div><h1>Match${m.opponent ? ` vs ${esc(m.opponent)}` : ''}</h1></div></div>
    <div class="card stack" style="gap:8px">
      ${focus ? `<div class="spread"><span>Focus</span><b>${esc(focus.cue)}</b></div>` : ''}
      <div class="spread"><span>Focus went well</span><b>${esc({ lots: 'Lots', some: 'Sometimes', not: 'Not much' }[L.focusWent] || '-')}</b></div>
      <div class="spread"><span>First half</span><b class="starline">${starsText(L.focus1)}</b></div>
      <div class="spread"><span>Second half</span><b class="starline">${starsText(L.focus2)}</b></div>
      <div class="spread"><span>Organising calls</span><b>${L.organising >= 3 ? '3+' : L.organising}</b></div>
      <div class="spread"><span>Praise calls</span><b>${L.praise >= 3 ? '3+' : L.praise}</b></div>
      <div class="spread"><span>Goals · assists</span><b>${L.goals} · ${L.assists}</b></div>
    </div>
    ${L.enjoy ? `<div class="card"><div class="eyebrow">Enjoyed most</div><p>${esc(L.enjoy)}</p></div>` : ''}
    ${L.next ? `<div class="card"><div class="eyebrow">Next time</div><p>${esc(L.next)}</p></div>` : ''}
  </div>`;
}
