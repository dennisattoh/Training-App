// Footy Tactics screens: the scenario menu, the game itself, the round summary and the replay.
import * as E from './engine.js';
import { SCENARIOS, MOMENTS, SKILLS, scenarioById } from './scenarios.js';
import { createPitch } from './pitch.js';
import { state, saveSettings, tacticsProgress, tacticsDifficulty, setTacticsDifficulty } from '../state.js';
import { completeTacticsRound } from '../rewards.js';
import { badgeEvent } from '../trophies.js';
import { drillById } from '../drills.js';
import { avatarSvg } from '../avatar.js';
import { speak, stopSpeaking } from '../media.js';
import { view, esc, confetti, icons } from '../ui.js';

const SPEED_UP = 0.9;
const GRADE_CLASS = { best: 'best', good: 'good', safe: 'safe', ok: 'safe', risky: 'risky', lost: 'lost' };
const KIND_LABEL = { move: 'Your move', pass: 'Pass', touch: 'First touch', carry: 'Carry', hold: 'Keep it' };
const eyeIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12 C5 6 19 6 22 12 C19 18 5 18 2 12 Z"/><circle cx="12" cy="12" r="3"/></svg>';

function starRow(n, big = false) {
  return `<span class="ft-stars${big ? ' big' : ''}" aria-label="${n} of 3 stars">${[0, 1, 2].map((i) => icons.star.replace('<svg ', `<svg class="${i < n ? 'on' : ''}" `)).join('')}</span>`;
}

// Stars at each difficulty, e.g. Easy ★★★  Medium ★☆☆  Hard ☆☆☆.
function levelStars(t, id) {
  const lv = t.levels[id] || {};
  return `<div class="ft-lvrow">${E.DIFFICULTY_ORDER.map((d) => `<span class="ft-lvstars"><span>${E.DIFFICULTY[d].label}</span>${starRow(lv[d] || 0)}</span>`).join('')}</div>`;
}

function awayColorFor(home) {
  const n = parseInt(home.slice(1), 16);
  const r = (n >> 16) & 255; const g = (n >> 8) & 255; const b = n & 255;
  if (r > 150 && g < 90 && b < 90) return '#111827';
  if (r > 200 && g > 200) return '#C8102E';
  return '#D62839';
}

// ---------- menu ----------
export function renderTacticsMenu(mode = 'moment') {
  const t = tacticsProgress();
  const card = (s) => `<${s.playable ? `a href="#/tactics/play/${s.id}"` : 'div aria-disabled="true"'} class="ft-card ${s.playable ? '' : 'soon'}">
      <span class="ft-card-num">${s.num}</span>
      <div class="stack" style="gap:5px"><h3>${esc(s.title)}</h3><p class="muted" style="font-size:14.5px">${esc(s.blurb)}</p>
      <div class="row" style="gap:6px"><span class="chip">${esc(s.position)}</span>${s.playable ? '' : '<span class="chip orange">Coming soon</span>'}</div>
      ${s.playable ? levelStars(t, s.id) : ''}</div>
    </${s.playable ? 'a' : 'div'}>`;
  const skillCard = (k) => {
    const drill = k.drill ? drillById(k.drill) : null;
    const uses = SCENARIOS.filter((s) => (s.skills || []).includes(k.id));
    return `<div class="card stack" style="gap:8px">
      <h3>${esc(k.title)}</h3><p class="muted">${esc(k.blurb)}</p>
      <div class="ft-skillrow"><b>Learn it</b>${drill ? `<a class="chip" href="#/drill/${drill.id}">${esc(drill.title)} drill</a>` : '<span class="muted" style="font-size:14px">Tabletop: "Where should you be now?"</span>'}</div>
      <div class="ft-skillrow"><b>Use it</b><span class="row" style="gap:6px">${uses.map((s) => (s.playable ? `<a class="chip orange" href="#/tactics/play/${s.id}">${s.num}. ${esc(s.title)}</a>` : `<span class="chip ft-soonchip">${s.num}. ${esc(s.title)}</span>`)).join('')}</span></div>
    </div>`;
  };
  view.innerHTML = `<div class="stack">
    <div><div class="eyebrow">Learn it, then use it</div><h1>Footy Tactics</h1><p class="muted" style="margin-top:6px">Match moments, one decision at a time. Look, move, pass.</p></div>
    ${t.rounds ? `<div class="card spread"><span>Rounds played: <b>${t.rounds}</b></span><span>Through the press: <b>${t.wins}</b></span>${t.receptions ? `<span>Looked first: <b>${Math.round((100 * t.looked) / t.receptions)}%</b></span>` : ''}</div>` : ''}
    <div class="seg" role="tablist" style="align-self:flex-start"><button data-mode="moment" class="${mode === 'moment' ? 'on' : ''}">By moment</button><button data-mode="skill" class="${mode === 'skill' ? 'on' : ''}">By skill</button></div>
    ${mode === 'moment'
    ? MOMENTS.map((m) => `<section class="stack" style="gap:10px"><h2>${m.label}</h2>${SCENARIOS.filter((s) => s.moment === m.id).map(card).join('')}</section>`).join('')
    : `<p class="muted">Each skill has a drill to learn it and scenarios to use it. Do them in any order.</p>${SKILLS.map(skillCard).join('')}`}
    <div class="card" style="background:var(--green-tint)"><b>Coming next:</b> freeze frames, quick "Where should you be now?" puzzles.</div>
  </div>`;
  view.querySelectorAll('[data-mode]').forEach((b) => b.addEventListener('click', () => {
    location.hash = b.dataset.mode === 'skill' ? '#/tactics/skills' : '#/tactics';
  }));
}

// ---------- the game ----------
export function startTactics(id, { onExit }) {
  const sc = scenarioById(id);
  if (!sc || !sc.playable) { onExit(); return () => {}; }
  let alive = true;
  let raf = 0;
  const homeColor = (state.profile.avatar && state.profile.avatar.shirt) || '#1E4FB3';
  const awayColor = awayColorFor(homeColor);
  const teamColor = (pid) => (pid.startsWith('h-') ? homeColor : awayColor);
  const midIds = sc.players.filter((p) => p.line === 'mid').map((p) => p.id);
  if (state.settings.tacticsHints == null) state.settings.tacticsHints = true;
  let difficulty = tacticsDifficulty(sc.id);
  const lvl = () => E.DIFFICULTY[difficulty];

  let r; let shown; let phase; let caption; let lastEntry; let moveTarget; let selected; let lofted; let options; let rest; let banner;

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
  const look = state.profile.avatar || {};
  const avatar = avatarSvg(look, { ball: false, viewBox: '112 50 176 176', label: 'You' });

  view.querySelector('#ft-exit').addEventListener('click', () => onExit());
  const hintsBtn = view.querySelector('#ft-hints');
  hintsBtn.addEventListener('click', async () => {
    state.settings.tacticsHints = !state.settings.tacticsHints;
    await saveSettings();
    refresh();
  });

  function newRound() {
    r = E.createRound(sc, { myNumber: state.profile.number, difficulty });
    pitch.setPlayers(Object.values(r.players), { me: r.me, homeColor, awayColor, homeGk: '#F2B705', awayGk: '#7C3AED', avatar });
    shown = { positions: E.snapshot(r).positions, ball: Object.assign({}, r.ball), carrier: r.carrier };
    phase = 'intro'; caption = ''; lastEntry = null; moveTarget = null; selected = null; lofted = false; options = null; rest = []; banner = null;
    summaryEl.hidden = true;
    refresh();
  }

  const hints = () => !!state.settings.tacticsHints;
  const label = (pid) => {
    if (pid === r.me) return 'You';
    const p = r.players[pid];
    return `${p.num} · ${p.label.replace(/^your /, '').replace(/^their /, 'their ')}`;
  };

  // ---------- drawing ----------
  function fogOn() {
    return r.status === 'playing' && E.fogActive(r) && ['incoming', 'bounce', 'play', 'carry'].includes(phase);
  }
  function hiddenSet() {
    const set = new Set();
    if (!fogOn()) return set;
    Object.keys(r.players).forEach((pid) => { if (E.isHidden(r, pid)) set.add(pid); });
    return set;
  }
  function overlayModel() {
    const o = {};
    if (phase === 'intro' || phase === 'done') return o;
    const mids = midIds.map((m) => shown.positions[m]).filter(Boolean);
    if (mids.length) o.lineX = Math.max(...mids.map((p) => p.x)) + 0.5;
    const hidden = hiddenSet();
    if (fogOn()) {
      o.fog = { at: shown.positions[r.me], facing: r.facing };
      o.ghosts = [...hidden].filter((pid) => r.lastSeen[pid]).map((pid) => ({ at: r.lastSeen[pid], color: teamColor(pid) }));
    }
    if (phase === 'move') {
      const me = shown.positions[r.me];
      o.runCircle = { at: me, r: E.RUN_RADIUS };
      if (moveTarget) {
        const color = hints() ? laneColorTo(moveTarget) : '#FFFFFF';
        o.arrows = [{ from: me, to: moveTarget, color: '#FFFFFF', dashed: true, short: 1.2, width: 0.3 }];
        o.spots = [{ at: moveTarget, color, r: 1.7, fill: 'rgba(255,255,255,0.25)' }];
        if (hints()) o.lanes = [{ from: shown.ball, to: moveTarget, color, dash: '0.8 0.5' }];
      }
    }
    if ((phase === 'play' || phase === 'carry') && r.status === 'playing') {
      if (hints() && phase === 'play') o.lanes = laneList(hidden);
      if (selected) o.arrows = [{ from: shown.ball, to: shown.positions[selected], color: '#FFFFFF', width: 0.5 }];
      o.selected = selected;
      if (phase === 'carry') o.runCircle = { at: shown.positions[r.carrier], r: E.CARRY_RADIUS };
      if (phase === 'carry' && moveTarget) o.spots = [{ at: moveTarget, color: '#FFFFFF', r: 1.2, fill: 'rgba(255,255,255,0.3)' }];
    }
    if (phase === 'bounce') o.pickable = E.bounceTargets(r);
    return o;
  }
  function laneList(hidden) {
    if (!options) options = E.passOptions(r);
    const out = [];
    options.filter((op) => op.lofted === lofted && !hidden.has(op.to)).forEach((op) => {
      const color = !op.ok ? '#E5484D' : op.margin < 0.2 ? '#F5B700' : '#4ADE80';
      out.push({ from: shown.ball, to: shown.positions[op.to], color, dash: lofted ? '1 0.6' : null });
    });
    return out;
  }
  function laneColorTo(spot) {
    const sim = E.cloneRound(r);
    Object.assign(sim.players[sim.me], E.clampRun(r, spot));
    const res = E.resolvePass(sim, sim.ball, sim.me, false);
    return !res.ok ? '#E5484D' : res.margin < 0.2 ? '#F5B700' : '#4ADE80';
  }
  function draw() {
    pitch.place(shown.positions, shown.ball, { hidden: hiddenSet(), me: r.me, facing: r.facing, carrier: shown.carrier });
    pitch.overlays(overlayModel());
  }

  // ---------- the panel ----------
  function coachHtml() {
    if (!lastEntry || !lastEntry.grade) return '';
    return `<div class="ft-coach ${GRADE_CLASS[lastEntry.grade]}"><span class="ft-grade">${E.GRADE_LABELS[lastEntry.grade]}</span><span>${hints() ? esc(lastEntry.tip) : `<span class="muted">${KIND_LABEL[lastEntry.kind]}. Tips are in the replay, or turn hints on.</span>`}</span></div>`;
  }
  function lookBtn() {
    if (!fogOn()) return '';
    const left = 2 - r.looks;
    return `<button class="btn ft-look" id="look" ${left <= 0 ? 'disabled' : ''}>${eyeIcon}Look${left > 0 ? ` (${left})` : 'ed'}</button>`;
  }
  function panelHtml() {
    if (phase === 'intro') {
      const lv = tacticsProgress().levels[sc.id] || {};
      return `<div class="stack" style="gap:10px">
        <div class="ft-level" role="radiogroup" aria-label="Difficulty">${E.DIFFICULTY_ORDER.map((d) => `<button role="radio" aria-checked="${d === difficulty}" class="${d === difficulty ? 'on' : ''}" data-level="${d}"><b>${E.DIFFICULTY[d].label}</b>${starRow(lv[d] || 0)}</button>`).join('')}</div>
        <p class="muted ft-level-note">${esc(lvl().blurb)}</p>
        <p class="ft-prompt"><b>${esc(sc.goal.replace('{passes}', r.passLimit))}</b></p>
        <button class="btn orange big block" id="start">Kick off</button>
        <ol class="ft-how"><li><b>Move:</b> drag yourself to a spot where you can help.</li><li><b>Pass:</b> tap a teammate. You choose every pass.</li><li><b>Ball coming to you?</b> Look over your shoulder, then pick your first touch.</li></ol>
        <p class="muted" style="font-size:15px">${esc(sc.blurb)}</p>
      </div>`;
    }
    if (phase === 'anim') return `${coachHtml()}<p class="ft-prompt muted">${esc(caption || '')}</p>`;
    if (phase === 'move') {
      return `${coachHtml()}<p class="ft-prompt"><b>Your move.</b> Drag yourself to a better spot (inside the circle), or stay where you are. ${label(r.carrier)} has the ball.</p>
        <div class="ft-actions"><button class="btn" id="stay">Stay here</button><button class="btn primary" id="go" ${moveTarget ? '' : 'disabled'}>Move there</button></div>`;
    }
    if (phase === 'play') {
      const c = r.carrier === r.me ? '<b>You have the ball.</b>' : `<b>${esc(label(r.carrier))} has the ball.</b>`;
      const closed = r.carrier === r.me && r.closed ? ' Your back is to goal, so you can only pass back or sideways.' : '';
      const passBtn = selected ? `<button class="btn primary big block" id="pass">${lofted ? 'Loft it' : 'Pass'} to ${esc(label(selected))}</button>` : '';
      return `${coachHtml()}<p class="ft-prompt">${c} Tap a teammate to pass.${closed}${hints() ? ' <span class="muted">Green lanes are open, yellow is risky, red gets cut out.</span>' : ''}</p>
        ${passBtn}
        <div class="ft-actions">${lookBtn()}<button class="btn ${lofted ? 'ft-on' : ''}" id="loft" aria-pressed="${lofted}">Lofted: ${lofted ? 'on' : 'off'}</button><button class="btn" id="carry" ${E.canCarry(r) ? '' : 'disabled'}>Carry it</button><button class="btn" id="hold">Keep it</button></div>`;
    }
    if (phase === 'carry') {
      return `${coachHtml()}<p class="ft-prompt"><b>Carry it.</b> Tap where to run with the ball (inside the circle).</p>
        <div class="ft-actions"><button class="btn" id="cancel">Back</button><button class="btn primary" id="docarry" ${moveTarget ? '' : 'disabled'}>Carry there</button></div>`;
    }
    if (phase === 'incoming') {
      return `${coachHtml()}<p class="ft-prompt"><b>Look, look, ball!</b> It's coming to you. Look first, then pick your first touch.</p>
        <div class="ft-actions">${lookBtn()}</div>
        <div class="ft-touch"><button data-touch="open">Open up<small>across your body, face forward</small></button><button data-touch="bounce">Bounce it<small>pass it first time</small></button><button data-touch="protect">Shield it<small>back to goal, keep it</small></button></div>`;
    }
    if (phase === 'bounce') {
      return `${coachHtml()}<p class="ft-prompt"><b>Bounce it.</b> Tap the teammate to pass to first time (the glowing ones).</p>
        <div class="ft-actions"><button class="btn" id="cancel">Back</button></div>`;
    }
    return '';
  }
  function bindPanel() {
    const on = (sel, fn) => { const b = panelEl.querySelector(sel); if (b) b.addEventListener('click', fn); };
    on('#start', () => begin());
    panelEl.querySelectorAll('[data-level]').forEach((b) => b.addEventListener('click', () => pickLevel(b.dataset.level)));
    on('#stay', () => commitMove(shown.positions[r.me]));
    on('#go', () => { if (moveTarget) commitMove(moveTarget); });
    on('#pass', () => { if (selected) commitPass(selected); });
    on('#loft', () => { lofted = !lofted; selected = null; refresh(); });
    on('#carry', () => { phase = 'carry'; moveTarget = null; selected = null; refresh(); });
    on('#hold', () => commitHold());
    on('#cancel', () => { phase = phase === 'bounce' ? 'incoming' : 'play'; moveTarget = null; refresh(); });
    on('#docarry', () => { if (moveTarget) commitCarry(moveTarget); });
    on('#look', () => { if (E.look(r)) { refresh(); } });
    panelEl.querySelectorAll('[data-touch]').forEach((b) => b.addEventListener('click', () => {
      const choice = b.dataset.touch;
      if (choice === 'bounce') {
        if (!E.bounceTargets(r).length) { caption = 'Nobody to bounce it to.'; return; }
        phase = 'bounce'; refresh(); return;
      }
      commitTouch(choice);
    }));
  }
  function refresh() {
    if (!alive) return;
    view.querySelector('#ft-eyebrow').textContent = `${lvl().label} · Scenario ${sc.num} · Footy Tactics`;
    hintsBtn.textContent = `Hints ${hints() ? 'on' : 'off'}`;
    hintsBtn.classList.toggle('on', hints());
    hintsBtn.setAttribute('aria-pressed', String(hints()));
    view.querySelector('#ft-count').innerHTML = `Passes <b>${r.passes}/${r.passLimit}</b>`;
    panelEl.innerHTML = panelHtml();
    bindPanel();
    overEl.innerHTML = banner || '';
    const bb = overEl.querySelector('#ft-next');
    if (bb) bb.addEventListener('click', () => showSummary());
    draw();
  }

  // ---------- touch input on the pitch ----------
  let dragging = false;
  function nearestPlayer(w, filter) {
    let best = null; let d = 3.2;
    Object.values(r.players).forEach((p) => {
      if (!filter(p)) return;
      const at = hiddenSet().has(p.id) ? r.lastSeen[p.id] : shown.positions[p.id];
      if (!at) return;
      const x = Math.hypot(at.x - w.x, at.y - w.y);
      if (x < d) { d = x; best = p.id; }
    });
    return best;
  }
  function onDown(w) {
    if (!alive || !w) return;
    if (phase === 'move') {
      const me = shown.positions[r.me];
      if (Math.hypot(me.x - w.x, me.y - w.y) < 3) dragging = true;
      moveTarget = E.clampRun(r, w);
      refreshLight();
    } else if (phase === 'play') {
      const pid = nearestPlayer(w, (p) => p.team === 'home' && p.id !== r.carrier);
      if (!pid) return;
      if (!E.canPass(r, pid, lofted)) {
        caption = '';
        selected = null;
        refresh();
        panelEl.insertAdjacentHTML('afterbegin', `<div class="ft-coach safe"><span class="ft-grade">Can't</span><span>${lofted ? 'A lofted pass needs time and 12 to 25 metres.' : (r.closed && r.carrier === r.me ? 'Your back is to goal: you can\'t see that pass.' : 'Too far for that pass.')}</span></div>`);
        return;
      }
      if (selected === pid) { commitPass(pid); return; }
      selected = pid;
      refresh();
    } else if (phase === 'carry') {
      const c = shown.positions[r.carrier];
      const dx = w.x - c.x; const dy = w.y - c.y; const d = Math.hypot(dx, dy) || 1;
      moveTarget = d > E.CARRY_RADIUS ? { x: c.x + (dx / d) * E.CARRY_RADIUS, y: c.y + (dy / d) * E.CARRY_RADIUS } : w;
      refreshLight();
    } else if (phase === 'bounce') {
      const targets = E.bounceTargets(r);
      const pid = nearestPlayer(w, (p) => targets.includes(p.id));
      if (pid) commitTouch('bounce', pid);
    }
  }
  function onMove(w) {
    if (!dragging || phase !== 'move' || !w) return;
    moveTarget = E.clampRun(r, w);
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => refreshLight());
  }
  function onUp() { dragging = false; }
  function refreshLight() {
    draw();
    const go = panelEl.querySelector('#go') || panelEl.querySelector('#docarry');
    if (go) go.disabled = !moveTarget;
  }

  // ---------- animation ----------
  const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - ((-2 * t + 2) ** 2) / 2);
  function animate(frames) {
    return new Promise((resolve) => {
      let i = 0;
      const next = () => {
        if (!alive) { resolve({ status: 'dead', rest: [] }); return; }
        if (i >= frames.length) { resolve({ status: 'done', rest: [] }); return; }
        const fr = frames[i];
        const from = shown;
        const dur = Math.max(260, fr.dur * 1000 * SPEED_UP);
        const t0 = performance.now();
        const hidden = hiddenSet();
        const tick = (now) => {
          if (!alive) { resolve({ status: 'dead', rest: [] }); return; }
          const t = Math.min(1, (now - t0) / dur);
          const e = ease(t);
          const positions = {};
          Object.keys(fr.positions).forEach((pid) => {
            const a = from.positions[pid] || fr.positions[pid]; const b = fr.positions[pid];
            positions[pid] = { x: a.x + (b.x - a.x) * e, y: a.y + (b.y - a.y) * e };
          });
          const ball = { x: from.ball.x + (fr.ball.x - from.ball.x) * t, y: from.ball.y + (fr.ball.y - from.ball.y) * t };
          pitch.place(positions, ball, { hidden, me: r.me, facing: r.facing, carrier: t >= 1 ? fr.carrier : null });
          if (t < 1) { raf = requestAnimationFrame(tick); return; }
          shown = { positions: fr.positions, ball: fr.ball, carrier: fr.carrier };
          i += 1;
          if (fr.pause) { resolve({ status: 'pause', rest: frames.slice(i) }); return; }
          next();
        };
        raf = requestAnimationFrame(tick);
      };
      pitch.overlays(overlayModel());
      next();
    });
  }
  const paint = () => new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res)));

  async function pickLevel(d) {
    if (!E.DIFFICULTY[d]) return;
    difficulty = d;
    await setTacticsDifficulty(sc.id, d);
    newRound();
  }

  // ---------- turns ----------
  async function begin() {
    phase = 'anim';
    caption = 'They push up to press you straight from the goal kick.';
    refresh();
    const frames = E.runLeadIn(r, sc);
    await animate(frames.slice(0, 1));
    caption = 'Your keeper plays it short to your left centre-back. Their press jumps.';
    refresh();
    await animate(frames.slice(1));
    speak('Your move');
    nextTurn();
  }

  function nextTurn() {
    if (!alive) return;
    if (r.status !== 'playing') { endRound(); return; }
    selected = null; lofted = false; moveTarget = null; options = null; caption = '';
    if (r.pending) phase = 'incoming';
    else if (r.carrier === r.me) phase = 'play';
    else phase = 'move';
    refresh();
  }

  async function commitMove(target) {
    phase = 'anim'; caption = 'Moving…';
    refresh();
    await paint();
    const out = E.decideMove(r, target);
    if (!out) { nextTurn(); return; }
    lastEntry = out.entry;
    await animate(out.frames);
    if (!alive) return;
    if (r.status !== 'playing') { endRound(); return; }
    phase = 'play'; options = null; selected = null;
    refresh();
  }

  async function commitPass(to) {
    const toMe = to === r.me;
    phase = 'anim'; caption = toMe ? 'Here it comes…' : 'Passing…';
    refresh();
    await paint();
    const out = E.decidePass(r, to, lofted);
    if (!out) { nextTurn(); return; }
    lastEntry = out.entry;
    if (toMe && out.res.ok) {
      phase = 'incoming';
      speak('Look, look, ball!');
      refresh();
      const res = await animate(out.frames);
      rest = res.rest;
      refresh();
      return;
    }
    refresh();
    await animate(out.frames);
    nextTurn();
  }

  async function commitTouch(choice, bounceTo) {
    phase = 'anim'; caption = '';
    refresh();
    if (rest.length) await animate(rest);
    rest = [];
    const out = E.decideTouch(r, choice, bounceTo);
    if (!out) { nextTurn(); return; }
    lastEntry = out.entry;
    refresh();
    await animate(out.frames);
    nextTurn();
  }

  async function commitCarry(target) {
    phase = 'anim'; caption = 'Carrying…';
    refresh();
    await paint();
    const out = E.decideCarry(r, target);
    if (!out) { nextTurn(); return; }
    lastEntry = out.entry;
    refresh();
    await animate(out.frames);
    nextTurn();
  }

  async function commitHold() {
    phase = 'anim'; caption = 'Keeping it…';
    refresh();
    await paint();
    const out = E.decideHold(r);
    if (!out) { nextTurn(); return; }
    lastEntry = out.entry;
    refresh();
    await animate(out.frames);
    nextTurn();
  }

  let result = null;
  async function endRound() {
    phase = 'done';
    const won = r.status === 'won';
    const stars = E.starsFor(r);
    result = await completeTacticsRound({ scenarioId: sc.id, difficulty, stars, won, looked: r.stats.looked, receptions: r.stats.receptions });
    banner = `<div class="ft-banner ${won ? 'won' : 'lost'}">
      <div class="eyebrow">${won ? 'Through!' : 'Turned over'}</div>
      <h2>${esc(E.outcomeText(r))}</h2>
      ${starRow(stars, true)}
      <button class="btn orange big block" id="ft-next">See how you did</button>
    </div>`;
    refresh();
    if (won) { confetti(); speak('Through their press! Brilliant!'); } else speak('Unlucky. Have another go!');
  }

  // ---------- summary and replay ----------
  function practiceTips() {
    const out = [];
    const h = r.history;
    if (r.stats.receptions > r.stats.looked) out.push('scan-wall-fingers');
    if (h.some((x) => x.kind === 'touch' && x.chosen.choice === 'open' && x.grade === 'lost')) out.push('left-wall');
    if (h.some((x) => x.kind === 'touch' && x.best && x.best.choice === 'open' && x.chosen.choice !== 'open')) out.push('left-across');
    return [...new Set(out)].slice(0, 2).map(drillById).filter(Boolean);
  }
  function showSummary() {
    stopSpeaking();
    banner = null;
    overEl.innerHTML = '';
    const stars = E.starsFor(r);
    const h = r.history;
    const tips = practiceTips();
    const habit = r.stats.receptions
      ? `You looked over your shoulder before <b>${r.stats.looked} of ${r.stats.receptions}</b> passes to you.`
      : 'The ball never came to you. Get into a spot where your team can find you.';
    const won = r.status === 'won';
    const idx = E.DIFFICULTY_ORDER.indexOf(difficulty);
    const up = E.DIFFICULTY[E.DIFFICULTY_ORDER[idx + 1]];
    const down = E.DIFFICULTY[E.DIFFICULTY_ORDER[idx - 1]];
    let levelCard = '';
    if (won && up) {
      levelCard = `<div class="card stack ft-stepup" style="gap:8px"><div class="eyebrow">Next level</div><h3>Ready for ${up.label}?</h3>
        <p class="muted">${esc(up.blurb)}</p><button class="btn orange big block" data-go-level="${up.id}">Play ${up.label}</button></div>`;
    } else if (won) {
      levelCard = `<div class="card" style="background:var(--green-tint)">${stars === 3 ? "<b>3 stars on Hard.</b> You've mastered this one!" : '<b>You beat Hard!</b> Now do it with no risky passes for 3 stars.'}</div>`;
    } else if (down) {
      levelCard = `<p class="muted" style="text-align:center">Finding ${lvl().label} tough? <button class="ft-link" data-go-level="${down.id}">Try ${down.label}</button></p>`;
    }
    summaryEl.hidden = false;
    summaryEl.scrollTop = 0;
    summaryEl.innerHTML = `<div class="stack" style="max-width:720px;margin:0 auto">
      <div class="summary-hero"><div class="eyebrow">${won ? 'Through their press' : 'Round over'} · ${lvl().label}</div><h1>${esc(E.outcomeText(r))}</h1>
      <div style="margin:10px 0">${starRow(stars, true)}</div>
      ${result ? `<div class="summary-xp">+${result.xp} XP</div>${result.bonus ? `<div class="muted">Includes +${result.bonus} XP for winning on ${lvl().label}</div>` : ''}${result.levelUp ? `<div class="event big" style="margin-top:8px">Level up! You're now level ${result.levelUp}</div>` : ''}` : ''}</div>
      ${result && result.badges.length ? `<div class="stack" style="gap:8px">${result.badges.map(badgeEvent).join('')}</div>` : ''}
      ${result && result.rewards.length ? `<div class="card" style="background:var(--orange-tint)"><b>New reward unlocked:</b> ${result.rewards.map((x) => esc(x.name)).join(', ')}. Equip it in Trophies.</div>` : ''}
      ${result && result.newCard ? `<div class="card" style="background:var(--green-tint)"><b>Card upgrade!</b> You now have a ${esc(result.newCard.name)} card.</div>` : ''}
      ${won ? levelCard : ''}
      <div class="card"><p>${habit}</p></div>
      <div class="stack" style="gap:8px"><h3>Your decisions</h3>
        ${h.map((e, i) => `<button class="ft-row" data-i="${i}"><span class="ft-grade ${GRADE_CLASS[e.grade]}">${E.GRADE_LABELS[e.grade]}</span><span class="ft-row-text"><b>${KIND_LABEL[e.kind]}.</b> ${esc(e.tip)}</span></button>`).join('')}
      </div>
      ${tips.length ? `<div class="card stack" style="gap:8px"><h3>Practise it</h3>${tips.map((d) => `<a class="btn block" href="#/drill/${d.id}">${esc(d.title)} drill</a>`).join('')}</div>` : ''}
      <div class="ft-actions"><button class="btn primary big" id="replay" ${h.length ? '' : 'disabled'}>Watch the replay</button><button class="btn orange big" id="again">Play again</button></div>
      ${won ? '' : levelCard}
      <a class="btn ghost block" href="#/tactics">All scenarios</a>
    </div>`;
    summaryEl.querySelector('#again').addEventListener('click', () => newRound());
    summaryEl.querySelectorAll('[data-go-level]').forEach((b) => b.addEventListener('click', () => pickLevel(b.dataset.goLevel)));
    summaryEl.querySelector('#replay').addEventListener('click', () => startReplay(0));
    summaryEl.querySelectorAll('.ft-row').forEach((b) => b.addEventListener('click', () => startReplay(Number(b.dataset.i))));
  }

  function startReplay(index) {
    summaryEl.hidden = true;
    phase = 'replay';
    const h = r.history;
    let i = Math.max(0, Math.min(index, h.length - 1));
    const show = () => {
      const e = h[i];
      const b = e.before;
      const me = b.positions[r.me];
      const o = {};
      const mids = midIds.map((m) => b.positions[m]);
      o.lineX = Math.max(...mids.map((p) => p.x)) + 0.5;
      o.arrows = []; o.spots = [];
      const blue = '#7CC4FF'; const green = '#4ADE80';
      if (e.kind === 'move') {
        if (Math.hypot(e.chosen.p.x - me.x, e.chosen.p.y - me.y) > 0.8) o.arrows.push({ from: me, to: e.chosen.p, color: blue, short: 0.4 });
        o.spots.push({ at: e.chosen.p, color: blue, r: 1.8, label: 'You' });
        if (Math.hypot(e.best.p.x - e.chosen.p.x, e.best.p.y - e.chosen.p.y) > 1.5) o.spots.push({ at: e.best.p, color: green, r: 1.8, dashed: true, label: 'Best spot' });
      } else {
        const from = b.ball;
        const target = (x) => (x.to ? b.positions[x.to] : null);
        if (e.chosen.p) o.arrows.push({ from, to: e.chosen.p, color: blue });
        else if (target(e.chosen)) o.arrows.push({ from, to: target(e.chosen), color: blue });
        if (e.best && e.grade !== 'best') {
          if (e.best.p) o.arrows.push({ from, to: e.best.p, color: green, dashed: true });
          else if (target(e.best)) o.arrows.push({ from, to: target(e.best), color: green, dashed: true });
        }
      }
      pitch.place(b.positions, b.ball, { hidden: new Set(), me: r.me, facing: b.facing, carrier: b.carrier });
      pitch.overlays(o);
      const p = panelEl;
      const bestText = e.kind === 'touch' && e.best ? ` <span class="muted">Best: ${e.best.choice === 'open' ? 'open up' : e.best.choice === 'protect' ? 'shield it' : 'bounce it'}.</span>` : '';
      p.innerHTML = `<div class="spread"><div class="eyebrow">Replay · decision ${i + 1} of ${h.length}</div><span class="muted" style="font-size:13px"><span style="color:#2563EB;font-weight:800">Blue</span> = you, <span style="color:#16794A;font-weight:800">green dashes</span> = best</span></div>
        <div class="ft-coach ${GRADE_CLASS[e.grade]}"><span class="ft-grade">${E.GRADE_LABELS[e.grade]}</span><span><b>${KIND_LABEL[e.kind]}.</b> ${esc(e.tip)}${bestText}</span></div>
        <p class="muted" style="font-size:14px">The replay shows everyone, including players who were behind you.</p>
        <div class="ft-actions"><button class="btn" id="prev" ${i === 0 ? 'disabled' : ''}>Back</button><button class="btn primary" id="next" ${i >= h.length - 1 ? 'disabled' : ''}>Next</button><button class="btn" id="done">Done</button></div>`;
      p.querySelector('#prev').addEventListener('click', () => { i -= 1; show(); });
      p.querySelector('#next').addEventListener('click', () => { i += 1; show(); });
      p.querySelector('#done').addEventListener('click', () => showSummary());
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
