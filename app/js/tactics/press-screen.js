// Footy Tactics, out of possession: the pressing game screen. Their pass is on its way; you
// choose your run, why, and what to tell your partner. Then the ball arrives, he gets ready,
// and he passes again (or you win it).
import * as E from './engine.js';
import * as P from './press.js';
import { scenarioById } from './scenarios.js';
import { createPitch } from './pitch.js';
import { state, saveSettings, tacticsProgress, tacticsDifficulty, setTacticsDifficulty } from '../state.js';
import { completeTacticsRound } from '../rewards.js';
import { badgeEvent } from '../trophies.js';
import { drillById } from '../drills.js';
import { avatarSvg } from '../avatar.js';
import { speak, stopSpeaking } from '../media.js';
import { view, esc, confetti, icons } from '../ui.js';
import { starRow, markBadge, GRADE_CLASS, COL, awayColorFor } from './screens.js';

const SPEED_UP = 0.9;
const eyeIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12 C5 6 19 6 22 12 C19 18 5 18 2 12 Z"/><circle cx="12" cy="12" r="3"/></svg>';
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);

function kindText(e) {
  if (e.kind === 'pcall') return `Your call: ${P.PARTNER_CALLS[e.call].label}`;
  return `Your run: ${P.PRESS_INTENTS[e.intent].label.toLowerCase()}`;
}
const kindHead = (e) => { const t = kindText(e); return /[.!?]$/.test(t) ? t : `${t}.`; };

export function startPress(id, { onExit }) {
  const sc = scenarioById(id);
  if (!sc || !sc.playable) { onExit(); return () => {}; }
  let alive = true;
  let raf = 0;
  const homeColor = (state.profile.avatar && state.profile.avatar.shirt) || '#1E4FB3';
  const awayColor = awayColorFor(homeColor);
  if (state.settings.tacticsHints == null) state.settings.tacticsHints = true;
  let difficulty = tacticsDifficulty(sc.id);
  const lvl = () => E.DIFFICULTY[difficulty];

  let r; let shown; let phase; let caption; let moveTarget; let call; let banner; let result = null;
  let lastEntry = null; let lastExtra = null; let coachEntry = null; let coachResume = null;

  view.innerHTML = `<div class="ft-play">
    <div class="ft-top">
      <button class="iconbtn ft-exit" id="ft-exit" aria-label="Leave the game">${icons.close}</button>
      <div class="grow"><div class="eyebrow" id="ft-eyebrow"></div><div class="ft-title">${esc(sc.title)}</div></div>
      <div class="ft-count" id="ft-count"></div>
      <button class="ft-toggle" id="ft-hints"></button>
    </div>
    <div class="ft-main" id="ft-main">
      <div class="ft-pitch" id="ft-pitch"><div id="ft-over"></div></div>
      <div class="ft-panel" id="ft-panel" aria-live="polite"></div>
      <div class="ft-summary" id="ft-summary" hidden></div>
    </div>
  </div>`;
  const root = view.querySelector('.ft-play');
  const panelEl = view.querySelector('#ft-panel');
  const overEl = view.querySelector('#ft-over');
  const summaryEl = view.querySelector('#ft-summary');
  const pitch = createPitch(view.querySelector('#ft-pitch'), { onDown, onMove, onUp, view: sc.view });
  const avatar = avatarSvg(state.profile.avatar || {}, { ball: false, viewBox: '112 50 176 176', label: 'You' });

  view.querySelector('#ft-exit').addEventListener('click', () => onExit());
  const hintsBtn = view.querySelector('#ft-hints');
  hintsBtn.addEventListener('click', async () => {
    state.settings.tacticsHints = !state.settings.tacticsHints;
    await saveSettings();
    refresh();
  });
  const hints = () => !!state.settings.tacticsHints;
  const name = (pid) => (pid === r.me ? 'you' : r.players[pid].label);
  const partner = () => P.partnerOfPress(r);

  function newRound() {
    r = P.createPressRound(sc, { myNumber: state.profile.number, difficulty });
    pitch.setPlayers(Object.values(r.players), { me: r.me, homeColor, awayColor, homeGk: '#F5B700', awayGk: '#7C3AED', avatar });
    shown = { positions: P.pressSnapshot(r).positions, ball: Object.assign({}, r.ball), carrier: r.carrier };
    phase = 'intro'; caption = ''; moveTarget = null; call = 'none'; banner = null; result = null;
    lastEntry = null; lastExtra = null; coachEntry = null; coachResume = null;
    roundSerial += 1; pvKey = '';
    summaryEl.hidden = true;
    refresh();
  }

  // ---------- drawing ----------
  function fogOn() { return phase === 'press' && P.pressFogActive(r); }
  function hiddenSet() {
    const set = new Set();
    if (!fogOn()) return set;
    Object.keys(r.players).forEach((pid) => { if (P.pressHidden(r, pid)) set.add(pid); });
    return set;
  }
  function midLine(positions) {
    const xs = Object.values(r.players).filter((p) => p.team === 'home' && p.line === 'mid').map((p) => positions[p.id].x);
    return xs.length ? Math.min(...xs) - 0.5 : null;
  }
  function overlayModel() {
    const o = { arrows: [], spots: [], lanes: [], lineLabel: 'Your midfield line' };
    if (phase === 'intro' || phase === 'done') return o;
    o.lineX = midLine(shown.positions);
    const hidden = hiddenSet();
    if (fogOn()) {
      o.fog = { at: shown.positions[r.me], facing: r.facing };
      o.ghosts = [...hidden].filter((pid) => r.lastSeen[pid]).map((pid) => ({ at: r.lastSeen[pid], color: '#FFFFFF' }));
    }
    if (phase === 'press' && r.flight) {
      const f = r.flight;
      o.arrows.push({ from: f.start, to: f.rec, color: '#FFFFFF', dashed: true, short: 0.8, width: 0.35 });
      o.spots.push({ at: f.rec, color: '#FFFFFF', r: 1.1 });
      const me = shown.positions[r.me];
      o.runCircle = { at: me, r: P.PRESS_RUN };
      if (moveTarget) {
        o.arrows.push({ from: me, to: moveTarget, color: '#FFFFFF', dashed: true, short: 1.2, width: 0.3 });
        o.spots.push({ at: moveTarget, color: '#F5B700', r: 1.6, fill: 'rgba(255,255,255,0.25)' });
      }
      // Where everyone will be when he is ready to pass, if you run there (with your call).
      const pv = hints() ? pressPreview() : null;
      if (pv) o.paths = pathsTo(pv.positions, hidden);
      const pt = partner();
      if (pt && call !== 'none' && !pv) {
        const pp = shown.positions[pt.id];
        const to = call === 'press' ? f.rec : shown.positions[r.myMan];
        o.arrows.push({ from: pp, to, color: '#C7D2FE', dashed: true, short: 1.6, width: 0.28 });
      }
    }
    return o;
  }
  let pvKey = ''; let pvVal = null; let roundSerial = 0;
  function pressPreview() {
    const t = moveTarget || shown.positions[r.me];
    const key = `${roundSerial}|${r.history.length}|${t.x.toFixed(1)},${t.y.toFixed(1)}|${call}|${r.looks}`;
    if (key !== pvKey) {
      const b = {};
      hiddenSet().forEach((pid) => { if (r.lastSeen[pid]) b[pid] = r.lastSeen[pid]; });
      pvKey = key; pvVal = P.previewPress(r, t, { call, believe: b });
    }
    return pvVal;
  }
  function pathsTo(positions, hidden) {
    const out = [];
    Object.keys(positions).forEach((pid) => {
      if (pid === r.me || hidden.has(pid)) return;
      const a = shown.positions[pid]; const b = positions[pid];
      if (!a || !b || Math.hypot(a.x - b.x, a.y - b.y) < 1.0) return;
      out.push({ from: a, to: b, color: r.players[pid].team === 'away' ? '#FFA3A3' : '#A9CEFF' });
    });
    return out;
  }
  function coachOverlay(e) {
    const b = e.before;
    const o = { arrows: [], spots: [], lanes: [], lineLabel: 'Your midfield line' };
    o.lineX = midLine(b.positions);
    const me = b.positions[r.me];
    if (b.flight) o.arrows.push({ from: b.flight.start, to: b.flight.rec, color: '#FFFFFF', dashed: true, short: 0.8, width: 0.3 });
    if (dist(e.chosen.p, me) > 0.8) o.arrows.push({ from: me, to: e.chosen.p, color: COL.blue, short: 0.4 });
    o.spots.push({ at: e.chosen.p, color: COL.blue, r: 1.8, label: dist(e.chosen.p, me) > 0.8 ? 'You' : null });
    if (e.next && b.flight && b.positions[e.next]) o.arrows.push({ from: b.flight.rec, to: b.positions[e.next], color: COL.red, dashed: true, short: 1.4, width: 0.3 });
    (e.unseen || []).forEach((u) => {
      if (!u.seen) return;
      o.ghosts = (o.ghosts || []).concat([{ at: u.seen, color: '#FFFFFF' }]);
      if (dist(u.seen, u.at) > 1.5) o.arrows.push({ from: u.seen, to: u.at, color: COL.gold, dashed: true, short: 1.2, width: 0.28 });
    });
    if (e.bestIdea) o.spots.push({ at: e.bestIdea.p, color: COL.gold, r: 1.8, dashed: true, label: `Better: ${P.PRESS_INTENTS[e.bestIdea.intent].label.toLowerCase()}` });
    else if (e.mark < 9 && e.bestIntent && dist(e.bestIntent.p, e.chosen.p) > 1.5) o.spots.push({ at: e.bestIntent.p, color: COL.green, r: 1.8, dashed: true, label: 'Best spot' });
    return o;
  }
  const legend = (e) => `<span class="ft-legend"><i style="background:${COL.blue}"></i>you <i style="background:${COL.green}"></i>best${e.bestIdea ? ` <i style="background:${COL.gold}"></i>better idea` : ''}${e.next ? ` <i style="background:${COL.red}"></i>their next pass` : ''}</span>`;

  function draw() {
    if (phase === 'coach' && coachEntry && coachEntry.before) {
      const b = coachEntry.before;
      pitch.place(b.positions, b.ball, { hidden: new Set(), me: r.me, facing: b.facing, carrier: b.carrier });
      pitch.overlays(coachOverlay(coachEntry));
      return;
    }
    pitch.place(shown.positions, shown.ball, { hidden: hiddenSet(), me: r.me, facing: r.facing, carrier: shown.carrier });
    pitch.overlays(overlayModel());
  }

  // ---------- the panel ----------
  function coachLine(e, which) {
    const text = hints() ? esc(e.tip) : `<span class="muted">${esc(kindText(e))}. Tips are in the replay, or turn hints on.</span>`;
    const show = hints() && e.before ? `<button class="ft-showme" data-show="${which}">Show me</button>` : '';
    return `<div class="ft-coach ${GRADE_CLASS[e.grade]}">${markBadge(e)}<span class="grow">${text}</span>${show}</div>`;
  }
  function coachHtml() {
    if (!lastEntry) return '';
    return coachLine(lastEntry, 'main') + (lastExtra ? coachLine(lastExtra, 'extra') : '');
  }
  function panelHtml() {
    if (phase === 'intro') {
      const lv = tacticsProgress().levels[sc.id] || {};
      return `<div class="stack" style="gap:10px">
        <div class="ft-level" role="radiogroup" aria-label="Difficulty">${E.DIFFICULTY_ORDER.map((d) => `<button role="radio" aria-checked="${d === difficulty}" class="${d === difficulty ? 'on' : ''}" data-level="${d}"><b>${E.DIFFICULTY[d].label}</b>${starRow(lv[d] || 0)}</button>`).join('')}</div>
        <p class="muted ft-level-note">${esc(pressLevelNote(difficulty))}</p>
        <p class="ft-prompt"><b>${esc(sc.goal.replace('{passes}', r.passLimit))}</b></p>
        <button class="btn orange big block" id="start">Kick off</button>
        <ol class="ft-how"><li><b>Their pass is on its way:</b> drag yourself to where you want to be.</li><li><b>Tell your partner:</b> "I'll press, you cover" or "You press, I'll cover".</li><li><b>Tap why:</b> press him, block a pass, or mark your man (their 6).</li></ol>
        <p class="muted" style="font-size:15px">${esc(sc.blurb)}</p>
      </div>`;
    }
    if (phase === 'anim') return `${coachHtml()}<p class="ft-prompt muted">${esc(caption || '')}</p>`;
    if (phase === 'coach' && coachEntry) {
      const e = coachEntry;
      return `<div class="ft-coachhead"><div class="eyebrow">Coach's view · ${esc(kindText(e))}</div>${legend(e)}</div>
        <div class="ft-coach ${GRADE_CLASS[e.grade]}">${markBadge(e, 'big')}<span class="grow">${esc(e.tip)}</span></div>
        <button class="btn primary big block" id="coach-ok">Got it</button>`;
    }
    if (phase === 'press' && r.flight) {
      const f = r.flight;
      const mustLook = fogOn() && r.looks === 0;
      const pt = partner();
      return `${coachHtml()}<p class="ft-prompt"><b>${esc(cap(name(f.from)))} passes to ${esc(name(f.to))}.</b> ${mustLook ? '<b>Look over your shoulder first.</b> Then drag' : 'Drag'} yourself to a spot (or stay), tell ${pt ? esc(String(pt.num)) : 'your partner'}, and tap <b>why</b>:${hints() ? ' <span class="muted">The arrows show where everyone will be when he is ready to pass.</span>' : ''}</p>
        ${fogOn() ? `<div class="ft-actions"><button class="btn ft-look" id="look" ${r.looks ? 'disabled' : ''}>${eyeIcon}${r.looks ? 'Looked' : 'Look'}</button></div>` : ''}
        <div class="ft-pcalls" role="radiogroup" aria-label="Tell your partner">${P.PARTNER_CALL_ORDER.map((c) => `<button role="radio" aria-checked="${c === call}" class="${c === call ? 'on' : ''}" data-pcall="${c}">${esc(P.PARTNER_CALLS[c].label)}</button>`).join('')}</div>
        <div class="ft-intents ft-pintents">${P.PRESS_INTENT_ORDER.map((k) => `<button data-pintent="${k}"><b>${esc(P.PRESS_INTENTS[k].label)}</b><small>${esc(k === 'mark' ? 'stay goal-side of their 6' : P.PRESS_INTENTS[k].sub)}</small></button>`).join('')}</div>`;
    }
    return '';
  }
  function bindPanel() {
    const on = (sel, fn) => { const b = panelEl.querySelector(sel); if (b) b.addEventListener('click', fn); };
    on('#start', () => begin());
    on('#look', () => { if (P.pressLook(r)) refresh(); });
    on('#coach-ok', () => closeCoach());
    panelEl.querySelectorAll('[data-level]').forEach((b) => b.addEventListener('click', () => pickLevel(b.dataset.level)));
    panelEl.querySelectorAll('[data-pcall]').forEach((b) => b.addEventListener('click', () => { call = b.dataset.pcall; refresh(); }));
    panelEl.querySelectorAll('[data-pintent]').forEach((b) => b.addEventListener('click', () => commitPress(b.dataset.pintent)));
    panelEl.querySelectorAll('[data-show]').forEach((b) => b.addEventListener('click', () => {
      const e = b.dataset.show === 'extra' ? lastExtra : lastEntry;
      if (e && e.before) openCoach(e, phaseResume());
    }));
  }
  function refresh() {
    if (!alive) return;
    view.querySelector('#ft-eyebrow').textContent = `${lvl().label} · Scenario ${sc.num} · Footy Tactics`;
    hintsBtn.textContent = `Hints ${hints() ? 'on' : 'off'}`;
    hintsBtn.classList.toggle('on', hints());
    hintsBtn.setAttribute('aria-pressed', String(hints()));
    view.querySelector('#ft-count').innerHTML = `Their passes <b>${r.passes}/${r.passLimit}</b>`;
    panelEl.innerHTML = panelHtml();
    bindPanel();
    overEl.innerHTML = banner || '';
    const bb = overEl.querySelector('#ft-next');
    if (bb) bb.addEventListener('click', () => showSummary());
    draw();
  }

  function pressLevelNote(d) {
    if (d === 'easy') return 'Their players take their time and sometimes take a risk. Plenty of chances to win it.';
    if (d === 'hard') return 'Quick, careful passers who spot a trap. Players behind you stay hidden until you look.';
    return 'A good passing team. Players behind you stay hidden until you look.';
  }

  // ---------- touch ----------
  let dragging = false;
  function onDown(w) {
    if (!alive || !w || phase !== 'press') return;
    const me = shown.positions[r.me];
    if (Math.hypot(me.x - w.x, me.y - w.y) < 3) dragging = true;
    moveTarget = P.clampPressRun(r, w);
    draw();
  }
  function onMove(w) {
    if (!dragging || phase !== 'press' || !w) return;
    moveTarget = P.clampPressRun(r, w);
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => draw());
  }
  function onUp() { dragging = false; }

  // ---------- animation ----------
  const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - ((-2 * t + 2) ** 2) / 2);
  function animate(frames) {
    return new Promise((resolve) => {
      let i = 0;
      pitch.overlays(overlayModel());
      const next = () => {
        if (!alive) { resolve('dead'); return; }
        if (i >= frames.length) { resolve('done'); return; }
        const fr = frames[i];
        const from = shown;
        const dur = Math.max(260, fr.dur * 1000 * SPEED_UP);
        const t0 = performance.now();
        const tick = (now) => {
          if (!alive) { resolve('dead'); return; }
          const t = Math.min(1, (now - t0) / dur);
          const e = ease(t);
          const positions = {};
          Object.keys(fr.positions).forEach((pid) => {
            const a = from.positions[pid] || fr.positions[pid]; const b = fr.positions[pid];
            positions[pid] = { x: a.x + (b.x - a.x) * e, y: a.y + (b.y - a.y) * e };
          });
          const ball = { x: from.ball.x + (fr.ball.x - from.ball.x) * t, y: from.ball.y + (fr.ball.y - from.ball.y) * t };
          pitch.place(positions, ball, { hidden: new Set(), me: r.me, facing: r.facing, carrier: t >= 1 ? fr.carrier : null });
          if (t < 1) { raf = requestAnimationFrame(tick); return; }
          shown = { positions: fr.positions, ball: fr.ball, carrier: fr.carrier };
          i += 1;
          next();
        };
        raf = requestAnimationFrame(tick);
      };
      next();
    });
  }
  const paint = () => new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res)));

  // ---------- turns ----------
  async function pickLevel(d) {
    if (!E.DIFFICULTY[d]) return;
    difficulty = d;
    await setTacticsDifficulty(sc.id, d);
    newRound();
  }
  function phaseResume() {
    const was = phase;
    return () => { phase = was; refresh(); };
  }
  function openCoach(entry, resume) {
    coachEntry = entry; coachResume = resume;
    phase = 'coach';
    refresh();
  }
  function closeCoach() {
    const go = coachResume;
    coachEntry = null; coachResume = null;
    if (go) go(); else nextTurn();
  }
  function afterDecision(entry, resume) {
    if (entry && entry.before && hints() && r.status === 'playing' && entry.mark <= 6) openCoach(entry, resume);
    else resume();
  }

  async function begin() {
    phase = 'anim';
    caption = 'Your team pushes up to press their goal kick.';
    refresh();
    const frames = P.runPressLeadIn(r, sc);
    await animate(frames);
    if (!alive) return;
    speak('Their keeper plays it short. Where do you go?');
    nextTurn();
  }
  function nextTurn() {
    if (!alive) return;
    if (r.status !== 'playing') { endRound(); return; }
    moveTarget = null; call = 'none';
    shown = { positions: P.pressSnapshot(r).positions, ball: Object.assign({}, r.ball), carrier: r.carrier };
    phase = 'press';
    refresh();
  }
  async function commitPress(intent) {
    phase = 'anim'; caption = 'The ball is on its way…';
    refresh();
    await paint();
    const out = P.decidePress(r, moveTarget || shown.positions[r.me], intent, { call });
    if (!out) { nextTurn(); return; }
    lastEntry = out.entry; lastExtra = out.callEntry || null;
    refresh();
    await animate(out.frames);
    if (!alive) return;
    if (r.status !== 'playing') { endRound(); return; }
    const weak = out.callEntry && out.callEntry.mark < out.entry.mark && out.callEntry.before ? out.callEntry : out.entry;
    afterDecision(weak, nextTurn);
  }

  async function endRound() {
    phase = 'done';
    const won = r.status === 'won';
    const stars = P.pressStars(r);
    const calls = r.history.filter((e) => e.kind === 'pcall');
    result = await completeTacticsRound({
      scenarioId: sc.id, difficulty, stars, won, looked: r.stats.moveScans, receptions: r.stats.moveChances,
      rating: E.matchRating(r), calls: { right: calls.filter((e) => e.right).length, total: calls.length },
    });
    banner = `<div class="ft-banner ${won ? 'won' : 'lost'}">
      <div class="eyebrow">${won ? 'Ball won!' : 'Press broken'}</div>
      <h2>${esc(P.pressOutcomeText(r))}</h2>
      ${starRow(stars, true)}
      <button class="btn orange big block" id="ft-next">See how you did</button>
    </div>`;
    refresh();
    if (won) { confetti(); speak('You won it back! Brilliant pressing!'); } else speak('Unlucky. Have another go!');
  }

  // ---------- summary and replay ----------
  function showSummary() {
    stopSpeaking();
    banner = null;
    overEl.innerHTML = '';
    const stars = P.pressStars(r);
    const h = r.history;
    const won = r.status === 'won';
    const rating = E.matchRating(r);
    const runs = h.filter((e) => e.kind === 'press');
    const calls = h.filter((e) => e.kind === 'pcall');
    const thinking = runs.length ? `<div class="card stack" style="gap:6px"><h3>Your thinking</h3>
      ${P.PRESS_INTENT_ORDER.filter((k) => runs.some((e) => e.intent === k)).map((k) => {
    const list = runs.filter((e) => e.intent === k);
    return `<div class="spread"><span>${esc(P.PRESS_INTENTS[k].label)}</span><b>${list.filter((e) => e.intentOk).length} of ${list.length} worked</b></div>`;
  }).join('')}
      ${calls.length ? `<div class="spread"><span>Calls to your partner</span><b>${calls.filter((e) => e.right).length} of ${calls.length} right</b></div>` : ''}</div>` : '';
    const habit = r.stats.moveChances ? `<div class="card"><p>You looked over your shoulder before <b>${r.stats.moveScans} of ${r.stats.moveChances}</b> runs.</p></div>` : '';
    const idx = E.DIFFICULTY_ORDER.indexOf(difficulty);
    const up = E.DIFFICULTY[E.DIFFICULTY_ORDER[idx + 1]];
    const down = E.DIFFICULTY[E.DIFFICULTY_ORDER[idx - 1]];
    let levelCard = '';
    if (won && up) levelCard = `<div class="card stack ft-stepup" style="gap:8px"><div class="eyebrow">Next level</div><h3>Ready for ${up.label}?</h3><p class="muted">${esc(pressLevelNote(up.id))}</p><button class="btn orange big block" data-go-level="${up.id}">Play ${up.label}</button></div>`;
    else if (won) levelCard = `<div class="card" style="background:var(--green-tint)">${stars === 3 ? "<b>3 stars on Hard.</b> You've mastered this one!" : '<b>You beat Hard!</b> Now win it back with no poor decisions for 3 stars.'}</div>`;
    else if (down) levelCard = `<p class="muted" style="text-align:center">Finding ${lvl().label} tough? <button class="ft-link" data-go-level="${down.id}">Try ${down.label}</button></p>`;
    const tips = [];
    if (r.stats.moveChances > r.stats.moveScans) tips.push('scan-wall-fingers');
    if (calls.some((e) => !e.right)) tips.push('voice-tv');
    const drills = tips.map(drillById).filter(Boolean);
    summaryEl.hidden = false;
    summaryEl.scrollTop = 0;
    summaryEl.innerHTML = `<div class="stack" style="max-width:720px;margin:0 auto">
      <div class="summary-hero"><div class="eyebrow">${won ? 'Ball won' : 'Round over'} · ${lvl().label}</div><h1>${esc(P.pressOutcomeText(r))}</h1>
      <div style="margin:10px 0">${starRow(stars, true)}</div>
      ${rating != null ? `<div class="ft-rating ${rating >= 8 ? 'hi' : rating >= 6 ? 'mid' : 'lo'}"><b>${rating.toFixed(1)}</b><span>Match rating${result && result.newBestRating ? ' · your best!' : ''}</span></div>` : ''}
      ${result ? `<div class="summary-xp">+${result.xp} XP</div>${result.bonus ? `<div class="muted">Includes +${result.bonus} XP for winning on ${lvl().label}</div>` : ''}${result.levelUp ? `<div class="event big" style="margin-top:8px">Level up! You're now level ${result.levelUp}</div>` : ''}` : ''}</div>
      ${result && result.badges.length ? `<div class="stack" style="gap:8px">${result.badges.map(badgeEvent).join('')}</div>` : ''}
      ${result && result.rewards.length ? `<div class="card" style="background:var(--orange-tint)"><b>New reward unlocked:</b> ${result.rewards.map((x) => esc(x.name)).join(', ')}. Equip it in Trophies.</div>` : ''}
      ${result && result.newCard ? `<div class="card" style="background:var(--green-tint)"><b>Card upgrade!</b> You now have a ${esc(result.newCard.name)} card.</div>` : ''}
      ${won ? levelCard : ''}
      ${habit}
      ${thinking}
      <div class="stack" style="gap:8px"><h3>Your decisions</h3>
        ${h.map((e, i) => `<button class="ft-row" data-i="${i}" ${e.before ? '' : 'data-nobefore="1"'}>${markBadge(e)}<span class="ft-row-text"><b>${esc(kindHead(e))}</b> ${esc(e.tip)}</span></button>`).join('')}
      </div>
      ${drills.length ? `<div class="card stack" style="gap:8px"><h3>Practise it</h3>${drills.map((d) => `<a class="btn block" href="#/drill/${d.id}">${esc(d.title)} drill</a>`).join('')}</div>` : ''}
      <div class="ft-actions"><button class="btn primary big" id="replay" ${runs.length ? '' : 'disabled'}>Watch the replay</button><button class="btn orange big" id="again">Play again</button></div>
      ${won ? '' : levelCard}
      <a class="btn ghost block" href="#/tactics">All scenarios</a>
    </div>`;
    summaryEl.querySelector('#again').addEventListener('click', () => newRound());
    summaryEl.querySelectorAll('[data-go-level]').forEach((b) => b.addEventListener('click', () => pickLevel(b.dataset.goLevel)));
    summaryEl.querySelector('#replay').addEventListener('click', () => startReplay(0));
    summaryEl.querySelectorAll('.ft-row').forEach((b) => b.addEventListener('click', () => {
      const i = Number(b.dataset.i);
      const runIndex = runs.indexOf(h[i].before ? h[i] : h[i - 1]);
      startReplay(Math.max(0, runIndex));
    }));
  }

  function startReplay(index) {
    summaryEl.hidden = true;
    phase = 'replay';
    const runs = r.history.filter((e) => e.kind === 'press');
    let i = Math.max(0, Math.min(index, runs.length - 1));
    const show = () => {
      const e = runs[i];
      const callE = r.history[r.history.indexOf(e) + 1];
      const b = e.before;
      pitch.place(b.positions, b.ball, { hidden: new Set(), me: r.me, facing: b.facing, carrier: b.carrier });
      pitch.overlays(coachOverlay(e));
      panelEl.innerHTML = `<div class="ft-coachhead"><div class="eyebrow">Replay · run ${i + 1} of ${runs.length}</div>${legend(e)}</div>
        <div class="ft-coach ${GRADE_CLASS[e.grade]}">${markBadge(e, 'big')}<span class="grow"><b>${esc(kindHead(e))}</b> ${esc(e.tip)}</span></div>
        ${callE && callE.kind === 'pcall' ? `<div class="ft-coach ${GRADE_CLASS[callE.grade]}">${markBadge(callE)}<span class="grow"><b>${esc(kindHead(callE))}</b> ${esc(callE.tip)}</span></div>` : ''}
        <p class="muted" style="font-size:14px">The replay shows everyone, including players who were behind you.</p>
        <div class="ft-actions"><button class="btn" id="prev" ${i === 0 ? 'disabled' : ''}>Back</button><button class="btn primary" id="next" ${i >= runs.length - 1 ? 'disabled' : ''}>Next</button><button class="btn" id="done">Done</button></div>`;
      panelEl.querySelector('#prev').addEventListener('click', () => { i -= 1; show(); });
      panelEl.querySelector('#next').addEventListener('click', () => { i += 1; show(); });
      panelEl.querySelector('#done').addEventListener('click', () => showSummary());
    };
    show();
  }

  newRound();

  return () => {
    alive = false;
    cancelAnimationFrame(raf);
    stopSpeaking();
    pitch.destroy();
    if (root) root.remove();
  };
}
