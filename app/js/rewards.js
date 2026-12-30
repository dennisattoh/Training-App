// The reward and scoring system.
//
//   XP and levels    Every session, drill, clip, review and match earns XP. Each level needs a
//                    little more XP than the last, and levels unlock rewards to equip.
//   Ratings          Six ratings on the player card rise as targets are hit. The overall rating
//                    sets the card: Bronze, Silver (65), Gold (75), Elite (85).
//   Session rating   Every session gets a score out of 10, like a match rating.
//                    8.5 or more is Player of the session.
//   Badges           26 badges, most with Bronze, Silver and Gold tiers.
//   Footy Tactics    Every round earns XP for its stars, plus a bonus for winning on Medium
//                    or Hard, and counts towards three tactics badges.
//   Weekly challenge One new challenge every Monday, worth 100 XP.
//
// Nothing is ever taken away: no lost streaks, no lost XP, no punishments for rest days.
import {
  state, saveProgress, finishSession, playerLevel, overall, drillState, streakWeeks, weekCounts, weekKey, dayKey,
  tacticsProgress,
} from './state.js';
import { RATINGS } from './drills.js';
import { getItem, putItem } from './db.js';

export const TIER_NAMES = ['Bronze', 'Silver', 'Gold'];
export const TIER_COLORS = ['#B87333', '#9AA6B2', '#D4A017'];
export const BADGE_XP = 25;
export const CHALLENGE_XP = 100;
export const MATCH_XP = 40;

export const CARD_TIERS = [
  { id: 'bronze', name: 'Bronze', min: 0, bg: '#4A3221', accent: '#E0A96D', soft: '#F3D9BE' },
  { id: 'silver', name: 'Silver', min: 65, bg: '#36414D', accent: '#D7DEE5', soft: '#E6EBF0' },
  { id: 'gold', name: 'Gold', min: 75, bg: '#5A4510', accent: '#F5D06F', soft: '#FBEBB8' },
  { id: 'elite', name: 'Elite', min: 85, bg: '#0B2E20', accent: '#F5D06F', soft: '#D3EEDD' },
];

export const LEVEL_REWARDS = [
  { level: 2, type: 'frame', id: 'stripes', name: 'Stripes card' },
  { level: 3, type: 'armband', id: 'armband', name: "Captain's armband" },
  { level: 4, type: 'boots', id: 'lime', name: 'Electric lime boots' },
  { level: 5, type: 'frame', id: 'stars', name: 'Night sky card' },
  { level: 6, type: 'boots', id: 'platinum', name: 'Platinum boots' },
  { level: 7, type: 'frame', id: 'fire', name: 'Fire card' },
  { level: 9, type: 'boots', id: 'rainbow', name: 'Rainbow boots' },
  { level: 10, type: 'frame', id: 'legend', name: 'Legend card' },
  { level: 12, type: 'frame', id: 'neon', name: 'Neon card' },
  { level: 15, type: 'frame', id: 'diamond', name: 'Diamond card' },
];

export const BADGES = [
  { id: 'kick-off', name: 'Kick-off', desc: 'Finish your first session', icon: 'ball', tiers: [1], metric: (m) => m.sessions },
  { id: 'sessions', name: 'Training machine', desc: 'Sessions finished', icon: 'calendar', tiers: [10, 25, 50], metric: (m) => m.sessions },
  { id: 'hat-trick', name: 'Hat-trick week', desc: 'Weeks with 3 sessions', icon: 'three', tiers: [1, 4, 10], metric: (m) => m.fullWeeks },
  { id: 'streak', name: 'On a roll', desc: 'Weeks in a row with 3 sessions', icon: 'flame', tiers: [2, 4, 8], metric: (m) => m.bestStreak },
  { id: 'eyes', name: 'Eyes in the back of your head', desc: 'Shoulder-check targets hit', icon: 'eye', tiers: [1, 5, 15], metric: (m) => m.scanHits },
  { id: 'gate', name: 'Gatekeeper', desc: 'Open-gate targets hit', icon: 'gate', tiers: [1, 5, 10], metric: (m) => m.gateHits },
  { id: 'lefty', name: 'Lefty', desc: 'Left-foot wall passes in a row', icon: 'foot', tiers: [30, 50, 100], metric: (m) => m.wallBest },
  { id: 'keepy', name: 'Keepy-uppy', desc: 'One-bounce kick-ups record', icon: 'ball', tiers: [10, 25, 50], metric: (m) => m.juggleBest },
  { id: 'slalom', name: 'Slalom speed', desc: 'Times you beat your first slalom time', icon: 'clock', tiers: [1, 5, 10], metric: (m) => m.slalomHits },
  { id: 'long-range', name: 'Long range', desc: 'Furthest target square, in metres', icon: 'target', tiers: [18, 21, 24], metric: (m) => m.loftedMax },
  { id: 'two-footed', name: 'Two-footed', desc: 'Both feet reach the square, in metres', icon: 'feet', tiers: [18, 21, 24], metric: (m) => m.loftedMin },
  { id: 'spring', name: 'Spring loaded', desc: 'Full power circuits', icon: 'bolt', tiers: [3, 10, 25], metric: (m) => m.power },
  { id: 'late-call', name: 'Master of disguise', desc: 'Late-call targets hit', icon: 'mask', tiers: [1, 5, 10], metric: (m) => m.lateHits },
  { id: 'tv-coach', name: 'TV coach', desc: 'Coach the TV sessions', icon: 'mic', tiers: [1, 5, 10], metric: (m) => m.coachTv },
  { id: 'captain', name: "Captain's voice", desc: 'Matches with 3+ organising and 3+ praise calls', icon: 'armband', tiers: [1, 5, 10], metric: (m) => m.captainMatches },
  { id: 'match-ready', name: 'Match ready', desc: 'Matches logged', icon: 'shirt', tiers: [1, 5, 10], metric: (m) => m.matches },
  { id: 'laser', name: 'Laser focus', desc: 'Match halves with focus 5 out of 5', icon: 'eye', tiers: [1, 5, 10], metric: (m) => m.focusFives },
  { id: 'film', name: 'Film critic', desc: 'Clips reviewed', icon: 'film', tiers: [5, 20, 50], metric: (m) => m.reviewed },
  { id: 'coach-eye', name: "Coach's eye", desc: 'Coaching points ticked', icon: 'check', tiers: [10, 50, 150], metric: (m) => m.points },
  { id: 'records', name: 'Record breaker', desc: 'Personal records broken', icon: 'trophy', tiers: [1, 10, 25], metric: (m) => m.records },
  { id: 'pots', name: 'Player of the session', desc: 'Sessions rated 8.5 or more', icon: 'star', tiers: [1, 5, 15], metric: (m) => m.pots },
  { id: 'challenge', name: 'Challenge champ', desc: 'Weekly challenges completed', icon: 'flag', tiers: [1, 4, 10], metric: (m) => m.challenges },
  { id: 'tactician', name: 'Through the press', desc: 'Footy Tactics rounds won', icon: 'pitch', tiers: [1, 5, 15], metric: (m) => m.tacticsWins },
  { id: 'perfect-plan', name: 'Perfect plan', desc: 'Footy Tactics rounds with 3 stars', icon: 'star', tiers: [1, 5, 15], metric: (m) => m.threeStars },
  { id: 'pressure-proof', name: 'Pressure proof', desc: 'Footy Tactics rounds won on Hard', icon: 'bolt', tiers: [1, 5, 15], metric: (m) => m.hardWins },
  { id: 'card', name: 'Card upgrade', desc: 'Overall rating on your card', icon: 'card', tiers: [65, 75, 85], tierNames: ['Silver card', 'Gold card', 'Elite card'], colorOffset: 1, metric: (m) => m.overall },
];

export function cardTier(value = overall()) {
  let tier = CARD_TIERS[0];
  CARD_TIERS.forEach((t) => { if (value >= t.min) tier = t; });
  return tier;
}
export function nextCardTier(value = overall()) {
  return CARD_TIERS.find((t) => t.min > value) || null;
}

export function unlockedRewards(level = playerLevel().level) {
  return LEVEL_REWARDS.filter((r) => r.level <= level);
}

// ---------- metrics behind the badges ----------
export function metrics() {
  const p = state.progress;
  const s = p.stats;
  const logged = p.matches.filter((m) => m.log);
  const counts = weekCounts();
  return {
    sessions: s.sessions,
    fullWeeks: Object.values(counts).filter((n) => n >= 3).length,
    bestStreak: Math.max(s.bestStreak || 0, streakWeeks()),
    scanHits: drillState('scan-wall-fingers').hits,
    gateHits: drillState('scan-open-gate').hits,
    wallBest: drillState('left-wall').best || 0,
    juggleBest: drillState('left-juggle').best || 0,
    slalomHits: drillState('left-slalom').hits,
    lateHits: drillState('left-late-call').hits,
    loftedMax: Math.max(p.lofted.right, p.lofted.left),
    loftedMin: Math.min(p.lofted.right, p.lofted.left),
    power: drillState('power-circuit').hits,
    coachTv: drillState('voice-tv').sessions,
    captainMatches: logged.filter((m) => m.log.organising >= 3 && m.log.praise >= 3).length,
    matches: logged.length,
    focusFives: logged.reduce((n, m) => n + (m.log.focus1 === 5 ? 1 : 0) + (m.log.focus2 === 5 ? 1 : 0), 0),
    reviewed: s.reviewed,
    points: s.points,
    records: s.records,
    pots: s.pots,
    challenges: s.challenges,
    tacticsWins: tacticsProgress().wins,
    threeStars: tacticsProgress().threeStars || 0,
    hardWins: tacticsProgress().hardWins || 0,
    overall: overall(),
  };
}

export function badgeState(badge, m = metrics()) {
  const value = badge.metric(m);
  const earnedTier = badge.tiers.filter((t) => value >= t).length; // 0 = not yet
  const next = badge.tiers[earnedTier];
  return { value, earnedTier, next, maxed: earnedTier === badge.tiers.length };
}

export function tierName(badge, tierIndex) {
  if (badge.tierNames) return badge.tierNames[tierIndex];
  if (badge.tiers.length === 1) return 'Earned';
  return TIER_NAMES[tierIndex];
}

// Checks every badge and records new tiers. Returns the newly earned ones.
function evaluateBadges() {
  const m = metrics();
  const earned = [];
  BADGES.forEach((b) => {
    const st = badgeState(b, m);
    const have = (state.progress.badges[b.id] && state.progress.badges[b.id].tier) || 0;
    if (st.earnedTier > have) {
      for (let t = have; t < st.earnedTier; t += 1) earned.push({ badge: b, tier: t });
      state.progress.badges[b.id] = { tier: st.earnedTier, at: dayKey() };
    }
  });
  return earned;
}

// The badge he is closest to, to show on the home screen.
export function nextBadgeHint() {
  const m = metrics();
  let best = null;
  BADGES.forEach((b) => {
    const st = badgeState(b, m);
    if (st.maxed || b.id === 'card') return;
    const prev = st.earnedTier ? b.tiers[st.earnedTier - 1] : 0;
    const frac = (st.value - prev) / (st.next - prev);
    if (st.value > 0 || b.id === 'kick-off' || b.id === 'hat-trick') {
      if (!best || frac > best.frac) best = { badge: b, frac, left: st.next - st.value, tier: st.earnedTier };
    }
  });
  return best;
}

// ---------- session rating ----------
export function sessionRating(results) {
  let r = 6.0;
  results.forEach((x) => {
    r += 0.3;
    if (x.hit) r += 0.8;
    if (x.clipId) r += 0.2;
    if (x.reviewed) r += 0.2;
    r += 0.1 * (x.points || 0);
    r += 0.5 * (x.records || 0);
  });
  if (results.length >= 2) r += 0.3;
  return Math.min(10, Math.round(r * 10) / 10);
}

// ---------- weekly challenge ----------
const CHALLENGES = [
  { id: 'hat-trick', text: () => 'Do 3 sessions this week', target: () => 3, key: 'sessions' },
  { id: 'lefty', text: (t) => `Get ${t} left-foot wall passes in a row`, target: () => Math.min(100, Math.max(15, (drillState('left-wall').best || 10) + 5)), key: 'wallBest' },
  { id: 'film', text: () => 'Film and review 3 clips', target: () => 3, key: 'reviewed' },
  { id: 'targets', text: () => 'Hit 3 targets this week', target: () => 3, key: 'hits' },
  { id: 'juggle', text: () => 'Beat your one-bounce kick-ups record', target: () => 1, key: 'juggleRecords' },
  { id: 'left-square', text: () => 'Get 6 out of 10 with your LEFT foot in Target zone', target: () => 1, key: 'leftSquare' },
  { id: 'coach', text: () => 'Coach the TV once this week', target: () => 1, key: 'coachTv' },
];

export function weeklyChallenge() {
  const key = weekKey();
  const p = state.progress;
  if (!p.week || p.week.key !== key) {
    const weekNo = Math.floor(new Date(`${key}T12:00:00`).getTime() / (7 * 864e5));
    const c = CHALLENGES[weekNo % CHALLENGES.length];
    const target = c.target();
    p.week = { key, id: c.id, target, text: c.text(target), value: 0, done: false, counters: {} };
  }
  return p.week;
}

function updateChallenge(results) {
  const w = weeklyChallenge();
  const c = CHALLENGES.find((x) => x.id === w.id);
  const k = w.counters;
  k.sessions = (k.sessions || 0) + 1;
  results.forEach((r) => {
    if (r.reviewed) k.reviewed = (k.reviewed || 0) + 1;
    if (r.hit) k.hits = (k.hits || 0) + 1;
    if (r.drillId === 'left-wall' && r.raw) k.wallBest = Math.max(k.wallBest || 0, r.raw.best || 0);
    if (r.drillId === 'left-juggle' && r.records) k.juggleRecords = (k.juggleRecords || 0) + r.records;
    if (r.drillId === 'lofted-target' && r.raw && r.raw.left >= 6) k.leftSquare = (k.leftSquare || 0) + 1;
    if (r.drillId === 'voice-tv') k.coachTv = (k.coachTv || 0) + 1;
  });
  w.value = Math.min(w.target, k[c.key] || 0);
  if (!w.done && w.value >= w.target) {
    w.done = true;
    state.progress.stats.challenges += 1;
    state.progress.xp += CHALLENGE_XP;
    return true;
  }
  return false;
}

// ---------- finishing a session ----------
export async function completeSession(plan, results) {
  const s = state.progress.stats;
  const levelBefore = playerLevel().level;
  const tierBefore = cardTier();
  const rating = sessionRating(results);
  s.sessions += 1;
  results.forEach((r) => {
    s.drillsDone += 1;
    if (r.hit) s.targetHits += 1;
    if (r.clipId) s.filmed += 1;
    if (r.reviewed) s.reviewed += 1;
    s.points += r.points || 0;
    s.records += r.records || 0;
  });
  if (rating >= 8.5) s.pots += 1;
  s.bestRating = Math.max(s.bestRating || 0, rating);

  const base = await finishSession(plan, results, { rating });
  s.bestStreak = Math.max(s.bestStreak || 0, streakWeeks());
  const challengeDone = updateChallenge(results);
  const badges = evaluateBadges();
  state.progress.xp += badges.length * BADGE_XP;
  await saveProgress();

  const levelAfter = playerLevel().level;
  const rewards = LEVEL_REWARDS.filter((r) => r.level > levelBefore && r.level <= levelAfter);
  const tierAfter = cardTier();
  const totalXp = base.xp + (challengeDone ? CHALLENGE_XP : 0) + badges.length * BADGE_XP;
  try {
    const rec = await getItem('sessions', base.sessionId);
    if (rec) { rec.xp = totalXp; rec.badges = badges.map((e) => e.badge.id); await putItem('sessions', rec); }
  } catch (e) { /* the summary still shows the right total */ }
  return {
    ...base,
    xp: totalXp,
    levelUp: levelAfter > levelBefore ? levelAfter : null,
    rating, pots: rating >= 8.5, badges, rewards, challengeDone, challenge: state.progress.week,
    newCard: tierAfter.id !== tierBefore.id ? tierAfter : null,
  };
}

// ---------- matches ----------
export async function addMatch(date, opponent) {
  if (state.progress.matches.some((m) => m.date === date)) return false;
  state.progress.matches.push({ id: `m${Date.now()}`, date, opponent: opponent || '', focus: null, log: null });
  state.progress.matches.sort((a, b) => (a.date < b.date ? -1 : 1));
  await saveProgress();
  return true;
}
export async function removeMatch(id) {
  state.progress.matches = state.progress.matches.filter((m) => m.id !== id);
  await saveProgress();
}
export async function setMatchFocus(id, focus) {
  const m = state.progress.matches.find((x) => x.id === id);
  if (m) { m.focus = focus; await saveProgress(); }
}

function bumpRating(id, amount) {
  const r = state.progress.ratings;
  const before = r[id] || 60;
  r[id] = Math.min(99, before + amount * Math.max(0.15, (99 - before) / 39));
}

export async function logMatch(id, log) {
  const m = state.progress.matches.find((x) => x.id === id);
  if (!m) return null;
  const levelBefore = playerLevel().level;
  const tierBefore = cardTier();
  m.log = Object.assign({ at: Date.now() }, log);
  state.progress.xp += MATCH_XP;
  bumpRating('focus', 0.6 * (((log.focus1 || 0) + (log.focus2 || 0)) / 10));
  if (log.organising >= 3) bumpRating('voice', 0.4);
  if (log.praise >= 3) bumpRating('voice', 0.4);
  if (m.focus === 'look') bumpRating('vision', 0.3);
  if (m.focus === 'lefty') bumpRating('leftFoot', 0.3);
  const badges = evaluateBadges();
  state.progress.xp += badges.length * BADGE_XP;
  await saveProgress();
  const levelAfter = playerLevel().level;
  return {
    xp: MATCH_XP + badges.length * BADGE_XP,
    badges,
    levelUp: levelAfter > levelBefore ? levelAfter : null,
    rewards: LEVEL_REWARDS.filter((r) => r.level > levelBefore && r.level <= levelAfter),
    newCard: cardTier().id !== tierBefore.id ? cardTier() : null,
  };
}

// ---------- Footy Tactics ----------
// XP for the stars (and a new best), Vision when he looks before receiving, Focus when he gets through.
export const TACTICS_WIN_BONUS = { easy: 0, medium: 10, hard: 20 };

export async function completeTacticsRound({ scenarioId, difficulty = 'medium', stars, won, looked, receptions, rating = null, calls = null }) {
  const t = tacticsProgress();
  const levelBefore = playerLevel().level;
  const tierBefore = cardTier();
  const levels = t.levels[scenarioId] || (t.levels[scenarioId] = {});
  const before = levels[difficulty] || 0;
  t.rounds += 1;
  if (won) t.wins += 1;
  if (won && difficulty === 'hard') t.hardWins = (t.hardWins || 0) + 1;
  if (stars === 3) t.threeStars = (t.threeStars || 0) + 1;
  levels[difficulty] = Math.max(before, stars);
  t.best[scenarioId] = Math.max(t.best[scenarioId] || 0, stars);
  const ratingBefore = t.bestRating[scenarioId] || 0;
  const newBestRating = rating != null && rating > ratingBefore && t.rounds > 1;
  if (rating != null && rating > ratingBefore) t.bestRating[scenarioId] = rating;
  t.looked += looked;
  t.receptions += receptions;
  if (receptions) bumpRating('vision', 0.4 * (looked / receptions));
  if (won) bumpRating('focus', 0.2);
  if (calls && calls.total) bumpRating('voice', 0.3 * (calls.right / calls.total));
  const bonus = won ? (TACTICS_WIN_BONUS[difficulty] || 0) : 0;
  const roundXp = 10 + stars * 10 + bonus + (stars > before ? 10 : 0);
  state.progress.xp += roundXp;
  const badges = evaluateBadges();
  state.progress.xp += badges.length * BADGE_XP;
  await saveProgress();
  const levelAfter = playerLevel().level;
  return {
    xp: roundXp + badges.length * BADGE_XP,
    bonus,
    newBestRating,
    badges,
    newBest: stars > before,
    levelUp: levelAfter > levelBefore ? levelAfter : null,
    rewards: LEVEL_REWARDS.filter((r) => r.level > levelBefore && r.level <= levelAfter),
    newCard: cardTier().id !== tierBefore.id ? cardTier() : null,
  };
}

export const FOCUS_OPTIONS = [
  { id: 'look', cue: 'LOOK, LOOK', text: 'Check your shoulder before every pass arrives' },
  { id: 'lefty', cue: 'LEFTY', text: 'Use your left foot whenever you can' },
  { id: 'voice', cue: 'VOICE', text: '3 calls that organise and 3 that praise, every half' },
  { id: 'checks', cue: '3 CHECKS', text: "Ball far away? Where's the ball, my player, the space?" },
];

export const ratingLabel = (id) => (RATINGS.find((r) => r.id === id) || {}).label || id;
