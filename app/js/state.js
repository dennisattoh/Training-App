// Player profile, settings and progress: XP, ratings, drill stages, unlocks and the weekly streak.
import { kvGet, kvSet, addItem, getAll } from './db.js';
import { DRILLS, RATINGS, drillById } from './drills.js';

export const state = { profile: null, settings: null, progress: null };

export const DEFAULT_AVATAR = {
  skin: '#A86B44', hair: 'curly', hairColor: '#1A120E',
  shirt: '#1E4FB3', shorts: '#1B2547', socks: '#1B2547', boots: 'gold',
};

const DEFAULT_SETTINGS = {
  pinHash: null, recordSound: true, clipSeconds: 6, voice: true, recordMethod: 'auto', facing: 'environment',
};

function defaultProgress() {
  const ratings = {};
  RATINGS.forEach((r) => { ratings[r.id] = 60; });
  return { xp: 0, ratings, drills: {}, sessionDates: [], lastSessionType: null, lofted: { right: 15, left: 15 }, records: {}, tactics: defaultTactics() };
}
function defaultTactics() {
  return { rounds: 0, wins: 0, best: {}, looked: 0, receptions: 0 };
}

export async function loadState() {
  state.profile = (await kvGet('profile')) || null;
  state.settings = Object.assign({}, DEFAULT_SETTINGS, (await kvGet('settings')) || {});
  const saved = (await kvGet('progress')) || {};
  state.progress = Object.assign(defaultProgress(), saved);
  state.progress.ratings = Object.assign(defaultProgress().ratings, saved.ratings || {});
}

export const saveProfile = () => kvSet('profile', state.profile);
export const saveSettings = () => kvSet('settings', state.settings);
export const saveProgress = () => kvSet('progress', state.progress);

// ---------- dates ----------
export function dayKey(date = new Date()) {
  const d = new Date(date);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function mondayOf(date) {
  const d = new Date(date);
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d;
}
function addDays(date, n) { const d = new Date(date); d.setDate(d.getDate() + n); return d; }
function weekCounts() {
  const counts = {};
  state.progress.sessionDates.forEach((s) => {
    const k = dayKey(mondayOf(new Date(`${s}T12:00:00`)));
    counts[k] = (counts[k] || 0) + 1;
  });
  return counts;
}
export function sessionsThisWeek() {
  return weekCounts()[dayKey(mondayOf(new Date()))] || 0;
}
// A streak counts weeks with 3 or more sessions, so rest days never break it.
// The current week only counts once it reaches 3.
export function streakWeeks() {
  const counts = weekCounts();
  let week = mondayOf(new Date());
  let streak = 0;
  if ((counts[dayKey(week)] || 0) >= 3) streak += 1;
  week = addDays(week, -7);
  while ((counts[dayKey(week)] || 0) >= 3) { streak += 1; week = addDays(week, -7); }
  return streak;
}

// ---------- XP and ratings ----------
export const XP_PER_LEVEL = 250;
export function playerLevel(xp = state.progress.xp) {
  return { level: Math.floor(xp / XP_PER_LEVEL) + 1, into: xp % XP_PER_LEVEL, need: XP_PER_LEVEL };
}
export function rating(id) { return Math.floor(state.progress.ratings[id] || 60); }
export function overall() {
  const total = RATINGS.reduce((sum, r) => sum + (state.progress.ratings[r.id] || 60), 0);
  return Math.floor(total / RATINGS.length);
}
// Gains shrink as a rating gets close to 99.
function bump(changes, id, amount) {
  const r = state.progress.ratings;
  const before = r[id] || 60;
  const factor = Math.max(0.15, (99 - before) / 39);
  r[id] = Math.min(99, before + amount * factor);
  changes[id] = (changes[id] || 0) + (r[id] - before);
}

// ---------- drills, stages and unlocks ----------
export function drillState(id) {
  if (!state.progress.drills[id]) state.progress.drills[id] = { stage: 1, sessions: 0, hits: 0, best: null, baseline: null };
  return state.progress.drills[id];
}
export function isUnlocked(drill) {
  const d = typeof drill === 'string' ? drillById(drill) : drill;
  if (!d.unlock) return true;
  const ds = state.progress.drills[d.unlock.drill];
  return !!ds && ds.stage >= d.unlock.stage;
}
export function currentStage(drill) {
  const ds = drillState(drill.id);
  return drill.stages[Math.min(ds.stage, drill.stages.length) - 1];
}

// Today's session alternates A (missions 1 and 2) and B (mission 3), as in the training book.
export function todaysPlan() {
  const type = state.progress.lastSessionType === 'A' ? 'B' : 'A';
  if (type === 'A') {
    const gate = drillById('scan-open-gate');
    const wall = drillState('scan-wall-fingers');
    const scan = isUnlocked(gate) && wall.sessions % 2 === 1 ? 'scan-open-gate' : 'scan-wall-fingers';
    return { type, label: 'Session A', subtitle: 'Check your shoulder + Lefty', drills: [scan, 'left-wall'] };
  }
  return { type, label: 'Session B', subtitle: 'Ping it long + power', drills: ['lofted-target', 'power-circuit'] };
}

export const XP = { drill: 20, target: 30, filmed: 10, reviewed: 10, point: 2, session: 20 };

// Applies one drill's result. Returns what changed, for the summary screen.
export function applyDrillResult(drill, result) {
  const ds = drillState(drill.id);
  const stage = currentStage(drill);
  const out = { drillId: drill.id, title: drill.title, xp: XP.drill, hit: false, headline: '', events: [], ratings: {} };
  const unlockedBefore = DRILLS.filter((d) => d.unlock && isUnlocked(d)).map((d) => d.id);
  ds.sessions += 1;

  if (stage.mode === 'outOf') {
    const best = Math.max(0, ...result.rounds);
    out.hit = best >= stage.target;
    out.headline = `Best round: ${best} out of ${stage.reps}`;
    ds.best = Math.max(ds.best || 0, best);
  } else if (stage.mode === 'inARow') {
    out.hit = result.best >= stage.target;
    out.headline = `Best: ${result.best} in a row`;
    if (result.best > (ds.best || 0)) { ds.best = result.best; out.events.push(`New record: ${result.best} in a row`); }
  } else if (stage.mode === 'count') {
    const prev = ds.best;
    out.headline = `Best: ${result.best}`;
    if (prev == null || result.best > prev) {
      ds.best = result.best;
      if (prev != null) { out.hit = true; out.events.push(`New record: ${result.best}`); } else out.events.push(`First record set: ${result.best}`);
    }
  } else if (stage.mode === 'time') {
    out.headline = `Best time: ${result.best.toFixed(1)} s`;
    if (ds.baseline == null) { ds.baseline = result.best; out.events.push(`First time set: ${result.best.toFixed(1)} s. Now beat it!`); }
    else if (result.best < ds.baseline) out.hit = true;
    if (ds.best == null || result.best < ds.best) ds.best = result.best;
  } else if (stage.mode === 'twoFeet') {
    const L = state.progress.lofted;
    out.headline = `Right foot ${result.right}/10 at ${L.right} m · Left foot ${result.left}/10 at ${L.left} m`;
    ['right', 'left'].forEach((foot) => {
      if (result[foot] >= stage.target) {
        out.hit = true;
        L[foot] += 3;
        out.events.push(`${foot === 'right' ? 'Right' : 'Left'} foot: square moves back to ${L[foot]} m`);
      }
    });
  } else if (stage.mode === 'checklist') {
    out.hit = result.done === stage.items.length;
    out.headline = `${result.done} of ${stage.items.length} done`;
    if (stage.measure && result.measure) {
      const key = `${drill.id}-measure`;
      const prev = state.progress.records[key];
      if (prev == null || result.measure > prev) {
        state.progress.records[key] = result.measure;
        out.events.push(`${stage.measure.label}: ${result.measure} ${stage.measure.unit}${prev != null ? ' (new record!)' : ''}`);
      }
    }
  }

  bump(out.ratings, drill.rating, 0.5);
  if (out.hit) {
    out.xp += XP.target;
    ds.hits += 1;
    bump(out.ratings, drill.rating, 1.5);
    if (stage.mode !== 'twoFeet' && ds.stage < drill.stages.length) {
      ds.stage += 1;
      out.events.unshift(`Stage ${ds.stage} unlocked: ${drill.stages[ds.stage - 1].goal}`);
    }
  }
  DRILLS.filter((d) => d.unlock && isUnlocked(d) && !unlockedBefore.includes(d.id))
    .forEach((d) => out.events.push(`New drill unlocked: ${d.title}`));
  return out;
}

export function applyReview(drill, ticked, out) {
  out.xp += XP.reviewed + ticked.length * XP.point;
  ticked.forEach((i) => { const p = drill.points[i]; if (p) bump(out.ratings, p.rating, 0.25); });
}

export async function finishSession(plan, results) {
  const changes = {};
  bump(changes, 'focus', 0.5);
  let xp = XP.session;
  results.forEach((r) => {
    xp += r.xp;
    Object.entries(r.ratings).forEach(([k, v]) => { changes[k] = (changes[k] || 0) + v; });
  });
  const levelBefore = playerLevel().level;
  state.progress.xp += xp;
  state.progress.sessionDates.push(dayKey());
  state.progress.lastSessionType = plan.type || state.progress.lastSessionType;
  await saveProgress();
  await addItem('sessions', {
    date: dayKey(), at: Date.now(), type: plan.type || 'single', xp,
    drills: results.map((r) => ({ drillId: r.drillId, headline: r.headline, hit: r.hit, clipId: r.clipId || null })),
  });
  return { xp, changes, levelUp: playerLevel().level > levelBefore ? playerLevel().level : null };
}

export const allSessions = () => getAll('sessions');

// ---------- Footy Tactics ----------
export function tacticsProgress() {
  if (!state.progress.tactics) state.progress.tactics = defaultTactics();
  return state.progress.tactics;
}

// One round of Footy Tactics: XP for the stars, and Vision rises when he looks before receiving.
export async function applyTacticsRound({ scenarioId, stars, won, looked, receptions }) {
  const t = tacticsProgress();
  const before = t.best[scenarioId] || 0;
  t.rounds += 1;
  if (won) t.wins += 1;
  t.best[scenarioId] = Math.max(before, stars);
  t.looked += looked;
  t.receptions += receptions;
  const changes = {};
  if (receptions) bump(changes, 'vision', 0.4 * (looked / receptions));
  if (won) bump(changes, 'focus', 0.2);
  const xp = 10 + stars * 10 + (stars > before ? 10 : 0);
  const levelBefore = playerLevel().level;
  state.progress.xp += xp;
  await saveProgress();
  return { xp, changes, newBest: stars > before, levelUp: playerLevel().level > levelBefore ? playerLevel().level : null };
}

export async function sha256(text) {
  const data = new TextEncoder().encode(text);
  const hash = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hash)).map((b) => b.toString(16).padStart(2, '0')).join('');
}
