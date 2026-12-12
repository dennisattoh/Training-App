// Legends XI screens. Games, family players and the grown-up PIN are kept on this device only.
{
const KITS = [
  { id: 'red', name: 'Red', c: '#d62839', ink: '#ffffff' },
  { id: 'blue', name: 'Blue', c: '#1f4fd6', ink: '#ffffff' },
  { id: 'yellow', name: 'Yellow', c: '#ffd60a', ink: '#1b1b1b' },
  { id: 'white', name: 'White', c: '#f6f6f2', ink: '#1b1b1b' },
  { id: 'sky', name: 'Sky blue', c: '#79c3f2', ink: '#0b2545' },
  { id: 'orange', name: 'Orange', c: '#ff7b1c', ink: '#1b1b1b' },
  { id: 'purple', name: 'Purple', c: '#7234d6', ink: '#ffffff' },
  { id: 'black', name: 'Black', c: '#18181b', ink: '#ffffff' },
  { id: 'claret', name: 'Claret', c: '#8a1c42', ink: '#ffffff' },
  { id: 'pink', name: 'Pink', c: '#ff5fa2', ink: '#1b1b1b' },
];
const BUDGETS = [[350, 'Tight'], [500, 'Standard'], [700, 'Big spender']];
const LENGTHS = { short: { half: 120, label: 'Short', note: 'about 1½ minutes' }, normal: { half: 180, label: 'Normal', note: 'about 2½ minutes' }, long: { half: 240, label: 'Long', note: 'about 3½ minutes' } };
const FORMATS = [['league', 'League'], ['double', 'Home and away'], ['cup', 'Cup']];
const SPEEDS = [2.4, 4.8, 9.6];
const ERAS = ['1950s', '1960s', '1970s', '1980s', '1990s', '2000s', '2010s', '2020s'];
const MENTALITY = [[-1, 'Defensive'], [0, 'Balanced'], [1, 'Attacking']];
const PRESSING = [[0, 'Sit back'], [1, 'Normal'], [2, 'High press']];
const ROLE_NAME = { GK: 'goalkeeper', LB: 'left back', CB: 'centre back', RB: 'right back', LWB: 'left wing-back', RWB: 'right wing-back', DM: 'holding midfielder', CM: 'central midfielder', LM: 'left midfielder', RM: 'right midfielder', CAM: 'attacking midfielder', LAM: 'left attacking midfielder', RAM: 'right attacking midfielder', LW: 'left winger', RW: 'right winger', ST: 'striker' };
// Natural roles for each shirt, so Lucky dip puts wingers on the wing.
const SLOT_FIT = { GK: ['GK'], LB: ['LB'], RB: ['RB'], CB: ['CB'], LWB: ['LB', 'LW'], RWB: ['RB', 'RW'], DM: ['DM', 'CM'], CM: ['CM', 'DM', 'AM'], LM: ['LW', 'CM', 'AM'], RM: ['RW', 'CM', 'AM'], CAM: ['AM'], LAM: ['AM', 'LW'], RAM: ['AM', 'RW'], LW: ['LW', 'RW'], RW: ['RW', 'LW'], ST: ['ST'] };
const KID_ROLES = [['ANY', 'Anywhere outfield'], ['GK', 'Goalkeeper'], ['CB', 'Centre back'], ['RB', 'Right back'], ['LB', 'Left back'], ['DM', 'Holding midfield'], ['CM', 'Central midfield'], ['AM', 'Attacking midfield'], ['RW', 'Right wing'], ['LW', 'Left wing'], ['ST', 'Striker']];
const roleLabel = r => (KID_ROLES.find(x => x[0] === r) || KID_ROLES[0])[1];
const MINUTES = [[15, 20], [30, 35], [45, 50]];
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const kitOf = id => KITS.find(k => k.id === id) || KITS[0];
const fmt = n => '£' + n + 'm';
const rc = r => (r >= 96 ? 'r98' : r >= 92 ? 'r94' : r >= 88 ? 'r90' : r >= 84 ? 'r86' : 'r00');
const pick = (m, i) => playerById(m.picks[i]);
const app = document.getElementById('app');
const crumb = document.getElementById('crumb');
const KEY = 'legendsxi.v1', FKEY = 'legendsxi.family.v1';
const dayKey = (d = new Date()) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');

let S = load() || fresh();
let FAM = loadFam();
let TA = null; // the training app's player card, when it is on this device
const ui = { picker: null, q: '', era: 'all', sort: 'rating', confirm: false, sheet: null };
let live = null;
refreshFamily();

function fresh() {
  return { v: 1, screen: 'setup', managers: [mk(0, false), mk(1, false)], budget: 500, unique: false, length: 'normal', format: 'league', cur: -1, fixtures: [], cup: null };
}
function mk(i, cpu) {
  return { name: cpu ? 'Computer' : 'Player ' + (i + 1), kit: KITS[i % KITS.length].id, cpu, formation: '4-3-3', picks: Array(11).fill(null), bench: [null, null, null], tac: { m: 0, press: 1 } };
}
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* storage may be off */ } }
function load() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    if (!s || s.v !== 1) return null;
    if (s.screen === 'match') s.screen = 'fixtures';
    s.format = s.format || 'league';
    s.managers.forEach(m => { m.bench = m.bench || [null, null, null]; m.tac = m.tac || { m: 0, press: 1 }; });
    return s;
  } catch (e) { return null; }
}
function loadFam() {
  try {
    const f = JSON.parse(localStorage.getItem(FKEY));
    if (f && Array.isArray(f.kids)) return Object.assign({ next: 1, pin: null, sound: true }, f);
  } catch (e) { /* none yet */ }
  return { kids: [], next: 1, pin: null, sound: true };
}
function saveFam() { try { localStorage.setItem(FKEY, JSON.stringify(FAM)); } catch (e) { /* storage may be off */ } refreshFamily(); }
function refreshFamily() { setFamily(FAM.kids, k => (k.link && TA ? taBonus(TA) : null)); }
function go(screen) { S.screen = screen; ui.picker = null; ui.sheet = null; save(); render(); window.scrollTo(0, 0); }

// ---------- the training app link ----------
// Both apps live on the same site, so this one can read the training app's player card. It only
// reads, and never creates the training app's database if it isn't there.
async function readTrainingApp() {
  try {
    if (!window.indexedDB || !indexedDB.databases) return null;
    const dbs = await indexedDB.databases();
    if (!dbs.some(d => d.name === 'training-app')) return null;
    const db = await new Promise((res, rej) => {
      const r = indexedDB.open('training-app');
      r.onupgradeneeded = () => r.transaction.abort();
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
      r.onblocked = () => rej(new Error('blocked'));
    });
    db.onversionchange = () => db.close();
    if (!db.objectStoreNames.contains('kv')) { db.close(); return null; }
    const get = key => new Promise(res => {
      const q = db.transaction('kv', 'readonly').objectStore('kv').get(key);
      q.onsuccess = () => res(q.result); q.onerror = () => res(null);
    });
    const profile = await get('profile'), progress = await get('progress');
    db.close();
    if (!progress) return null;
    return { name: (profile && profile.name) || '', ratings: progress.ratings || {}, tactics: progress.tactics || {}, sessions: (progress.sessionDates || []).length };
  } catch (e) { return null; }
}
// Card ratings start at 60 in the training app. Gains above that, and Footy Tactics results,
// become points here.
function taBonus(ta) {
  const r = id => Math.max(0, (ta.ratings[id] || 60) - 60);
  const t = ta.tactics || {};
  const game = Math.min(4, (t.threeStars || 0) * 0.5 + (t.wins || 0) * 0.2);
  const press = Math.min(3, (t.hardWins || 0) * 0.5);
  return {
    pas: Math.min(12, r('vision') / 4 + r('range') / 4 + game),
    dri: Math.min(12, r('leftFoot') / 3),
    sho: Math.min(12, r('power') / 3),
    pac: Math.min(8, r('power') / 5 + Math.min(4, ta.sessions / 10)),
    def: Math.min(12, r('voice') / 4 + r('focus') / 5 + press),
    kee: 0,
  };
}

// ---------- team helpers ----------
const spent = m => [...m.picks, ...m.bench].reduce((s, id) => s + (id == null ? 0 : playerById(id).price), 0);
function avgRating(m) {
  const ps = m.picks.filter(x => x != null);
  return ps.length ? (ps.reduce((s, id) => s + playerById(id).ovr, 0) / ps.length).toFixed(1) : '–';
}
function takenBy(id, mi) {
  if (!S.unique) return -1;
  return S.managers.findIndex((m, i) => i !== mi && (m.picks.includes(id) || m.bench.includes(id)));
}
const inTeam = (m, id) => m.picks.includes(id) || m.bench.includes(id);
const eligible = (p, g, m, mi, chosen) => (!g || p.groups.includes(g)) && !inTeam(m, p.id) && !chosen.has(p.id) && takenBy(p.id, mi) < 0;

function dipOnce(m, mi, rng, budget) {
  const F = FORMATIONS[m.formation];
  const empty = F.map((s, i) => i).filter(i => m.picks[i] == null);
  for (let i = empty.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [empty[i], empty[j]] = [empty[j], empty[i]]; }
  let left = budget - spent(m);
  const chosen = new Set();
  empty.forEach((si, k) => {
    const g = SLOT_GROUP[F[si][0]], fits = SLOT_FIT[F[si][0]];
    const need = {};
    empty.slice(k + 1).forEach(sj => { const h = SLOT_GROUP[F[sj][0]]; need[h] = (need[h] || 0) + 1; });
    let reserve = 0;
    for (const h in need) {
      const prices = PLAYERS.filter(p => eligible(p, h, m, mi, chosen)).map(p => p.price).sort((a, b) => a - b);
      reserve += prices.slice(0, need[h]).reduce((s, x) => s + x, 0);
    }
    const max = left - reserve;
    const pool = PLAYERS.filter(p => eligible(p, g, m, mi, chosen) && p.price <= max);
    if (!pool.length) return;
    const target = left / (empty.length - k);
    let tot = 0;
    const w = pool.map(p => {
      const x = Math.exp(-Math.abs(p.price - target * 1.05) / Math.max(6, target * 0.45)) * (fits.includes(p.role) ? 1 : p.groups[0] === g ? 0.06 : 0.02);
      tot += x; return x;
    });
    let r = rng() * tot, pk = pool[pool.length - 1];
    for (let i = 0; i < pool.length; i++) { r -= w[i]; if (r <= 0) { pk = pool[i]; break; } }
    m.picks[si] = pk.id; chosen.add(pk.id); left -= pk.price;
  });
}
// Lucky dip fills the empty shirts and the empty bench, keeping some money back for the bench.
function luckyDip(mi) {
  const m = S.managers[mi];
  const emptyBench = m.bench.filter(x => x == null).length;
  dipXI(mi, S.budget - emptyBench * 15);
  fillBench(m, mi);
}
function fillBench(m, mi) {
  ['D', 'M', 'F'].forEach((g, i) => {
    if (m.bench[i] != null) return;
    const left = S.budget - spent(m), slots = m.bench.slice(i).filter(x => x == null).length;
    const pool = PLAYERS.filter(p => p.groups[0] === g && eligible(p, g, m, mi, new Set()) && p.price <= Math.min(left - (slots - 1) * 11, 25));
    if (pool.length) m.bench[i] = pool[Math.floor(Math.random() * pool.length)].id;
  });
}
function dipXI(mi, budget) {
  const m = S.managers[mi], keep = m.picks.slice();
  for (let t = 0; t < 30; t++) {
    m.picks = keep.slice();
    dipOnce(m, mi, Math.random, budget);
    if (m.picks.every(x => x != null) && spent(m) <= budget) return;
  }
  m.picks = keep.slice();
  FORMATIONS[m.formation].forEach((s, i) => {
    if (m.picks[i] != null) return;
    const left = budget - spent(m);
    const p = PLAYERS.filter(p => eligible(p, SLOT_GROUP[s[0]], m, mi, new Set()) && p.price <= left).sort((a, b) => a.price - b.price)[0];
    if (p) m.picks[i] = p.id;
  });
}
function cpuBuild(mi) {
  const m = S.managers[mi];
  const fs = Object.keys(FORMATIONS);
  m.formation = fs[Math.floor(Math.random() * fs.length)];
  m.picks = Array(11).fill(null); m.bench = [null, null, null];
  m.tac = { m: [-1, 0, 0, 1][Math.floor(Math.random() * 4)], press: [0, 1, 1, 2][Math.floor(Math.random() * 4)] };
  luckyDip(mi);
}
function setFormation(m, f) {
  if (m.formation === f) return;
  const oldF = FORMATIONS[m.formation], newF = FORMATIONS[f];
  const pool = m.picks.map((id, i) => (id == null ? null : { id, label: oldF[i][0] })).filter(Boolean);
  const np = Array(11).fill(null);
  for (const pass of [0, 1]) {
    newF.forEach((s, i) => {
      if (np[i] != null) return;
      const k = pool.findIndex(x => (pass === 0 ? x.label === s[0] : playerById(x.id).groups.includes(SLOT_GROUP[s[0]])));
      if (k >= 0) { np[i] = pool[k].id; pool.splice(k, 1); }
    });
  }
  m.formation = f; m.picks = np;
}

// ---------- fixtures, cup and results ----------
function roundRobin(n) {
  const ids = [...Array(n).keys()];
  if (n % 2) ids.push(-1);
  const k = ids.length, R = [];
  for (let r = 0; r < k - 1; r++) {
    const round = [];
    for (let i = 0; i < k / 2; i++) {
      const a = ids[i], b = ids[k - 1 - i];
      if (a >= 0 && b >= 0) round.push(r % 2 ? [b, a] : [a, b]);
    }
    R.push(round);
    ids.splice(1, 0, ids.pop());
  }
  return R;
}
const newSeed = () => Math.floor(Math.random() * 2 ** 31);
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
const mode = () => (S.managers.length === 2 ? 'final' : S.format);
function makeFixtures() {
  const n = S.managers.length;
  S.fixtures = []; S.cup = null;
  if (n === 2) { S.fixtures.push({ r: 0, a: 0, b: 1, seed: newSeed(), res: null, ko: true }); return; }
  if (S.format === 'cup') {
    const size = n <= 4 ? 4 : 8, order = shuffle([...Array(n).keys()]);
    while (order.length < size) order.push(-1);
    const ties = [];
    for (let i = 0; i < size / 2; i++) ties.push({ a: order[i], b: order[size - 1 - i], fx: -1, w: -1 });
    S.cup = { rounds: [ties] };
    cupSchedule();
    return;
  }
  const R = roundRobin(n);
  R.forEach((round, r) => round.forEach(([a, b]) => S.fixtures.push({ r, a, b, seed: newSeed(), res: null })));
  if (S.format === 'double') R.forEach((round, r) => round.forEach(([a, b]) => S.fixtures.push({ r: r + R.length, a: b, b: a, seed: newSeed(), res: null })));
}
// Settle byes, create fixtures for ties that are ready, and draw the next round when one ends.
function cupSchedule() {
  const C = S.cup;
  const ri = C.rounds.length - 1, ties = C.rounds[ri];
  ties.forEach(t => {
    if (t.w !== -1 || t.fx >= 0) return;
    if (t.a < 0 || t.b < 0) { t.w = t.a < 0 ? t.b : t.a; t.bye = true; return; }
    S.fixtures.push({ r: ri, a: t.a, b: t.b, seed: newSeed(), res: null, ko: true });
    t.fx = S.fixtures.length - 1;
  });
  ties.forEach(t => { if (t.fx >= 0 && t.w === -1 && S.fixtures[t.fx].res) t.w = winnerOf(S.fixtures[t.fx]); });
  if (ties.length > 1 && ties.every(t => t.w !== -1)) {
    const next = [];
    for (let i = 0; i < ties.length; i += 2) next.push({ a: ties[i].w, b: ties[i + 1].w, fx: -1, w: -1 });
    C.rounds.push(next);
    cupSchedule();
  }
}
const roundName = n => (n === 1 ? 'Final' : n === 2 ? 'Semi-finals' : 'Quarter-finals');
function table() {
  const T = S.managers.map((m, i) => ({ i, p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0 }));
  S.fixtures.forEach(f => {
    if (!f.res) return;
    const [x, y] = f.res.s, A = T[f.a], B = T[f.b];
    A.p++; B.p++; A.gf += x; A.ga += y; B.gf += y; B.ga += x;
    if (x > y) { A.w++; B.l++; A.pts += 3; } else if (y > x) { B.w++; A.l++; B.pts += 3; } else { A.d++; B.d++; A.pts++; B.pts++; }
  });
  return T.sort((a, b) => b.pts - a.pts || b.gf - b.ga - (a.gf - a.ga) || b.gf - a.gf || a.i - b.i);
}
function winnerOf(f) {
  const r = f.res;
  if (!r) return -1;
  const [x, y] = r.pens ? r.pens.s : r.s;
  return x > y ? f.a : y > x ? f.b : -1;
}
function champion() {
  if (!S.fixtures.length || S.fixtures.some(f => !f.res)) return -1;
  const md = mode();
  if (md === 'final') return winnerOf(S.fixtures[S.fixtures.length - 1]);
  if (md === 'cup') { const last = S.cup.rounds[S.cup.rounds.length - 1]; return last.length === 1 && last[0].w >= 0 ? last[0].w : -1; }
  return table()[0].i;
}
function hexRgb(h) { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; }
function kitDist(a, b) { const p = hexRgb(a), q = hexRgb(b); return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); }
function matchTeams(f) {
  const ms = [S.managers[f.a], S.managers[f.b]];
  const k0 = kitOf(ms[0].kit);
  let k1 = kitOf(ms[1].kit);
  if (kitDist(k0.c, k1.c) < 150) k1 = ['white', 'black', 'yellow', 'red', 'blue'].map(kitOf).find(k => kitDist(k.c, k0.c) >= 150);
  return ms.map((m, i) => {
    const k = i ? k1 : k0;
    return { name: m.name, short: m.name, color: k.c, ink: k.ink, formation: m.formation, picks: m.picks, bench: m.bench, tac: m.tac, cpu: m.cpu };
  });
}
function gkColours(M) {
  const opts = ['#111827', '#ff9f1c', '#e5e7eb', '#22d3ee', '#c084fc'];
  const used = [M.teams[0].color, M.teams[1].color];
  M.teams.forEach(T => {
    T.gkc = opts.find(c => used.every(u => kitDist(u, c) >= 140)) || '#111827';
    used.push(T.gkc);
    T.gki = hexRgb(T.gkc).reduce((s, x) => s + x, 0) > 450 ? '#111' : '#fff';
  });
}
const pair = a => [a[0], a[1], a[0], a[1]];
function liveStats(M) {
  const pc = Math.round((100 * M.st.poss[0]) / Math.max(1, M.st.poss[0] + M.st.poss[1]));
  return [['Possession', pc + '%', 100 - pc + '%', pc, 100 - pc], ['Shots', ...pair(M.st.shots)], ['On target', ...pair(M.st.onT)], ['Passes completed', ...pair(M.st.passOk)], ['Tackles won', ...pair(M.st.tackles)], ['Saves', ...pair(M.st.saves)], ['Corners', ...pair(M.st.corners)]];
}
function mainAttr(role) { const w = ROLE_WEIGHTS[role] || ROLE_WEIGHTS.CM; return Object.keys(w).sort((a, b) => w[b] - w[a])[0]; }
// Family players earn a little XP from matches: goals, assists, player of the match, clean sheets.
function awardFamily(M) {
  const today = dayKey(), lines = [];
  const entries = M.P.map(p => ({ pl: p.pl, goals: p.goals, ast: p.ast, ti: p.ti, motm: p.id === M.motm, g: p.g }));
  (M.subsOff || []).forEach(o => entries.push({ pl: o.pl, goals: o.goals, ast: o.ast, ti: o.ti, motm: false, g: '' }));
  entries.forEach(e => {
    if (!e.pl.family || e.pl.gone) return;
    const k = FAM.kids.find(x => x.id === e.pl.kid);
    if (!k) return;
    if (k.mday !== today) { k.mday = today; k.mxp = 0; }
    const before = playerById(1000 + k.id).ovr;
    const gains = [[mainAttr(k.role), 5, 'played']];
    for (let i = 0; i < e.goals; i++) gains.push(['sho', 15, 'goal']);
    for (let i = 0; i < e.ast; i++) gains.push(['pas', 15, 'assist']);
    if (e.motm) gains.push([mainAttr(k.role), 20, 'player of the match']);
    if ((e.g === 'G' || e.g === 'D') && M.score[1 - e.ti] === 0) gains.push([e.g === 'G' ? 'kee' : 'def', 10, 'clean sheet']);
    const got = [];
    gains.forEach(([a, x, why]) => {
      const add = Math.min(x, 60 - k.mxp);
      if (add <= 0) return;
      k.xp[a] = (k.xp[a] || 0) + add; k.mxp += add;
      got.push('+' + add + ' ' + KID_ATTR_NAME[a] + ' (' + why + ')');
    });
    saveFam();
    const after = playerById(1000 + k.id).ovr;
    if (got.length) lines.push(k.name + ': ' + got.join(', ') + (after > before ? '. Now rated ' + after + '!' : ''));
    else lines.push(k.name + ': no more match XP today (60 a day)');
  });
  return lines;
}
function recordResult(fi, M) {
  const f = S.fixtures[fi];
  if (f.res) return;
  const best = M.P[M.motm];
  const res = {
    s: M.score.slice(),
    goals: M.goals.map(g => ({ ti: g.ti, id: M.P[g.pid].pl.id, n: M.P[g.pid].pl.short, min: g.min, pen: g.pen })),
    motm: { ti: best.ti, n: best.pl.name, r: best.rate.toFixed(1) },
  };
  if (f.ko && M.score[0] === M.score[1]) res.pens = shootout(M);
  res.fam = awardFamily(M);
  f.res = res;
  if (S.cup) cupSchedule();
  save();
}
// Play a match to the end; the computer makes its half-time changes the same way when watched.
function playOut(M) {
  let guard = 0;
  while (M.phase !== 'ft' && guard++ < 200000) {
    if (M.phase === 'ht') { cpuChanges(M); startSecondHalf(M); }
    step(M);
  }
}
function cpuChanges(M) { if (M.cpuDone) return; M.cpuDone = true; M.teams.forEach((T, ti) => { if (T.cpu) cpuHalfTime(M, ti); }); }
function newMatch(f) {
  const M = createMatch(matchTeams(f), { seed: f.seed, halfLen: LENGTHS[S.length].half });
  gkColours(M);
  return M;
}
function quickResult(fi) { const M = newMatch(S.fixtures[fi]); playOut(M); recordResult(fi, M); }

// ---------- sound ----------
const SND = { ctx: null, noise: null, amb: null };
function audio() {
  if (!FAM.sound) return null;
  try {
    if (!SND.ctx) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return null; SND.ctx = new C(); }
    if (SND.ctx.state === 'suspended') SND.ctx.resume();
    return SND.ctx;
  } catch (e) { return null; }
}
function noiseBuf(c) {
  if (!SND.noise) {
    const b = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = b.getChannelData(0);
    let last = 0;
    for (let i = 0; i < d.length; i++) { last = 0.97 * last + 0.03 * (Math.random() * 2 - 1); d[i] = last * 6; }
    SND.noise = b;
  }
  return SND.noise;
}
function whistle(times) {
  const c = audio();
  if (!c) return;
  let t = c.currentTime + 0.02;
  times.forEach(len => {
    const o = c.createOscillator(), lfo = c.createOscillator(), lg = c.createGain(), g = c.createGain(), bp = c.createBiquadFilter();
    o.frequency.value = 2750; lfo.frequency.value = 26; lg.gain.value = 140;
    bp.type = 'bandpass'; bp.frequency.value = 2750; bp.Q.value = 3;
    lfo.connect(lg); lg.connect(o.frequency); o.connect(bp); bp.connect(g); g.connect(c.destination);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.16, t + 0.02);
    g.gain.setValueAtTime(0.16, t + len - 0.05); g.gain.linearRampToValueAtTime(0, t + len);
    o.start(t); lfo.start(t); o.stop(t + len + 0.05); lfo.stop(t + len + 0.05);
    t += len + 0.12;
  });
}
function crowd(kind) {
  const c = audio();
  if (!c) return;
  const t = c.currentTime;
  const src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
  src.buffer = noiseBuf(c); src.loop = true;
  src.connect(f); f.connect(g); g.connect(c.destination);
  if (kind === 'roar') {
    f.type = 'lowpass'; f.frequency.setValueAtTime(700, t); f.frequency.linearRampToValueAtTime(1700, t + 0.5);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.5, t + 0.35); g.gain.setValueAtTime(0.5, t + 1.6); g.gain.linearRampToValueAtTime(0, t + 3.6);
    src.start(t); src.stop(t + 3.7);
  } else {
    f.type = 'bandpass'; f.Q.value = 1.4; f.frequency.setValueAtTime(820, t); f.frequency.exponentialRampToValueAtTime(330, t + 0.9);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.42, t + 0.12); g.gain.linearRampToValueAtTime(0, t + 1.1);
    src.start(t); src.stop(t + 1.2);
  }
}
function ambience(on) {
  if (!on || !FAM.sound) {
    if (SND.amb) { try { SND.amb.src.stop(); } catch (e) { /* already stopped */ } SND.amb = null; }
    return;
  }
  const c = audio();
  if (!c || SND.amb) return;
  const src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
  src.buffer = noiseBuf(c); src.loop = true; f.type = 'lowpass'; f.frequency.value = 520; g.gain.value = 0.05;
  src.connect(f); f.connect(g); g.connect(c.destination); src.start();
  SND.amb = { src };
}
function soundFor(e) {
  if (e.kind === 'goal') crowd('roar');
  else if (e.kind === 'chance' || e.kind === 'save') crowd('ooh');
  else if (e.kind === 'pen') whistle([0.5]);
  else if (e.kind === 'whistle') whistle(e.text.startsWith('Full') ? [0.3, 0.3, 0.9] : [0.3, 0.8]);
  else if (e.text.startsWith('Kick-off') || e.text.startsWith('Second half')) whistle([0.55]);
}

// ---------- views ----------
const heroArt = `<svg viewBox="0 0 320 210" role="img" aria-label="A tactics board with two teams and a pass on its way to goal">
<rect x="6" y="6" width="308" height="198" rx="14" fill="#16642f" stroke="#f7f5ec" stroke-width="3"/>
${[0, 1, 2, 3, 4, 5].map(i => `<rect x="${6 + i * 51.3}" y="6" width="25.6" height="198" fill="#000" opacity=".07"/>`).join('')}
<line x1="160" y1="6" x2="160" y2="204" stroke="#f7f5ec" stroke-width="3"/><circle cx="160" cy="105" r="28" fill="none" stroke="#f7f5ec" stroke-width="3"/>
<rect x="262" y="55" width="52" height="100" fill="none" stroke="#f7f5ec" stroke-width="3"/><rect x="294" y="82" width="20" height="46" fill="none" stroke="#f7f5ec" stroke-width="3"/>
<rect x="6" y="55" width="52" height="100" fill="none" stroke="#f7f5ec" stroke-width="3"/>
<rect x="314" y="90" width="6" height="30" fill="#f7f5ec"/>
${[[40, 105], [86, 60], [80, 150], [130, 40], [140, 105], [128, 168], [200, 70], [215, 140], [250, 100]].map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="10" fill="#ffc62b" stroke="#0c3520" stroke-width="2.5"/><text x="${x}" y="${y + 4.5}" text-anchor="middle" font-family="Barlow Condensed,sans-serif" font-weight="800" font-size="12" fill="#0c3520">${[1, 4, 3, 8, 6, 7, 10, 11, 9][i]}</text>`).join('')}
${[[296, 105], [272, 80], [276, 128], [232, 112], [190, 96], [226, 52]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="10" fill="#f7f5ec" stroke="#0c3520" stroke-width="2.5"/>`).join('')}
<path d="M215 140 Q 250 150 268 104" fill="none" stroke="#fff" stroke-width="2.5" stroke-dasharray="5 5"/>
<circle cx="268" cy="104" r="5" fill="#fff" stroke="#0c3520" stroke-width="1.5"/></svg>`;
const chips = (act, list, cur, extra = '') => list.map(([v, l]) => `<button class="chip" data-act="${act}" data-v="${v}" ${extra} aria-pressed="${String(cur) === String(v)}">${l}</button>`).join('');

function viewSetup() {
  const ms = S.managers;
  const hasGame = S.fixtures.length > 0;
  const fam = FAM.kids.map(k => playerById(1000 + k.id));
  return `<section class="hero"><div class="wrap"><div><h1>Pick your legends. Spend your millions. Watch them play.</h1>
<p>Choose a formation, then sign footballers from the 1950s to today, from Pelé and Cruyff to Messi and Yamal, and your own family. Everyone gets the same budget, so you can't have them all. Then the teams play it out on the pitch.</p>
${hasGame ? `<div class="row" style="margin-top:16px"><button class="go" data-act="resume">Back to the current game</button></div>` : ''}</div>${heroArt}</div></section>
<section class="wrap sec"><h2>Who's playing?</h2><div class="card">
${ms.map((m, i) => { const k = kitOf(m.kit); return `<div class="mgr">
<button class="kit" data-act="kit" data-i="${i}" aria-label="Change kit colour, now ${k.name}"><i style="background:${k.c}"></i></button>
<input value="${esc(m.name)}" data-in="name" data-i="${i}" maxlength="16" aria-label="Name for team ${i + 1}">
${m.cpu ? '<span class="tag">Computer</span>' : '<span></span>'}
<button data-act="rm" data-i="${i}" ${ms.length <= 2 ? 'disabled' : ''}>Remove</button></div>`; }).join('')}
<div class="row" style="margin-top:12px"><button data-act="add" ${ms.length >= 6 ? 'disabled' : ''}>Add a player</button><button data-act="addcpu" ${ms.length >= 6 ? 'disabled' : ''}>Add a computer team</button></div>
<p class="note">Tap a shirt to change its colour.</p></div></section>
<section class="wrap sec"><div class="card famcard"><div><h3>Family players</h3>
<p class="note" style="margin-top:4px">${fam.length ? fam.map(p => `${esc(p.name)} <b>${p.ovr}</b>`).join(' · ') : 'Add yourselves as players. Everyone starts rated 80 and costs £15m, then gets better with training.'}</p></div>
<button class="go" data-act="family">${fam.length ? 'Family players and training' : 'Add family players'}</button></div></section>
<section class="wrap sec opts">
<div class="card"><h3>Format</h3><div class="row">${chips('fmt', FORMATS, S.format)}</div>
<p class="note">${ms.length === 2 ? 'With two teams it is one match, and a draw goes to penalties. ' : ''}${{ league: 'League: everyone plays everyone once.', double: 'Home and away: everyone plays everyone twice.', cup: 'Cup: knockout rounds, draws go to penalties, and some teams may get a bye.' }[S.format]}</p></div>
<div class="card"><h3>Budget</h3><div class="row">${chips('budget', BUDGETS.map(([v, l]) => [v, fmt(v) + ' · ' + l]), S.budget)}</div>
<p class="note">The biggest stars cost over £100m, and the cheapest decent players about £12m.</p></div>
<div class="card"><h3>Match length</h3><div class="row">${chips('len', Object.entries(LENGTHS).map(([k, L]) => [k, L.label]), S.length)}</div>
<p class="note">${LENGTHS[S.length].label}: ${LENGTHS[S.length].note} to watch at normal speed. You can speed up or skip.</p></div>
<div class="card"><h3>Transfer rule</h3><div class="row">${chips('uniq', [[0, 'Anyone can pick anyone'], [1, 'Each footballer only once']], S.unique ? 1 : 0)}</div>
<p class="note">With "only once", whoever picks first gets him, so later pickers see who's gone.</p></div>
</section>
<section class="wrap sec"><button class="go big" data-act="start">${hasGame ? 'Start a new game' : 'Start picking teams'}</button>
<p class="note">Ratings and prices are for fun: our own rough take on each player at his best.</p></section>`;
}

function attrRows(p) {
  const list = p.role === 'GK' ? ['kee', 'pas', 'pac'] : ['pac', 'sho', 'pas', 'dri', 'def'];
  return `<div class="attrs">${list.map(a => {
    const v = p.attrs[a], b = p.bonus[a] || 0;
    return `<div class="at"><span>${KID_ATTR_NAME[a]}</span><span class="tr" aria-hidden="true"><i style="width:${v - b}%"></i><b style="width:${b}%"></b></span><span>${v}${b ? `<small>+${b}</small>` : ''}</span></div>`;
  }).join('')}</div>`;
}
function kidCard(k) {
  const p = playerById(1000 + k.id);
  const last = (k.log || [])[0];
  const focus = mainAttr(k.role);
  const into = ((k.xp && k.xp[focus]) || 0) % XP_PER_POINT;
  let link = '';
  if (TA) {
    const b = taBonus(TA);
    const pts = Object.entries(b).filter(([, v]) => Math.floor(v) > 0).map(([a, v]) => KID_ATTR_NAME[a] + ' +' + Math.floor(v)).join(', ');
    link = `<div class="link"><button class="chip" data-act="link" data-k="${k.id}" aria-pressed="${!!k.link}">${k.link ? 'Linked to the training app' : 'Link to the training app'}</button>
<span class="note" style="margin:0">${k.link ? (pts ? 'From the training app: ' + pts + '.' : 'Nothing from the training app yet: its card ratings start at 60.') : `Uses the player card${TA.name ? ' of ' + esc(TA.name) : ''} and Footy Tactics stars.`}</span></div>`;
  }
  return `<div class="card kid"><div class="kh"><div class="kr ${rc(p.ovr)}">${p.ovr}</div><div><h3>${esc(k.name)}${k.num ? ` <span class="muted">#${esc(k.num)}</span>` : ''}</h3>
<p class="muted" style="margin:2px 0 0">${roleLabel(k.role)} · ${fmt(p.price)}</p></div></div>
${attrRows(p)}
<p class="note">Next ${KID_ATTR_NAME[focus]} point: ${into} of ${XP_PER_POINT} XP.${last ? ` Last training: ${KID_ATTR_NAME[last.f]}, ${last.m} min, ${last.d}.` : ''}</p>
${link}
<div class="acts"><button class="go" data-act="train" data-k="${k.id}">Log training</button><button data-act="kidedit" data-k="${k.id}">Edit</button></div></div>`;
}
function viewFamily() {
  return `<section class="wrap sec"><div class="row" style="justify-content:space-between"><h2 style="font-size:34px">Family players</h2><button data-act="home">Back</button></div>
<p style="max-width:44em">Everyone starts at <b>80</b>, the same as solid pros such as Park Ji-sung or Theo Walcott (the legends run from 78 to 98), and costs <b>£15m</b>. Log real training to get better: a grown-up confirms each session with a PIN. Goals, assists and player-of-the-match awards in Legends XI add a little too.</p>
${TA ? '' : '<p class="note">The training app\'s player card and Footy Tactics stars can count too, when both apps are opened from the same site on this device.</p>'}
<div class="grid2" style="margin-top:12px">${FAM.kids.map(kidCard).join('')}</div>
<div class="acts" style="max-width:420px"><button class="go big" data-act="kidadd" ${FAM.kids.length >= 6 ? 'disabled' : ''}>Add a family player</button></div>
<p class="note">Names and progress are kept on this device only.</p></section>`;
}

function viewPass() {
  const m = S.managers[S.cur];
  const k = kitOf(m.kit);
  return `<section class="wrap pass"><div><p class="muted">Team ${S.cur + 1} of ${S.managers.length}</p>
<h2><span class="dot" style="background:${k.c};width:30px;height:30px;vertical-align:0"></span>Pass to ${esc(m.name)}</h2>
<p style="font-size:18px">No peeking, everyone else.</p>
<button class="go big" data-act="ready">I'm ${esc(m.name)}. Let me pick</button></div></section>`;
}

function slotPos(s) {
  const top = 86 - ((s[1] - 4) / 59) * 74;
  const left = Math.min(88, Math.max(12, (s[2] / 68) * 100));
  return `left:${left}%;top:${top}%`;
}
function shirt(p, k, label, attrs) {
  if (!p) return `<button class="slot e" ${attrs}><span class="s">+</span><span class="n">${label}</span></button>`;
  return `<button class="slot${p.family ? ' fam' : ''}" ${attrs}><span class="s" style="background:${k.c};color:${k.ink}">${p.ovr}</span><span class="n">${esc(p.short)}</span><span class="p">${fmt(p.price)}</span></button>`;
}
function viewBuild() {
  const m = S.managers[S.cur], F = FORMATIONS[m.formation], k = kitOf(m.kit);
  const sp = spent(m), left = S.budget - sp, count = m.picks.filter(x => x != null).length;
  const forms = Object.keys(FORMATIONS).map(f => `<button data-act="form" data-v="${f}" aria-pressed="${m.formation === f}"><span class="mini">${FORMATIONS[f].map(s => `<i style="left:${(s[2] / 68) * 100}%;top:${92 - ((s[1] - 4) / 59) * 82}%"></i>`).join('')}</span>${f}</button>`).join('');
  const slots = F.map((s, i) => shirt(m.picks[i] == null ? null : pick(m, i), k, s[0], `style="${slotPos(s)}" data-act="slot" data-i="${i}" aria-label="${m.picks[i] == null ? 'Pick your ' + ROLE_NAME[s[0]] : esc(pick(m, i).name) + ', ' + ROLE_NAME[s[0]] + '. Tap to change'}"`)).join('');
  const bench = m.bench.map((id, i) => shirt(id == null ? null : playerById(id), k, 'Sub', `data-act="bslot" data-i="${i}" aria-label="${id == null ? 'Pick a substitute' : esc(playerById(id).name) + ', substitute. Tap to change'}"`)).join('');
  const list = F.map((s, i) => {
    const p = m.picks[i] == null ? null : pick(m, i);
    return `<li><span class="tag" style="text-align:center">${s[0]}</span><span>${p ? esc(p.name) : '<span class="muted">Empty</span>'}</span><span>${p ? fmt(p.price) : ''}</span></li>`;
  }).join('');
  const over = left < 0;
  return `<section class="wrap">
<div class="bhead"><div><p class="muted" style="margin:0">Team ${S.cur + 1} of ${S.managers.length}</p><h2><span class="dot" style="background:${k.c};width:22px;height:22px"></span>${esc(m.name)}'s team</h2></div>
<div class="budget"><div class="money"><span>Spent ${fmt(sp)} of ${fmt(S.budget)}</span><span ${over ? 'style="color:var(--red)"' : ''}><b>${fmt(left)}</b> left</span></div><div class="bar"><i style="width:${Math.min(100, (sp / S.budget) * 100)}%;${over ? 'background:var(--red)' : ''}"></i></div></div></div>
<div class="forms" role="group" aria-label="Formation">${forms}</div>
<div class="bgrid"><div><div class="pitch">${slots}</div>
<div class="benchband"><p>Substitutes <span>(optional, up to 3, from the same budget)</span></p><div class="bench">${bench}</div></div></div>
<div class="side card"><h3>Your XI <span class="muted" style="font-size:17px">· average rating ${avgRating(m)}</span></h3><ul class="list">${list}</ul>
<h3 style="font-size:20px;margin-top:16px">How do you want to play?</h3>
<div class="row" style="margin-top:8px">${chips('tac', MENTALITY, m.tac.m, 'data-k="m"')}</div>
<div class="row" style="margin-top:8px">${chips('tac', PRESSING, m.tac.press, 'data-k="press"')}</div>
<p class="note">Attacking scores more and leaves gaps. High press wins the ball back sooner but tires your players faster. You can change this and make substitutions at half-time.</p>
<div class="acts"><button data-act="dip">${count ? 'Lucky dip the rest' : 'Lucky dip'}</button><button data-act="clear" ${count ? '' : 'disabled'}>Clear all</button></div>
<div class="acts"><button class="go big" data-act="done" ${count === 11 && !over ? '' : 'disabled'}>${over ? 'Over budget' : count === 11 ? 'Lock in my team' : 11 - count + ' still to pick'}</button></div>
<p class="note">Tap a shirt on the pitch to sign a player. Changing formation keeps everyone who still fits.</p></div></div></section>`;
}

function teamCard(m) {
  const k = kitOf(m.kit), F = FORMATIONS[m.formation];
  const bench = m.bench.filter(x => x != null).map(id => esc(playerById(id).short));
  return `<div class="card lu"><h3><span class="dot" style="background:${k.c}"></span>${esc(m.name)}</h3><div class="stripe" style="background:${k.c}"></div>
<div class="row" style="gap:6px"><span class="tag">${m.formation}</span><span class="tag">Rating ${avgRating(m)}</span><span class="tag">Spent ${fmt(spent(m))}</span><span class="tag">${MENTALITY.find(x => x[0] === m.tac.m)[1]}, ${PRESSING.find(x => x[0] === m.tac.press)[1].toLowerCase()}</span></div>
<ul class="list">${F.map((s, j) => { const p = pick(m, j); return `<li><span class="rt ${rc(p.ovr)}">${p.ovr}</span><span>${esc(p.name)} <span class="muted" style="font-size:13px">${s[0]}</span></span><span class="muted" style="font-size:14px">${p.nat}</span></li>`; }).join('')}</ul>
${bench.length ? `<p class="note">Subs: ${bench.join(', ')}</p>` : ''}</div>`;
}
function viewLineups() {
  return `<section class="wrap sec"><h2 style="font-size:36px">The teams</h2><p class="muted" style="margin-top:4px">Everyone's picked. Here's who signed whom.</p>
<div class="grid2" style="margin-top:14px">${S.managers.map(teamCard).join('')}</div>
<div class="acts" style="max-width:520px"><button class="go big" data-act="fixtures">On to the ${{ final: 'match', league: 'league', double: 'league', cup: 'cup' }[mode()]}</button><button data-act="repick">Change teams</button></div></section>`;
}

const trophy = `<svg width="84" height="96" viewBox="0 0 84 96" aria-hidden="true"><path d="M20 6h44v20c0 18-10 30-22 30S20 44 20 26z" fill="#ffc62b" stroke="#7a5400" stroke-width="3"/><path d="M20 12H6c0 16 8 22 16 22M64 12h14c0 16-8 22-16 22" fill="none" stroke="#ffc62b" stroke-width="5"/><rect x="36" y="56" width="12" height="16" fill="#e0a800"/><rect x="24" y="72" width="36" height="10" rx="2" fill="#ffc62b" stroke="#7a5400" stroke-width="2"/><rect x="18" y="82" width="48" height="10" rx="2" fill="#7a5400"/></svg>`;
function scorersOf(f, ti) {
  const by = {};
  f.res.goals.filter(g => g.ti === ti).forEach(g => { (by[g.n] = by[g.n] || []).push(g.min + "'" + (g.pen ? ' pen' : '')); });
  return Object.entries(by).map(([n, mins]) => esc(n) + ' ' + mins.join(', ')).join(' · ');
}
const dotOf = mi => `<span class="dot" style="background:${kitOf(S.managers[mi].kit).c}"></span>`;
function fixtureRow(f, fi) {
  const A = S.managers[f.a], B = S.managers[f.b];
  const r = f.res;
  let body;
  if (r) {
    const sc = [scorersOf(f, 0), scorersOf(f, 1)].filter(Boolean);
    body = `<div class="b muted" style="font-size:14px;display:block">${r.pens ? `<b style="color:var(--ink)">${esc(S.managers[winnerOf(f)].name)} wins ${Math.max(...r.pens.s)}–${Math.min(...r.pens.s)} on penalties.</b> ` : ''}${sc.join(' | ') || 'No goals'}</div>`;
  } else body = `<div class="b"><button class="go" data-act="watch" data-i="${fi}">Watch</button><button data-act="quick" data-i="${fi}">Quick result</button></div>`;
  return `<div class="fx"><span class="t">${dotOf(f.a)}${esc(A.name)}</span><span class="sc">${r ? r.s[0] + '–' + r.s[1] : 'v'}</span><span class="t">${esc(B.name)}<span class="dot" style="background:${kitOf(B.kit).c};margin:0 0 0 6px"></span></span>${body}</div>`;
}
function goldenBoot() {
  const tally = {};
  S.fixtures.forEach(f => f.res && f.res.goals.forEach(g => {
    const mi = g.ti === 0 ? f.a : f.b, key = mi + ':' + g.id;
    (tally[key] = tally[key] || { mi, n: playerById(g.id).name, g: 0 }).g++;
  }));
  return Object.values(tally).sort((a, b) => b.g - a.g).slice(0, 5);
}
function bracket() {
  const C = S.cup, total = Math.log2(C.rounds[0].length * 2);
  const cols = [];
  for (let r = 0; r < total; r++) {
    const ties = C.rounds[r] || Array(C.rounds[0].length / 2 ** r).fill({ a: -1, b: -1, fx: -1, w: -1, tbd: true });
    cols.push(`<div><p class="rnd">${roundName(ties.length)}</p>${ties.map(t => {
      if (t.tbd) return `<div class="tie muted"><div class="tm"><span>To be decided</span></div></div>`;
      if (t.bye) return `<div class="tie"><div class="tm w"><span>${dotOf(t.w)}${esc(S.managers[t.w].name)}</span><span class="muted">bye</span></div></div>`;
      const f = t.fx >= 0 ? S.fixtures[t.fx] : null, r2 = f && f.res;
      const side = (mi, gi) => `<div class="tm${t.w === mi ? ' w' : ''}"><span>${dotOf(mi)}${esc(S.managers[mi].name)}</span><span>${r2 ? r2.s[gi] + (r2.pens ? ' (' + r2.pens.s[gi] + ')' : '') : ''}</span></div>`;
      return `<div class="tie">${side(t.a, 0)}${side(t.b, 1)}${f && !r2 ? `<div class="b"><button class="go" data-act="watch" data-i="${t.fx}">Watch</button><button data-act="quick" data-i="${t.fx}">Quick result</button></div>` : ''}</div>`;
    }).join('')}</div>`);
  }
  return `<div class="card"><h3 style="font-size:22px">The cup</h3><div class="bracket">${cols.join('')}</div><p class="note">Penalty shoot-out scores are in brackets.</p></div>`;
}
function viewFixtures() {
  const md = mode(), two = md === 'final';
  const champ = champion();
  let banner = '';
  if (champ >= 0) {
    let line;
    if (two) {
      const wins = [0, 0]; S.fixtures.forEach(x => { const y = winnerOf(x); if (y >= 0) wins[y]++; });
      line = S.fixtures.length > 1 ? `Series so far: ${esc(S.managers[0].name)} ${wins[0]}, ${esc(S.managers[1].name)} ${wins[1]}` : 'Champions!';
    } else if (md === 'cup') line = 'Cup winners!';
    else { const T = table(); line = `Champions with ${T[0].pts} points from ${T[0].p} games`; }
    banner = `<div class="champ">${trophy}<div><p style="margin:0">Winner</p><h2>${esc(S.managers[champ].name)}</h2><p>${line}</p></div></div>`;
  }
  const boot = goldenBoot();
  const bootCard = boot.length ? `<div class="card"><h3 style="font-size:22px">Top scorers</h3><ul class="list">${boot.map(b => `<li><span class="rt r94">${b.g}</span><span>${esc(b.n)}</span><span class="muted" style="font-size:14px">${dotOf(b.mi)}${esc(S.managers[b.mi].name)}</span></li>`).join('')}</ul></div>` : '';
  let main;
  if (two) main = `<div class="card"><h3 style="font-size:22px">${S.fixtures.length > 1 ? 'Matches' : 'The match'}</h3>${S.fixtures.map(fixtureRow).join('')}</div>`;
  else if (md === 'cup') main = bracket();
  else {
    const T = table();
    const rounds = [...new Set(S.fixtures.map(f => f.r))];
    main = `<div class="card"><h3 style="font-size:22px">League table</h3><table><thead><tr><th>#</th><th>Team</th><th>P</th><th>W</th><th>D</th><th>L</th><th>GD</th><th>Pts</th></tr></thead><tbody>
${T.map((t, i) => `<tr><td>${i + 1}</td><td>${dotOf(t.i)}${esc(S.managers[t.i].name)}</td><td>${t.p}</td><td>${t.w}</td><td>${t.d}</td><td>${t.l}</td><td>${t.gf - t.ga > 0 ? '+' : ''}${t.gf - t.ga}</td><td class="pts">${t.pts}</td></tr>`).join('')}</tbody></table></div>
<div class="card"><h3 style="font-size:22px">Fixtures</h3>${rounds.map(r => `<p class="rnd">Round ${r + 1}</p>${S.fixtures.map((f, fi) => (f.r === r ? fixtureRow(f, fi) : '')).join('')}`).join('')}</div>`;
  }
  const left = S.fixtures.filter(f => !f.res).length;
  return `<section class="wrap sec">${banner}<div class="grid2" style="margin-top:${banner ? 16 : 0}px">${main}${bootCard}</div>
<div class="acts" style="max-width:760px">${left > 1 || (md === 'cup' && left && champ < 0) ? `<button data-act="quickall">${md === 'cup' ? 'Quick results to the end of the cup' : `Quick results for all ${left} games`}</button>` : ''}
${champ >= 0 ? `<button class="go big" data-act="again">${two ? 'Rematch' : md === 'cup' ? 'Play the cup again' : 'Play the league again'}</button>` : ''}
<button data-act="lineups">See the teams</button><button data-act="repick">Change teams</button><button data-act="newgame">New game</button></div></section>`;
}

function viewMatch() {
  const M = live.M, T = M.teams;
  return `<section class="wrap mx">
<div class="sb"><div class="tn"><span class="dot" style="background:${T[0].color}"></span><span>${esc(T[0].name)}</span></div>
<div class="mid"><div class="score" id="score">0–0</div><div class="clock" id="clock">1'</div></div>
<div class="tn"><span>${esc(T[1].name)}</span><span class="dot" style="background:${T[1].color};margin:0"></span></div></div>
<div class="stage" id="stage"><canvas id="cv" aria-label="Match pitch"></canvas><div class="flash" id="flash"></div><div class="ov" id="ov"></div></div>
<div class="ctl"><button data-act="pause" id="pbtn">Pause</button>
<div class="seg" role="group" aria-label="Speed">${SPEEDS.map((s, i) => `<button data-act="speed" data-v="${i}" aria-pressed="${live.speed === i}">${[1, 2, 4][i]}×</button>`).join('')}</div>
<button data-act="sound" aria-pressed="${!!FAM.sound}">${FAM.sound ? 'Sound on' : 'Sound off'}</button>
<button data-act="skip">Skip to full time</button><button data-act="leave">Leave</button></div>
<ol class="feed" id="feed"></ol></section>`;
}

const VIEWS = { setup: viewSetup, family: viewFamily, pass: viewPass, build: viewBuild, lineups: viewLineups, fixtures: viewFixtures, match: viewMatch };

function render() {
  if (live && S.screen !== 'match') stopLive();
  const labels = { setup: '', family: 'Family players', pass: 'Picking teams', build: 'Picking teams', lineups: 'The teams', fixtures: { final: 'Match day', league: 'League', double: 'League', cup: 'Cup' }[mode()], match: 'Live' };
  crumb.textContent = labels[S.screen] || '';
  app.innerHTML = (VIEWS[S.screen] || viewSetup)();
  if (S.screen === 'match') initMatch();
  renderSheet();
}

// ---------- sheets: player picker, family player, training log, new game ----------
function sheetEl() {
  let el = document.getElementById('sheet');
  if (!el) {
    el = document.createElement('div');
    el.id = 'sheet'; el.className = 'sheet';
    el.addEventListener('click', e => { if (e.target === el) closeSheets(); else onClick(e); });
    el.addEventListener('input', onInput);
    document.body.appendChild(el);
  }
  return el;
}
function closeSheets() { ui.picker = null; ui.confirm = false; ui.sheet = null; renderSheet(); }
function renderSheet() {
  const old = document.getElementById('sheet');
  let html = null;
  if (ui.confirm) {
    html = `<div role="dialog" aria-modal="true" aria-label="New game" style="padding:20px 16px 28px"><h3 style="font-size:26px">Start a new game?</h3><p>The teams and results from this game will be cleared. Family players and their training are kept.</p>
<div class="acts"><button data-act="cancel">Keep playing</button><button class="go" data-act="reallynew">Start a new game</button></div></div>`;
  } else if (ui.sheet && ui.sheet.kind === 'kid') html = kidSheet();
  else if (ui.sheet && ui.sheet.kind === 'train') html = trainSheet();
  else if (ui.picker != null && S.screen === 'build') html = pickerSheet();
  if (html == null) { if (old) old.remove(); document.body.style.overflow = ''; return; }
  sheetEl().innerHTML = html;
  document.body.style.overflow = 'hidden';
  if (ui.picker != null && !ui.sheet && !ui.confirm) renderList();
}
function kidSheet() {
  const sh = ui.sheet, k = FAM.kids.find(x => x.id === sh.id) || { name: '', role: 'ANY', num: '' };
  const role = sh.role || k.role;
  return `<div role="dialog" aria-modal="true" aria-label="Family player" style="padding:18px 16px 28px;overflow-y:auto">
<h3 style="font-size:26px">${sh.id ? 'Edit ' + esc(k.name) : 'New family player'}</h3>
<label class="fld">First name<input id="kname" data-in="kname" maxlength="14" value="${esc(sh.name != null ? sh.name : k.name)}" autocomplete="off"></label>
<label class="fld">Shirt number<input id="knum" data-in="knum" inputmode="numeric" maxlength="2" value="${esc(sh.num != null ? sh.num : k.num || '')}"></label>
<p class="fld" style="margin-bottom:6px">Position</p><div class="row">${chips('krole', KID_ROLES, role)}</div>
<p class="note">"Anywhere outfield" can fill any defence, midfield or attack shirt.</p>
<div class="acts"><button class="go" data-act="kidsave">Save</button><button data-act="close">Cancel</button>${sh.id ? '<button data-act="kidrm">Remove</button>' : ''}</div></div>`;
}
function trainSheet() {
  const sh = ui.sheet, k = FAM.kids.find(x => x.id === sh.id);
  if (sh.done) {
    return `<div role="dialog" aria-modal="true" aria-label="Training logged" style="padding:20px 16px 28px"><h3 style="font-size:28px">Training logged</h3><p style="font-size:18px">${esc(sh.done)}</p><div class="acts"><button class="go" data-act="close">Done</button></div></div>`;
  }
  const today = (k.log || []).filter(l => l.day === dayKey()).length;
  const p = playerById(1000 + k.id);
  const focuses = (p.role === 'GK' ? ['kee', 'pas', 'pac', 'def'] : ['sho', 'pas', 'dri', 'def', 'pac']).map(a => [a, KID_ATTR_NAME[a]]);
  const needPin = !FAM.pin;
  return `<div role="dialog" aria-modal="true" aria-label="Log training" style="padding:18px 16px 28px;overflow-y:auto">
<h3 style="font-size:26px">Log training for ${esc(k.name)}</h3>
${today >= 2 ? '<p>Two sessions are already logged today. Come back tomorrow!</p><div class="acts"><button data-act="close">Close</button></div></div>' : `
<p class="fld" style="margin-bottom:6px">What did you practise?</p><div class="row">${chips('tfocus', focuses, sh.focus || '')}</div>
<p class="fld" style="margin-bottom:6px">For how long?</p><div class="row">${chips('tmins', MINUTES.map(([m, x]) => [m, m + (m === 45 ? '+' : '') + ' min · ' + x + ' XP']), sh.mins || '')}</div>
<label class="fld">${needPin ? 'Grown-ups: choose a 4-digit PIN to confirm training' : 'Grown-up PIN'}<input id="tpin" data-in="tpin" class="pin" type="password" inputmode="numeric" maxlength="4" autocomplete="off" value="${esc(sh.pin || '')}"></label>
${sh.msg ? `<p style="color:var(--red);font-weight:700">${esc(sh.msg)}</p>` : ''}
<p class="note">Up to two sessions a day count. ${XP_PER_POINT} XP in a skill is one rating point in it.</p>
<div class="acts"><button class="go" data-act="tlog">Log it</button><button data-act="close">Cancel</button></div></div>`}`;
}
function pinHash(s) { let h = 5381; for (const c of 'lxi:' + s) h = ((h << 5) + h + c.charCodeAt(0)) | 0; return String(h); }

function pickerSheet() {
  const m = S.managers[S.cur], P = ui.picker;
  const title = P.bench ? 'Pick a substitute' : 'Pick your ' + ROLE_NAME[FORMATIONS[m.formation][P.i][0]];
  const sorts = [['rating', 'Best rated'], ['cheap', 'Cheapest'], ['dear', 'Most expensive'], ['name', 'A to Z']];
  const eras = [['all', 'All eras'], ...(FAM.kids.length ? [['Family', 'Family']] : []), ...ERAS.map(e => [e, e])];
  return `<div role="dialog" aria-modal="true" aria-label="Pick a player"><div class="sh">
<div class="row" style="justify-content:space-between;flex-wrap:nowrap"><h3>${title}</h3><button data-act="close">Close</button></div>
<input type="search" placeholder="Search a name or country code" data-in="q" value="${esc(ui.q)}" aria-label="Search players">
<div class="row">${chips('era', eras, ui.era)}</div>
<div class="row">${chips('sort', sorts, ui.sort)}</div>
</div><div class="pl" id="plist"></div></div>`;
}
function renderList() {
  const el = document.getElementById('plist');
  if (!el) return;
  const m = S.managers[S.cur], P = ui.picker;
  const g = P.bench ? null : SLOT_GROUP[FORMATIONS[m.formation][P.i][0]];
  const cur = P.bench ? m.bench[P.i] : m.picks[P.i];
  const room = S.budget - spent(m) + (cur == null ? 0 : playerById(cur).price);
  const fold = s => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const q = fold(ui.q.trim());
  let ps = [...Object.values(FAMILY), ...PLAYERS].filter(p => (!g || p.groups.includes(g)) && (ui.era === 'all' || p.era === ui.era));
  if (q) ps = ps.filter(p => fold(p.name + ' ' + p.short + ' ' + p.nat).includes(q));
  const sorter = { rating: (a, b) => b.ovr - a.ovr || a.price - b.price, cheap: (a, b) => a.price - b.price || b.ovr - a.ovr, dear: (a, b) => b.price - a.price, name: (a, b) => a.name.localeCompare(b.name) }[ui.sort];
  ps.sort((a, b) => (b.family ? 1 : 0) - (a.family ? 1 : 0) || sorter(a, b));
  let html = '';
  if (cur != null) {
    const p = playerById(cur);
    html += `<div class="pr" style="background:var(--soft);border-radius:12px;margin-top:8px"><span class="rt ${rc(p.ovr)}">${p.ovr}</span><span><span class="nm">${esc(p.name)}</span><br><span class="mt">In this shirt now</span></span><button data-act="unpick">Remove</button></div>`;
  }
  html += ps.map(p => {
    const mine = inTeam(m, p.id);
    const tb = takenBy(p.id, S.cur);
    const cant = p.price > room;
    const why = mine ? 'Already in your team' : tb >= 0 ? 'Signed by ' + esc(S.managers[tb].name) : cant ? 'Not enough money' : '';
    const natural = g && p.groups[0] !== g ? ' · plays ' + p.role : '';
    const tag = p.family ? '<span class="tr fam">Family</span>' : p.trait ? `<span class="tr">${TRAITS[p.trait]}</span>` : '';
    const kid = p.family ? FAM.kids.find(k => k.id === p.kid) : null;
    const meta = p.family ? roleLabel(kid ? kid.role : 'ANY') : p.role + ' · ' + p.nat + ' · ' + p.era + natural;
    return `<button class="pr" data-act="pick" data-id="${p.id}" ${mine || tb >= 0 || cant ? 'disabled' : ''}><span class="rt ${rc(p.ovr)}">${p.ovr}</span>
<span><span class="nm">${esc(p.name)}</span>${tag}<br><span class="mt">${why || meta}</span></span><span class="pz">${fmt(p.price)}</span></button>`;
  }).join('');
  if (!ps.length) html += '<p class="muted" style="padding:16px">Nobody matches that. Try another search or era.</p>';
  el.innerHTML = html;
}

// ---------- events ----------
function onInput(e) {
  const t = e.target;
  if (t.dataset.in === 'name') { S.managers[+t.dataset.i].name = t.value.trim() || 'Player ' + (+t.dataset.i + 1); save(); }
  if (t.dataset.in === 'q') { ui.q = t.value; renderList(); }
  // typed values survive the sheet being redrawn when a chip is tapped
  if (ui.sheet && t.dataset.in === 'kname') ui.sheet.name = t.value;
  if (ui.sheet && t.dataset.in === 'knum') ui.sheet.num = t.value;
  if (ui.sheet && t.dataset.in === 'tpin') ui.sheet.pin = t.value;
}
function removeKidEverywhere(id) {
  S.managers.forEach(m => {
    m.picks = m.picks.map(x => (x === 1000 + id ? null : x));
    m.bench = m.bench.map(x => (x === 1000 + id ? null : x));
  });
  save();
}
function onClick(e) {
  const t = e.target.closest('[data-act]');
  if (!t || t.disabled) return;
  const a = t.dataset.act, i = +t.dataset.i, v = t.dataset.v, kid = +t.dataset.k;
  const m = S.managers[S.cur];
  switch (a) {
    case 'kit': {
      const used = S.managers.map(x => x.kit);
      let k = KITS.findIndex(x => x.id === S.managers[i].kit);
      for (let n = 0; n < KITS.length; n++) { k = (k + 1) % KITS.length; if (!used.includes(KITS[k].id)) break; }
      S.managers[i].kit = KITS[k].id; save(); render(); break;
    }
    case 'add': case 'addcpu': {
      const cpu = a === 'addcpu';
      const nm = mk(S.managers.length, cpu);
      nm.kit = (KITS.find(k => !S.managers.some(x => x.kit === k.id)) || KITS[0]).id;
      if (cpu && S.managers.some(x => x.cpu)) nm.name = 'Computer ' + (S.managers.filter(x => x.cpu).length + 1);
      S.managers.push(nm); save(); render(); break;
    }
    case 'rm': S.managers.splice(i, 1); save(); render(); break;
    case 'budget': S.budget = +v; save(); render(); break;
    case 'len': S.length = v; save(); render(); break;
    case 'fmt': S.format = v; save(); render(); break;
    case 'uniq': S.unique = v === '1'; save(); render(); break;
    case 'resume': go(S.fixtures.length ? 'fixtures' : 'setup'); break;
    case 'family': go('family'); break;
    case 'home': go('setup'); break;
    case 'kidadd': ui.sheet = { kind: 'kid', id: 0 }; renderSheet(); break;
    case 'kidedit': ui.sheet = { kind: 'kid', id: kid }; renderSheet(); break;
    case 'krole': ui.sheet.role = v; renderSheet(); break;
    case 'kidsave': {
      const name = document.getElementById('kname').value.trim();
      if (!name) { document.getElementById('kname').focus(); break; }
      const num = document.getElementById('knum').value.replace(/\D/g, '').slice(0, 2);
      let k = FAM.kids.find(x => x.id === ui.sheet.id);
      if (!k) { k = { id: FAM.next++, xp: {}, log: [] }; FAM.kids.push(k); }
      const oldRole = k.role;
      Object.assign(k, { name, num, role: ui.sheet.role || k.role || 'ANY' });
      if (oldRole && oldRole !== k.role) removeKidEverywhere(k.id); // a new position may not fit the shirt he was in
      saveFam(); ui.sheet = null; render(); break;
    }
    case 'kidrm': {
      const id = ui.sheet.id;
      FAM.kids = FAM.kids.filter(x => x.id !== id);
      removeKidEverywhere(id); saveFam(); ui.sheet = null; render(); break;
    }
    case 'link': {
      const k = FAM.kids.find(x => x.id === kid), on = !k.link;
      FAM.kids.forEach(x => { x.link = false; });
      k.link = on; saveFam(); render(); break;
    }
    case 'train': ui.sheet = { kind: 'train', id: kid }; renderSheet(); break;
    case 'tfocus': ui.sheet.focus = v; ui.sheet.msg = ''; renderSheet(); break;
    case 'tmins': ui.sheet.mins = +v; ui.sheet.msg = ''; renderSheet(); break;
    case 'tlog': {
      const sh = ui.sheet, pin = document.getElementById('tpin').value;
      sh.pin = '';
      if (!sh.focus || !sh.mins) { sh.msg = 'Pick what you practised and for how long.'; renderSheet(); break; }
      if (!/^\d{4}$/.test(pin)) { sh.msg = 'The PIN is 4 numbers.'; renderSheet(); break; }
      if (!FAM.pin) FAM.pin = pinHash(pin);
      else if (FAM.pin !== pinHash(pin)) { sh.msg = "That PIN isn't right. Ask a grown-up."; renderSheet(); break; }
      const k = FAM.kids.find(x => x.id === sh.id);
      const xp = MINUTES.find(x => x[0] === sh.mins)[1];
      const before = playerById(1000 + k.id), av = before.attrs[sh.focus], ov = before.ovr;
      k.xp[sh.focus] = (k.xp[sh.focus] || 0) + xp;
      k.log = [{ day: dayKey(), d: new Date().toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' }), f: sh.focus, m: sh.mins }, ...(k.log || [])].slice(0, 30);
      saveFam();
      const after = playerById(1000 + k.id);
      let msg = `+${xp} ${KID_ATTR_NAME[sh.focus]} XP for ${k.name}.`;
      if (after.attrs[sh.focus] > av) msg += ` ${KID_ATTR_NAME[sh.focus]} is now ${after.attrs[sh.focus]}!`;
      else msg += ` ${(k.xp[sh.focus] % XP_PER_POINT)} of ${XP_PER_POINT} XP to the next ${KID_ATTR_NAME[sh.focus]} point.`;
      if (after.ovr > ov) msg += ` Overall rating up to ${after.ovr}!`;
      ui.sheet = { kind: 'train', id: k.id, done: msg }; render(); break;
    }
    case 'start':
      S.managers.forEach(x => { x.picks = Array(11).fill(null); x.bench = [null, null, null]; });
      S.fixtures = []; S.cup = null; S.cur = -1; S.repick = false; advance(); break;
    case 'ready': go('build'); break;
    case 'form': setFormation(m, v); save(); render(); break;
    case 'tac': m.tac[t.dataset.k] = +v; save(); render(); break;
    case 'slot': ui.picker = { i, bench: false }; ui.q = ''; ui.era = 'all'; renderSheet(); break;
    case 'bslot': ui.picker = { i, bench: true }; ui.q = ''; ui.era = 'all'; renderSheet(); break;
    case 'close': closeSheets(); break;
    case 'era': ui.era = v; renderSheet(); break;
    case 'sort': ui.sort = v; renderSheet(); break;
    case 'pick': (ui.picker.bench ? m.bench : m.picks)[ui.picker.i] = +t.dataset.id; ui.picker = null; save(); render(); break;
    case 'unpick': (ui.picker.bench ? m.bench : m.picks)[ui.picker.i] = null; ui.picker = null; save(); render(); break;
    case 'dip': luckyDip(S.cur); save(); render(); break;
    case 'clear': m.picks = Array(11).fill(null); m.bench = [null, null, null]; save(); render(); break;
    case 'done': advance(); break;
    case 'fixtures': if (!S.fixtures.length) makeFixtures(); go('fixtures'); break;
    case 'lineups': go('lineups'); break;
    case 'repick': S.cur = -1; S.fixtures = []; S.cup = null; S.repick = true; advance(); break;
    case 'watch': startMatch(i); break;
    case 'quick': quickResult(i); render(); break;
    case 'quickall': {
      let n = 0;
      while (n++ < 40) { const fi = S.fixtures.findIndex(f => !f.res); if (fi < 0) break; quickResult(fi); }
      render(); break;
    }
    case 'again':
      if (S.managers.length === 2) S.fixtures.push({ r: S.fixtures.length, a: 0, b: 1, seed: newSeed(), res: null, ko: true });
      else makeFixtures();
      save(); render(); break;
    case 'newgame': ui.confirm = true; renderSheet(); break;
    case 'cancel': ui.confirm = false; renderSheet(); break;
    case 'reallynew': {
      ui.confirm = false;
      const keep = S.managers.map(x => ({ ...x, picks: Array(11).fill(null), bench: [null, null, null] }));
      const fmt0 = S.format;
      S = fresh(); S.managers = keep; S.format = fmt0; go('setup'); break;
    }
    case 'pause':
      live.paused = !live.paused; t.textContent = live.paused ? 'Play' : 'Pause';
      ambience(!live.paused); break;
    case 'speed': live.speed = +v; app.querySelectorAll('[data-act=speed]').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === v)); break;
    case 'sound':
      FAM.sound = !FAM.sound; saveFam();
      t.textContent = FAM.sound ? 'Sound on' : 'Sound off'; t.setAttribute('aria-pressed', FAM.sound);
      ambience(FAM.sound && !live.paused && live.M.phase !== 'ft'); break;
    case 'skip': skipMatch(); break;
    case 'h2': startSecondHalf(live.M); live.htShown = false; live.chg = -1; document.getElementById('ov').classList.remove('on'); ambience(true); break;
    case 'chg': live.chg = i; live.sel = -1; showBreak(false); break;
    case 'htac': setTactics(live.M, live.chg, { [t.dataset.k]: +v }); showBreak(false); break;
    case 'hform': changeFormation(live.M, live.chg, v, fitFormation(live.M, live.chg, v)); showBreak(false); break;
    case 'hsel': live.sel = +t.dataset.p; showBreak(false); break;
    case 'hon': substitute(live.M, live.chg, live.sel, +t.dataset.b); live.sel = -1; syncFeed(true); showBreak(false); break;
    case 'hdone': live.chg = -1; showBreak(false); break;
    case 'leave': case 'back': go('fixtures'); break;
  }
}
app.addEventListener('click', onClick);
document.querySelector('.top').addEventListener('click', onClick);
app.addEventListener('input', onInput);

// On "Change teams" (S.repick) everyone's picks stay as they were, ready to tweak.
function advance() {
  let i = S.cur + 1;
  const n = S.managers.length;
  while (i < n && S.managers[i].cpu) {
    if (!S.repick || S.managers[i].picks.some(x => x == null)) cpuBuild(i);
    i++;
  }
  if (i >= n) { makeFixtures(); go('lineups'); return; }
  S.cur = i;
  go('pass');
}

// ---------- live match ----------
function startMatch(fi) {
  const M = newMatch(S.fixtures[fi]);
  live = { fi, M, speed: 0, paused: false, acc: 0, last: 0, evN: 0, flashUntil: 0, htShown: false, done: false, chg: -1, sel: -1 };
  audio();
  go('match');
  ambience(true);
}
function stopLive() {
  if (!live) return;
  cancelAnimationFrame(live.raf);
  window.removeEventListener('resize', live.onResize);
  ambience(false);
  live = null;
}
function initMatch() {
  const L = live;
  L.cv = document.getElementById('cv'); L.ctx = L.cv.getContext('2d');
  L.stage = document.getElementById('stage');
  L.onResize = () => sizeStage();
  window.addEventListener('resize', L.onResize);
  sizeStage();
  L.raf = requestAnimationFrame(tick);
}
function sizeStage() {
  const L = live;
  const W = app.querySelector('.mx').clientWidth;
  const vert = W < 640;
  const availH = Math.max(330, window.innerHeight - 200);
  const len = PL + 6, wid = PW + 4;
  const sc = vert ? Math.min(W / wid, availH / len) : Math.min(W / len, availH / wid);
  const cw = Math.floor((vert ? wid : len) * sc), ch = Math.floor((vert ? len : wid) * sc);
  L.stage.style.width = cw + 'px'; L.stage.style.height = ch + 'px';
  L.dpr = Math.min(2, window.devicePixelRatio || 1);
  L.cv.width = cw * L.dpr; L.cv.height = ch * L.dpr;
  Object.assign(L, { sc, vert, cw, ch });
  draw();
}
function tick(ts) {
  const L = live;
  if (!L) return;
  const dt = L.last ? Math.min(0.1, (ts - L.last) / 1000) : 0;
  L.last = ts;
  const M = L.M;
  if (!L.paused && M.phase !== 'ht' && M.phase !== 'ft') {
    L.acc += dt * SPEEDS[L.speed];
    while (L.acc >= DT) {
      L.acc -= DT;
      step(M);
      if (M.phase === 'ht' || M.phase === 'ft') { L.acc = 0; break; }
    }
  }
  if (M.phase === 'ht' && !L.htShown) { cpuChanges(M); showBreak(false); }
  if (M.phase === 'ft' && !L.done) showBreak(true);
  syncFeed(false);
  syncScore();
  document.getElementById('flash').classList.toggle('on', performance.now() < L.flashUntil);
  draw();
  L.raf = requestAnimationFrame(tick);
}
function syncScore() {
  const M = live.M;
  const s = M.score[0] + '–' + M.score[1];
  const c = M.phase === 'ht' ? 'Half-time' : M.phase === 'ft' ? 'Full-time' : minuteOf(M) + "'";
  const se = document.getElementById('score'), ce = document.getElementById('clock');
  if (se.textContent !== s) se.textContent = s;
  if (ce.textContent !== c) ce.textContent = c;
}
function syncFeed(quiet) {
  const L = live, M = L.M, feed = document.getElementById('feed');
  while (L.evN < M.ev.length) {
    const e = M.ev[L.evN++];
    const li = document.createElement('li');
    li.className = e.kind;
    const mm = document.createElement('span'); mm.className = 'm'; mm.textContent = e.min + "'";
    const tx = document.createElement('span');
    if (e.ti >= 0) { const d = document.createElement('span'); d.className = 'dot'; d.style.background = M.teams[e.ti].color; tx.appendChild(d); }
    tx.appendChild(document.createTextNode(e.text));
    li.append(mm, tx);
    feed.prepend(li);
    if (!quiet) { soundFor(e); if (e.kind === 'goal') flashGoal(e); }
  }
  while (feed.children.length > 60) feed.lastChild.remove();
}
function flashGoal(e) {
  const M = live.M, T = M.teams[e.ti], g = M.goals[M.goals.length - 1];
  const el = document.getElementById('flash');
  el.innerHTML = '';
  const d = document.createElement('div');
  d.style.background = T.color; d.style.color = T.ink;
  const b = document.createElement('b'); b.textContent = 'GOAL!';
  const s = document.createElement('span'); s.style.fontWeight = '700'; s.style.fontSize = '20px';
  s.textContent = M.P[g.pid].pl.name + (g.pen ? ' (pen)' : '');
  d.append(b, s); el.append(d);
  live.flashUntil = performance.now() + 2300;
}
function statsHtml(st, M) {
  return `<div class="stats">${st.map(([l, a, b, x, y]) => {
    const t = x + y || 1;
    return `<div class="st"><span>${a}</span><div>${l}<div class="sp"><i style="width:${(100 * x) / t}%;background:${M.teams[0].color}"></i><i style="width:${(100 * y) / t}%;background:${M.teams[1].color}"></i></div></div><span>${b}</span></div>`;
  }).join('')}</div>`;
}
function changesPanel(M, ti) {
  const T = M.teams[ti];
  const on = T.idx.map(i => M.P[i]).sort((a, b) => a.si - b.si);
  const staCol = s => (s > 0.75 ? '#3ddc84' : s > 0.55 ? '#ffc62b' : '#e5484d');
  const sel = live.sel;
  const selP = sel >= 0 ? M.P[sel] : null;
  const bench = T.bench.map(playerById);
  return `<div class="chg"><h3 style="font-size:24px">${esc(T.name)}: changes</h3>
<p class="lbl">Mentality</p><div class="row">${chips('htac', MENTALITY, T.tac.m, 'data-k="m"')}</div>
<p class="lbl">Pressing</p><div class="row">${chips('htac', PRESSING, T.tac.press, 'data-k="press"')}</div>
<p class="lbl">Formation</p><div class="row">${Object.keys(FORMATIONS).map(f => `<button class="chip" data-act="hform" data-v="${f}" aria-pressed="${T.formation === f}">${f}</button>`).join('')}</div>
<p class="lbl">Substitutions: ${3 - T.subs} left${T.bench.length ? '' : ' (no one on the bench)'}</p>
${T.bench.length && T.subs < 3 ? `<p class="note" style="color:#cfe5d5;margin-top:0">${selP ? 'Now pick who comes on for ' + esc(selP.pl.short) + '.' : 'Tap a tired player to take him off. The bar shows how much energy he has left.'}</p>` : ''}
<div class="sublist">${on.map(p => `<button class="subrow" data-act="hsel" data-p="${p.id}" aria-pressed="${sel === p.id}" ${T.bench.length && T.subs < 3 && p.g !== 'G' ? '' : 'disabled'}><span class="tag" style="background:rgba(255,255,255,.12);color:inherit">${p.slot}</span><span>${esc(p.pl.short)} <span style="opacity:.7">${p.pl.ovr}</span></span><span class="stb" title="Energy"><i style="width:${Math.round(p.sta * 100)}%;background:${staCol(p.sta)}"></i></span></button>`).join('')}</div>
${selP ? `<p class="lbl">Bring on</p><div class="row">${bench.map(b => `<button class="chip" data-act="hon" data-b="${b.id}">${esc(b.short)} ${b.ovr}${b.groups.includes(selP.g) ? '' : ' · plays ' + b.role}</button>`).join('')}</div>` : ''}
<div class="acts"><button class="go" data-act="hdone">Done</button></div></div>`;
}
function showBreak(full) {
  const L = live, M = L.M, ov = document.getElementById('ov');
  const T = M.teams;
  const scorers = ti => M.goals.filter(g => g.ti === ti).map(g => esc(M.P[g.pid].pl.short) + ' ' + g.min + "'" + (g.pen ? ' (pen)' : '')).join('<br>');
  let extra = '', btns;
  if (full) {
    L.done = true;
    ambience(false);
    recordResult(L.fi, M);
    const r = S.fixtures[L.fi].res;
    if (r.pens) {
      const dots = ks => ks.map(k => `<span style="background:${k.ok ? '#3ddc84' : '#e5484d'}" title="${esc(k.name)} ${k.ok ? 'scored' : 'missed'}"></span>`).join('');
      const w = r.pens.s[0] > r.pens.s[1] ? 0 : 1;
      extra = `<div class="pens"><p style="margin:0 0 6px">Penalties: ${esc(T[w].name)} wins ${r.pens.s[w]}–${r.pens.s[1 - w]}</p><div>${esc(T[0].name)} ${dots(r.pens.kicks[0])}</div><div style="margin-top:4px">${esc(T[1].name)} ${dots(r.pens.kicks[1])}</div></div>`;
    }
    extra += `<p class="motm">Player of the match: <b>${esc(r.motm.n)}</b> (${r.motm.r})</p>`;
    if (r.fam && r.fam.length) extra += `<div class="famxp">${r.fam.map(x => `<p>${esc(x)}</p>`).join('')}</div>`;
    btns = `<div class="acts" style="max-width:520px;margin:16px auto 0"><button class="go big" data-act="back">Back to ${{ final: 'match day', league: 'the league', double: 'the league', cup: 'the cup' }[mode()]}</button></div>`;
  } else {
    L.htShown = true;
    ambience(false);
    if (L.chg >= 0) {
      ov.innerHTML = changesPanel(M, L.chg);
      ov.classList.add('on');
      return;
    }
    const humans = T.map((t, ti) => (t.cpu ? '' : `<button data-act="chg" data-i="${ti}">Changes for ${esc(t.name)}</button>`)).join('');
    btns = `<div class="acts" style="max-width:520px;margin:16px auto 0">${humans}</div><div class="acts" style="max-width:420px;margin:10px auto 0"><button class="go big" data-act="h2">Start the second half</button></div>`;
  }
  ov.innerHTML = `<h2>${full ? 'Full-time' : 'Half-time'}</h2>
<p class="d" style="text-align:center;font-size:clamp(28px,6vw,44px);color:var(--gold);margin:6px 0 0">${esc(T[0].name)} ${M.score[0]}–${M.score[1]} ${esc(T[1].name)}</p>
<div class="scorers"><div>${scorers(0)}</div><div>${scorers(1)}</div></div>${extra}${statsHtml(liveStats(M), M)}${btns}`;
  ov.classList.add('on');
  ov.scrollTop = 0;
}
function skipMatch() {
  const L = live, M = L.M;
  playOut(M);
  L.flashUntil = 0;
  syncFeed(true);
  document.getElementById('ov').classList.remove('on');
  showBreak(true);
}

// ---------- drawing ----------
function P2S(x, y) {
  const L = live;
  return L.vert ? [(y + 2) * L.sc, (PL + 3 - x) * L.sc] : [(x + 3) * L.sc, (y + 2) * L.sc];
}
function poly(ctx, pts, close) {
  pts.forEach(([x, y], i) => { const [a, b] = P2S(x, y); i ? ctx.lineTo(a, b) : ctx.moveTo(a, b); });
  if (close) ctx.closePath();
}
function rectP(ctx, x0, y0, x1, y1) { poly(ctx, [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], true); }
function pill(ctx, text, x, y, bg) {
  ctx.font = '600 12px Barlow, system-ui, sans-serif';
  const w = ctx.measureText(text).width + 12, h = 18;
  const L = live;
  const px = Math.min(Math.max(x - w / 2, 2), L.cw - w - 2), py = Math.max(2, y - h);
  ctx.fillStyle = bg;
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(px, py, w, h, 6); else ctx.rect(px, py, w, h);
  ctx.fill();
  ctx.fillStyle = '#fff'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText(text, px + 6, py + h / 2 + 0.5);
}
function draw() {
  const L = live;
  if (!L || !L.ctx) return;
  const ctx = L.ctx, M = L.M, sc = L.sc;
  ctx.setTransform(L.dpr, 0, 0, L.dpr, 0, 0);
  ctx.fillStyle = '#1b6e38';
  ctx.fillRect(0, 0, L.cw, L.ch);
  for (let i = 0; i < 12; i++) {
    ctx.fillStyle = i % 2 ? '#1f7a3e' : '#22864a';
    ctx.beginPath(); rectP(ctx, (i * PL) / 12, 0, ((i + 1) * PL) / 12, PW); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(255,255,255,.85)';
  ctx.lineWidth = Math.max(1.5, 0.13 * sc);
  ctx.beginPath();
  rectP(ctx, 0, 0, PL, PW);
  poly(ctx, [[52.5, 0], [52.5, PW]]);
  rectP(ctx, 0, 13.84, 16.5, 54.16); rectP(ctx, PL - 16.5, 13.84, PL, 54.16);
  rectP(ctx, 0, 24.84, 5.5, 43.16); rectP(ctx, PL - 5.5, 24.84, PL, 43.16);
  ctx.stroke();
  const [cx, cy] = P2S(52.5, 34);
  ctx.beginPath(); ctx.arc(cx, cy, 9.15 * sc, 0, Math.PI * 2); ctx.stroke();
  const th = Math.acos(5.5 / 9.15);
  for (const [sx, dir] of [[11, 1], [94, -1]]) {
    ctx.beginPath();
    const pts = [];
    for (let k = 0; k <= 16; k++) { const a = -th + (2 * th * k) / 16; pts.push([sx + dir * 9.15 * Math.cos(a), 34 + 9.15 * Math.sin(a)]); }
    poly(ctx, pts); ctx.stroke();
    const [px, py] = P2S(sx, 34);
    ctx.fillStyle = 'rgba(255,255,255,.85)';
    ctx.beginPath(); ctx.arc(px, py, Math.max(1.5, 0.25 * sc), 0, 7); ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,255,255,.9)';
  ctx.beginPath(); ctx.arc(cx, cy, Math.max(1.5, 0.25 * sc), 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.28)';
  ctx.beginPath(); rectP(ctx, -2, 34 - HG, 0, 34 + HG); rectP(ctx, PL, 34 - HG, PL + 2, 34 + HG); ctx.fill();
  ctx.lineWidth = Math.max(2, 0.2 * sc); ctx.strokeStyle = '#fff';
  ctx.beginPath(); rectP(ctx, -2, 34 - HG, 0, 34 + HG); rectP(ctx, PL, 34 - HG, PL + 2, 34 + HG); ctx.stroke();

  const b = M.ball;
  if (b.fl) {
    const [x0, y0] = P2S(b.fl.x0, b.fl.y0), [x1, y1] = P2S(b.x, b.y);
    ctx.strokeStyle = 'rgba(255,255,255,.4)'; ctx.lineWidth = 2; ctx.setLineDash([5, 5]);
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); ctx.setLineDash([]);
  }
  const r = Math.max(6.5, 1.25 * sc);
  const owner = b.owner >= 0 ? M.P[b.owner] : null;
  for (const p of M.P) {
    const [x, y] = P2S(p.x, p.y);
    const T = M.teams[p.ti];
    ctx.fillStyle = 'rgba(0,0,0,.28)';
    ctx.beginPath(); ctx.arc(x + 1.2, y + 1.8, r, 0, 7); ctx.fill();
    ctx.fillStyle = p.g === 'G' ? T.gkc : T.color;
    ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
    ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(0,0,0,.5)'; ctx.stroke();
    if (p.pl.family) { ctx.lineWidth = 2; ctx.strokeStyle = '#fff'; ctx.beginPath(); ctx.arc(x, y, r + 1.5, 0, 7); ctx.stroke(); }
    if (owner === p) { ctx.lineWidth = 2.5; ctx.strokeStyle = '#ffc62b'; ctx.beginPath(); ctx.arc(x, y, r + 3.5, 0, 7); ctx.stroke(); }
    ctx.fillStyle = p.g === 'G' ? T.gki : T.ink;
    ctx.font = `800 ${Math.round(r * 1.15)}px "Barlow Condensed", system-ui, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(p.num, x, y + 1);
  }
  const [bx, by] = P2S(b.x, b.y);
  const br = Math.max(3.5, 0.55 * sc);
  ctx.fillStyle = 'rgba(0,0,0,.35)';
  ctx.beginPath(); ctx.arc(bx + 1, by + 1.5, br, 0, 7); ctx.fill();
  const lift = b.z * sc * 0.55;
  ctx.fillStyle = '#fff'; ctx.strokeStyle = '#111'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.arc(bx, by - lift, br * (1 + b.z * 0.06), 0, 7); ctx.fill(); ctx.stroke();
  if (owner && M.phase === 'play') { const [x, y] = P2S(owner.x, owner.y); pill(ctx, owner.pl.short, x, y - r - 4, owner.pl.family ? 'rgba(122,84,0,.92)' : 'rgba(8,28,16,.78)'); }
  if (M.phase === 'goal') { const s = M.P[M.scorer]; const [x, y] = P2S(s.x, s.y); pill(ctx, s.pl.short, x, y - r - 4, 'rgba(8,28,16,.85)'); }
  if (M.phase === 'dead' && M.restart && M.restart.kind === 'pen') { const [x, y] = P2S(M.restart.x, M.restart.y); pill(ctx, 'Penalty', x, y - 14, '#e5484d'); }
}

render();
readTrainingApp().then(d => {
  if (!d) return;
  TA = d; refreshFamily();
  if (['family', 'setup', 'build'].includes(S.screen) && !ui.sheet && ui.picker == null) render();
});
if ('serviceWorker' in navigator && document.querySelector('link[rel=manifest]')) navigator.serviceWorker.register('./sw.js').catch(() => {});
}
