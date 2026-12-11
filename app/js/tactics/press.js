// Footy Tactics, out of possession: their goal kick, your team presses. The computer plays
// their build-up; you choose your run while each of their passes is on its way, and what to
// tell your partner. Distances are metres, times seconds. x runs from your goal (0) to theirs
// (73), so they attack towards x = 0.
import { PITCH, SPEED, DIFFICULTY, markFor, gradeFromMark, geo } from './engine.js';

const { dist, pos, unit, along, lerp, clampPitch, moveToward, angleOf, angleDiff, segDist } = geo;

export const PRESS_RUN = 9; // how far you can run while their pass travels and he controls it
const REACH = 1.0; // a player can stretch this far for the ball
const REACT = 0.25; // reaction time before a player sets off
const MY_REACT = 0.1; // you read the pass as it is played
const BALL = 11; // ball speed
const MAX_PASS = 34;
const TACKLE = 1.3; // this close, behind a player with his back to you, before he releases it: you win it
const HURRIED = 9; // a pass played under pressure is slower...
const PIVOT_FREE = { facing: 3, back: 5 }; // their pivot with this much room in midfield turns and breaks your press
const SWARM = 2.0; // two of you this close: he is crowded out, unless he has a safe pass out
const SWARM_TIGHT = 1.5; // two of you this close as it arrives: no time even for that
const PRESSURE = 2.5; // this close when he passes counts as pressing him
const THROUGH_SPACE = 1.5; // past your midfield, facing your goal, with this much room: through
const TURN_SPACE = 5; // past your midfield with his back to your goal: needs this much room
const BLIND = (110 * Math.PI) / 180;
const MY_GOAL = { x: 0, y: PITCH.W / 2 };
const MID = { x: PITCH.L / 2, y: PITCH.W / 2 };

// How good their build-up is. release: time on the ball before passing. pick: chooses among
// this many of his best passes. minMargin: how safe a pass must look before he plays it.
// trap: how much he avoids passing to a teammate two of your players can close down.
export const PRESS_LEVELS = {
  easy: { release: 0.95, pick: 2, minMargin: 0.0, speed: 4.7, passes: 1, trap: 0 },
  medium: { release: 0.75, pick: 1, minMargin: 0.1, speed: 5.0, passes: 0, trap: 0.8 },
  hard: { release: 0.6, pick: 1, minMargin: 0.15, speed: 5.2, passes: -1, trap: 2 },
};
const lvl = (r) => PRESS_LEVELS[r.difficulty] || PRESS_LEVELS.medium;

export const PRESS_INTENTS = {
  press: { id: 'press', label: 'Press him', sub: 'close down the ball', idea: 'pressing the ball' },
  block: { id: 'block', label: 'Block a pass', sub: 'stand in the passing lane', idea: 'blocking a pass' },
  mark: { id: 'mark', label: 'Mark my man', sub: 'stay goal-side of him', idea: 'marking your man' },
};
export const PRESS_INTENT_ORDER = ['press', 'block', 'mark'];
export const PARTNER_CALLS = {
  cover: { id: 'cover', label: "I'll press, you cover", short: 'You cover!' },
  press: { id: 'press', label: "You press, I'll cover", short: 'You press!' },
  none: { id: 'none', label: 'No call', short: 'No call' },
};
export const PARTNER_CALL_ORDER = ['cover', 'press', 'none'];

const homeList = (r) => Object.values(r.players).filter((p) => p.team === 'home');
const awayList = (r) => Object.values(r.players).filter((p) => p.team === 'away');
function nearestOf(list, point, skip = null) {
  let best = null; let d = Infinity;
  list.forEach((p) => { if (p.id === skip) return; const x = dist(p, point); if (x < d) { d = x; best = p; } });
  return { p: best, d };
}
export const nearestHome = (r, point, skip = null) => nearestOf(homeList(r).filter((p) => p.role !== 'gk'), point, skip);
const rand = (r) => { r.seed = (r.seed * 16807) % 2147483647; return r.seed / 2147483647; };
export const partnerOfPress = (r) => homeList(r).find((p) => p.behave && p.behave.type === 'mark' && p.role === 'pivot') || null;

// ---------- set-up ----------
export function createPressRound(scenario, { myNumber, difficulty = 'medium', seed = null } = {}) {
  const players = {};
  scenario.players.forEach((p) => {
    players[p.id] = { id: p.id, team: p.team, role: p.role, line: p.line || null, label: p.label, behave: p.behave, num: p.num, x: p.start.x, y: p.start.y };
  });
  const mine = Number(myNumber) || null;
  if (mine) {
    const clash = Object.values(players).find((p) => p.team === 'home' && p.id !== scenario.me && p.num === mine);
    if (clash) clash.num = players[scenario.me].num;
    players[scenario.me].num = mine;
  }
  const d = PRESS_LEVELS[difficulty] ? difficulty : 'medium';
  return {
    mode: 'press', scenarioId: scenario.id, me: scenario.me, myMan: scenario.myMan, difficulty: d,
    passLimit: scenario.passLimit + PRESS_LEVELS[d].passes, players, carrier: scenario.leadIn.from, flight: null,
    ball: pos(players[scenario.leadIn.from]), passes: 0, status: 'playing', outcome: null, facing: 0, looks: 0,
    lastSeen: {}, stats: { moveChances: 0, moveScans: 0 }, history: [], info: null,
    seed: mixSeed(seed || 1 + Math.floor(Math.random() * 2147483646)),
  };
}
// Spreads out small seeds so that the first random numbers differ from round to round.
function mixSeed(n) {
  let h = (Math.imul(n ^ 0x9e3779b9, 0x85ebca6b) ^ (n >>> 13)) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0xc2b2ae35) >>> 0;
  return (h % 2147483646) + 1;
}
export const clonePress = (r) => JSON.parse(JSON.stringify(Object.assign({}, r, { history: [] })));

export function pressSnapshot(r) {
  const positions = {};
  Object.values(r.players).forEach((p) => { positions[p.id] = pos(p); });
  return { positions, ball: pos(r.ball), carrier: r.carrier, facing: r.facing, flight: r.flight ? JSON.parse(JSON.stringify(r.flight)) : null };
}
function frame(r, dur, extra = {}) {
  const s = pressSnapshot(r);
  return Object.assign({ dur, positions: s.positions, ball: s.ball, carrier: s.carrier }, extra);
}

function makeFlight(r, fromId, toId) {
  const A = r.players[fromId]; const B = r.players[toId];
  const D = dist(A, B);
  const rec = clampPitch(along(B, unit(B, A), Math.min(1.5, D * 0.08)), 1);
  return { from: fromId, to: toId, start: pos(A), rec, travel: dist(A, rec) / BALL };
}

// Their keeper has it; your team pushes up to press; he plays it short (to a different player
// from round to round).
export function runPressLeadIn(r, scenario) {
  scenario.players.filter((p) => p.press).forEach((p) => { Object.assign(r.players[p.id], p.press); });
  const frames = [frame(r, 1.3)];
  const opts = scenario.leadIn.options;
  let x = rand(r); let to = opts[opts.length - 1].to;
  for (const o of opts) { if (x < o.weight) { to = o.to; break; } x -= o.weight; }
  r.flight = Object.assign(makeFlight(r, scenario.leadIn.from, to), { lead: true });
  r.carrier = scenario.leadIn.from;
  r.ball = pos(r.players[scenario.leadIn.from]);
  newDecision(r);
  return frames;
}

// ---------- seeing ----------
export function pressFogActive(r) {
  return r.status === 'playing' && !!r.flight && !!(DIFFICULTY[r.difficulty] || {}).scanAll;
}
export function pressHidden(r, id) {
  const p = r.players[id];
  if (!pressFogActive(r) || r.looks > 0 || id === r.me || p.team !== 'away' || id === r.flight.from || id === r.flight.to) return false;
  const me = r.players[r.me];
  return dist(me, p) > 0.5 && angleDiff(angleOf(me, p), r.facing) > BLIND;
}
function updateSeen(r) {
  Object.values(r.players).forEach((p) => { if (!pressHidden(r, p.id)) r.lastSeen[p.id] = pos(p); });
}
export function pressLook(r) {
  if (!pressFogActive(r) || r.looks > 0) return false;
  r.looks = 1;
  updateSeen(r);
  return true;
}
function newDecision(r) {
  r.looks = 0;
  if (r.flight) r.facing = angleOf(r.players[r.me], r.flight.rec);
  updateSeen(r);
}

// ---------- who reaches the ball first (your team are the defenders) ----------
function resolveAway(r, start, toId, ballSpeed = BALL) {
  const B = r.players[toId];
  const D = Math.max(0.5, dist(start, B));
  const u = unit(start, B);
  const at = (s) => along(start, u, s);
  const tBall = (s) => s / ballSpeed;
  const vR = lvl(r).speed;
  const samples = [];
  for (let s = 0.5; s < D; s += 0.4) samples.push(s);
  samples.push(D);
  let sRec = D;
  for (const s of samples) {
    if (Math.max(0, dist(at(s), B) - REACH) / vR + 0.1 <= tBall(s)) { sRec = s; break; }
  }
  let margin = Infinity; let tight = null;
  for (const s of samples) {
    if (s > sRec + 1e-9) break;
    const p = at(s); const tb = tBall(s);
    for (const h of homeList(r)) {
      const v = h.id === r.me ? SPEED.me : SPEED.mate;
      const dd = dist(h, p);
      const td = dd <= REACH ? 0 : REACT + (dd - REACH) / v;
      const m = td - tb;
      if (m < 0) return { ok: false, margin: m, by: h.id, at: p, rec: at(sRec), travel: tBall(sRec) };
      if (m < margin) { margin = m; tight = h.id; }
    }
  }
  return { ok: true, margin, by: tight, at: null, rec: at(sRec), travel: tBall(sRec) };
}

export function homeMidLine(r) {
  const mids = homeList(r).filter((p) => p.line === 'mid');
  return mids.length ? Math.min(...mids.map((p) => p.x)) : MID.x;
}

// ---------- how players move ----------
function homeTarget(r, p, ctx) {
  const P = r.players;
  const b = p.behave;
  const ball = ctx.ball;
  const partner = partnerOfPress(r);
  if (b.type === 'keeper') return { x: 3, y: MID.y + (ball.y - MID.y) * 0.3 };
  if (partner && p.id === partner.id && ctx.call === 'press') return along(ball, unit(ball, MY_GOAL), 1.4);
  if (partner && p.id === partner.id && ctx.call === 'cover') {
    // Cover: drop into the lane between the ball and your man, goal-side.
    const man = P[r.myMan];
    const c = lerp(ball, man, 0.6);
    return clampPitch({ x: c.x - 1.5, y: c.y });
  }
  let t;
  if (b.type === 'lead') {
    const piv = nearestOf(b.shadow.map((id) => P[id]), ball).p;
    const back = ['gk', 'cb', 'wcb'].includes(P[ctx.receiver].role);
    if (back && dist(p, ball) < 24) t = along(ball, unit(ball, piv), 1.6);
    else {
      const c = lerp(P[b.shadow[0]], P[b.shadow[1]], 0.5);
      t = lerp(ball, c, 0.5);
    }
  } else if (b.type === 'jump') {
    const watch = P[b.watch]; const wide = P[b.wide];
    if (ctx.receiver === b.watch) {
      const inside = nearestOf(awayList(r).filter((a) => a.role === 'pivot'), ball).p;
      t = along(ball, unit(ball, inside), 1.4);
    } else if (ctx.receiver === b.wide) t = along(ball, unit(ball, MY_GOAL), 1.6);
    else {
      const m = lerp(watch, wide, b.hold);
      t = { x: m.x - 2.5, y: m.y };
    }
  } else if (b.type === 'mark') {
    const man = P[b.mark];
    if (ctx.receiver === b.mark) t = along(man, unit(man, MY_GOAL), 1.8);
    else {
      const g = unit(man, MY_GOAL); const bl = unit(man, ball);
      const dir = unit({ x: 0, y: 0 }, { x: 0.75 * g.x + 0.25 * bl.x, y: 0.75 * g.y + 0.25 * bl.y });
      t = along(man, dir, b.tight);
      if (b.maxX != null && t.x > b.maxX) t = { x: b.maxX, y: t.y };
    }
  } else t = pos(p);
  return clampPitch(t);
}

function laneOpen(r, from, to) {
  const d = dist(from, to);
  return homeList(r).every((h) => {
    const s = segDist(h, from, to);
    if (s.t <= 0.02) return true;
    return s.d > 1.6 + s.t * d * 0.12;
  });
}
function getOpen(r, p, t, ballPos) {
  let best = t; let bestScore = -Infinity;
  [-2, 0, 2].forEach((dx) => [-3, -1.5, 0, 1.5, 3].forEach((dy) => {
    const c = clampPitch({ x: t.x + dx, y: t.y + dy }, 1.5);
    let score = laneOpen(r, ballPos, c) ? 2 : 0;
    score += Math.min(nearestHome(r, c).d, 6) / 6;
    score -= dist(c, t) * 0.08;
    awayList(r).forEach((q) => { if (q.id !== p.id && dist(q, c) < 5) score -= 0.5; });
    if (score > bestScore) { bestScore = score; best = c; }
  }));
  return best;
}
function awayTarget(r, p, ctx) {
  const b = p.behave;
  const ball = ctx.ball;
  if (b.type === 'keeper') return { x: PITCH.L - 2.5, y: MID.y + (ball.y - MID.y) * 0.3 };
  let base = b.base;
  if (b.short && ball.x > 51) base = b.short;
  const t = clampPitch({
    x: base.x - Math.max(0, 63 - ball.x) * (b.push || 0.4),
    y: base.y + (ball.y - MID.y) * (b.slide || 0.2),
  }, 1.5);
  return getOpen(r, p, t, ball);
}

// Everyone moves for T seconds. You run to your spot; the player on the ball stays put.
function moveAll(r, ctx, T, meWait) {
  const P = r.players;
  const targets = {};
  Object.values(P).forEach((p) => {
    if (p.id === r.me || p.id === ctx.holder) return;
    targets[p.id] = p.team === 'home' ? homeTarget(r, p, ctx) : awayTarget(r, p, ctx);
  });
  // Someone always goes to the ball (except you: that is your choice).
  const pressing = homeList(r).some((h) => h.id !== r.me && targets[h.id] && dist(targets[h.id], ctx.ball) < 2.2);
  if (!pressing) {
    const near = nearestOf(homeList(r).filter((h) => h.id !== r.me && h.role !== 'gk'), ctx.ball);
    if (near.p && near.d < 8) targets[near.p.id] = along(ctx.ball, unit(ctx.ball, MY_GOAL), 1.6);
  }
  Object.entries(targets).forEach(([id, t]) => {
    const p = P[id];
    const v = p.team === 'away' ? lvl(r).speed : SPEED.mate;
    const n = moveToward(p, clampPitch(t), Math.max(0, T - REACT) * v);
    p.x = n.x; p.y = n.y;
  });
  const me = P[r.me];
  const n = moveToward(me, ctx.target, Math.max(0, T - meWait) * SPEED.me);
  me.x = n.x; me.y = n.y;
  separate(r);
}
function separate(r) {
  const list = Object.values(r.players);
  for (let i = 0; i < list.length; i += 1) {
    for (let j = i + 1; j < list.length; j += 1) {
      const a = list[i]; const b = list[j];
      const d = dist(a, b);
      if (d < 0.9) {
        const mover = (b.id === r.me || b.id === r.carrier) ? a : b;
        const other = mover === a ? b : a;
        const u = d > 0.01 ? unit(other, mover) : { x: 0, y: 1 };
        const n = clampPitch(along(other, u, 0.95));
        mover.x = n.x; mover.y = n.y;
      }
    }
  }
}

export function clampPressRun(r, target) {
  const me = r.players[r.me];
  let to = clampPitch(target, 1);
  if (dist(me, to) > PRESS_RUN) to = along(me, unit(me, to), PRESS_RUN);
  return to;
}

// ---------- their passes ----------
function aiOptions(r, cid, { pressured = false } = {}) {
  const C = r.players[cid];
  const line = homeMidLine(r);
  return awayList(r).filter((q) => q.id !== cid).map((q) => {
    if (dist(C, q) > MAX_PASS) return null;
    const res = resolveAway(r, pos(C), q.id, pressured ? HURRIED : BALL);
    const rec = res.rec;
    // How much room he will have when it arrives: your nearest player, closing in while it travels.
    const near = Math.max(0, nearestHome(r, rec).d - Math.max(0, res.travel - REACT) * SPEED.mate * 0.8);
    const free = Math.min(near, 8) / 8;
    const prog = (C.x - rec.x) / 10;
    const bypass = homeList(r).filter((h) => h.role !== 'gk' && h.x < C.x - 0.5 && h.x > rec.x + 0.5).length;
    let value = 1 + 0.6 * prog + 0.25 * bypass * (0.4 + 0.6 * free) + 1.2 * free;
    if (res.margin < 0.25) value -= (0.25 - Math.max(0, res.margin)) * 5;
    const ff = C.x - rec.x <= 3;
    const through = rec.x < line - 0.5 && near >= (ff ? THROUGH_SPACE : TURN_SPACE);
    if (through) value += 3;
    if (q.role === 'gk') value -= pressured ? 0 : 0.4; // under pressure, back to the keeper is fine
    // A good team sees a trap: two of your players who can close the receiver down in time.
    const L = lvl(r);
    if (L.trap) {
      const T = res.travel + L.release;
      const closers = homeList(r).filter((h) => h.role !== 'gk' && dist(h, rec) - Math.max(0, T - (h.id === r.me ? MY_REACT : REACT)) * (h.id === r.me ? SPEED.me : SPEED.mate) <= SWARM).length;
      if (closers >= 2) value -= L.trap;
    }
    return { to: q.id, ok: res.ok, margin: res.margin, by: res.by, at: res.at, value, through };
  }).filter(Boolean);
}
function aiPick(r, options, { pressured = false } = {}) {
  const L = lvl(r);
  const playable = options.filter((o) => o.margin >= L.minMargin).sort((a, b) => b.value - a.value);
  if (playable.length) {
    const n = Math.min(L.pick, playable.length);
    return playable[n > 1 ? Math.floor(rand(r) * n) : 0];
  }
  // Nothing safe: under pressure he tries the least risky pass if there is half a chance,
  // otherwise he kicks it long.
  if (!pressured) return null;
  const hope = options.filter((o) => o.margin >= -0.08).sort((a, b) => b.margin - a.margin)[0];
  return hope || null;
}

function finish(r, won, reason, extra = {}) {
  r.status = won ? 'won' : 'lost';
  r.outcome = Object.assign({ won, reason }, extra);
  r.flight = null;
}

// The rest of the turn after you pick your spot: the ball arrives, he gets ready, he passes.
export function playOn(r, spot, { call = 'none' } = {}) {
  if (r.status !== 'playing' || !r.flight) return null;
  const f = r.flight;
  const target = clampPressRun(r, spot);
  const R = r.players[f.to];
  const frames = [];
  const info = { receiver: f.to, call, spot: target };
  r.info = info;
  // 1. The ball travels.
  moveAll(r, { ball: f.rec, receiver: f.to, holder: null, target, call }, f.travel, MY_REACT);
  R.x = f.rec.x; R.y = f.rec.y;
  r.ball = pos(f.rec); r.carrier = f.to;
  if (!f.lead) r.passes += 1;
  frames.push(frame(r, f.travel));
  const crowd = homeList(r).filter((h) => dist(h, R) < SWARM_TIGHT);
  if (crowd.length >= 2) { finish(r, true, 'swarmed', { who: f.to, by: crowd[0].id }); return { frames }; }
  const ff = f.start.x - f.rec.x <= 3;
  const near = nearestHome(r, R).d;
  if (R.x < homeMidLine(r) - 0.5 && near >= (ff ? THROUGH_SPACE : TURN_SPACE)) {
    finish(r, false, 'through', { who: f.to });
    return { frames };
  }
  if (r.passes >= r.passLimit) { finish(r, false, 'kept'); return { frames }; }
  // 2. He controls it and gets his head up (longer with his back to where he is going).
  const T2 = lvl(r).release + (ff ? 0 : 0.3) + (R.role === 'gk' ? 0.2 : 0);
  moveAll(r, { ball: pos(R), receiver: f.to, holder: f.to, target, call }, T2, 0);
  frames.push(frame(r, T2));
  const meNow = r.players[r.me];
  info.meDist = dist(meNow, R);
  info.meAt = pos(meNow);
  const crowd2 = homeList(r).filter((h) => h.role !== 'gk' && dist(h, R) < SWARM).sort((a, b) => dist(a, R) - dist(b, R));
  const close = nearestHome(r, R);
  // With his back to you, he can't see you coming.
  if (close.d <= TACKLE && !ff) { finish(r, true, 'tackled', { who: f.to, by: close.p.id }); return { frames }; }
  // Their pivot, unpressed in midfield, turns and plays through you.
  if (R.role === 'pivot' && close.d >= (ff ? PIVOT_FREE.facing : PIVOT_FREE.back)) { finish(r, false, 'free', { who: f.to }); return { frames }; }
  const pressured = close.d <= PRESSURE;
  info.pressured = pressured;
  // 3. His pass.
  const options = aiOptions(r, f.to, { pressured });
  info.margins = {};
  options.forEach((o) => { info.margins[o.to] = o.margin; });
  // Two of you on him: he only escapes if there is a safe pass out.
  if (crowd2.length >= 2) {
    const out = options.filter((o) => o.ok && o.margin >= 0.1).sort((a, b) => b.value - a.value)[0];
    if (!out) { finish(r, true, 'swarmed', { who: f.to, by: crowd2[0].id }); return { frames }; }
    info.escaped = true;
  }
  const pick = crowd2.length >= 2
    ? options.filter((o) => o.ok && o.margin >= 0.1).sort((a, b) => b.value - a.value)[0]
    : aiPick(r, options, { pressured });
  info.pick = pick ? { to: pick.to, value: pick.value, margin: pick.margin, through: pick.through } : null;
  if (!pick) { finish(r, true, 'long', { who: f.to }); return { frames }; }
  if (!pick.ok) {
    const by = r.players[pick.by];
    by.x = pick.at.x; by.y = pick.at.y;
    r.ball = pos(pick.at); r.carrier = pick.by;
    finish(r, true, 'intercepted', { by: pick.by, from: f.to, to: pick.to });
    frames.push(frame(r, 0.6));
    return { frames };
  }
  r.flight = makeFlight(r, f.to, pick.to);
  r.carrier = f.to;
  r.ball = pos(R);
  newDecision(r);
  frames[frames.length - 1].pause = 'press';
  return { frames };
}

// Where everyone will be when the receiver is ready to pass, if you run to spot (a copy;
// players you can't see are placed where you last saw them).
export function previewPress(r, spot, { call = 'none', believe = null } = {}) {
  if (r.status !== 'playing' || !r.flight) return null;
  const s = clonePress(r);
  Object.entries(believe || {}).forEach(([id, at]) => { if (s.players[id] && at) Object.assign(s.players[id], { x: at.x, y: at.y }); });
  const out = playOn(s, spot, { call });
  if (!out || !out.frames.length) return null;
  const f = out.frames[Math.min(1, out.frames.length - 1)];
  return { positions: f.positions };
}

// ---------- judging your run ----------
function outcomeValue(s) {
  if (s.status === 'won') return s.outcome.reason === 'long' ? 2 : 3;
  if (s.status === 'lost') return s.outcome.reason === 'kept' ? -1 : -3;
  const pick = s.info && s.info.pick;
  const pressure = s.info && s.info.meDist != null ? Math.max(0, 4 - s.info.meDist) / 4 : 0;
  return -(pick ? pick.value : 0) * 0.6 + 0.3 * pressure;
}

export function pressSpotEval(r, spot, { call = 'none' } = {}) {
  const s = clonePress(r);
  playOn(s, spot, { call });
  const info = s.info || {};
  const man = r.myMan;
  const meAt = info.meAt || pos(s.players[s.me]);
  const manAt = pos(s.players[man]);
  return {
    value: outcomeValue(s), status: s.status, reason: s.outcome ? s.outcome.reason : null, by: s.outcome ? s.outcome.by : null,
    meDist: info.meDist, meAt, pick: info.pick || null, margins: info.margins || {},
    manMargin: info.margins && info.margins[man] != null ? info.margins[man] : null,
    goalSide: meAt.x <= manAt.x + 0.5 && dist(meAt, manAt) <= 5,
  };
}

export function pressCandidates(r) {
  const me = r.players[r.me];
  const spots = [pos(me)];
  for (let dx = -PRESS_RUN; dx <= PRESS_RUN; dx += 2) {
    for (let dy = -PRESS_RUN; dy <= PRESS_RUN; dy += 2) {
      if (dx * dx + dy * dy > PRESS_RUN * PRESS_RUN || (!dx && !dy)) continue;
      const p = clampPitch({ x: me.x + dx, y: me.y + dy }, 1);
      if (Object.values(r.players).some((q) => q.id !== r.me && dist(q, p) < 1.2)) continue;
      spots.push(p);
    }
  }
  // Right onto the receiver's path, too.
  if (r.flight) spots.push(clampPressRun(r, along(r.flight.rec, unit(r.flight.rec, MY_GOAL), 1.2)));
  return spots;
}

function pressIntentResult(r, intent, e, stay) {
  const won = e.status === 'won';
  if (intent === 'press') return { ok: (e.meDist != null && e.meDist <= PRESSURE) || (won && e.by === r.me), dist: e.meDist };
  if (intent === 'block') {
    const target = stay.pick ? stay.pick.to : null;
    if (!target) return { ok: false };
    const m = e.margins[target];
    return { ok: (m != null && m < 0.2) || (won && e.reason === 'intercepted'), target };
  }
  return { ok: e.goalSide && (e.manMargin == null || e.manMargin < 0.2), man: r.myMan };
}

const lbl = (r, id) => (r.players[id] ? r.players[id].label : 'him');
const numOf = (r, id) => (r.players[id] ? r.players[id].num : '');

function pressTip(r, intent, res, ideaBetter, betterSpot) {
  let a;
  const rec = r.flight ? r.flight.to : null;
  if (intent === 'press') {
    const far = r.flight && dist(r.players[r.me], r.flight.rec) > PRESS_RUN + 2.5;
    if (res.ok) a = `You pressed ${lbl(r, rec)}: he had to pass under pressure.`;
    else if (far) a = `${lbl(r, rec).replace(/^./, (c) => c.toUpperCase())} was too far away to press. Block a pass or mark your man instead.`;
    else a = `You wanted to press ${lbl(r, rec)}, but you were ${Math.round(res.dist || 0)} metres away when he passed. Go straight away, while the ball is travelling.`;
  } else if (intent === 'block') {
    a = res.ok ? `You blocked the pass to ${lbl(r, res.target)}.` : res.target ? `You wanted to block the pass to ${lbl(r, res.target)}, but it was still on.` : 'You wanted to block a pass, but there was nothing to block.';
  } else {
    a = res.ok ? `You marked ${lbl(r, res.man)}: goal-side, and he couldn't get the ball.` : `You wanted to mark ${lbl(r, res.man)}, but the pass to him was still on. Stay goal-side and close.`;
  }
  let b = '';
  if (ideaBetter) b = ` Here, ${PRESS_INTENTS[ideaBetter].idea} was the better idea.`;
  else if (betterSpot) b = res.ok ? ' The green circle is an even better spot for it.' : ' The green circle shows a better spot for it.';
  return a + b;
}

// Your run, with your idea and your call to your partner.
export function decidePress(r, target, intent = 'press', { call = 'none' } = {}) {
  if (!PRESS_INTENTS[intent]) intent = 'press';
  if (!PARTNER_CALLS[call]) call = 'none';
  const before = clonePress(r);
  const spot = clampPressRun(before, target);
  const scan = pressFogActive(before);
  const hiddenIds = scan ? awayList(before).filter((a) => pressHidden(before, a.id)).map((a) => a.id) : [];
  const looked = scan && before.looks > 0;
  const unseen = scan && !looked ? hiddenIds.map((id) => ({ id, seen: before.lastSeen[id] || null, at: pos(before.players[id]) })) : [];
  const candidates = pressCandidates(before).map((p) => Object.assign({ p }, pressSpotEval(before, p, { call })));
  const stay = candidates[0];
  const mine = Object.assign({ p: spot }, pressSpotEval(before, spot, { call }));
  const all = candidates.concat([mine]);
  const best = all.reduce((a, b) => (b.value > a.value ? b : a));
  const gap = best.value - mine.value;
  const grade = gap <= 0.15 ? 'best' : gap <= 0.6 ? 'good' : 'ok';
  const res = pressIntentResult(before, intent, mine, stay);
  const works = {};
  PRESS_INTENT_ORDER.forEach((k) => {
    const ok = all.filter((c) => pressIntentResult(before, k, c, stay).ok);
    works[k] = ok.length ? ok.reduce((a, b) => (b.value > a.value ? b : a)) : null;
  });
  const bestIdeas = PRESS_INTENT_ORDER.filter((k) => works[k] && works[k].value >= best.value - 0.15);
  const mineWorks = works[intent] ? works[intent].value : -Infinity;
  const ideaBetter = !bestIdeas.includes(intent) && bestIdeas.length && best.value - mineWorks > 0.6 ? bestIdeas[0] : null;
  const bestForIntent = works[intent] || best;
  const betterSpot = !ideaBetter && dist(bestForIntent.p, spot) > 2 && (!res.ok || bestForIntent.value - mine.value > 0.25);
  let mark = markFor(grade, gap);
  if (res.ok) mark += 1; else mark -= 2;
  if (ideaBetter) mark -= 1;
  if (scan && !looked && hiddenIds.length) mark -= 1;
  mark = Math.max(1, Math.min(10, mark));
  if (scan) { r.stats.moveChances += 1; if (looked) r.stats.moveScans += 1; }
  let scanText = '';
  if (scan && looked) scanText = 'Good look. ';
  else if (scan && hiddenIds.length) scanText = 'You didn\'t look before your run. ';
  // Your call to your partner: what would the others have done?
  const callVals = {};
  PARTNER_CALL_ORDER.forEach((c) => { callVals[c] = c === call ? mine.value : pressSpotEval(before, spot, { call: c }).value; });
  const before2 = pressSnapshot(before);
  const out = playOn(r, spot, { call });
  if (!out) return null;
  const entry = {
    kind: 'press', intent, intentOk: res.ok, intentInfo: res, ideaBetter, before: before2,
    chosen: { kind: 'press', p: spot, value: mine.value }, best: { kind: 'press', p: best.p, value: best.value },
    bestIntent: { p: bestForIntent.p }, bestIdea: ideaBetter ? { intent: ideaBetter, p: works[ideaBetter].p } : null,
    next: mine.pick ? mine.pick.to : null,
    mark, grade: gradeFromMark(mark), scan, looked, unseen,
    tip: scanText + pressTip(before, intent, res, ideaBetter, betterSpot && mark < 9),
  };
  r.history.push(entry);
  const callEntry = gradePartnerCall(before, call, callVals, intent);
  r.history.push(callEntry);
  return Object.assign({ entry, callEntry }, out);
}

function gradePartnerCall(r, call, vals, intent) {
  const bestId = ['cover', 'press'].reduce((a, b) => (vals[b] > vals[a] + 1e-9 ? b : a), 'cover');
  const best = vals[bestId];
  const v = vals[call];
  const partner = partnerOfPress(r);
  const pn = partner ? partner.num : '';
  let mark;
  if (call === 'none') mark = v >= best - 0.05 ? 7 : v >= best - 0.6 ? 5 : 4;
  else mark = v >= best - 0.05 ? 10 : v >= best - 0.6 ? 7 : 5;
  const right = call !== 'none' && v >= best - 0.05;
  let tip;
  if (right && call === 'cover') tip = `Right call: you went, and ${pn} covered behind you.`;
  else if (right) tip = `Right call: ${pn} was better placed to press, so you covered.`;
  else if (call === 'none') tip = `Tell ${pn}! Shout "${PARTNER_CALLS[bestId].label}" so you don't both go, or both stay.`;
  else tip = `"${PARTNER_CALLS[bestId].label}" was the better call here.`;
  if (intent === 'press' && call === 'press' && !right) tip += ' If you press, ask him to cover.';
  return { kind: 'pcall', call, bestCall: bestId, right, mark, grade: gradeFromMark(mark), tip, before: null, chosen: { kind: 'pcall', call }, best: { kind: 'pcall', call: bestId } };
}

// ---------- summary ----------
export function pressStars(r) {
  const bad = r.history.some((h) => typeof h.mark === 'number' && h.mark <= 4);
  if (r.status === 'won') return r.outcome.reason === 'long' || bad ? 2 : 3;
  return r.outcome && r.outcome.reason === 'kept' ? 1 : 0;
}
export function pressOutcomeText(r) {
  const o = r.outcome || {};
  const by = o.by && r.players[o.by] ? (o.by === r.me ? 'you' : r.players[o.by].label) : 'your team';
  if (o.reason === 'tackled') return o.by === r.me ? 'You won it back! Tackle.' : `Won it back! ${by.charAt(0).toUpperCase() + by.slice(1)} nicked it.`;
  if (o.reason === 'intercepted') return o.by === r.me ? 'You intercepted it!' : `Intercepted by ${by}!`;
  if (o.reason === 'swarmed') return 'Won it back: you crowded him out.';
  if (o.reason === 'long') return 'Your press worked: they had to kick it long.';
  if (o.reason === 'through') return `They played through your press: ${r.players[o.who] ? r.players[o.who].label : 'their player'} is free.`;
  if (o.reason === 'kept') return 'They kept the ball. Win it back quicker next time.';
  if (o.reason === 'free') return `${r.players[o.who] ? r.players[o.who].label.replace(/^your man \(their 6\)$/, 'Your man').replace(/^./, (c) => c.toUpperCase()) : 'Their pivot'} turned free in midfield and broke your press.`;
  return '';
}
export const pressNumOf = numOf;
