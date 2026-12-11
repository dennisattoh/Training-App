// Screens and navigation: first-run setup, home and player card, drills, progress and the grown-ups area.
import {
  state, loadState, saveProfile, saveSettings, saveProgress, playerLevel, overall, rating,
  sessionsThisWeek, streakWeeks, todaysPlan, drillState, isUnlocked, currentStage, allSessions, sha256, DEFAULT_AVATAR,
  tacticsProgress,
} from './state.js';
import { DRILLS, MISSIONS, RATINGS, drillById } from './drills.js';
import { avatarSvg, SKINS, HAIR_STYLES, HAIR_COLORS, SHIRTS, SHORTS, BOOTS } from './avatar.js';
import { createDemo, renderDemoFrame, hasDemo } from './demo.js';
import { speakSteps, stopSpeaking } from './media.js';
import { startSession } from './session.js';
import { getAll, deleteItem, putItem, storageInfo, askToPersist, clearStore, kvSet } from './db.js';
import { view, esc, toast, icons, formatDate, mb } from './ui.js';
import { renderTacticsMenu, startTactics } from './tactics/screens.js';

let cleanup = null;
let parentUnlockedUntil = 0;

function setCleanup(fn) {
  if (cleanup) cleanup();
  cleanup = fn;
}

function setTab(name) {
  document.querySelectorAll('#tabbar a').forEach((a) => a.classList.toggle('active', a.dataset.tab === name));
}

async function route() {
  setCleanup(null);
  stopSpeaking();
  document.body.classList.remove('in-session');
  if (!state.profile) { document.body.classList.add('in-session'); renderOnboarding(); return; }
  const parts = (location.hash || '#/home').replace(/^#\/?/, '').split('/');
  const page = parts[0] || 'home';
  setTab(page === 'drill' ? 'drills' : page);
  window.scrollTo(0, 0);
  if (page === 'drills') renderDrills();
  else if (page === 'drill') renderDrill(parts[1]);
  else if (page === 'progress') await renderProgress();
  else if (page === 'tactics' && parts[1] === 'play') runTactics(parts[2]);
  else if (page === 'tactics') renderTacticsMenu(parts[1] === 'skills' ? 'skill' : 'moment');
  else if (page === 'parent') await renderParent();
  else renderHome();
}

function runTactics(id) {
  document.body.classList.add('in-session');
  const stop = startTactics(id, { onExit: () => { location.hash = '#/tactics'; } });
  setCleanup(stop);
}

function runSession(plan) {
  setCleanup(null);
  document.body.classList.add('in-session');
  window.scrollTo(0, 0);
  startSession(plan, {
    onExit: () => {
      if (location.hash === '#/home') route(); else location.hash = '#/home';
    },
  });
}

// ---------- home ----------
function playerCard() {
  const p = state.profile;
  return `<div class="player-card" aria-label="Player card">
    <div class="pc-left"><div class="pc-rating">${overall()}</div><div class="pc-pos">CM</div>${p.number ? `<div class="pc-number">#${esc(p.number)}</div>` : ''}</div>
    <div class="pc-avatar">${avatarSvg(p.avatar, { number: p.number, ball: false, viewBox: '70 40 260 430', label: `${esc(p.name)}'s cartoon player` })}</div>
    <div class="pc-name">${esc(p.name)}</div>
    <div class="pc-stats">${RATINGS.map((r) => `<div class="pc-stat"><b>${rating(r.id)}</b><span>${r.short}</span></div>`).join('')}</div>
  </div>`;
}

function renderHome() {
  const p = state.profile;
  const lvl = playerLevel();
  const plan = todaysPlan();
  const week = sessionsThisWeek();
  const streak = streakWeeks();
  const dots = [0, 1, 2].map((i) => `<i class="${i < week ? 'on' : ''}"></i>`).join('');
  view.innerHTML = `<div class="stack">
    <div><div class="eyebrow">Hi ${esc(p.name)}</div><h1>Ready to train?</h1></div>
    ${playerCard()}
    <div class="card stack" style="gap:10px">
      <div class="spread"><b class="display" style="font-size:24px">Level ${lvl.level}</b><span class="muted">${lvl.into} / ${lvl.need} XP</span></div>
      <div class="xpbar" role="progressbar" aria-valuenow="${lvl.into}" aria-valuemax="${lvl.need}"><div style="width:${Math.round((lvl.into / lvl.need) * 100)}%"></div></div>
      <div class="spread">
        <div><div class="eyebrow">This week</div><div class="dots" aria-label="${week} of 3 sessions">${dots}</div></div>
        <div style="text-align:right"><div class="eyebrow">Streak</div><b class="display" style="font-size:28px">${streak} ${streak === 1 ? 'week' : 'weeks'}</b></div>
      </div>
    </div>
    ${week >= 3 ? '<div class="card"><b>3 sessions done this week. Brilliant!</b><p class="muted">Rest helps your body get stronger. Free play is always fine.</p></div>' : ''}
    <div class="plan-card">
      <div class="eyebrow">Today</div>
      <h2>${plan.label}: ${plan.subtitle}</h2>
      <div class="row">${plan.drills.map((id) => `<span class="chip">${esc(drillById(id).title)}</span>`).join('')}</div>
      <button class="btn orange big block" id="go-session">Start ${plan.label}</button>
      <p class="muted" style="font-size:14px">About 20 to 25 minutes. Not on a club training day or the day before a match.</p>
    </div>
    <a class="btn block" href="#/drills">Pick any drill</a>
    <a class="ft-home" href="#/tactics">
      <div class="stack" style="gap:4px"><div class="eyebrow">New · Footy Tactics</div><h2>Can you play through their press?</h2><p>Match moments, one decision at a time. Look, move, pass.</p></div>
      <svg viewBox="0 0 48 48" aria-hidden="true"><rect x="3" y="7" width="42" height="34" rx="4"/><path d="M24 7 V41"/><circle cx="24" cy="24" r="5"/><circle cx="13" cy="18" r="2.6" class="dot"/><circle cx="31" cy="30" r="2.6" class="dot"/><path d="M15 19 L29 28" class="pass"/></svg>
    </a>
  </div>`;
  view.querySelector('#go-session').addEventListener('click', () => runSession(plan));
}

// ---------- drills ----------
function stageLine(d) {
  if (!isUnlocked(d)) {
    const need = drillById(d.unlock.drill);
    return `Locked: reach stage ${d.unlock.stage} of ${esc(need.title)}`;
  }
  const ds = drillState(d.id);
  const st = currentStage(d);
  return `Stage ${Math.min(ds.stage, d.stages.length)} · ${esc(st.goal)}`;
}

function renderDrills() {
  view.innerHTML = `<div class="stack"><h1>Drills</h1>
    ${MISSIONS.map((m) => `<section class="stack" style="gap:10px">
      <div class="mission-head"><span class="mission-num">${m.id}</span><div><h2>${esc(m.title)}</h2><p class="muted">${esc(m.blurb)}</p></div></div>
      ${DRILLS.filter((d) => d.mission === m.id).map((d) => `<a class="drill-card ${isUnlocked(d) ? '' : 'locked'}" href="#/drill/${d.id}">
        <div class="drill-thumb" data-thumb="${d.demo || ''}">${hasDemo(d.demo) ? '' : `<div class="noanim">${d.bookLevel === 2 ? 'LEVEL 2' : 'STEPS'}</div>`}</div>
        <div class="stack" style="gap:4px"><h3>${esc(d.title)}</h3><p class="muted" style="font-size:14.5px">${stageLine(d)}</p>${drillState(d.id).best != null ? `<span class="chip orange" style="align-self:flex-start">Best: ${formatBest(d)}</span>` : ''}</div>
      </a>`).join('')}
    </section>`).join('')}
  </div>`;
  view.querySelectorAll('[data-thumb]').forEach((el) => {
    const kind = el.dataset.thumb;
    if (hasDemo(kind)) renderDemoFrame(el, kind, state.profile.avatar);
  });
}

function formatBest(d) {
  const ds = drillState(d.id);
  const mode = currentStage(d).mode;
  if (mode === 'time') return `${Number(ds.best).toFixed(1)} s`;
  if (mode === 'inARow') return `${ds.best} in a row`;
  if (mode === 'outOf') return `${ds.best} / 10`;
  return String(ds.best);
}

function renderDrill(id) {
  const d = drillById(id);
  if (!d) { location.hash = '#/drills'; return; }
  const unlocked = isUnlocked(d);
  const st = currentStage(d);
  view.innerHTML = `<div class="stack">
    <div class="row"><a class="iconbtn" href="#/drills" aria-label="Back to drills">${icons.back}</a><div><div class="eyebrow">Mission ${d.mission}</div><h1>${esc(d.title)}</h1></div></div>
    <div id="demo"></div>
    <div class="goal"><b>${unlocked ? `Stage ${Math.min(drillState(d.id).stage, d.stages.length)} goal` : 'Locked'}</b>${unlocked ? esc(st.goal) : stageLine(d)}${st.note ? `<div class="muted" style="font-weight:600;margin-top:4px">${esc(st.note)}</div>` : ''}</div>
    <div class="card stack"><div class="spread"><h3>How to do it</h3><button class="iconbtn" id="say" aria-label="Read the steps out loud">${icons.speaker}</button></div>
      <ol class="steps">${d.steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>
      <p class="muted"><b>You need:</b> ${esc(d.needs)}</p></div>
    <button class="btn primary big block" id="do" ${unlocked ? '' : 'disabled'}>Do this drill now</button>
  </div>`;
  const demo = createDemo(view.querySelector('#demo'), d.demo, state.profile.avatar);
  setCleanup(() => demo.stop());
  view.querySelector('#say').addEventListener('click', () => speakSteps(d.steps));
  view.querySelector('#do').addEventListener('click', () => runSession({ type: null, label: d.title, subtitle: '', drills: [d.id] }));
}

// ---------- progress ----------
async function renderProgress() {
  const lvl = playerLevel();
  const sessions = (await allSessions()).sort((a, b) => b.at - a.at);
  const tried = DRILLS.filter((d) => drillState(d.id).sessions > 0);
  view.innerHTML = `<div class="stack"><h1>Progress</h1>
    <div class="card stack" style="gap:8px">
      <div class="spread"><b class="display" style="font-size:24px">Level ${lvl.level}</b><span class="muted">${state.progress.xp} XP in total</span></div>
      <div class="spread"><span>Sessions: <b>${state.progress.sessionDates.length}</b></span><span>This week: <b>${sessionsThisWeek()} of 3</b></span><span>Streak: <b>${streakWeeks()}</b></span></div>
    </div>
    <div class="card stack" style="gap:10px"><h3>My ratings</h3>
      ${RATINGS.map((r) => `<div class="statbar"><span>${r.label}</span><div class="bar"><div style="width:${rating(r.id)}%"></div></div><b>${rating(r.id)}</b></div>`).join('')}
    </div>
    ${tacticsProgress().rounds ? `<div class="card stack" style="gap:8px"><h3>Footy Tactics</h3>
      <div class="spread"><span>Rounds played</span><b>${tacticsProgress().rounds}</b></div>
      <div class="spread"><span>Through the press</span><b>${tacticsProgress().wins}</b></div>
      ${tacticsProgress().receptions ? `<div class="spread"><span>Looked before receiving</span><b>${Math.round((100 * tacticsProgress().looked) / tacticsProgress().receptions)}%</b></div>` : ''}
    </div>` : ''}
    <div class="card stack" style="gap:8px"><h3>My bests</h3>
      ${tried.length ? tried.map((d) => `<div class="spread"><span>${esc(d.title)}</span><b>${drillState(d.id).best != null ? formatBest(d) : '-'}</b></div>`).join('') : '<p class="muted">Finish a session to see your bests here.</p>'}
      ${state.progress.lofted ? `<div class="spread"><span>Target square, right foot</span><b>${state.progress.lofted.right} m</b></div><div class="spread"><span>Target square, left foot</span><b>${state.progress.lofted.left} m</b></div>` : ''}
    </div>
    <div class="stack" style="gap:8px"><h3>Sessions</h3>
      <div class="history">${sessions.length ? sessions.map((s) => `<div class="card" style="padding:12px 14px">
        <div class="spread"><b>${formatDate(s.date)}</b><span class="chip orange">+${s.xp} XP</span></div>
        ${s.drills.map((x) => `<p class="muted" style="font-size:14.5px">${x.hit ? '✓ ' : ''}${esc((drillById(x.drillId) || {}).title || x.drillId)}: ${esc(x.headline)}</p>`).join('')}
      </div>`).join('') : '<p class="muted">No sessions yet.</p>'}</div>
    </div>
  </div>`;
}

// ---------- avatar editor (setup and grown-ups area) ----------
function avatarEditor(container, look, number, onChange) {
  const a = Object.assign({}, DEFAULT_AVATAR, look);
  const swatches = (key, list) => `<div class="swatches">${list.map((c) => `<button class="swatch ${a[key] === c ? 'on' : ''}" data-key="${key}" data-val="${c}" style="background:${c}" aria-label="${key} colour"></button>`).join('')}</div>`;
  const draw = () => {
    container.innerHTML = `<div class="grid2" style="align-items:start">
      <div class="card" style="padding:8px;max-width:320px;justify-self:center;width:100%">${avatarSvg(a, { number, label: 'Your cartoon player' })}</div>
      <div class="stack">
        <div class="stack" style="gap:8px"><b>Skin</b>${swatches('skin', SKINS)}</div>
        <div class="stack" style="gap:8px"><b>Hair</b><div class="row">${HAIR_STYLES.map((h) => `<button class="pill ${a.hair === h.id ? 'on' : ''}" data-key="hair" data-val="${h.id}">${h.label}</button>`).join('')}</div>${swatches('hairColor', HAIR_COLORS)}</div>
        <div class="stack" style="gap:8px"><b>Shirt</b>${swatches('shirt', SHIRTS)}</div>
        <div class="stack" style="gap:8px"><b>Shorts and socks</b>${swatches('shorts', SHORTS)}</div>
        <div class="stack" style="gap:8px"><b>Boots</b><div class="row">${BOOTS.map((b) => `<button class="pill ${a.boots === b.id ? 'on' : ''}" data-key="boots" data-val="${b.id}">${b.label}</button>`).join('')}</div></div>
      </div>
    </div>`;
    container.querySelectorAll('[data-key]').forEach((btn) => btn.addEventListener('click', () => {
      a[btn.dataset.key] = btn.dataset.val;
      if (btn.dataset.key === 'shorts') a.socks = btn.dataset.val;
      onChange(Object.assign({}, a));
      draw();
    }));
  };
  draw();
}

// ---------- PIN pad ----------
function pinPad(container, title, subtitle, onDone) {
  let pin = '';
  const draw = () => {
    container.innerHTML = `<div class="stack" style="align-items:center;text-align:center">
      <h2>${title}</h2>${subtitle ? `<p class="muted">${subtitle}</p>` : ''}
      <div class="pindots">${[0, 1, 2, 3].map((i) => `<i class="${i < pin.length ? 'on' : ''}"></i>`).join('')}</div>
      <div class="pinpad">${[1, 2, 3, 4, 5, 6, 7, 8, 9, '', 0, '⌫'].map((k) => (k === '' ? '<span></span>' : `<button data-k="${k}" aria-label="${k === '⌫' ? 'Delete' : k}">${k}</button>`)).join('')}</div>
    </div>`;
    container.querySelectorAll('[data-k]').forEach((b) => b.addEventListener('click', () => {
      const k = b.dataset.k;
      if (k === '⌫') pin = pin.slice(0, -1); else if (pin.length < 4) pin += k;
      draw();
      if (pin.length === 4) { const done = pin; pin = ''; setTimeout(() => onDone(done), 150); }
    }));
  };
  draw();
}

// ---------- first run ----------
function renderOnboarding() {
  const draft = { name: '', number: '', avatar: Object.assign({}, DEFAULT_AVATAR) };
  let firstPin = null;
  const step1 = () => {
    view.innerHTML = `<div class="stack" style="max-width:560px;margin:0 auto">
      <div class="eyebrow">Welcome</div><h1>Let's make your player</h1>
      <p class="muted">Your name and everything you film stay on this device.</p>
      <label class="field">Your first name<input id="name" autocomplete="off" maxlength="16" value="${esc(draft.name)}"></label>
      <label class="field">Shirt number<input id="num" inputmode="numeric" maxlength="2" value="${esc(draft.number)}" placeholder="e.g. 8"></label>
      <button class="btn primary big block" id="next">Next</button>
    </div>`;
    view.querySelector('#next').addEventListener('click', () => {
      draft.name = view.querySelector('#name').value.trim();
      draft.number = view.querySelector('#num').value.replace(/\D/g, '').slice(0, 2);
      if (!draft.name) { toast('Type your first name first'); return; }
      step2();
    });
  };
  const step2 = () => {
    view.innerHTML = `<div class="stack"><div class="eyebrow">Step 2 of 3</div><h1>Make it look like you</h1><div id="editor"></div>
      <div class="row"><button class="btn" id="back">Back</button><button class="btn primary big" id="next" style="flex:1">Looks like me!</button></div></div>`;
    avatarEditor(view.querySelector('#editor'), draft.avatar, draft.number, (a) => { draft.avatar = a; });
    view.querySelector('#back').addEventListener('click', step1);
    view.querySelector('#next').addEventListener('click', step3);
  };
  const step3 = () => {
    view.innerHTML = '<div class="stack" style="max-width:420px;margin:0 auto"><div class="eyebrow">Step 3 of 3 · For a grown-up</div><div id="pad"></div></div>';
    const pad = view.querySelector('#pad');
    const ask = () => pinPad(pad, 'Grown-up: choose a 4-digit PIN', 'It locks settings and deleting clips.', (p) => { firstPin = p; confirmPin(); });
    const confirmPin = () => pinPad(pad, 'Type the PIN again', '', async (p) => {
      if (p !== firstPin) { toast("The PINs didn't match. Try again."); ask(); return; }
      state.profile = { name: draft.name, number: draft.number, avatar: draft.avatar, createdAt: Date.now() };
      state.settings.pinHash = await sha256(p);
      await saveProfile(); await saveSettings(); await saveProgress();
      askToPersist();
      location.hash = '#/home';
      route();
    });
    ask();
  };
  step1();
}

// ---------- grown-ups area ----------
async function renderParent() {
  if (Date.now() > parentUnlockedUntil) {
    view.innerHTML = '<div class="stack" style="max-width:420px;margin:0 auto"><div class="eyebrow">Grown-ups only</div><div id="pad"></div></div>';
    pinPad(view.querySelector('#pad'), 'Enter the PIN', '', async (p) => {
      if ((await sha256(p)) === state.settings.pinHash) { parentUnlockedUntil = Date.now() + 10 * 60 * 1000; renderParent(); }
      else toast('Wrong PIN');
    });
    return;
  }
  const s = state.settings;
  const info = await storageInfo();
  const clips = (await getAll('clips')).sort((a, b) => b.at - a.at);
  const toggle = (key, label, hint) => `<div class="setting"><div><b>${label}</b>${hint ? `<div class="muted" style="font-size:14px">${hint}</div>` : ''}</div><button class="toggle ${s[key] ? 'on' : ''}" data-toggle="${key}" aria-pressed="${s[key] ? 'true' : 'false'}" aria-label="${label}"></button></div>`;
  const seg = (key, label, options) => `<div class="setting"><b>${label}</b><div class="seg">${options.map(([v, t]) => `<button class="${String(s[key]) === String(v) ? 'on' : ''}" data-seg="${key}" data-val="${v}">${t}</button>`).join('')}</div></div>`;
  view.innerHTML = `<div class="stack">
    <div class="spread"><h1>Grown-ups</h1><button class="btn" id="lock">${icons.lock}Lock</button></div>
    <div class="card">
      ${toggle('voice', 'Voice cues', 'Spoken countdowns and steps')}
      ${toggle('recordSound', 'Record sound with clips', 'Hear the player\'s calls on clips. Uses the microphone')}
      ${seg('clipSeconds', 'Clip length', [[4, '4 s'], [6, '6 s'], [10, '10 s']])}
      ${seg('facing', 'Camera', [['environment', 'Back'], ['user', 'Front']])}
      ${seg('recordMethod', 'Recording', [['auto', 'Normal'], ['canvas', 'Fix sideways'], ['native', 'Camera app']])}
    </div>
    <div class="card stack" style="gap:8px"><h3>Storage</h3>
      <p>${mb(info.usage)} used of ${mb(info.quota)} available. ${info.persisted ? 'Protected from automatic clean-up.' : 'Not yet protected from clean-up.'}</p>
      ${info.persisted ? '' : '<button class="btn" id="persist">Protect storage</button>'}
    </div>
    <div class="card stack" style="gap:8px"><div class="spread"><h3>Clips (${clips.length})</h3>${clips.some((c) => !c.starred) ? '<button class="btn danger" id="del-unstarred">Delete unstarred</button>' : ''}</div>
      <div class="cliplist">${clips.length ? clips.map((c) => `<div class="clip"><span>${c.starred ? '★ ' : ''}${esc((drillById(c.drillId) || {}).title || 'Clip')} · ${new Date(c.at).toLocaleDateString()} · ${mb(c.size)}</span>
        <span class="row" style="gap:6px"><button class="btn" data-play="${c.id}" style="min-height:40px;padding:6px 12px">Play</button><button class="btn danger" data-del="${c.id}" style="min-height:40px;padding:6px 12px">Delete</button></span></div>`).join('') : '<p class="muted">No clips yet.</p>'}</div>
      <video id="clip-player" playsinline controls hidden style="width:100%;border-radius:14px;background:#000"></video>
    </div>
    <div class="card stack" style="gap:10px"><h3>Player</h3>
      <label class="field">First name<input id="p-name" maxlength="16" value="${esc(state.profile.name)}"></label>
      <label class="field">Shirt number<input id="p-num" inputmode="numeric" maxlength="2" value="${esc(state.profile.number || '')}"></label>
      <div class="row"><button class="btn primary" id="save-player">Save</button><button class="btn" id="edit-look">Change the player's look</button></div>
    </div>
    <div class="card stack" style="gap:10px"><h3>Data</h3>
      <p class="muted">Everything is kept on this device only. Export a backup now and then.</p>
      <div class="row"><button class="btn" id="export">Export progress</button><button class="btn" id="change-pin">Change PIN</button><button class="btn danger" id="reset">Reset everything</button></div>
    </div>
  </div>`;

  view.querySelector('#lock').addEventListener('click', () => { parentUnlockedUntil = 0; location.hash = '#/home'; });
  view.querySelectorAll('[data-toggle]').forEach((b) => b.addEventListener('click', async () => { s[b.dataset.toggle] = !s[b.dataset.toggle]; await saveSettings(); renderParent(); }));
  view.querySelectorAll('[data-seg]').forEach((b) => b.addEventListener('click', async () => {
    const v = b.dataset.val;
    s[b.dataset.seg] = b.dataset.seg === 'clipSeconds' ? Number(v) : v;
    await saveSettings(); renderParent();
  }));
  const persist = view.querySelector('#persist');
  if (persist) persist.addEventListener('click', async () => { const ok = await askToPersist(); toast(ok ? 'Storage protected' : "The device didn't allow it yet. Install the app to the home screen first."); renderParent(); });
  view.querySelectorAll('[data-play]').forEach((b) => b.addEventListener('click', () => {
    const c = clips.find((x) => String(x.id) === b.dataset.play);
    const v = view.querySelector('#clip-player');
    v.hidden = false; v.src = URL.createObjectURL(c.blob); v.play().catch(() => {});
  }));
  view.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', async () => {
    if (!confirm('Delete this clip?')) return;
    await deleteItem('clips', Number(b.dataset.del)); renderParent();
  }));
  const delUn = view.querySelector('#del-unstarred');
  if (delUn) delUn.addEventListener('click', async () => {
    if (!confirm('Delete every clip that is not starred?')) return;
    for (const c of clips.filter((x) => !x.starred && !x.first)) await deleteItem('clips', c.id);
    renderParent();
  });
  view.querySelector('#save-player').addEventListener('click', async () => {
    const name = view.querySelector('#p-name').value.trim();
    if (!name) { toast('Name can\'t be empty'); return; }
    state.profile.name = name;
    state.profile.number = view.querySelector('#p-num').value.replace(/\D/g, '').slice(0, 2);
    await saveProfile(); toast('Saved');
  });
  view.querySelector('#edit-look').addEventListener('click', () => {
    let look = Object.assign({}, state.profile.avatar);
    view.innerHTML = '<div class="stack"><h1>Change the look</h1><div id="editor"></div><div class="row"><button class="btn" id="cancel">Cancel</button><button class="btn primary big" id="save" style="flex:1">Save look</button></div></div>';
    avatarEditor(view.querySelector('#editor'), look, state.profile.number, (a) => { look = a; });
    view.querySelector('#cancel').addEventListener('click', renderParent);
    view.querySelector('#save').addEventListener('click', async () => { state.profile.avatar = look; await saveProfile(); toast('Look saved'); renderParent(); });
  });
  view.querySelector('#export').addEventListener('click', async () => {
    const data = { exportedAt: new Date().toISOString(), progress: state.progress, sessions: await allSessions() };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = `training-progress-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.append(a); a.click(); a.remove();
  });
  view.querySelector('#change-pin').addEventListener('click', () => {
    view.innerHTML = '<div class="stack" style="max-width:420px;margin:0 auto"><div id="pad"></div><button class="btn ghost" id="cancel">Cancel</button></div>';
    view.querySelector('#cancel').addEventListener('click', renderParent);
    pinPad(view.querySelector('#pad'), 'New 4-digit PIN', '', async (p) => { state.settings.pinHash = await sha256(p); await saveSettings(); toast('PIN changed'); renderParent(); });
  });
  view.querySelector('#reset').addEventListener('click', async () => {
    const typed = prompt('This deletes the player, progress and all clips on this device. Type RESET to confirm.');
    if (typed !== 'RESET') return;
    await clearStore('clips'); await clearStore('sessions');
    await kvSet('profile', null); await kvSet('progress', null);
    await loadState();
    parentUnlockedUntil = 0;
    location.hash = '';
    route();
  });
}

// ---------- start ----------
window.addEventListener('hashchange', route);
loadState().then(route);
if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
