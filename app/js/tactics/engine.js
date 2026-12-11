// Footy Tactics engine: plain game logic, no screen code. It knows where everyone stands,
// who reaches the ball first, how both teams move after each action, and how good each
// decision was compared with the other options. Distances are metres, times seconds.

export const PITCH = { L: 73, W: 46 };
export const SPEED = { ground: 11, loft: 9.5, defender: 5.2, mate: 5.0, me: 5.5, dribble: 4.2 };
export const RUN_RADIUS = 9;
export const CARRY_RADIUS = 6;
export const MAX_GROUND = 38;
export const MAX_LOFT = 25;
export const MIN_LOFT = 12;
export const MAX_BOUNCE = 25;
const REACH = 1.0; // a player can stretch this far for the ball
const REACT = 0.25; // reaction time before a player sets off
const AIR = 2.2; // a defender this close to where a lofted ball lands wins it in the air
const THROUGH_SPACE = 1.5; // space a receiver facing forward needs when the ball arrives to count as through
const TURN_SPACE = 5; // space a receiver with his back to goal needs to turn and count as through
const SETTLE = 0.5; // time to control a pass
// Calls to a teammate receiving with his back to goal, by how close the nearest opponent is
// when the ball arrives: under TURN_TACKLE "Man on!" (shield it), up to TIME_FREE "Turn!",
// beyond that "Time!" (turn and run with it).
const TURN_TACKLE = 2.0; // turning with an opponent this close gets you tackled
const TIME_FREE = 4.0; // this much room after a touch: turn and run with it
const TIME_TACKLE = 1.5; // taking a touch with an opponent this close gets you tackled
const TURN_THROUGH = 3.0; // room a teammate who has turned needs to count as through
const TIME_EXTRA = 0.3; // a touch to control it gives them this long to close in
// Your teammate on the ball always takes a moment to control it and look up before he passes,
// so everyone moves even if you stay put; a longer run than this gives them longer still.
export const TIMING = { onBall: 0.7 };
export const CALLS = {
  man: { id: 'man', label: 'Man on!', sub: 'shield it, play safe' },
  turn: { id: 'turn', label: 'Turn!', sub: 'you have room to turn' },
  time: { id: 'time', label: 'Time!', sub: 'turn and run with it' },
  none: { id: 'none', label: 'Just pass', sub: 'say nothing' },
};
export const CALL_ORDER = ['man', 'turn', 'time', 'none'];
const TOUCH = 0.6; // time for the first touch: turning or shielding
const BLIND = (110 * Math.PI) / 180;
const FRONT = (100 * Math.PI) / 180;
const MID = { x: PITCH.L / 2, y: PITCH.W / 2 };

// Difficulty: how quick and tight their press is, and how many passes you get.
//   defender  their running speed (m/s)      react  their reaction time (s)
//   tight     added to each marker's distance from his man (m): bigger is looser
//   gap       how close the presser gets to the ball (m)
//   passes, turns  added to the scenario's limits
//   scanAll   players behind you are hidden before every move, not only when the ball comes to you
export const DIFFICULTY = {
  easy: { id: 'easy', label: 'Easy', blurb: 'They are slower and give you lots of room, and you get 4 extra passes.', defender: 4.3, react: 0.45, tight: 1.1, gap: 2.7, passes: 4, turns: 5, scanAll: false },
  medium: { id: 'medium', label: 'Medium', blurb: 'They press and mark you closely, and you get 3 extra passes. Players behind you stay hidden until you look.', defender: 4.5, react: 0.42, tight: 0.9, gap: 2.5, passes: 3, turns: 4, scanAll: true },
  hard: { id: 'hard', label: 'Hard', blurb: 'A quicker, tighter press, with 1 extra pass. Players behind you stay hidden until you look.', defender: 4.85, react: 0.33, tight: 0.45, gap: 2.05, passes: 1, turns: 2, scanAll: true },
};
export const DIFFICULTY_ORDER = ['easy', 'medium', 'hard'];
const lv = (r) => DIFFICULTY[r.difficulty] || DIFFICULTY.medium;
const GOAL_AWAY = { x: PITCH.L, y: PITCH.W / 2 };

// ---------- small geometry helpers ----------
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const pos = (p) => ({ x: p.x, y: p.y });
function unit(from, to) {
  const dx = to.x - from.x; const dy = to.y - from.y;
  const l = Math.hypot(dx, dy) || 1;
  return { x: dx / l, y: dy / l };
}
const along = (p, u, k) => ({ x: p.x + u.x * k, y: p.y + u.y * k });
const lerp = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
function clampPitch(p, m = 0.8) {
  return { x: Math.min(PITCH.L - m, Math.max(m, p.x)), y: Math.min(PITCH.W - m, Math.max(m, p.y)) };
}
function moveToward(p, target, maxDist) {
  const d = dist(p, target);
  if (d <= maxDist) return pos(target);
  return along(p, unit(p, target), maxDist);
}
const angleOf = (from, to) => Math.atan2(to.y - from.y, to.x - from.x);
function angleDiff(a, b) {
  let d = Math.abs(a - b) % (2 * Math.PI);
  if (d > Math.PI) d = 2 * Math.PI - d;
  return d;
}
function segDist(p, a, b) {
  const l2 = (b.x - a.x) ** 2 + (b.y - a.y) ** 2;
  if (!l2) return { d: dist(p, a), t: 0 };
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / l2));
  return { d: dist(p, lerp(a, b, t)), t };
}

// Shared with the pressing game (press.js).
export const geo = { dist, pos, unit, along, lerp, clampPitch, moveToward, angleOf, angleDiff, segDist };

const homeList = (r) => Object.values(r.players).filter((p) => p.team === 'home');
const awayList = (r) => Object.values(r.players).filter((p) => p.team === 'away');
export function nearestAway(r, point, { field = false } = {}) {
  let best = null; let d = Infinity;
  awayList(r).forEach((a) => {
    if (field && a.role === 'gk') return;
    const x = dist(a, point);
    if (x < d) { d = x; best = a; }
  });
  return { p: best, d };
}
function nearestOf(r, ids, point) {
  let best = null; let d = Infinity;
  ids.forEach((id) => { const p = r.players[id]; const x = dist(p, point); if (x < d) { d = x; best = p; } });
  return best;
}

// ---------- round set-up ----------
function homeNumbers(scenario, myNumber) {
  const nums = {};
  const mine = Number(myNumber) || null;
  scenario.players.filter((p) => p.team === 'home').forEach((p) => { nums[p.id] = p.num; });
  if (mine) {
    const old = nums[scenario.me];
    const clash = Object.keys(nums).find((id) => id !== scenario.me && nums[id] === mine);
    if (clash) nums[clash] = old;
    nums[scenario.me] = mine;
  }
  return nums;
}

export function createRound(scenario, { myNumber, difficulty = 'medium' } = {}) {
  const d = DIFFICULTY[difficulty] || DIFFICULTY.medium;
  const players = {};
  const nums = homeNumbers(scenario, myNumber);
  scenario.players.forEach((p) => {
    players[p.id] = {
      id: p.id, team: p.team, role: p.role, line: p.line || null, label: p.label, behave: p.behave,
      num: p.team === 'home' ? nums[p.id] : p.num, x: p.start.x, y: p.start.y,
    };
  });
  const first = scenario.leadIn.find((s) => s.type === 'pass');
  const r = {
    scenarioId: scenario.id, me: scenario.me, difficulty: d.id,
    passLimit: scenario.passLimit + d.passes, turnLimit: scenario.turnLimit + d.turns,
    players, carrier: first ? first.from : scenario.me, ball: null,
    passes: 0, turns: 0, status: 'playing', outcome: null,
    facing: 0, closed: false, looks: 0, pending: null, firstLine: false, awaitingMove: false,
    lastSeen: {}, stats: { receptions: 0, looked: 0, looks: 0, moveChances: 0, moveScans: 0 }, history: [],
  };
  r.ball = pos(players[r.carrier]);
  faceBall(r);
  updateSeen(r);
  return r;
}

export function cloneRound(r, { keepHistory = false } = {}) {
  const copy = JSON.parse(JSON.stringify(Object.assign({}, r, { history: [] })));
  if (keepHistory) copy.history = r.history;
  return copy;
}

export function snapshot(r) {
  const positions = {};
  Object.values(r.players).forEach((p) => { positions[p.id] = pos(p); });
  return { positions, ball: pos(r.ball), carrier: r.carrier, facing: r.facing, closed: r.closed };
}

function frame(r, dur, extra = {}) {
  return Object.assign({ dur, positions: snapshot(r).positions, ball: pos(r.ball), carrier: r.carrier }, extra);
}

function faceBall(r) {
  if (r.carrier !== r.me) r.facing = angleOf(r.players[r.me], r.ball);
}

// ---------- the lead-in ----------
export function runLeadIn(r, scenario) {
  const frames = [];
  scenario.leadIn.forEach((s) => {
    if (s.type === 'pressUp') {
      scenario.players.filter((p) => p.press).forEach((p) => { Object.assign(r.players[p.id], p.press); });
      frames.push(frame(r, s.dur));
      updateSeen(r);
    } else if (s.type === 'pass') {
      r.carrier = s.from;
      r.ball = pos(r.players[s.from]);
      frames.push(...doPass(r, s.to, false, { leadIn: true }).frames);
    }
  });
  r.passes = 0;
  r.turns = 0;
  faceBall(r);
  afterAction(r);
  updateSeen(r);
  return frames;
}

// ---------- who reaches the ball first ----------
// The ball travels at a set speed. The receiver comes to meet it; any opponent who can reach
// a point on its path before the ball (and before the receiver) cuts it out.
export function resolvePass(r, start, toId, lofted) {
  const B = r.players[toId];
  const D = Math.max(0.5, dist(start, B));
  const v = lofted ? SPEED.loft : SPEED.ground;
  const hang = lofted ? 0.35 : 0;
  const u = unit(start, B);
  const at = (s) => along(start, u, s);
  const tBall = (s) => s / v + hang * (s / D);
  const samples = [];
  for (let s = 0.5; s < D; s += 0.4) samples.push(s);
  samples.push(D);
  let sRec = D;
  for (const s of samples) {
    const tr = Math.max(0, dist(at(s), B) - REACH) / SPEED.mate + 0.1;
    if (tr <= tBall(s)) { sRec = s; break; }
  }
  if (lofted) sRec = Math.max(sRec, D - 2.5);
  const defenders = awayList(r);
  const { defender: vD, react: rD } = lv(r);
  if (lofted) {
    const land = at(sRec);
    const duel = defenders.filter((a) => dist(a, land) < AIR).sort((a, b) => dist(a, land) - dist(b, land))[0];
    if (duel) return { ok: false, margin: -0.01, by: duel.id, at: land, tAt: tBall(sRec), rec: land, travel: tBall(sRec), D, lofted, air: true };
  }
  let margin = Infinity; let tight = null;
  for (const s of samples) {
    if (s > sRec + 1e-9) break;
    if (lofted && s > 2 && s < D - 2.5) continue;
    const p = at(s);
    const tb = tBall(s);
    for (const a of defenders) {
      const dd = dist(a, p);
      const td = dd <= REACH ? 0 : rD + (dd - REACH) / vD;
      const m = td - tb;
      if (m < 0) {
        return { ok: false, margin: m, by: a.id, at: p, tAt: tb, rec: at(sRec), travel: tBall(sRec), D, lofted };
      }
      if (m < margin) { margin = m; tight = a.id; }
    }
  }
  return { ok: true, margin, by: tight, at: null, tAt: 0, rec: at(sRec), travel: tBall(sRec), D, lofted };
}

// ---------- how players move ----------
function awayTarget(r, p, ctx) {
  const P = r.players;
  const ball = ctx.ball;
  const carrier = ctx.carrierId ? P[ctx.carrierId] : null;
  const homeHasIt = carrier && carrier.team === 'home';
  const b = p.behave;
  const { gap, tight } = lv(r);
  let t;
  if (b.type === 'keeper') {
    t = { x: PITCH.L - 3, y: MID.y + (ball.y - MID.y) * 0.25 };
  } else if (b.type === 'lead') {
    const piv = nearestOf(r, b.shadow, ball);
    const backLine = homeHasIt && ['gk', 'cb', 'wcb'].includes(carrier.role);
    if (backLine && dist(p, ball) < 22) t = along(ball, unit(ball, piv), gap);
    else t = lerp(ball, piv, 0.6);
  } else if (b.type === 'jump') {
    const watch = P[b.watch]; const wide = P[b.wide];
    if (homeHasIt && carrier.id === b.watch) {
      const piv = nearestOf(r, ['h-lcm', 'h-rcm'].filter((id) => P[id]), watch) || { x: watch.x + 5, y: MID.y };
      t = along(ball, unit(ball, piv), gap);
    } else if (homeHasIt && carrier.id === b.wide) {
      t = along(ball, unit(ball, { x: ball.x + 4, y: MID.y }), gap - 0.2);
    } else {
      const m = lerp(watch, wide, b.hold);
      t = { x: m.x + 2.5, y: m.y };
    }
  } else if (b.type === 'mark') {
    const m = P[b.mark];
    if (homeHasIt && carrier.id === b.mark) {
      t = along(m, unit(m, GOAL_AWAY), 1.0);
    } else {
      const g = unit(m, GOAL_AWAY); const bl = unit(m, ball);
      const dir = unit({ x: 0, y: 0 }, { x: 0.75 * g.x + 0.25 * bl.x, y: 0.75 * g.y + 0.25 * bl.y });
      t = along(m, dir, Math.max(1, b.tight + tight));
      if (t.x < b.minX) t = { x: b.minX, y: t.y };
    }
  } else {
    t = pos(p);
  }
  if (ctx.backward && b.type !== 'keeper') t = { x: t.x - 2, y: t.y };
  return clampPitch(t);
}

function laneOpen(r, from, to) {
  const d = dist(from, to);
  return awayList(r).every((a) => {
    const s = segDist(a, from, to);
    if (s.t <= 0.02) return true;
    return s.d > 1.6 + s.t * d * 0.12;
  });
}

function getOpen(r, p, t, ballPos) {
  let best = t; let bestScore = -Infinity;
  [-2, 0, 2].forEach((dx) => [-3, -1.5, 0, 1.5, 3].forEach((dy) => {
    const c = clampPitch({ x: t.x + dx, y: t.y + dy }, 1.5);
    let score = laneOpen(r, ballPos, c) ? 2 : 0;
    score += Math.min(nearestAway(r, c).d, 6) / 6;
    score -= dist(c, t) * 0.08;
    homeList(r).forEach((h) => { if (h.id !== p.id && dist(h, c) < 5) score -= 0.5; });
    if (score > bestScore) { bestScore = score; best = c; }
  }));
  return best;
}

function homeTarget(r, p, ctx) {
  const b = p.behave;
  const ball = ctx.ball;
  if (b.type === 'keeper') return { x: 2.5, y: MID.y + (ball.y - MID.y) * 0.3 };
  let base = { x: b.base.x, y: b.base.y };
  if (b.short && ball.x < 22) base = { x: b.short.x, y: b.short.y };
  if (b.type === 'pivot') {
    const me = r.players[r.me];
    if (me.x < b.base.x - 3) base = { x: b.base.x + 7, y: (b.base.y + MID.y) / 2 };
    else if (me.x > b.base.x + 7) base = { x: b.base.x - 2, y: b.base.y };
  }
  const t = clampPitch({
    x: base.x + Math.max(0, ball.x - 10) * (b.push || 0.4),
    y: base.y + (ball.y - MID.y) * (b.slide || 0.2),
  }, 1.5);
  const carrier = ctx.carrierId ? r.players[ctx.carrierId] : null;
  if (!carrier || carrier.team !== 'home') return t;
  return getOpen(r, p, t, ball);
}

// Moves everyone (except you and the ball carrier) towards where they want to be, for T seconds.
// delay overrides the time before they set off (0 once the ball is already on its way).
function react(r, ctx, T, delay = null) {
  const P = r.players;
  const L = lv(r);
  const targets = {};
  const skip = ctx.skip || [];
  Object.values(P).forEach((p) => {
    if (skip.includes(p.id)) return;
    if (p.team === 'away') targets[p.id] = awayTarget(r, p, ctx);
    else if (p.id !== r.me && p.id !== ctx.carrierId) targets[p.id] = homeTarget(r, p, ctx);
  });
  // Someone always goes to the ball.
  const carrier = ctx.carrierId ? P[ctx.carrierId] : null;
  if (carrier && carrier.team === 'home') {
    const pressing = awayList(r).some((a) => dist(targets[a.id], ctx.ball) < 2.2);
    if (!pressing) {
      const near = nearestAway(r, ctx.ball, { field: true });
      if (near.p && near.d < 9) targets[near.p.id] = along(ctx.ball, unit(ctx.ball, near.p), L.gap - 0.3);
    }
  }
  Object.entries(targets).forEach(([id, t]) => {
    const p = P[id];
    const away = p.team === 'away';
    const speed = away ? L.defender : SPEED.mate;
    let wait = delay != null ? delay : (away ? L.react : REACT);
    if (ctx.hesitate && ctx.hesitate.ids.includes(id)) wait += ctx.hesitate.delay;
    const go = Math.max(0, T - wait) * speed;
    const n = moveToward(p, clampPitch(t), go);
    p.x = n.x; p.y = n.y;
  });
  separate(r);
}

// Keeps players from standing on top of each other.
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

// ---------- seeing: the blind side ----------
export function fogActive(r) {
  return r.status === 'playing' && (!!r.pending || r.carrier === r.me || (r.awaitingMove && !!lv(r).scanAll));
}
// After every action except your own run: if a teammate has the ball, your next decision is a
// move, and you have not looked yet.
function afterAction(r) {
  const waiting = r.status === 'playing' && !r.pending && r.carrier !== r.me;
  if (waiting) r.looks = 0;
  r.awaitingMove = waiting;
}
export function inBlindSide(r, point) {
  const me = r.players[r.me];
  if (dist(me, point) < 0.5) return false;
  return angleDiff(angleOf(me, point), r.facing) > BLIND;
}
export function isHidden(r, id) {
  if (!fogActive(r) || r.looks > 0 || id === r.me) return false;
  if (r.pending && id === r.pending.from) return false;
  return inBlindSide(r, r.players[id]);
}
export function updateSeen(r) {
  Object.values(r.players).forEach((p) => { if (!isHidden(r, p.id)) r.lastSeen[p.id] = pos(p); });
}
export function look(r) {
  if (!fogActive(r) || r.looks >= 2) return false;
  r.looks += 1;
  r.stats.looks += 1;
  updateSeen(r);
  return true;
}

// ---------- end of a round ----------
export function midfieldLine(r) {
  const mids = awayList(r).filter((a) => a.line === 'mid');
  return mids.length ? Math.max(...mids.map((a) => a.x)) : MID.x;
}
function isThrough(r, id) {
  const p = r.players[id];
  if (!p || p.team !== 'home' || p.role === 'gk') return false;
  if (p.x <= midfieldLine(r) + 0.5) return false;
  if (id === r.me) return !r.closed && nearestAway(r, p).d >= 1.6;
  if (r.noTurn) return false;
  const space = r.arrival == null ? nearestAway(r, p).d : r.arrival;
  // A forward pass is received with your back to goal: you need room to turn. A pass from the
  // side or from in front (a lay-off) is received facing forward: the third man. A teammate
  // who turned on your call needs TURN_THROUGH.
  return space >= (r.turnNeed || (r.facingForward ? THROUGH_SPACE : TURN_SPACE));
}
function noteFirstLine(r) {
  const st = awayList(r).find((a) => a.line === 'front');
  const c = r.players[r.carrier];
  if (st && c && c.team === 'home' && c.x > st.x + 0.5) r.firstLine = true;
}
function finish(r, won, reason, extra = {}) {
  r.status = won ? 'won' : 'lost';
  r.outcome = Object.assign({ won, reason }, extra);
}
// After the ball arrives somewhere safe: through, crowded out, or out of passes?
function settle(r, id, opts) {
  noteFirstLine(r);
  const p = r.players[id];
  if (id !== r.me) {
    const close = awayList(r).filter((a) => dist(a, p) < 2.0);
    if (close.length >= 2) {
      const by = close.sort((a, b) => dist(a, p) - dist(b, p))[0];
      r.ball = along(p, unit(p, by), 0.8);
      r.carrier = by.id;
      finish(r, false, 'swarmed', { who: id, by: by.id });
      return;
    }
  }
  if (isThrough(r, id)) { finish(r, true, 'through', { who: id }); return; }
  if (!opts.sim && r.passes >= r.passLimit) finish(r, false, 'passes');
}

// ---------- actions ----------
export function canPass(r, toId, lofted) {
  if (r.status !== 'playing' || r.pending) return false;
  const c = r.players[r.carrier];
  const t = r.players[toId];
  if (!c || !t || c.team !== 'home' || t.team !== 'home' || toId === r.carrier) return false;
  const d = dist(r.ball, t);
  if (lofted ? (d < MIN_LOFT || d > MAX_LOFT) : d > MAX_GROUND) return false;
  if (lofted && nearestAway(r, r.ball).d < 2.5) return false; // no time to lift it under pressure
  if (r.carrier === r.me && r.closed && angleDiff(angleOf(c, t), r.facing) > FRONT) return false;
  return true;
}

function doPass(r, toId, lofted, opts = {}) {
  const fromId = r.carrier;
  const start = pos(r.ball);
  const res = resolvePass(r, start, toId, lofted);
  const before = snapshot(r);
  const backward = res.rec.x < start.x - 3 || r.players[toId].role === 'gk';
  r.noTurn = false; r.turnNeed = 0;
  if (!opts.leadIn) { r.passes += 1; r.turns += 1; }
  if (r.carrier === r.me) { r.looks = 0; r.closed = false; }
  if (!res.ok) {
    react(r, { ball: res.at, carrierId: null, backward }, res.tAt);
    const by = r.players[res.by];
    by.x = res.at.x; by.y = res.at.y;
    r.ball = pos(res.at);
    r.carrier = res.by;
    finish(r, false, 'intercepted', { by: res.by, from: fromId, to: toId });
    return { res, frames: [frame(r, Math.max(0.35, res.tAt))] };
  }
  const recv = r.players[toId];
  recv.x = res.rec.x; recv.y = res.rec.y;
  r.ball = pos(res.rec);
  r.carrier = toId;
  react(r, { ball: res.rec, carrierId: toId, backward }, res.travel);
  r.arrival = nearestAway(r, recv).d;
  r.facingForward = res.rec.x - start.x <= 3;
  if (toId === r.me && !opts.leadIn) {
    // The ball is on its way to you: halfway, you can look, then choose your first touch.
    r.pending = { from: fromId, passer: start };
    r.looks = 0;
    r.facing = angleOf(r.players[r.me], start);
    const after = snapshot(r);
    const half = {};
    Object.keys(after.positions).forEach((id) => { half[id] = lerp(before.positions[id], after.positions[id], 0.5); });
    const frames = [
      { dur: res.travel / 2, positions: half, ball: lerp(start, res.rec, 0.5), carrier: toId, pause: 'incoming' },
      frame(r, res.travel / 2),
    ];
    return { res, frames };
  }
  // A teammate receiving with his back to goal acts on your call.
  if (!r.facingForward && recv.role !== 'gk' && !opts.leadIn) {
    const snap = snapshot(r);
    const calls = opts.evalCalls ? callOutcomes(r, toId, start) : null;
    const call = opts.call === undefined ? null : opts.call;
    const t = mateTouch(r, toId, call, start, opts);
    return { res, calls, callInfo: { call, action: t.action, near: t.near, nearId: t.nearId, snap }, frames: [frame(r, res.travel + t.dur * 0.5)] };
  }
  react(r, { ball: res.rec, carrierId: toId, backward }, SETTLE, 0);
  faceBall(r);
  settle(r, toId, opts);
  return { res, frames: [frame(r, res.travel + SETTLE * 0.5)] };
}

// The first touch of a teammate who receives with his back to goal. call is 'man', 'turn',
// 'time', null (you said nothing) or 'auto' (he does the right thing: used when judging).
// Said nothing? On Easy he works it out; on Medium and Hard he only sees in front of him.
function mateTouch(r, toId, call, start, opts = {}) {
  const p = r.players[toId];
  const near = nearestAway(r, p, { field: true });
  const d = near.d;
  let action;
  if (call === 'man') action = 'shield';
  else if (call === 'turn') action = 'turn';
  else if (call === 'time') action = 'time';
  else if (call === 'auto' || !lv(r).scanAll) action = d < TURN_TACKLE ? 'shield' : 'turn';
  else {
    const face = angleOf(p, start);
    const seen = awayList(r).filter((a) => a.role !== 'gk' && angleDiff(angleOf(p, a), face) <= BLIND);
    const fd = seen.length ? Math.min(...seen.map((a) => dist(a, p))) : Infinity;
    action = fd < 3 ? 'shield' : 'turn';
  }
  const info = { action, near: d, nearId: near.p ? near.p.id : null };
  const lose = (by) => {
    r.ball = along(p, unit(p, by), 0.8);
    r.carrier = by.id;
    finish(r, false, 'tackled', { by: by.id, who: toId });
  };
  const ctx = { ball: pos(p), carrierId: toId, backward: false };
  if (action === 'turn' && d < TURN_TACKLE) {
    react(r, { ball: pos(p), carrierId: null, backward: false }, SETTLE * 0.6, 0);
    lose(near.p);
    return Object.assign(info, { dur: SETTLE });
  }
  if (action === 'shield') {
    react(r, ctx, SETTLE, 0);
    r.noTurn = true; r.facingForward = false;
    faceBall(r);
    settle(r, toId, opts);
    return Object.assign(info, { dur: SETTLE });
  }
  if (action === 'turn') {
    react(r, ctx, SETTLE, 0);
    r.facingForward = true; r.turnNeed = TURN_THROUGH;
    r.arrival = nearestAway(r, p).d;
    faceBall(r);
    settle(r, toId, opts);
    return Object.assign(info, { dur: SETTLE });
  }
  // Time: a touch to control it, then turn and run with it if there is room, or keep it.
  react(r, ctx, SETTLE + TIME_EXTRA, 0);
  const n2 = nearestAway(r, p, { field: true });
  if (n2.d < TIME_TACKLE) { lose(n2.p); return Object.assign(info, { dur: SETTLE + TIME_EXTRA }); }
  if (n2.d >= TIME_FREE) {
    const to = clampPitch(along(p, unit(p, { x: p.x + 10, y: p.y + (MID.y - p.y) * 0.15 }), 4), 1);
    p.x = to.x; p.y = to.y; r.ball = pos(to);
    react(r, { ball: pos(to), carrierId: toId, backward: false }, 4 / SPEED.dribble, 0);
    r.facingForward = true; r.turnNeed = TURN_THROUGH;
    r.arrival = nearestAway(r, p).d;
  } else {
    r.noTurn = true; r.facingForward = false;
  }
  faceBall(r);
  settle(r, toId, opts);
  return Object.assign(info, { dur: SETTLE + TIME_EXTRA + 0.6 });
}

function callValue(s, toId, x0) {
  if (s.status === 'lost') return -2;
  if (s.status === 'won') return 3;
  const p = s.players[toId];
  const d = nearestAway(s, p).d;
  return (s.facingForward && !s.noTurn ? 1.2 : 0.6) + (0.3 * Math.min(d, 6)) / 6 + 0.05 * Math.max(0, p.x - x0);
}
// What each call would lead to, tried on copies of the moment the ball arrives.
function callOutcomes(r, toId, start) {
  const x0 = r.players[toId].x;
  const out = {};
  CALL_ORDER.forEach((c) => {
    const sim = cloneRound(r);
    mateTouch(sim, toId, c === 'none' ? null : c, start, { sim: true });
    out[c] = { value: callValue(sim, toId, x0), status: sim.status, by: sim.outcome && sim.outcome.by };
  });
  return out;
}

export function pass(r, toId, lofted = false, call = null) {
  if (!canPass(r, toId, lofted)) return null;
  const out = doPass(r, toId, lofted, { call: call === 'none' ? null : call, evalCalls: true });
  afterAction(r);
  updateSeen(r);
  return out;
}

export function bounceTargets(r) {
  if (!r.pending) return [];
  const me = r.players[r.me];
  return homeList(r).filter((p) => p.id !== r.me && dist(me, p) <= MAX_BOUNCE
    && angleDiff(angleOf(me, p), r.facing) <= FRONT).map((p) => p.id);
}

export function firstTouch(r, choice, bounceTo) {
  if (!r.pending) return null;
  const me = r.players[r.me];
  const passer = r.pending.passer;
  r.stats.receptions += 1;
  if (r.looks > 0) r.stats.looked += 1;
  r.pending = null;
  if (choice === 'bounce') {
    if (!bounceTo) return null;
    const out = doPass(r, bounceTo, false, { firstTime: true });
    afterAction(r);
    updateSeen(r);
    return out;
  }
  react(r, { ball: pos(me), carrierId: r.me, backward: false }, TOUCH, 0);
  const near = nearestAway(r, me);
  if (choice === 'open') {
    if (near.d < 1.6) {
      r.ball = along(me, unit(me, near.p), 0.8);
      r.carrier = near.p.id;
      finish(r, false, 'tackled', { by: near.p.id });
    } else {
      r.facing = angleOf(me, { x: me.x + 10, y: me.y + (MID.y - me.y) * 0.2 });
      r.closed = false;
      settle(r, r.me, {});
    }
  } else {
    const close = awayList(r).filter((a) => dist(a, me) < 2.2);
    if (close.length >= 2) {
      r.ball = along(me, unit(me, near.p), 0.8);
      r.carrier = near.p.id;
      finish(r, false, 'swarmed', { who: r.me, by: near.p.id });
    } else {
      r.facing = angleOf(me, passer);
      r.closed = true;
      noteFirstLine(r);
      if (r.passes >= r.passLimit) finish(r, false, 'passes');
    }
  }
  afterAction(r);
  updateSeen(r);
  return { frames: [frame(r, TOUCH)] };
}

export function canCarry(r) {
  if (r.status !== 'playing' || r.pending) return false;
  const c = r.players[r.carrier];
  if (!c || c.team !== 'home') return false;
  if (r.carrier === r.me && r.closed && nearestAway(r, c).d < 2.5) return false;
  return true;
}

export function carry(r, target) {
  if (!canCarry(r)) return null;
  const c = r.players[r.carrier];
  const from = pos(c);
  let to = clampPitch(target, 1);
  if (dist(from, to) > CARRY_RADIUS) to = along(from, unit(from, to), CARRY_RADIUS);
  const D = dist(from, to);
  const u = unit(from, to);
  r.turns += 1;
  r.noTurn = false; r.turnNeed = 0;
  for (let s = 0.5; s <= D + 1e-9; s += 0.4) {
    const p = along(from, u, s);
    const tc = s / SPEED.dribble;
    const a = nearestAway(r, p);
    const td = a.d <= REACH ? 0 : lv(r).react + (a.d - REACH) / lv(r).defender;
    if (td < tc - 0.05) {
      react(r, { ball: p, carrierId: null, backward: false }, tc);
      c.x = p.x; c.y = p.y;
      r.ball = pos(p); r.carrier = a.p.id;
      finish(r, false, 'tackled', { by: a.p.id, who: c.id });
      afterAction(r);
      updateSeen(r);
      return { frames: [frame(r, Math.max(0.4, tc))] };
    }
  }
  c.x = to.x; c.y = to.y;
  r.ball = pos(to);
  const T = D / SPEED.dribble + 0.2;
  react(r, { ball: to, carrierId: r.carrier, backward: false }, T);
  if (r.carrier === r.me) { r.facing = D > 0.5 ? angleOf(from, to) : r.facing; r.closed = false; }
  r.arrival = nearestAway(r, c).d;
  r.facingForward = to.x >= from.x - 0.5;
  settle(r, r.carrier, {});
  if (r.status === 'playing' && r.turns >= r.turnLimit) finish(r, false, 'time');
  afterAction(r);
  updateSeen(r);
  return { frames: [frame(r, Math.max(0.5, T))] };
}

export function hold(r) {
  if (r.status !== 'playing' || r.pending) return null;
  const c = r.players[r.carrier];
  r.turns += 1;
  r.noTurn = false; r.turnNeed = 0;
  react(r, { ball: pos(c), carrierId: r.carrier, backward: false }, 1.0);
  r.arrival = nearestAway(r, c).d;
  r.facingForward = false;
  settle(r, r.carrier, { sim: true });
  if (r.status === 'playing' && r.turns >= r.turnLimit) finish(r, false, 'time');
  afterAction(r);
  updateSeen(r);
  return { frames: [frame(r, 1.0)] };
}

export function clampRun(r, target) {
  const me = r.players[r.me];
  let to = clampPitch(target, 1);
  if (dist(me, to) > RUN_RADIUS) to = along(me, unit(me, to), RUN_RADIUS);
  return to;
}

export function partnerOf(r) {
  return homeList(r).find((p) => p.behave && p.behave.type === 'pivot') || null;
}

// Swap: your partner fills the spot you leave, straight away, and the two players marking you
// hesitate ("who's got who?"), longer if your runs cross.
function segmentsCross(a, b, c, d) {
  const o = (p, q, r2) => Math.sign((q.x - p.x) * (r2.y - p.y) - (q.y - p.y) * (r2.x - p.x));
  return o(a, b, c) !== o(a, b, d) && o(c, d, a) !== o(c, d, b);
}

export function moveMe(r, target, { swap = false } = {}) {
  if (r.status !== 'playing' || r.pending || r.carrier === r.me) return null;
  const me = r.players[r.me];
  const from = pos(me);
  const to = clampRun(r, target);
  const d = dist(me, to);
  const T = Math.max(d / SPEED.me + 0.1, TIMING.onBall);
  me.x = to.x; me.y = to.y;
  const ctx = { ball: pos(r.ball), carrierId: r.carrier, backward: false };
  const partner = swap ? partnerOf(r) : null;
  if (partner && partner.id !== r.carrier) {
    const spot = clampPitch(from, 1.5);
    const startP = pos(partner);
    const markers = awayList(r).filter((a) => a.behave && a.behave.type === 'mark' && (a.behave.mark === r.me || a.behave.mark === partner.id)).map((a) => a.id);
    ctx.skip = [partner.id];
    ctx.hesitate = { ids: markers, delay: segmentsCross(from, to, startP, spot) ? 0.8 : 0.5 };
    // He sets off when you shout, so he gets there (up to 14 metres).
    const n = moveToward(partner, spot, 14);
    partner.x = n.x; partner.y = n.y;
    // He holds your old spot from now on.
    partner.behave = Object.assign({}, partner.behave, { base: spot, push: 0.3 });
    r.swaps = (r.swaps || 0) + 1;
  }
  react(r, ctx, T + 0.15);
  faceBall(r);
  r.awaitingMove = false;
  updateSeen(r);
  return { frames: [frame(r, Math.max(0.45, T))] };
}

// ---------- judging decisions ----------
export const LABEL_LIMIT = 0.2;

function scoreAfterPass(before, after, res, toId) {
  const lostIt = after.status === 'lost' && after.outcome && after.outcome.reason !== 'passes';
  if (!res.ok || lostIt) return { value: -2, ok: false, margin: res.margin, by: res.by || (after.outcome && after.outcome.by) };
  const from = before.ball;
  const rec = res.rec;
  const prog = (rec.x - from.x) / 10;
  const bypass = rec.x > from.x
    ? awayList(before).filter((a) => a.role !== 'gk' && a.x > from.x + 0.5 && a.x < rec.x - 0.5).length : 0;
  const pressure = after.arrival != null ? after.arrival : nearestAway(after, after.players[toId]).d;
  const free = Math.min(pressure, 8) / 8;
  let value = 1 + 0.6 * prog + 0.25 * bypass * (0.4 + 0.6 * free) + 1.2 * free;
  if (pressure < THROUGH_SPACE) value -= 0.6;
  if (res.margin < 0.25) value -= (0.25 - Math.max(0, res.margin)) * 5;
  if (after.carrier === toId && after.turnNeed) value += 0.5; // he turned on your call: facing forward
  const won = after.status === 'won';
  if (won) value += 3;
  return { value, ok: true, margin: res.margin, by: res.by, prog, bypass, pressure, won };
}

// Every pass the carrier could play, each tried out on a copy of the round.
export function passOptions(r, { deep = true } = {}) {
  const out = [];
  homeList(r).forEach((p) => {
    [false, true].forEach((lofted) => {
      if (!canPass(r, p.id, lofted)) return;
      const sim = cloneRound(r);
      const first = doPass(sim, p.id, lofted, { sim: true, call: 'auto' });
      const { res } = first;
      let score = scoreAfterPass(r, sim, res, p.id);
      let call = null; let calls = null;
      // A pass he receives with his back to goal is judged with the best call.
      if (first.callInfo && deep) {
        // The best call, judged the same way as your call is judged.
        const s1 = cloneRound(r);
        const cv = doPass(s1, p.id, lofted, { sim: true, call: 'man', evalCalls: true }).calls;
        calls = { man: cv.man.value, turn: cv.turn.value, time: cv.time.value, none: cv.none.value };
        call = ['man', 'turn', 'time'].reduce((a, b) => (cv[b].value > cv[a].value + 1e-9 ? b : a), 'man');
        const s2 = cloneRound(r);
        const o2 = doPass(s2, p.id, lofted, { sim: true, call });
        score = scoreAfterPass(r, s2, o2.res, p.id);
      }
      if (score.ok && p.id === r.me && deep) {
        const touches = touchOptions(sim);
        const best = touches.reduce((a, b) => (b.value > a.value ? b : a), touches[0]);
        if (best.value <= -2) score.value = -1.5;
        else if (best.choice === 'open') score.value += 0.3;
        score.won = best.won;
      }
      out.push(Object.assign({ kind: 'pass', to: p.id, lofted, call, calls }, score));
    });
  });
  return out;
}

// ---------- previews: where everyone will be ----------
// The same rules as the real thing, played on a copy. believe: players you can't see, placed
// where you last saw them, so a preview never gives away what is behind you.
function believed(r, believe) {
  const sim = cloneRound(r);
  Object.entries(believe || {}).forEach(([id, at]) => { if (sim.players[id] && at) Object.assign(sim.players[id], { x: at.x, y: at.y }); });
  return sim;
}
export function previewMove(r, target, { swap = false, believe = null } = {}) {
  if (r.status !== 'playing' || r.pending || r.carrier === r.me) return null;
  const sim = believed(r, believe);
  moveMe(sim, target, { swap });
  const lane = sim.status === 'playing' ? resolvePass(sim, sim.ball, sim.me, false) : { ok: false, margin: -1 };
  return { positions: snapshot(sim).positions, lane: { ok: lane.ok, margin: lane.margin } };
}
export function previewPass(r, toId, lofted = false, { believe = null } = {}) {
  if (!canPass(r, toId, lofted)) return null;
  const sim = believed(r, believe);
  const out = doPass(sim, toId, lofted, { sim: true, call: 'auto' });
  return { positions: out.frames && out.frames.length ? out.frames[out.frames.length - 1].positions : snapshot(sim).positions };
}

// Will this pass reach him with his back to goal, so that a call matters?
export function callApplies(r, toId, lofted = false) {
  const p = r.players[toId];
  if (!p || toId === r.me || p.team !== 'home' || p.role === 'gk' || !canPass(r, toId, lofted)) return false;
  const res = resolvePass(r, r.ball, toId, lofted);
  return res.rec.x - r.ball.x > 3;
}

// The first-touch choices while the ball is on its way to you.
export function touchOptions(r) {
  const out = [];
  ['open', 'protect'].forEach((choice) => {
    const sim = cloneRound(r);
    firstTouch(sim, choice);
    const lostIt = sim.status === 'lost' && sim.outcome.reason !== 'passes';
    const n = nearestAway(sim, sim.players[sim.me]).d;
    let value;
    if (lostIt) value = -2;
    else if (choice === 'open') value = 1.4 + (0.8 * Math.min(n, 6)) / 6 + (sim.status === 'won' ? 3 : 0);
    else value = 0.7;
    out.push({ kind: 'touch', choice, value, ok: !lostIt, won: sim.status === 'won', risky: choice === 'open' && !lostIt && n < 2.5, by: sim.outcome && sim.outcome.by });
  });
  bounceTargets(r).forEach((id) => {
    const sim = cloneRound(r);
    const { res } = firstTouch(sim, 'bounce', id);
    const score = scoreAfterPass(r, sim, res, id);
    out.push(Object.assign({ kind: 'touch', choice: 'bounce', to: id, risky: score.ok && score.margin < LABEL_LIMIT }, score, { value: score.value + 0.15 }));
  });
  return out;
}

function riskyPass(o) {
  return o.ok && o.margin < LABEL_LIMIT;
}

function gradeChoice(options, chosen, isRisky) {
  if (!chosen.ok) return 'lost';
  const best = Math.max(...options.map((o) => o.value));
  if (isRisky(chosen)) return 'risky';
  if (chosen.value >= best - 0.15) return 'best';
  if (chosen.value >= best - 0.7) return 'good';
  return 'safe';
}

const name = (r, id) => (id === r.me ? 'you' : (r.players[id] ? r.players[id].label : 'a teammate'));
const nameNum = (r, id) => {
  const p = r.players[id];
  if (!p) return 'a teammate';
  if (id === r.me) return 'you';
  return `${p.num} (${p.label.replace(/^your /, '')})`;
};

function reasonFor(r, o) {
  if (o.won) return 'It gets you through their press.';
  if (o.kind === 'touch' && o.choice === 'open') return 'You had time to turn and face forward.';
  if (o.kind === 'touch' && o.choice === 'protect') return 'Shield it and keep the ball.';
  const p = r.players[o.to];
  if (p && p.role === 'gk') return 'Your keeper was the free player.';
  if (o.bypass >= 2) return `It goes past ${o.bypass} of their players.`;
  if (o.pressure >= 5) return `${name(r, o.to).replace(/^your /, 'Your ')} had space.`;
  if (o.prog > 0.5) return 'It moves the ball forward safely.';
  return 'It keeps the ball safe.';
}

function describe(r, o) {
  if (o.kind === 'touch') {
    if (o.choice === 'open') return 'open up across your body';
    if (o.choice === 'protect') return 'shield it';
    return `bounce it first time to ${nameNum(r, o.to)}`;
  }
  if (o.kind === 'carry') return 'carry it forward';
  if (o.kind === 'hold') return 'keep it';
  return `${o.lofted ? 'a lofted pass' : 'a pass'} to ${nameNum(r, o.to)}`;
}

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

// ---------- the turn API used by the screens: act, then record the grade ----------
function record(r, entry) {
  r.history.push(entry);
  return entry;
}

export function decidePass(r, toId, lofted = false, call = null) {
  const before = cloneRound(r);
  const options = passOptions(before);
  const out = pass(r, toId, lofted, call);
  if (!out) return null;
  let chosen = options.find((o) => o.to === toId && o.lofted === lofted);
  if (!chosen) chosen = { kind: 'pass', to: toId, lofted, value: -2, ok: out.res.ok };
  if (!out.res.ok) chosen = Object.assign({}, chosen, { ok: false, by: out.res.by });
  const best = options.reduce((a, b) => (b.value > a.value ? b : a), options[0]);
  const grade = gradeChoice(options, chosen, riskyPass);
  const mark = markFor(grade, best.value - chosen.value);
  const entry = { kind: 'pass', before: snapshot(before), chosen, best, grade, mark, tip: passTip(before, chosen, best, grade) };
  record(r, entry);
  let callEntry = null;
  if (out.callInfo && out.calls) callEntry = record(r, gradeCall(before, toId, call || 'none', out.calls, out.callInfo));
  return Object.assign({ entry, callEntry }, out);
}

// Your call to a teammate receiving with his back to goal: was it the right one?
function gradeCall(r, toId, chosen, calls, info) {
  const bestId = ['man', 'turn', 'time'].reduce((a, b) => (calls[b].value > calls[a].value + 1e-9 ? b : a), 'man');
  const best = calls[bestId].value;
  const mine = calls[chosen] || calls.none;
  const lost = mine.status === 'lost';
  let mark;
  if (lost) mark = 2;
  else if (chosen === 'none') mark = mine.value >= best - 0.05 ? 7 : mine.value >= best - 0.6 ? 5 : 4;
  else mark = mine.value >= best - 0.05 ? 10 : mine.value >= best - 0.6 ? 7 : 5;
  const right = !lost && chosen !== 'none' && mine.value >= best - 0.05;
  const him = nameNum(r, toId);
  const by = info.nearId && r.players[info.nearId] ? r.players[info.nearId].label : 'a defender';
  const say = (c) => `"${CALLS[c].label}"`;
  const why = { man: `${by} was right behind him`, turn: 'he had room to turn', time: 'he had time to turn and run with it' };
  let tip;
  if (right) tip = `Right call: ${why[bestId]}.`;
  else if (lost && chosen === 'none') tip = `He couldn't see ${by} behind him, turned and lost it. Shout ${say('man')}`;
  else if (lost && chosen === 'turn') tip = `Wrong call: ${by} was right on his back. Shout ${say('man')}`;
  else if (lost) tip = `He took a touch and ${by} nicked it. Shout ${say('man')}`;
  else if (chosen === 'none') tip = `It worked, but tell him! Shout ${say(bestId)}: he can't see behind him.`;
  else if (chosen === 'man') tip = `He had more time than that: shout ${say(bestId)} and he can play forward.`;
  else if (chosen === 'time' && bestId === 'turn') tip = `He had room to turn but not to run with it: shout ${say('turn')}`;
  else if (chosen === 'turn' && bestId === 'time') tip = `Good, he turned. With that much room, ${say('time')} lets him run with it too.`;
  else tip = `Better: shout ${say(bestId)}`;
  if (!/[.!?]$/.test(tip)) tip += '.';
  return {
    kind: 'call', call: chosen, bestCall: bestId, right, to: toId, nearId: info.nearId, near: info.near,
    before: info.snap, chosen: { kind: 'call', call: chosen }, best: { kind: 'call', call: bestId },
    mark, grade: gradeFromMark(mark), tip: `To ${him}: ${tip}`,
  };
}

function passTip(r, chosen, best, grade) {
  if (grade === 'lost') {
    const by = r.players[chosen.by];
    const better = best && best.ok ? ` Better: ${describe(r, best)}. ${reasonFor(r, best)}` : '';
    return `Cut out by ${by ? by.label : 'them'}. He was in the passing lane.${better}`;
  }
  if (grade === 'best') return `Best pass! ${reasonFor(r, chosen)}`;
  if (grade === 'risky') {
    const by = r.players[chosen.by];
    return `Risky: ${by ? by.label : 'a defender'} nearly got there. Safer: ${describe(r, best)}.`;
  }
  return `${grade === 'good' ? 'Good.' : 'Safe.'} Better: ${describe(r, best)}. ${reasonFor(r, best)}`;
}

export function decideTouch(r, choice, bounceTo) {
  if (!r.pending) return null;
  const looked = r.looks > 0;
  const before = cloneRound(r);
  const options = touchOptions(before);
  const out = firstTouch(r, choice, bounceTo);
  if (!out) return null;
  let chosen = options.find((o) => o.choice === choice && (choice !== 'bounce' || o.to === bounceTo));
  if (!chosen) chosen = { kind: 'touch', choice, value: -2, ok: r.status !== 'lost' };
  if (r.status === 'lost' && r.outcome && r.outcome.reason !== 'passes') chosen = Object.assign({}, chosen, { ok: false });
  const best = options.reduce((a, b) => (b.value > a.value ? b : a), options[0]);
  const grade = gradeChoice(options, chosen, (o) => !!o.risky);
  const hiddenNow = awayList(before).some((a) => isHidden(before, a.id));
  const mark = Math.max(1, markFor(grade, best.value - chosen.value) - (!looked && hiddenNow ? 1 : 0));
  const entry = { kind: 'touch', before: snapshot(before), chosen, best, grade, mark, looked, tip: touchTip(before, chosen, best, grade, looked) };
  record(r, entry);
  return Object.assign({ entry }, out);
}

function touchTip(r, chosen, best, grade, looked) {
  const lookBit = looked ? 'Great look! ' : '';
  const noLook = looked ? '' : ' Look first, so you know how close he is.';
  if (grade === 'lost') {
    if (chosen.choice === 'open') return `He was right behind you. When you're closed down fast, bounce it first time.${noLook}`;
    if (chosen.choice === 'protect') return `Two of them closed you in. ${best.ok ? `Better: ${describe(r, best)}.` : ''}`;
    return `${lookBit}The bounce pass was cut out. Better: ${describe(r, best)}.`;
  }
  if (grade === 'best') {
    if (chosen.choice === 'bounce') return `${lookBit}Great bounce pass. Closed down fast? Bounce it!`;
    if (chosen.choice === 'open') return `${lookBit}You had time, so you opened up and faced forward.`;
    return `${lookBit}Good choice to shield it.`;
  }
  if (grade === 'risky') return `${lookBit}You got away with it, but he was close.${noLook} Safer: ${describe(r, best)}.`;
  if (best.choice === 'open') return `${lookBit}You had time. Open up across your body and play forward.`;
  return `${lookBit}Better: ${describe(r, best)}. ${reasonFor(r, best)}`;
}

export function decideCarry(r, target) {
  const before = cloneRound(r);
  const options = passOptions(before);
  const out = carry(r, target);
  if (!out) return null;
  const ok = !(r.status === 'lost' && r.outcome && r.outcome.reason === 'tackled');
  let value = -2;
  if (ok) {
    const c = r.players[before.carrier];
    value = 0.8 + (c.x - before.players[before.carrier].x) / 10 + (r.status === 'won' ? 3 : 0);
  }
  const chosen = { kind: 'carry', value, ok, won: r.status === 'won', by: r.outcome && r.outcome.by };
  const all = options.concat([chosen]);
  const best = all.reduce((a, b) => (b.value > a.value ? b : a), all[0]);
  const grade = gradeChoice(all, chosen, () => false);
  const tip = !ok ? `Tackled on the run. Better: ${describe(before, best)}.`
    : grade === 'best' ? (chosen.won ? 'You carried it through their press!' : 'Good carry into space.')
      : `Better: ${describe(before, best)}. ${reasonFor(before, best)}`;
  return Object.assign({ entry: record(r, { kind: 'carry', before: snapshot(before), chosen, best, grade, mark: markFor(grade, best.value - chosen.value), tip }) }, out);
}

export function decideHold(r) {
  const before = cloneRound(r);
  const options = passOptions(before);
  const out = hold(r);
  if (!out) return null;
  const ok = r.status !== 'lost' || (r.outcome && r.outcome.reason === 'time');
  const chosen = { kind: 'hold', value: ok ? 0.2 : -2, ok };
  const best = options.concat([chosen]).reduce((a, b) => (b.value > a.value ? b : a), chosen);
  const grade = gradeChoice(options.concat([chosen]), chosen, () => false);
  const tip = !ok ? 'They crowded you out. Keep the ball moving.'
    : grade === 'best' ? 'Nothing was on, so you kept it.' : `Keeping it lets them close you down. Better: ${describe(before, best)}.`;
  return Object.assign({ entry: record(r, { kind: 'hold', before: snapshot(before), chosen, best, grade, mark: markFor(grade, best.value - chosen.value), tip }) }, out);
}

// Where should you stand? Each spot you could run to is tried out: after the move, how good
// is the best pass your team can play (to you or anyone else your run frees up)? Each spot is
// also scored for the three ideas behind a run:
//   show   get the ball: how good is a pass to you from there?
//   space  make space: how good is the best pass to a teammate once you have moved?
//   next   next pass: if the ball goes to a teammate first, how good is his pass on to you?
export const INTENTS = {
  show: { id: 'show', label: 'Get the ball', sub: 'so they can pass to me', idea: 'showing for the ball' },
  space: { id: 'space', label: 'Make space', sub: 'pull my marker away', idea: 'making space' },
  next: { id: 'next', label: 'Next pass', sub: 'ready for the one after', idea: 'getting ready for the next pass' },
};
export const INTENT_ORDER = ['show', 'space', 'next'];
const NEXT_DISCOUNT = 0.9; // a pass two moves away is worth a little less

function markerOf(r) {
  const m = awayList(r).find((a) => a.behave && a.behave.type === 'mark' && a.behave.mark === r.me);
  return m || nearestAway(r, r.players[r.me], { field: true }).p;
}

export function spotEval(r, spot, { intents = true, swap = false } = {}) {
  const sim = cloneRound(r);
  moveMe(sim, spot, { swap });
  const at = pos(sim.players[sim.me]);
  if (sim.status !== 'playing') return { value: -1, vShow: -2, vSpace: -2, vNext: -2, toMe: null, at };
  const options = passOptions(sim, { deep: false });
  const top = options.length ? options.reduce((a, b) => (b.value > a.value ? b : a)) : null;
  const toMe = options.find((o) => o.to === sim.me && !o.lofted) || null;
  let value = (top ? top.value : 0) + (toMe && toMe.ok && at.x >= r.ball.x - 3 ? 0.3 : 0);
  const partner = homeList(sim).find((p) => p.behave && p.behave.type === 'pivot');
  if (partner && dist(partner, at) < 6) value -= 0.3;
  if (at.x < r.ball.x - 3) value -= 0.6;
  if (at.x < 6) value -= 0.8;
  const out = { value, toMe, bestTo: top && top.ok ? top.to : null, at };
  if (!intents) return out;
  const others = options.filter((o) => o.to !== sim.me && o.ok);
  const topOther = others.length ? others.reduce((a, b) => (b.value > a.value ? b : a)) : null;
  out.vShow = toMe && toMe.ok ? toMe.value : -1;
  out.vSpace = topOther ? topOther.value : -1;
  out.spaceTo = topOther ? topOther.to : null;
  out.clear = others.filter((o) => o.margin >= LABEL_LIMIT).map((o) => `${o.to}${o.lofted ? '^' : ''}`);
  out.margins = {};
  others.forEach((o) => { if (!o.lofted) out.margins[o.to] = o.margin; });
  const mk = markerOf(r);
  if (mk) out.marker = { id: mk.id, at: pos(sim.players[mk.id]) };
  // Next pass: try the two best passes to teammates, then the pass from him on to you.
  out.vNext = -1; out.via = null; out.nextBlock = null;
  others.filter((o) => !o.lofted && o.margin >= 0).sort((a, b) => b.value - a.value).slice(0, 2).forEach((o) => {
    const s2 = cloneRound(sim);
    doPass(s2, o.to, false, { sim: true });
    if (s2.status !== 'playing' || s2.pending) return;
    const res = resolvePass(s2, s2.ball, s2.me, false);
    if (!res.ok) { if (!out.nextBlock) out.nextBlock = { via: o.to, by: res.by }; return; }
    const s3 = cloneRound(s2);
    const { res: res3 } = doPass(s3, s3.me, false, { sim: true });
    const sc = scoreAfterPass(s2, s3, res3, s3.me);
    if (!sc.ok) return;
    const v = sc.value * NEXT_DISCOUNT;
    if (v > out.vNext) { out.vNext = v; out.via = o.to; out.nextMargin = sc.margin; }
  });
  return out;
}

export function spotValue(r, spot) {
  return spotEval(r, spot, { intents: false });
}

export function spotCandidates(r) {
  const me = r.players[r.me];
  const spots = [pos(me)];
  for (let dx = -RUN_RADIUS; dx <= RUN_RADIUS; dx += 2) {
    for (let dy = -RUN_RADIUS; dy <= RUN_RADIUS; dy += 2) {
      if (dx * dx + dy * dy > RUN_RADIUS * RUN_RADIUS || (!dx && !dy)) continue;
      const p = clampPitch({ x: me.x + dx, y: me.y + dy }, 1);
      if (Object.values(r.players).some((q) => q.id !== r.me && dist(q, p) < 1.2)) continue;
      spots.push(p);
    }
  }
  return spots;
}

const vOf = (e, intent) => (intent === 'show' ? e.vShow : intent === 'space' ? e.vSpace : e.vNext);

// Did the run do what he said it was for?
function intentResult(r, intent, mine, stay) {
  if (intent === 'show') {
    if (mine.toMe && mine.toMe.ok && mine.toMe.margin >= LABEL_LIMIT) return { ok: true };
    return { ok: false, by: mine.toMe ? mine.toMe.by : null, far: !mine.toMe };
  }
  if (intent === 'space') {
    let opened = null; let gain = 0;
    Object.entries(mine.margins).forEach(([id, m]) => {
      const before = stay.margins[id] != null ? stay.margins[id] : -1;
      if (m >= LABEL_LIMIT && m - before > gain) { gain = m - before; opened = id; }
    });
    const newClear = mine.clear.filter((k) => !stay.clear.includes(k)).length;
    const better = mine.vSpace >= stay.vSpace + 0.2;
    const ok = (better || newClear > 0) && mine.vSpace > -1;
    const followed = mine.marker && stay.marker && dist(mine.marker.at, stay.marker.at) >= 1.5;
    return { ok, opened: opened || (ok ? mine.spaceTo : null), followed, marker: mine.marker ? mine.marker.id : null };
  }
  if (mine.via && mine.nextMargin >= LABEL_LIMIT) return { ok: true, via: mine.via };
  return { ok: false, via: mine.nextBlock ? mine.nextBlock.via : null, by: mine.nextBlock ? mine.nextBlock.by : null };
}

function moveTip(r, intent, res, ideaBetter, betterSpot, bestRes) {
  const lbl = (id) => (r.players[id] ? r.players[id].label : 'a defender');
  let a;
  if (intent === 'show') {
    if (res.ok) a = 'You showed for it: the ball can reach you.';
    else if (res.far) a = 'You wanted the ball, but you were too far away for a pass.';
    else a = `You wanted the ball, but ${lbl(res.by)} blocks the pass to you. Step out of his shadow.`;
  } else if (intent === 'space') {
    if (res.ok && res.followed && res.opened) a = `You made space: ${lbl(res.marker)} followed you and the pass to ${nameNum(r, res.opened)} opened up.`;
    else if (res.ok && res.opened) a = `You made space: the pass to ${nameNum(r, res.opened)} opened up.`;
    else if (res.ok) a = 'You made space for your team.';
    else if (!res.followed && res.marker) a = `You wanted to make space, but ${lbl(res.marker)} didn't follow you and nobody came free.`;
    else a = 'You wanted to make space, but nobody came free.';
  } else if (res.ok) a = `You're ready for the next pass: if it goes to ${nameNum(r, res.via)}, he can find you.`;
  else if (res.via && res.by) a = `If it goes to ${nameNum(r, res.via)} next, ${lbl(res.by)} blocks his pass to you.`;
  else a = 'You wanted the next pass, but nobody could find you after it.';
  let b = '';
  if (ideaBetter) b = ` Here, ${INTENTS[ideaBetter].idea} was the better idea.`;
  else if (betterSpot && res.ok) b = ' The green circle is an even better spot for it.';
  else if (betterSpot) {
    const lbl2 = (id) => (r.players[id] ? r.players[id].label : 'your marker');
    if (intent === 'show') b = ' From the green circle, the ball can reach you.';
    else if (intent === 'space' && bestRes && bestRes.opened) b = ` From the green circle, ${bestRes.followed ? `${lbl2(bestRes.marker)} follows you and ` : ''}${nameNum(r, bestRes.opened)} comes free.`;
    else if (intent === 'next' && bestRes && bestRes.via) b = ` From the green circle, ${nameNum(r, bestRes.via)} can find you after the next pass.`;
    else b = ' The green circle shows a better spot for it.';
  }
  return a + b;
}

export function decideMove(r, target, intent = 'show', { swap = false } = {}) {
  if (!INTENTS[intent]) intent = 'show';
  const partner = partnerOf(r);
  if (!partner || partner.id === r.carrier) swap = false;
  const before = cloneRound(r);
  // Scanning: on Medium and Hard, did you look over your shoulder before this move?
  const scan = !!lv(before).scanAll && before.awaitingMove && fogActive(before);
  const hiddenIds = scan ? awayList(before).filter((a) => isHidden(before, a.id)).map((a) => a.id) : [];
  const looked = scan && before.looks > 0;
  const unseen = scan && !looked ? hiddenIds.map((id) => ({ id, seen: before.lastSeen[id] || null, at: pos(before.players[id]) })) : [];
  const spot = clampRun(before, target);
  const candidates = spotCandidates(before).map((p) => Object.assign({ p }, spotEval(before, p)));
  const stay = candidates[0];
  const mine = Object.assign({ p: spot }, spotEval(before, spot, { swap }));
  const all = candidates.concat([mine]);
  const best = all.reduce((a, b) => (b.value > a.value ? b : a));
  const bestFor = {};
  INTENT_ORDER.forEach((k) => { bestFor[k] = all.reduce((a, b) => (vOf(b, k) > vOf(a, k) ? b : a)); });
  const out = moveMe(r, spot, { swap });
  if (!out) return null;
  const gap = best.value - mine.value;
  let grade;
  if (gap <= 0.15) grade = 'best';
  else if (gap <= 0.6) grade = 'good';
  else grade = 'ok';
  const res = intentResult(before, intent, mine, stay);
  // Was it the right idea? Look at the spots where each idea works. If the best spot for his
  // idea is clearly worse for the team than the best spot of all, the idea that spot fulfils
  // was the better one.
  const works = {};
  INTENT_ORDER.forEach((k) => {
    const ok = all.filter((c) => intentResult(before, k, c, stay).ok);
    works[k] = ok.length ? ok.reduce((a, b) => (b.value > a.value ? b : a)) : null;
  });
  const bestIdeas = INTENT_ORDER.filter((k) => works[k] && works[k].value >= best.value - 0.15);
  const mineWorks = works[intent] ? works[intent].value : -Infinity;
  const ideaBetter = !bestIdeas.includes(intent) && bestIdeas.length && best.value - mineWorks > 0.6 ? bestIdeas[0] : null;
  // The best spot for his idea: where the idea works best (or, if it works nowhere, comes closest).
  const okSpots = all.filter((c) => intentResult(before, intent, c, stay).ok);
  if (okSpots.length) bestFor[intent] = okSpots.reduce((a, b) => (vOf(b, intent) > vOf(a, intent) ? b : a));
  const betterSpot = !ideaBetter && dist(bestFor[intent].p, spot) > 2
    && ((okSpots.length && !res.ok) || vOf(bestFor[intent], intent) - vOf(mine, intent) > 0.25);
  let mark = markFor(grade, gap);
  if (res.ok) mark += 1; else mark -= 2;
  if (ideaBetter) mark -= 1;
  if (scan && !looked && hiddenIds.length) mark -= 1;
  mark = Math.max(1, Math.min(10, mark));
  if (scan) { r.stats.moveChances += 1; if (looked) r.stats.moveScans += 1; }
  let scanText = '';
  if (scan && looked) scanText = 'Good look. ';
  else if (scan && hiddenIds.length) {
    const moved = unseen.filter((u) => u.seen).map((u) => Object.assign({ d: dist(u.seen, u.at) }, u)).sort((a, b) => b.d - a.d)[0];
    scanText = moved && moved.d >= 3
      ? `You didn't look before moving: ${before.players[moved.id].label} had moved ${Math.round(moved.d)} metres since you last saw him. `
      : 'You didn\'t look before moving. ';
  }
  const showBetter = betterSpot && mark < 9;
  const bestRes = showBetter ? intentResult(before, intent, bestFor[intent], stay) : null;
  const entry = record(r, {
    kind: 'move', intent, intentOk: res.ok, intentInfo: res, ideaBetter,
    before: snapshot(before),
    chosen: { kind: 'move', p: spot, value: mine.value },
    best: { kind: 'move', p: best.p, value: best.value },
    bestIntent: { p: bestFor[intent].p },
    bestIdea: ideaBetter ? { intent: ideaBetter, p: bestFor[ideaBetter].p } : null,
    marker: res.marker && stay.marker && mine.marker ? { id: res.marker, from: stay.marker.at, to: mine.marker.at } : null,
    grade: gradeFromMark(mark), mark,
    tip: scanText + moveTip(before, intent, res, ideaBetter, showBetter, bestRes) + (swap ? '' : swapHint(before, spot, mine)),
    scan, looked, unseen, swap,
    showBetter,
    bestInfo: bestRes && bestRes.ok ? { opened: bestRes.opened || null, via: bestRes.via || null } : null,
  });
  const swapEntry = swap ? record(r, gradeSwap(before, spot, mine, partner)) : null;
  return Object.assign({ entry, swapEntry }, out);
}

// Would calling a swap have helped? Only mentioned when it clearly would.
function swapHint(r, spot, mine) {
  const p = partnerOf(r);
  if (!p || p.id === r.carrier) return '';
  const w = spotEval(r, spot, { swap: true, intents: false });
  return w.value - mine.value >= 0.6 ? ` Calling a swap with ${nameNum(r, p.id)} would have helped here.` : '';
}

// Your swap call: did it free someone?
function gradeSwap(r, spot, mine, partner) {
  const plain = spotEval(r, spot);
  const diff = mine.value - plain.value;
  let freed = null; let gain = 0.15;
  const toMe = (e) => (e.toMe && e.toMe.ok ? e.toMe.margin : -1);
  if (toMe(mine) >= LABEL_LIMIT && toMe(mine) - toMe(plain) > gain) { freed = r.me; gain = toMe(mine) - toMe(plain); }
  Object.entries(mine.margins || {}).forEach(([id, m]) => {
    const was = plain.margins && plain.margins[id] != null ? plain.margins[id] : -1;
    if (m >= LABEL_LIMIT && m - was > gain) { freed = id; gain = m - was; }
  });
  let mark; let tip;
  if (diff >= 0.25 || (freed && diff > -0.1)) {
    mark = 10;
    tip = `Good swap: their markers hesitated${freed ? ` and ${freed === r.me ? 'you' : nameNum(r, freed)} came free` : ''}.`;
  } else if (diff > -0.25) { mark = 6; tip = 'The swap didn\'t change much here. Swap when it pulls a marker out of a passing lane.'; }
  else { mark = 4; tip = 'The swap made it harder: it moved your partner out of a good spot.'; }
  return {
    kind: 'call', call: 'swap', right: mark >= 9, mark, grade: gradeFromMark(mark), tip,
    before: snapshot(r), chosen: { kind: 'call', call: 'swap' }, best: null,
    swapRun: { me: { from: pos(r.players[r.me]), to: spot }, partner: { id: partner.id, from: pos(r.players[partner.id]), to: pos(r.players[r.me]) } },
    freed,
  };
}

// ---------- marks out of 10 ----------
export function markFor(grade, gap = 0) {
  if (grade === 'lost') return 2;
  if (grade === 'risky') return gap <= 0.15 ? 5 : 4;
  if (grade === 'best') return gap <= 0.05 ? 10 : 9;
  if (grade === 'good') return gap <= 0.4 ? 8 : 7;
  if (grade === 'safe') return gap <= 1.5 ? 6 : 5;
  if (grade === 'ok') return gap <= 1.0 ? 6 : 5;
  return 5;
}
export function gradeFromMark(m) {
  if (m >= 9) return 'best';
  if (m >= 7) return 'good';
  if (m >= 5) return 'ok';
  return 'poor';
}
// The match rating: the average mark of every decision, like a player rating after a game.
export function matchRating(r) {
  const marks = r.history.map((h) => h.mark).filter((m) => typeof m === 'number');
  if (!marks.length) return null;
  return Math.round((10 * marks.reduce((a, b) => a + b, 0)) / marks.length) / 10;
}

// ---------- summary ----------
export function starsFor(r) {
  const bad = r.history.some((h) => h.grade === 'risky' || h.grade === 'lost');
  if (r.status === 'won') return bad ? 2 : 3;
  return r.firstLine ? 1 : 0;
}

export function outcomeText(r) {
  const o = r.outcome || {};
  const by = o.by && r.players[o.by] ? r.players[o.by].label : 'them';
  if (o.reason === 'through') return o.who === r.me ? "You're through their press, facing forward!" : `Through their press! ${cap(name(r, o.who))} is free past their midfield.`;
  if (o.reason === 'intercepted') return `Cut out by ${by}.`;
  if (o.reason === 'tackled') return o.who && o.who !== r.me ? `${cap(name(r, o.who))} was tackled by ${by}.` : `Tackled by ${by} as you turned.`;
  if (o.reason === 'swarmed') return `${cap(name(r, o.who))} got crowded out.`;
  if (o.reason === 'passes') return 'Out of passes. Find the way through quicker next time.';
  if (o.reason === 'time') return 'Too slow: they got organised.';
  return '';
}

export const GRADE_LABELS = { best: 'Best', good: 'Good', safe: 'Safe', ok: 'Could be better', poor: 'Missed it', risky: 'Risky', lost: 'Lost it' };
