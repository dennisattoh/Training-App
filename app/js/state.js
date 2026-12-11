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

export const DEFAULT_STATS = {
  sessions: 0, drillsDone: 0, targetHits: 0, filmed: 0, reviewed: 0, points: 0,
  records: 0, pots: 0, challenges: 0, bestStreak: 0, bestRating: 0,
};

function defaultProgress() {
  const ratings = {};
  RATINGS.forEach((r) => { ratings[r.id] = 60; });
  return {
    xp: 0, ratings, drills: {}, sessionDates: [], lastSessionType: null, lofted: { right: 15, left: 15 }, records: {},
    stats: Object.assign({}, DEFAULT_STATS), badges: {}, matches: [], week: null,
    cosmetics: { frame: 'classic', armband: false, boots: null }, rewardsSeen: 1,
    tactics: defaultTactics(),
  };
}
function defaultTactics() {
  // best: top stars per scenario at any difficulty; levels: top stars per scenario at each difficulty.
  // bestRating: top match rating per scenario.
  return { rounds: 0, wins: 0, best: {}, levels: {}, hardWins: 0, looked: 0, receptions: 0, threeStars: 0, bestRating: {} };
}

export async function loadState() {
  state.profile = (await kvGet('profile')) || null;
  state.settings = Object.assign({}, DEFAULT_SETTINGS, (await kvGet('settings')) || {});
  const saved = (await kvGet('progress')) || {};
  const fresh = defaultProgress();
  state.progress = Object.assign(fresh, saved);
  state.progress.ratings = Object.assign(defaultProgress().ratings, saved.ratings || {});
  state.progress.stats = Object.assign({}, DEFAULT_STATS, saved.stats || {});
  state.progress.cosmetics = Object.assign({ frame: 'classic', armband: false, boots: null }, saved.cosmetics || {});
  state.progress.stats.sessions = Math.max(state.progress.stats.sessions, state.progress.sessionDates.length);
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
export function weekKey(date = new Date()) { return dayKey(mondayOf(date)); }
export function weekCounts() {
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
// Each level needs a little more XP than the last: 200, 250, 300 ...
export function playerLevel(xp = state.progress.xp) {
  let level = 1; let into = xp; let need = 200;
  while (into >= need) { into -= need; level += 1; need += 50; }
  return { level, into, need };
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
// ---------- matches ----------
export const matchOn = (key) => state.progress.matches.find((m) => m.date === key);
export const tomorrowKey = () => dayKey(addDays(new Date(), 1));
// A match in the last week that hasn't been logged yet.
export function matchToLog() {
  const today = dayKey();
  const weekAgo = dayKey(addDays(new Date(), -7));
  return state.progress.matches.filter((m) => !m.log && m.date <= today && m.date >= weekAgo).sort((a, b) => (a.date < b.date ? 1 : -1))[0] || null;
}

export function todaysPlan() {
  const todayMatch = matchOn(dayKey());
  if (todayMatch) return { type: 'M', label: 'Match day', subtitle: 'Rest your legs and pick your focus', drills: [], match: todayMatch };
  if (matchOn(tomorrowKey())) return { type: 'L', label: 'Light session', subtitle: "Easy touches before tomorrow's match", drills: ['left-juggle', 'left-wall'] };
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
  const out = { drillId: drill.id, title: drill.title, xp: XP.drill, hit: false, headline: '', events: [], ratings: {}, records: 0, reviewed: false, points: 0, clipId: null, mode: stage.mode, raw: result };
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
    if (result.best > (ds.best || 0)) {
      if (ds.best) out.records += 1;
      ds.best = result.best; out.events.push(`New record: ${result.best} in a row`);
    }
  } else if (stage.mode === 'count') {
    const prev = ds.best;
    out.headline = `Best: ${result.best}`;
    if (prev == null || result.best > prev) {
      ds.best = result.best;
      if (prev != null) { out.hit = true; out.records += 1; out.events.push(`New record: ${result.best}`); } else out.events.push(`First record set: ${result.best}`);
    }
  } else if (stage.mode === 'time') {
    out.headline = `Best time: ${result.best.toFixed(1)} s`;
    if (ds.baseline == null) { ds.baseline = result.best; out.events.push(`First time set: ${result.best.toFixed(1)} s. Now beat it!`); }
    else if (result.best < ds.baseline) out.hit = true;
    if (ds.best != null && result.best < ds.best) { out.records += 1; out.events.push(`New best time: ${result.best.toFixed(1)} s`); }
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
        if (prev != null) out.records += 1;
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
  out.reviewed = true;
  out.points = ticked.length;
  out.xp += XP.reviewed + ticked.length * XP.point;
  ticked.forEach((i) => { const p = drill.points[i]; if (p) bump(out.ratings, p.rating, 0.25); });
}

export async function finishSession(plan, results, extra = {}) {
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
  if (plan.type === 'A' || plan.type === 'B') state.progress.lastSessionType = plan.type;
  await saveProgress();
  const sessionId = await addItem('sessions', {
    date: dayKey(), at: Date.now(), type: plan.type || 'single', label: plan.label, xp, rating: extra.rating || null,
    drills: results.map((r) => ({ drillId: r.drillId, headline: r.headline, hit: r.hit, clipId: r.clipId || null })),
  });
  return { xp, changes, sessionId, levelUp: playerLevel().level > levelBefore ? playerLevel().level : null };
}

export const allSessions = () => getAll('sessions');

// ---------- Footy Tactics ----------
export function tacticsProgress() {
  if (!state.progress.tactics) state.progress.tactics = defaultTactics();
  const t = Object.assign(state.progress.tactics, Object.assign(defaultTactics(), state.progress.tactics));
  // Rounds played before Easy, Medium and Hard came in were all at Medium.
  Object.keys(t.best).forEach((id) => { if (!t.levels[id]) t.levels[id] = { medium: t.best[id] }; });
  return t;
}

// The difficulty to start a scenario at: the last one picked, or Medium for a scenario
// already played before the levels came in, or Easy.
export function tacticsDifficulty(id) {
  const picked = state.settings.tacticsDifficulty && state.settings.tacticsDifficulty[id];
  if (picked) return picked;
  const lv = tacticsProgress().levels[id];
  return lv && lv.medium ? 'medium' : 'easy';
}
export async function setTacticsDifficulty(id, difficulty) {
  state.settings.tacticsDifficulty = Object.assign({}, state.settings.tacticsDifficulty, { [id]: difficulty });
  await saveSettings();
}

export async function sha256(text) {
  const data = new TextEncoder().encode(text);
  const hash = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hash)).map((b) => b.toString(16).padStart(2, '0')).join('');
}
