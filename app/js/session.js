// A training session: for each drill, watch the cartoon demo, do the reps with the
// hit-or-miss tapper, film one rep hands-free, review it next to the demo, then a summary.
import { state, applyDrillResult, applyReview, currentStage, drillState, XP, sessionsThisWeek, streakWeeks } from './state.js';
import { completeSession } from './rewards.js';
import { badgeEvent } from './trophies.js';
import { playerCard } from './card.js';
import { drillById, RATINGS } from './drills.js';
import { createDemo } from './demo.js';
import { speak, speakSteps, stopSpeaking, canRecordInApp, openCamera, closeCamera, recordClip, pickFromCameraApp } from './media.js';
import { addItem, getAll, deleteItem, putItem } from './db.js';
import { view, esc, toast, confetti, icons } from './ui.js';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const STEP_NAMES = ['Watch', 'Do it', 'Film', 'Review'];

export function startSession(plan, { onExit }) {
  const drills = plan.drills.map(drillById);
  const results = [];
  let index = 0;
  let live = { demo: null, stream: null, timer: 0, urls: [] };
  let finished = false;

  // Stops the demo, camera and timers between screens. Speech carries on so
  // cues like "Target hit!" finish, except when leaving the session.
  function clearLive({ silence = false } = {}) {
    if (live.demo) live.demo.stop();
    closeCamera(live.stream);
    clearInterval(live.timer);
    live.urls.forEach((u) => URL.revokeObjectURL(u));
    if (silence) stopSpeaking();
    live = { demo: null, stream: null, timer: 0, urls: [] };
  }

  function header(step) {
    const d = drills[index];
    const total = drills.length;
    const bars = STEP_NAMES.map((n, i) => `<i class="${i < step ? 'done' : i === step ? 'now' : ''}" title="${n}"></i>`).join('');
    return `<div class="session-top">
      <button class="iconbtn" id="exit" aria-label="Leave the session">${icons.close}</button>
      <div class="grow"><div class="eyebrow">${esc(plan.label)}${total > 1 ? ` · drill ${index + 1} of ${total}` : ''} · ${STEP_NAMES[step]}</div>
      <h2 style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(d.title)}</h2><div class="progress-steps">${bars}</div></div>
    </div>`;
  }

  function bindExit() {
    view.querySelector('#exit').addEventListener('click', async () => {
      const msg = results.length ? 'Leave now? The drills you finished still count.' : 'Leave this session?';
      if (!confirm(msg)) return;
      clearLive({ silence: true });
      if (results.length && !finished) { finished = true; await completeSession(plan, results); }
      onExit();
    });
  }

  function render(html, step) {
    clearLive();
    view.innerHTML = `${header(step)}<div class="stack">${html}</div>`;
    bindExit();
    window.scrollTo(0, 0);
  }

  // ---------- 1. watch ----------
  function watch() {
    const d = drills[index];
    const st = currentStage(d);
    render(`<div id="demo"></div>
      <div class="goal"><b>Your goal</b>${esc(st.goal)}${st.note ? `<div class="muted" style="font-weight:600;margin-top:4px">${esc(st.note)}</div>` : ''}</div>
      <div class="card stack"><div class="spread"><h3>Steps</h3><button class="iconbtn" id="say" aria-label="Read the steps out loud">${icons.speaker}</button></div>
        <ol class="steps">${d.steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol><p class="muted"><b>You need:</b> ${esc(d.needs)}</p></div>
      <button class="btn primary big block" id="ready">I'm ready</button>`, 0);
    live.demo = createDemo(view.querySelector('#demo'), d.demo, state.profile.avatar);
    view.querySelector('#say').addEventListener('click', () => speakSteps(d.steps));
    view.querySelector('#ready').addEventListener('click', doIt);
    speakSteps([`${d.title}.`, ...d.steps]);
  }

  // ---------- 2. do it ----------
  function doIt() {
    const d = drills[index];
    const st = currentStage(d);
    const done = (result) => {
      const out = applyDrillResult(d, result);
      results.push(out);
      if (out.hit) { speak('Target hit! Brilliant!'); confetti(); }
      film(out);
    };
    if (st.mode === 'outOf') tapRounds(d, st, { rounds: st.rounds || 1, labels: null }, (scores) => done({ rounds: scores }));
    else if (st.mode === 'twoFeet') tapRounds(d, st, { rounds: 2, labels: ['Right foot', 'Left foot'] }, (scores) => done({ right: scores[0] || 0, left: scores[1] || 0 }));
    else if (st.mode === 'inARow') inARow(d, st, done);
    else if (st.mode === 'count') countMode(d, st, done);
    else if (st.mode === 'time') timeMode(d, st, done);
    else checklist(d, st, done);
  }

  function tapRounds(d, st, { rounds, labels }, finish) {
    const scores = [];
    let reps = [];
    const draw = () => {
      const round = scores.length;
      const roundLabel = labels ? labels[round] : `Round ${round + 1} of ${rounds}`;
      const L = state.progress.lofted;
      const extra = labels ? ` · square at ${round === 0 ? L.right : L.left} m` : '';
      const hits = reps.filter(Boolean).length;
      render(`<div class="goal"><b>${esc(roundLabel)}${extra}</b>Target: ${st.target} out of ${st.reps}</div>
        <div class="bignum">${hits}<small>OUT OF ${reps.length || 0}</small></div>
        <div class="repdots">${Array.from({ length: st.reps }, (_, i) => `<i class="${i < reps.length ? (reps[i] ? 'hit' : 'miss') : ''}"></i>`).join('')}</div>
        <div class="tapper"><button class="tap hit" id="hit">✓<small>${esc(d.hitLabel || 'Yes')}</small></button><button class="tap miss" id="miss">✗<small>${esc(d.missLabel || 'No')}</small></button></div>
        <div class="row"><button class="btn ghost" id="undo" ${reps.length ? '' : 'disabled'}>Undo</button>${scores.length ? '<button class="btn ghost" id="stop">Finish here</button>' : ''}</div>
        <p class="muted" style="text-align:center">The partner taps after each rep.</p>`, 1);
      const tap = (v) => {
        reps.push(v);
        if (reps.length === st.reps) {
          const score = reps.filter(Boolean).length;
          scores.push(score);
          reps = [];
          speak(score >= st.target ? `${score} out of ${st.reps}. Target hit!` : `${score} out of ${st.reps}.`);
          if (scores.length >= rounds) { finish(scores); return; }
          roundDone(score);
          return;
        }
        draw();
      };
      view.querySelector('#hit').addEventListener('click', () => tap(true));
      view.querySelector('#miss').addEventListener('click', () => tap(false));
      view.querySelector('#undo').addEventListener('click', () => { reps.pop(); draw(); });
      const stop = view.querySelector('#stop');
      if (stop) stop.addEventListener('click', () => finish(scores));
    };
    const roundDone = (score) => {
      const next = labels ? labels[scores.length] : `Round ${scores.length + 1}`;
      render(`<div class="summary-hero"><div class="eyebrow">${labels ? esc(labels[scores.length - 1]) : `Round ${scores.length}`}</div>
        <div class="bignum">${score}<small>OUT OF ${st.reps}</small></div>
        <h2>${score >= st.target ? 'Target hit!' : 'Keep going!'}</h2></div>
        <button class="btn primary big block" id="next">Start ${esc(next)}</button>
        <button class="btn ghost block" id="stop">Finish here</button>`, 1);
      view.querySelector('#next').addEventListener('click', draw);
      view.querySelector('#stop').addEventListener('click', () => finish(scores));
    };
    draw();
  }

  function inARow(d, st, finish) {
    const record = drillState(d.id).best || 0;
    let current = 0; let best = 0;
    const draw = () => {
      render(`<div class="goal"><b>Target: ${st.target} in a row</b>${esc(st.note || '')}</div>
        <div class="bignum">${current}<small>IN A ROW</small></div>
        <p style="text-align:center;font-weight:700">Best today: ${best} · Record: ${Math.max(record, best)}</p>
        <div class="tapper"><button class="tap hit" id="hit">+1<small>${esc(d.hitLabel)}</small></button><button class="tap miss" id="miss">✗<small>${esc(d.missLabel)}, start again</small></button></div>
        <button class="btn primary big block" id="done">Finished</button>`, 1);
      view.querySelector('#hit').addEventListener('click', () => {
        current += 1; best = Math.max(best, current);
        if (current === st.target) speak(`${current}! Target hit!`); else if (current % 10 === 0) speak(String(current));
        draw();
      });
      view.querySelector('#miss').addEventListener('click', () => { if (current) speak(`${current} in a row`); current = 0; draw(); });
      view.querySelector('#done').addEventListener('click', () => finish({ best }));
    };
    draw();
  }

  function countMode(d, st, finish) {
    const record = drillState(d.id).best;
    let current = 0; const goes = [];
    const draw = () => {
      render(`<div class="goal"><b>${esc(st.goal)}</b>${record != null ? `Your record: ${record}` : 'No record yet. Set one!'}</div>
        <div class="bignum">${current}<small>THIS GO</small></div>
        <div class="tapper"><button class="tap hit" id="plus">+1</button><button class="tap miss" id="minus">−1</button></div>
        <button class="btn orange big block" id="save">Save this go</button>
        ${goes.length ? `<p style="text-align:center;font-weight:700">Goes: ${goes.join(', ')} · Best today: ${Math.max(...goes)}</p>` : ''}
        <button class="btn primary big block" id="done" ${goes.length ? '' : 'disabled'}>Finished</button>`, 1);
      view.querySelector('#plus').addEventListener('click', () => { current += 1; draw(); });
      view.querySelector('#minus').addEventListener('click', () => { current = Math.max(0, current - 1); draw(); });
      view.querySelector('#save').addEventListener('click', () => {
        goes.push(current);
        if (record != null && current > record) speak(`${current}! New record!`); else speak(String(current));
        current = 0; draw();
      });
      view.querySelector('#done').addEventListener('click', () => finish({ best: Math.max(...goes) }));
    };
    draw();
  }

  function timeMode(d, st, finish) {
    const ds = drillState(d.id);
    let start = 0; let running = false; const times = [];
    const draw = (elapsed = 0) => {
      render(`<div class="goal"><b>${esc(st.goal)}</b>${ds.baseline != null ? `First time: ${ds.baseline.toFixed(1)} s · Best: ${Number(ds.best).toFixed(1)} s` : 'First go sets your time to beat.'}</div>
        <div class="stopwatch" id="clock">${elapsed.toFixed(1)}</div>
        <button class="tap ${running ? 'miss' : 'hit'} solo" id="startstop" style="width:100%">${running ? 'Stop' : 'Start'}</button>
        ${times.length ? `<p style="text-align:center;font-weight:700">Goes: ${times.map((t) => t.toFixed(1)).join(', ')} s</p>` : ''}
        <button class="btn primary big block" id="done" ${times.length && !running ? '' : 'disabled'}>Finished</button>`, 1);
      view.querySelector('#startstop').addEventListener('click', () => {
        if (!running) {
          running = true; start = performance.now(); draw(0);
          speak('Go!');
          live.timer = setInterval(() => { const c = view.querySelector('#clock'); if (c) c.textContent = ((performance.now() - start) / 1000).toFixed(1); }, 100);
        } else {
          running = false; clearInterval(live.timer);
          const t = (performance.now() - start) / 1000;
          times.push(t);
          speak(`${t.toFixed(1)} seconds`);
          draw(t);
        }
      });
      view.querySelector('#done').addEventListener('click', () => finish({ best: Math.min(...times) }));
    };
    draw();
  }

  function checklist(d, st, finish) {
    const ticked = new Set();
    render(`<div class="goal"><b>${esc(st.goal)}</b>${esc(st.note || '')}</div>
      <div class="checks">${st.items.map((t, i) => `<label><input type="checkbox" data-i="${i}">${esc(t)}</label>`).join('')}</div>
      ${st.measure ? `<label class="field">${esc(st.measure.label)} (${esc(st.measure.unit)})<input id="measure" inputmode="numeric" maxlength="4" placeholder="e.g. 160"></label>` : ''}
      <button class="btn primary big block" id="done">Finished</button>`, 1);
    view.querySelectorAll('[data-i]').forEach((c) => c.addEventListener('change', () => { if (c.checked) ticked.add(c.dataset.i); else ticked.delete(c.dataset.i); }));
    view.querySelector('#done').addEventListener('click', () => {
      const m = view.querySelector('#measure');
      finish({ done: ticked.size, measure: m && m.value ? Number(m.value.replace(/\D/g, '')) : null });
    });
  }

  // ---------- 3. film ----------
  function film(out) {
    const d = drills[index];
    if (!d.points || !d.points.length || currentStage(d).mode === 'checklist') { next(); return; }
    const method = state.settings.recordMethod;
    const inApp = method !== 'native' && canRecordInApp();
    render(`<div class="card stack"><h3>Film one rep</h3>
        <p>Prop the device up or ask your partner to hold it. ${inApp ? `Tap start, get in position, and it films ${state.settings.clipSeconds} seconds by itself.` : 'The camera app will open. Film one rep, then tap Use Video.'}</p></div>
      ${inApp ? `<div class="camera-box" id="cambox" hidden><video id="cam" playsinline muted autoplay></video><div class="camera-count" id="count"></div><div class="rec-dot" id="rec" hidden>REC</div></div>
        <div class="row"><button class="btn primary big" id="open" style="flex:1">Turn on camera</button><button class="btn" id="flip" hidden>Switch camera</button></div>
        <button class="btn orange big block" id="start" hidden>Start (5-second countdown)</button>` : '<button class="btn primary big block" id="native">Open camera app</button>'}
      <button class="btn ghost block" id="skip">Skip filming this time</button>`, 2);
    view.querySelector('#skip').addEventListener('click', next);
    if (!inApp) { view.querySelector('#native').addEventListener('click', () => useCameraApp(out)); return; }
    let facing = state.settings.facing;
    const openCam = async () => {
      const video = view.querySelector('#cam');
      try {
        closeCamera(live.stream);
        live.stream = await openCamera(video, { facing, sound: state.settings.recordSound });
        view.querySelector('#cambox').hidden = false;
        view.querySelector('#open').hidden = true;
        view.querySelector('#flip').hidden = false;
        view.querySelector('#start').hidden = false;
      } catch (e) {
        toast("The camera didn't open. Using the camera app instead.");
        useCameraApp(out);
      }
    };
    view.querySelector('#open').addEventListener('click', openCam);
    view.querySelector('#flip').addEventListener('click', () => { facing = facing === 'environment' ? 'user' : 'environment'; openCam(); });
    view.querySelector('#start').addEventListener('click', async (ev) => {
      ev.target.disabled = true;
      view.querySelector('#flip').hidden = true;
      const count = view.querySelector('#count');
      speak('Get ready');
      for (const n of [5, 4, 3, 2, 1]) { count.textContent = String(n); if (n <= 3) speak(String(n)); await sleep(1000); }
      count.textContent = 'GO!'; speak('Go!');
      await sleep(400); count.textContent = '';
      const rec = view.querySelector('#rec'); rec.hidden = false;
      try {
        const blob = await recordClip(live.stream, view.querySelector('#cam'), {
          seconds: state.settings.clipSeconds,
          method: method === 'canvas' ? 'canvas' : 'direct',
          onTick: (s) => { rec.textContent = `REC ${s}`; },
        });
        speak('Done!');
        await saveAndReview(blob, out);
      } catch (e) {
        toast(`Recording didn't work: ${e.message}`);
        useCameraApp(out);
      }
    });
  }

  async function useCameraApp(out) {
    const file = await pickFromCameraApp();
    if (!file) { toast('No clip this time'); next(); return; }
    await saveAndReview(file, out);
  }

  async function saveAndReview(blob, out) {
    const d = drills[index];
    let id = null;
    try {
      const existing = (await getAll('clips')).filter((c) => c.drillId === d.id);
      id = await addItem('clips', { drillId: d.id, at: Date.now(), blob, size: blob.size, type: blob.type, starred: false, first: existing.length === 0 });
      out.clipId = id;
      out.xp += XP.filmed;
      await pruneClips(d.id);
    } catch (e) {
      toast("Couldn't save the clip on this device");
    }
    review(blob, id, out);
  }

  // Keep starred clips, the first-ever clip, and the latest 3 for each drill.
  async function pruneClips(drillId) {
    const clips = (await getAll('clips')).filter((c) => c.drillId === drillId).sort((a, b) => b.at - a.at);
    let kept = 0;
    for (const c of clips) {
      if (c.starred || c.first) continue;
      kept += 1;
      if (kept > 3) await deleteItem('clips', c.id);
    }
  }

  // ---------- 4. review ----------
  function review(blob, clipId, out) {
    const d = drills[index];
    const url = URL.createObjectURL(blob);
    let starred = false;
    render(`<div class="review">
        <div><div class="label-tag">YOU</div><video id="mine" playsinline controls src="${url}"></video></div>
        <div><div class="label-tag">THE DEMO</div><div id="demo"></div></div>
      </div>
      <div class="row"><span class="seg" role="group" aria-label="Speed">${[1, 0.5, 0.25].map((s) => `<button data-speed="${s}" class="${s === 1 ? 'on' : ''}">${s === 1 ? '1×' : s === 0.5 ? '½×' : '¼×'}</button>`).join('')}</span>
        <button class="btn" id="back">◀ Frame</button><button class="btn" id="fwd">Frame ▶</button></div>
      <div class="card stack"><h3>Tick what you did</h3>
        <div class="checks">${d.points.map((p, i) => `<label><input type="checkbox" data-p="${i}">${esc(p.text)}</label>`).join('')}</div></div>
      <button class="btn block" id="star">${icons.star.replace('<svg', '<svg style="width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:2"')}Keep this clip</button>
      <button class="btn primary big block" id="done">Done</button>`, 3);
    live.urls.push(url);
    const video = view.querySelector('#mine');
    live.demo = createDemo(view.querySelector('#demo'), d.demo, state.profile.avatar);
    view.querySelectorAll('[data-speed]').forEach((b) => b.addEventListener('click', () => {
      const s = Number(b.dataset.speed);
      video.playbackRate = s; live.demo.setSpeed(s);
      view.querySelectorAll('[data-speed]').forEach((x) => x.classList.toggle('on', x === b));
    }));
    const step = (dir) => { video.pause(); video.currentTime = Math.max(0, video.currentTime + dir / 30); };
    view.querySelector('#back').addEventListener('click', () => step(-1));
    view.querySelector('#fwd').addEventListener('click', () => step(1));
    const starBtn = view.querySelector('#star');
    starBtn.addEventListener('click', () => {
      starred = !starred;
      starBtn.classList.toggle('orange', starred);
      starBtn.lastChild.textContent = starred ? 'Clip kept' : 'Keep this clip';
    });
    view.querySelector('#done').addEventListener('click', async () => {
      const ticked = Array.from(view.querySelectorAll('[data-p]')).filter((c) => c.checked).map((c) => Number(c.dataset.p));
      applyReview(d, ticked, out);
      if (clipId != null && starred) {
        const clip = (await getAll('clips')).find((c) => c.id === clipId);
        if (clip) { clip.starred = true; await putItem('clips', clip); }
      }
      next();
    });
  }

  // ---------- next drill or summary ----------
  function next() {
    index += 1;
    if (index < drills.length) { watch(); return; }
    summary();
  }

  async function summary() {
    clearLive();
    finished = true;
    const res = await completeSession(plan, results);
    const big = [];
    if (res.newCard) big.push(`New ${res.newCard.name} card!`);
    if (res.levelUp) big.push(`Level up! You're now level ${res.levelUp}`);
    res.rewards.forEach((r) => big.push(`Reward unlocked: ${r.name}`));
    const events = [];
    results.forEach((r) => r.events.forEach((e) => events.push({ big: e.startsWith('Stage') || e.startsWith('New drill'), text: `${r.title}: ${e}` })));
    const week = sessionsThisWeek();
    const ratings = RATINGS.map((r) => {
      const after = state.progress.ratings[r.id];
      const before = after - (res.changes[r.id] || 0);
      const diff = Math.floor(after) - Math.floor(before);
      return `<div>${r.short} ${Math.floor(after)}${diff > 0 ? ` <b>+${diff}</b>` : ''}</div>`;
    }).join('');
    const ch = res.challenge;
    view.innerHTML = `<div class="stack">
      <div class="summary-hero"><div class="eyebrow">Session complete</div><h1>Great work, ${esc(state.profile.name)}!</h1>
        <div class="session-score"><div><span class="score">${res.rating.toFixed(1)}</span><small>SESSION RATING</small></div><div><span class="score xp">+${res.xp}</span><small>XP</small></div></div>
        ${res.pots ? '<div class="pots">PLAYER OF THE SESSION</div>' : ''}</div>
      ${big.map((t) => `<div class="event big">${esc(t)}</div>`).join('')}
      ${res.badges.map(badgeEvent).join('')}
      ${events.length ? `<div class="events">${events.map((e) => `<div class="event ${e.big ? 'big' : ''}">${esc(e.text)}</div>`).join('')}</div>` : ''}
      ${ch ? `<div class="card stack" style="gap:8px"><div class="spread"><div class="eyebrow">Weekly challenge</div>${ch.done ? '<span class="chip orange">Done! +100 XP</span>' : ''}</div><b>${esc(ch.text)}</b><div class="xpbar"><div style="width:${Math.round((ch.value / ch.target) * 100)}%"></div></div><span class="muted">${ch.value} of ${ch.target}</span></div>` : ''}
      <div class="card stack" style="gap:8px"><h3>What you did</h3>
        ${results.map((r) => `<div class="spread"><span>${r.hit ? '✓ ' : ''}${esc(r.title)}</span><span class="muted" style="text-align:right">${esc(r.headline)}</span></div>`).join('')}</div>
      <div class="card stack" style="gap:8px"><h3>Your card</h3>${res.newCard || res.levelUp ? playerCard({ compact: true }) : ''}<div class="rating-change">${ratings}</div></div>
      <div class="card spread"><div><div class="eyebrow">This week</div><b class="display" style="font-size:26px">${week} of 3 sessions</b></div><div style="text-align:right"><div class="eyebrow">Streak</div><b class="display" style="font-size:26px">${streakWeeks()}</b></div></div>
      <button class="btn primary big block" id="home">Back to my card</button>
    </div>`;
    window.scrollTo(0, 0);
    confetti();
    const said = [`Great work, ${state.profile.name}!`, `Session rating ${res.rating.toFixed(1)}.`];
    if (res.pots) said.push('Player of the session!');
    if (res.badges.length) said.push(`New badge: ${res.badges[0].badge.name}!`);
    speak(said.join(' '));
    view.querySelector('#home').addEventListener('click', onExit);
  }

  watch();
}
