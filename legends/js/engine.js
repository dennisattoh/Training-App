// Legends XI match engine. Deterministic for a given seed, so watching a match and skipping
// to the result give the same score. Metres and seconds; pitch 105 x 68. Team 0 attacks
// towards x = 105, team 1 towards x = 0. "Norm" coordinates are from a team's own point of
// view: x from its own goal (0) to the goal it attacks (105), y with its left side at 0.
const PL = 105, PW = 68, HG = 3.66, DT = 1 / 30;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const hyp = Math.hypot;
const lerp = (a, b, k) => a + (b - a) * k;

// Slot: [label, x, y] in norm coordinates for a neutral moment.
const FORMATIONS = {
  '4-4-2': [['GK', 4, 34], ['LB', 24, 9], ['CB', 20, 26], ['CB', 20, 42], ['RB', 24, 59], ['LM', 43, 10], ['CM', 39, 27], ['CM', 39, 41], ['RM', 43, 58], ['ST', 60, 28], ['ST', 60, 40]],
  '4-3-3': [['GK', 4, 34], ['LB', 24, 9], ['CB', 20, 26], ['CB', 20, 42], ['RB', 24, 59], ['CM', 40, 22], ['DM', 34, 34], ['CM', 40, 46], ['LW', 59, 10], ['ST', 63, 34], ['RW', 59, 58]],
  '4-2-3-1': [['GK', 4, 34], ['LB', 24, 9], ['CB', 20, 26], ['CB', 20, 42], ['RB', 24, 59], ['DM', 34, 27], ['DM', 34, 41], ['LAM', 52, 12], ['CAM', 52, 34], ['RAM', 52, 56], ['ST', 63, 34]],
  '3-5-2': [['GK', 4, 34], ['CB', 20, 20], ['CB', 18, 34], ['CB', 20, 48], ['LWB', 40, 7], ['CM', 40, 24], ['DM', 33, 34], ['CM', 40, 44], ['RWB', 40, 61], ['ST', 60, 28], ['ST', 60, 40]],
  '3-4-3': [['GK', 4, 34], ['CB', 20, 20], ['CB', 18, 34], ['CB', 20, 48], ['LM', 42, 9], ['CM', 38, 27], ['CM', 38, 41], ['RM', 42, 59], ['LW', 58, 13], ['ST', 63, 34], ['RW', 58, 55]],
  '5-3-2': [['GK', 4, 34], ['LWB', 28, 7], ['CB', 20, 22], ['CB', 18, 34], ['CB', 20, 46], ['RWB', 28, 61], ['CM', 38, 22], ['CM', 36, 34], ['CM', 38, 46], ['ST', 58, 28], ['ST', 58, 40]],
  '4-2-4': [['GK', 4, 34], ['LB', 24, 9], ['CB', 20, 26], ['CB', 20, 42], ['RB', 24, 59], ['CM', 38, 26], ['CM', 38, 42], ['LW', 58, 9], ['ST', 62, 27], ['ST', 62, 41], ['RW', 58, 59]],
};
const SLOT_GROUP = { GK: 'G', LB: 'D', CB: 'D', RB: 'D', LWB: 'D', RWB: 'D', DM: 'M', CM: 'M', LM: 'M', RM: 'M', CAM: 'M', LAM: 'M', RAM: 'M', LW: 'F', RW: 'F', ST: 'F' };

function mkRng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const nrm = (ti, x, y) => (ti === 0 ? [x, y] : [PL - x, PW - y]);
const wld = nrm;

// Chance that a shot from (x, y), in the shooter's norm coordinates, is a goal for average players.
function xgRaw(x, y) {
  const dx = Math.max(0.5, PL - x), dy = y - 34, d = hyp(dx, dy);
  let ang = Math.atan2(7.32 * dx, dx * dx + dy * dy - HG * HG);
  if (ang < 0) ang += Math.PI;
  return 1 / (1 + Math.exp(-(-0.72 + 1.9 * ang - 0.07 * d)));
}
const posVal = (x, y) => 0.012 + 0.03 * (x / PL) ** 2 + 0.85 * xgRaw(x, y);
const lossCost = x => 0.015 + 0.1 * ((PL - x) / PL) ** 2;
function gumbel(r) { return -Math.log(-Math.log(r() * 0.9999 + 0.00005)); }

function createMatch(teamsIn, opts) {
  const M = {
    t: 0, half: 1, halfLen: opts.halfLen || 180, phase: 'ko', pt: 0, rng: mkRng(opts.seed || 7),
    teams: [], P: [], ball: { x: 52.5, y: 34, z: 0, vx: 0, vy: 0, owner: -1, fl: null, last: 0 },
    poss: 0, score: [0, 0], goals: [], ev: [], chain: null, restart: null, shapeAt: 0, scorer: -1,
    dbg: { tackleLost: [0, 0], int: [0, 0], mis: [0, 0], drib: [0, 0], cross: [0, 0], xg: [0, 0], longs: [0, 0] },
    st: { shots: [0, 0], onT: [0, 0], passes: [0, 0], passOk: [0, 0], tackles: [0, 0], corners: [0, 0], saves: [0, 0], poss: [0, 0], fouls: [0, 0] },
  };
  teamsIn.forEach((T, ti) => {
    const F = FORMATIONS[T.formation];
    const team = {
      name: T.name, short: T.short || T.name, color: T.color, ink: T.ink, ti, idx: [], gk: -1, formation: T.formation,
      tac: Object.assign({ m: 0, press: 1 }, T.tac || {}), bench: (T.bench || []).filter(id => id != null), subs: 0, cpu: !!T.cpu,
    };
    const leader = T.picks.some(id => playerById(id).trait === 'L');
    team.leader = leader;
    F.forEach((s, si) => {
      const pl = playerById(T.picks[si]);
      const a = attrsFor(pl);
      if (leader) for (const k in a) a[k] = Math.min(99, a[k] + 1);
      const p = {
        id: M.P.length, ti, si, slot: s[0], g: SLOT_GROUP[s[0]], pl, a, bx: s[1], by: s[2], num: si + 1,
        x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0, cd: 0, stun: 0, hold: 0, decide: 1, run: 0, role: '',
        rate: 6.4, goals: 0, ast: 0, wob: (si * 1.7 + ti * 3.1) % 6.28, sta: 1, f: 1, mins: 0,
      };
      M.P.push(p);
      team.idx.push(p.id);
      if (s[0] === 'GK') team.gk = p.id;
    });
    M.teams.push(team);
  });
  M.firstKick = M.rng() < 0.5 ? 0 : 1;
  kickoff(M, M.firstKick, true);
  log(M, 'Kick-off! ' + M.teams[0].name + ' v ' + M.teams[1].name, 'info', -1);
  return M;
}

function minuteOf(M) {
  const m = Math.floor((M.t / (M.halfLen * 2)) * 90) + 1;
  return M.half === 1 ? Math.min(45, m) : Math.min(90, Math.max(46, m));
}
function log(M, text, kind, ti) { M.ev.push({ min: minuteOf(M), text, kind, ti }); }
const N = p => p.pl.short;

function kickoff(M, ti, snap) {
  M.phase = 'ko'; M.pt = 0; M.restart = null; M.chain = null;
  const b = M.ball;
  b.fl = null; b.x = 52.5; b.y = 34; b.z = 0; b.vx = b.vy = 0;
  let kicker = null;
  M.P.forEach(p => {
    let nx = p.g === 'G' ? 4 : clamp(p.bx - 10, 8, 47), ny = p.by;
    if (p.ti !== ti && Math.abs(ny - 34) < 12) nx = Math.min(nx, 42);
    const [x, y] = wld(p.ti, nx, ny);
    p.tx = x; p.ty = y; p.run = 0; p.stun = 0; p.cd = 0;
    if (snap) { p.x = x; p.y = y; p.vx = p.vy = 0; }
  });
  const team = M.teams[ti].idx.map(i => M.P[i]);
  kicker = team.filter(p => p.g === 'F').sort((a, b) => b.bx - a.bx)[0] || team.filter(p => p.g === 'M').sort((a, b) => b.bx - a.bx)[0];
  const [kx, ky] = wld(ti, 52, 34.6);
  kicker.tx = kx; kicker.ty = ky;
  if (snap) { kicker.x = kx; kicker.y = ky; }
  M.kicker = kicker.id;
  b.owner = -1; M.poss = ti; b.last = ti;
}

function startSecondHalf(M) {
  M.half = 2; M.t = M.halfLen;
  kickoff(M, 1 - M.firstKick, true);
  log(M, 'Second half under way', 'info', -1);
}

function step(M) {
  if (M.phase === 'ht' || M.phase === 'ft') return;
  M.t += DT; M.pt += DT;
  const b = M.ball;
  const shotLive = b.fl && b.fl.kind === 'shot';
  if (M.t >= M.halfLen * M.half && M.phase !== 'goal' && !shotLive) {
    if (M.half === 1) { M.phase = 'ht'; log(M, 'Half-time: ' + scoreLine(M), 'whistle', -1); }
    else finish(M);
    return;
  }
  if (M.phase === 'goal') {
    celebrate(M);
    if (M.pt > 3.2) kickoff(M, 1 - M.P[M.scorer].ti, false);
  } else if (M.phase === 'ko') {
    if (M.pt > 1.4) {
      M.phase = 'play';
      give(M, M.P[M.kicker]);
      M.P[M.kicker].decide = 0.05;
    }
  } else if (M.phase === 'dead') {
    restartStep(M);
  } else {
    if (M.t >= M.shapeAt) { shape(M); M.shapeAt = M.t + 0.25; }
    if (b.fl) flightStep(M);
    else if (b.owner >= 0) carrierStep(M);
    else looseStep(M);
    M.st.poss[M.poss] += DT;
  }
  move(M);
}

function scoreLine(M) { return M.teams[0].short + ' ' + M.score[0] + '–' + M.score[1] + ' ' + M.teams[1].short; }

// ---------- team shape ----------
function shape(M) {
  const b = M.ball;
  let bxw = b.x, byw = b.y;
  if (b.fl) { bxw = b.fl.x1; byw = b.fl.y1; }
  const owner = b.owner >= 0 ? M.P[b.owner] : null;
  for (let ti = 0; ti < 2; ti++) {
    const inPoss = M.poss === ti && (owner || b.fl);
    const [bx, by] = nrm(ti, bxw, byw);
    const opp = M.teams[1 - ti].idx.map(i => M.P[i]);
    let offX = 52.5;
    opp.forEach(o => { if (o.g !== 'G') { const ox = nrm(ti, o.x, o.y)[0]; if (ox > offX) offX = ox; } });
    const tac = M.teams[ti].tac;
    const shift = (bx - 52.5) * 0.52 + (inPoss ? 7 + 4.5 * tac.m : -5 + 3 * tac.m + (tac.press - 1) * 3);
    const wide = inPoss && bx > 80 && Math.abs(by - 34) > 14;
    for (const id of M.teams[ti].idx) {
      const p = M.P[id];
      p.role = '';
      if (b.owner === id || p.run > 0) continue;
      if (p.g === 'G') {
        const gx = clamp(1.5 + Math.max(0, bx - 25) * 0.11, 1.5, inPoss ? 16 : 9);
        const [x, y] = wld(ti, gx, 34 + (by - 34) * 0.16);
        p.tx = x; p.ty = y;
        continue;
      }
      const k = p.g === 'D' ? 0.82 : p.g === 'M' ? 0.95 : 1.02;
      let nx = p.bx + shift * k;
      let ny = 34 + (p.by - 34) * (inPoss ? 1.12 : tac.m < 0 ? 0.6 : 0.72) + (by - 34) * (inPoss ? 0.16 : 0.4);
      if (!inPoss) nx = lerp(nx, bx, 0.1);
      if (inPoss) {
        if (p.g === 'F') nx = Math.max(nx, Math.min(offX - 0.8, 97));
        if (wide && (p.slot === 'ST' || p.slot === 'CAM')) { nx = 92 + (p.si % 3) * 2.2; ny = 34 + (p.by - 34) * 0.5 + (p.si % 2 ? 3 : -3); p.role = 'box'; }
        // midfielders join the attack: attacking mids push up, and one other midfielder at a time makes a late run into the box
        if (bx > 60 && p.g === 'M') {
          p.role = 'sup';
          nx = Math.max(nx, bx - (p.slot === 'DM' ? 18 : 11) + tac.m * 2);
          if (p.slot === 'CAM' || p.slot === 'LAM' || p.slot === 'RAM' || p.slot === 'LM' || p.slot === 'RM') nx = Math.max(nx, Math.min(offX - 1, 84 + tac.m * 2));
          const turn = Math.floor(M.t / 6) + ti;
          if (bx > 72 && (p.si + turn) % 2 === 0 && p.slot !== 'DM') { nx = Math.max(nx, Math.min(offX - 0.8, 90)); ny = 34 + (ny - 34) * 0.45; p.role = 'box'; }
        }
        if ((p.slot === 'LB' || p.slot === 'RB' || p.slot === 'LWB' || p.slot === 'RWB') && bx > 55 - tac.m * 8 && Math.sign(p.by - 34) === Math.sign(by - 34)) nx += 9 + tac.m * 3;
        nx = Math.min(nx, Math.max(offX - 0.4, bx - 1));
        if (p.g === 'D' && p.slot === 'CB') nx = Math.min(nx, bx - 8, 62);
      } else {
        // pick up the nearest attacker in your zone, goal side
        let best = null, bd = 11;
        opp.forEach(o => {
          if (o.g === 'G') return;
          const [ox, oy] = nrm(ti, o.x, o.y);
          const d = hyp(ox - nx, oy - ny);
          if (d < bd) { bd = d; best = [ox, oy]; }
        });
        if (best) { nx = lerp(nx, best[0] - 2.2, 0.55); ny = lerp(ny, best[1] + (34 - best[1]) * 0.1, 0.55); }
        if (p.g === 'D') nx = Math.max(nx, Math.min(bx - 3, 7));
        if (tac.m < 0 && p.g === 'M') nx = Math.min(nx, Math.max(bx - 6, 20)); // a defensive team keeps midfielders goal-side of the ball
      }
      nx += Math.sin(M.t * 0.6 + p.wob) * 1.3;
      ny += Math.cos(M.t * 0.5 + p.wob * 1.3) * 1.1;
      const [x, y] = wld(ti, clamp(nx, 3, 101), clamp(ny, 2, 66));
      p.tx = x; p.ty = y;
    }
  }
  // pressing and chasing
  if (owner && !b.fl) {
    const def = M.teams[1 - owner.ti].idx.map(i => M.P[i]).filter(p => p.g !== 'G' && p.stun <= 0);
    if (owner.g !== 'G') {
      def.sort((a, c) => hyp(a.x - owner.x, a.y - owner.y) - hyp(c.x - owner.x, c.y - owner.y));
      const dirx = owner.ti === 0 ? 1 : -1; // goal side of the carrier
      const [ox, oy] = nrm(owner.ti, owner.x, owner.y);
      const deep = ox > 72;
      const pr = M.teams[1 - owner.ti].tac.press;
      const high = pr === 2 && ox < 52.5;
      const n = deep || high ? 3 : pr === 0 && ox < 60 ? 1 : 2;
      const reach = (deep ? 14 : 12) + (pr - 1) * 3;
      def.slice(0, n).forEach((p, i) => {
        if (i > 0 && hyp(p.x - owner.x, p.y - owner.y) > reach) return;
        p.tx = owner.x + dirx * 0.9 + owner.vx * 0.25; p.ty = owner.y + owner.vy * 0.25; p.role = 'press';
      });
      if (ox > 93 && Math.abs(oy - 34) < 12) {
        const gk = M.P[M.teams[1 - owner.ti].gk];
        gk.tx = lerp(gk.x, owner.x, 0.8); gk.ty = lerp(gk.y, owner.y, 0.8); gk.role = 'press';
      }
    }
  } else if (!owner && !b.fl) {
    for (let ti = 0; ti < 2; ti++) {
      const ps = M.teams[ti].idx.map(i => M.P[i]).filter(p => p.g !== 'G' || inOwnBox(p, b.x, b.y));
      ps.sort((a, c) => hyp(a.x - b.x, a.y - b.y) - hyp(c.x - b.x, c.y - b.y));
      ps.slice(0, 2).forEach((p, i) => {
        if (i === 1 && hyp(p.x - b.x, p.y - b.y) > 7) return;
        p.tx = b.x + b.vx * 0.35; p.ty = b.y + b.vy * 0.35; p.role = 'chase';
      });
    }
  }
}

function inOwnBox(p, x, y) {
  const [nx, ny] = nrm(p.ti, x, y);
  return nx < 16.5 && Math.abs(ny - 34) < 20.16;
}

function move(M) {
  const b = M.ball;
  const tire = 180 / M.halfLen;
  for (const p of M.P) {
    const own = b.owner === p.id;
    const busy = own || p.run > 0 || p.role === 'press' || p.role === 'chase' || p.role === 'box' || p.role === 'sup';
    if (p.g !== 'G' && M.phase !== 'goal') {
      const T = M.teams[p.ti];
      p.sta = Math.max(0.2, p.sta - DT * tire * (0.0007 + (busy ? 0.0013 : 0)) * (p.pl.trait === 'E' ? 0.6 : 1) * (T.tac.press === 2 ? 1.15 : T.tac.press === 0 ? 0.9 : 1));
      p.f = 0.8 + 0.2 * p.sta;
    }
    p.mins += DT;
    const top = 4.9 + p.a.pac * p.f * 0.038;
    let spd = top;
    if (!(busy || M.phase === 'goal')) spd *= 0.74;
    if (own) spd = top * (0.78 + p.a.dri * 0.0012);
    if (p.stun > 0) { spd *= 0.3; p.stun -= DT; }
    if (p.cd > 0) p.cd -= DT;
    if (p.run > 0) p.run -= DT;
    const dx = p.tx - p.x, dy = p.ty - p.y, d = hyp(dx, dy);
    const ds = Math.min(spd, d * 2.2);
    const wx = d > 0.01 ? (dx / d) * ds : 0, wy = d > 0.01 ? (dy / d) * ds : 0;
    let ax = wx - p.vx, ay = wy - p.vy;
    const am = hyp(ax, ay), lim = (own ? 9 : 11) * DT;
    if (am > lim) { ax *= lim / am; ay *= lim / am; }
    p.vx += ax; p.vy += ay;
    p.x += p.vx * DT; p.y += p.vy * DT;
  }
  // keep team-mates from standing on each other
  const P = M.P;
  for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) {
    const a = P[i], c = P[j];
    const dx = c.x - a.x, dy = c.y - a.y, d = hyp(dx, dy);
    const min = a.ti === c.ti ? 1.6 : 0.9;
    if (d < min && d > 0.001) {
      const push = (min - d) * 0.5;
      const ux = dx / d, uy = dy / d;
      if (b.owner !== a.id) { a.x -= ux * push; a.y -= uy * push; }
      if (b.owner !== c.id) { c.x += ux * push; c.y += uy * push; }
    }
  }
}

// ---------- on the ball ----------
function give(M, p) {
  const b = M.ball;
  const turnover = M.poss !== p.ti;
  b.owner = p.id; b.fl = null; b.vx = b.vy = 0; b.z = 0;
  M.poss = p.ti; b.last = p.ti;
  p.hold = 0;
  p.decide = (p.g === 'G' ? 1.0 : 0.3) + (100 - p.a.dri) * 0.006 + M.rng() * 0.35;
  const [nx, ny] = nrm(p.ti, p.x, p.y);
  const [tx, ty] = wld(p.ti, clamp(nx + 1.5, 1, 104), clamp(ny, 1, 67));
  p.tx = tx; p.ty = ty; p.run = 0;
  if (turnover) M.chain = null;
  M.shapeAt = 0;
}

function nearestOpp(M, ti, x, y) {
  let d = 99, who = null;
  for (const id of M.teams[1 - ti].idx) {
    const q = M.P[id];
    const e = hyp(q.x - x, q.y - y);
    if (e < d) { d = e; who = q; }
  }
  return { d, who };
}

function carrierStep(M) {
  const b = M.ball, c = M.P[b.owner];
  c.hold += DT;
  const sp = hyp(c.vx, c.vy);
  const fx = c.ti === 0 ? 1 : -1;
  const ux = sp > 0.4 ? c.vx / sp : fx, uy = sp > 0.4 ? c.vy / sp : 0;
  b.x = c.x + ux * 0.75; b.y = c.y + uy * 0.75; b.z = 0;
  c.tx = clamp(c.tx, 1, PL - 1); c.ty = clamp(c.ty, 1, PW - 1);
  if (c.hold >= c.decide) { decide(M, c); return; }
  if (c.g === 'G') return;
  for (const id of M.teams[1 - c.ti].idx) {
    const q = M.P[id];
    if (q.cd > 0 || q.stun > 0) continue;
    if (q.g === 'G') {
      if (inOwnBox(q, c.x, c.y) && hyp(q.x - c.x, q.y - c.y) < 2.2 && M.rng() < 2.5 * DT) { smother(M, q, c); return; }
      continue;
    }
    if (hyp(q.x - c.x, q.y - c.y) < 2.0 && M.rng() < 3.0 * DT) { tackle(M, q, c); return; }
  }
}

function laneOpps(M, ti, x0, y0, x1, y1, lofted, passer) {
  const d = hyp(x1 - x0, y1 - y0), ux = (x1 - x0) / d, uy = (y1 - y0) / d;
  const out = [];
  for (const id of M.teams[1 - ti].idx) {
    const q = M.P[id];
    const [qx, qy] = nrm(ti, q.x, q.y);
    const along = (qx - x0) * ux + (qy - y0) * uy, t = along / d;
    if (t < 0.04 || t > 1.12) continue;
    if (lofted && t < 0.82) continue;
    if (q.g === 'G' && !(x1 > 88.5 && Math.abs(y1 - 34) < 20)) continue;
    const ld = t > 1 ? hyp(qx - x1, qy - y1) : Math.abs((qx - x0) * uy - (qy - y0) * ux);
    const reach = 1.0 + Math.min(t, 1) * d * 0.08 * (q.a.pac / 80);
    let r = Math.exp(-((ld / reach) ** 2)) * (0.2 + q.a.def / 150) * (1.75 - passer.a.pas / 95);
    if (q.g === 'G') r = Math.exp(-((ld / 3) ** 2)) * 0.8;
    if (q.stun > 0) r *= 0.3;
    if (r > 0.02) out.push({ q, r, t, px: t > 1 ? x1 : x0 + ux * along, py: t > 1 ? y1 : y0 + uy * along });
  }
  return out.sort((a, c) => a.t - c.t);
}

function misRate(c, d, press) {
  return clamp(0.016 + d * 0.0024 + (press < 2 ? 0.06 : 0) - (c.a.pas - 80) * 0.002, 0.008, 0.3);
}

function decide(M, c) {
  const ti = c.ti, rng = M.rng;
  if (c.g === 'G') { gkDistribute(M, c); return; }
  const [cx, cy] = nrm(ti, c.x, c.y);
  const press = nearestOpp(M, ti, c.x, c.y).d;
  const L = lossCost(cx);
  const opts = [];
  const throwIn = c.throwIn; c.throwIn = false;
  if (cx > 72 && !throwIn) {
    const g = goalProb(M, c, cx, cy, false, press);
    opts.push({ k: 'shot', u: g * (c.g === 'F' ? 1.9 : 2.6) + (cx > 88.5 ? 0.015 : 0) });
  }
  for (const id of M.teams[ti].idx) {
    if (id === c.id) continue;
    const m = M.P[id];
    let [mx, my] = nrm(ti, m.x + m.vx * 0.45, m.y + m.vy * 0.45);
    mx = clamp(mx, 1.5, 103.5); my = clamp(my, 1.5, 66.5);
    const d = hyp(mx - cx, my - cy);
    if (d < 5 || d > (throwIn ? 24 : 52)) continue;
    if (m.g === 'G' && (cx > 42 || mx > cx)) continue;
    const lofted = d > 26;
    const lane = laneOpps(M, ti, cx, cy, mx, my, lofted, c);
    let ps = 1 - misRate(c, d, press);
    lane.forEach(o => { ps *= 1 - o.r; });
    const rp = nearestOpp(M, ti, ...wld(ti, mx, my)).d;
    // a free team-mate, or one arriving late in the box, is a better ball than a tightly marked one
    const V = posVal(mx, my) * (rp < 2 ? 0.55 : rp < 4 ? 0.8 : rp > 6 ? 1.3 : 1) * (m.role === 'box' && m.g !== 'F' ? 1.35 : 1);
    opts.push({ k: 'pass', m, mx, my, u: ps * V - (1 - ps) * L + (mx - cx) * 0.0006 * (1 + 0.8 * M.teams[ti].tac.m) });
  }
  if (!throwIn) {
    // dribble: try straight on and two angles, take the one with most room
    let best = null;
    for (const a of [0, 0.6, -0.6, 1.1, -1.1]) {
      const dx = Math.cos(a), dy = Math.sin(a);
      const ex = clamp(cx + dx * 7, 1, 104), ey = clamp(cy + dy * 7, 2, 66);
      let room = 12;
      for (const id of M.teams[1 - ti].idx) {
        const q = M.P[id];
        const [qx, qy] = nrm(ti, q.x, q.y);
        const along = (qx - cx) * dx + (qy - cy) * dy;
        if (along < -1 || along > 12) continue;
        const side = Math.abs((qx - cx) * dy - (qy - cy) * dx);
        room = Math.min(room, along + side * 1.6);
      }
      const pd = room > 7 ? 0.97 : clamp(0.97 - ((7 - room) / 7) * (0.62 - (c.a.dri - 75) * 0.012), 0.2, 0.97);
      const u = (pd * posVal(ex, ey) - (1 - pd) * L + 0.001) * (cx > 82 ? 0.75 : 1); // crowded near goal: look for a pass
      if (!best || u > best.u) best = { k: 'drib', u, ex, ey };
    }
    opts.push(best);
  }
  if (cx > 80 && Math.abs(cy - 34) > 11 && !throwIn) {
    const ct = crossTarget(M, c);
    if (ct) opts.push(ct);
  }
  const temp = 0.005 + (100 - c.a.pas) * 0.00035;
  let pick = null, bu = -1e9;
  for (const o of opts) { const u = o.u + gumbel(rng) * temp; if (u > bu) { bu = u; pick = o; } }
  if (!pick) { c.decide = c.hold + 0.3; return; }
  if (pick.k === 'shot') shoot(M, c, {});
  else if (pick.k === 'pass') pass(M, c, pick.mx, pick.my, pick.m);
  else if (pick.k === 'cross') cross(M, c, pick);
  else {
    const [x, y] = wld(ti, pick.ex, pick.ey);
    c.tx = x; c.ty = y; M.dbg.drib[ti]++;
    c.decide = c.hold + 0.4 + rng() * 0.45;
  }
}

function launch(M, fl) {
  const b = M.ball;
  b.owner = -1; b.fl = fl; fl.t = 0;
  fl.x0 = b.x; fl.y0 = b.y;
}

function pass(M, c, mx, my, m, kindOverride) {
  const ti = c.ti, rng = M.rng;
  const [cx, cy] = nrm(ti, c.x, c.y);
  const d = hyp(mx - cx, my - cy);
  const press = nearestOpp(M, ti, c.x, c.y).d;
  const lofted = d > 26 || kindOverride === 'long';
  let ex = mx, ey = my, res = 'recv', to = m.id;
  M.st.passes[ti]++;
  if (rng() < misRate(c, d, press)) {
    M.dbg.mis[ti]++;
    const a = rng() * 6.283, e = 3 + rng() * 6;
    ex += Math.cos(a) * e; ey += Math.sin(a) * e; res = 'loose'; to = -1;
  } else {
    for (const o of laneOpps(M, ti, cx, cy, mx, my, lofted, c)) {
      if (rng() < o.r) { M.dbg.int[ti]++; res = 'int'; to = o.q.id; ex = o.px; ey = o.py; break; }
    }
  }
  const dd = Math.max(1, hyp(ex - cx, ey - cy));
  const speed = lofted ? 13 + dd * 0.2 : 13 + dd * 0.3;
  const T = Math.max(0.3, dd / speed);
  const [x1, y1] = wld(ti, ex, ey);
  launch(M, { kind: 'pass', ti, from: c.id, x1, y1, T, h: lofted ? Math.min(8, dd * 0.13) : 0, res, to });
  if (to >= 0) { const r = M.P[to]; r.tx = x1; r.ty = y1; r.run = T + 0.3; }
  c.run = 0.5;
}

function crossTarget(M, c) {
  const ti = c.ti;
  let best = null;
  for (const id of M.teams[ti].idx) {
    const m = M.P[id];
    if (m.id === c.id || m.g === 'G') continue;
    const [mx, my] = nrm(ti, m.x, m.y);
    if (mx < 84 || Math.abs(my - 34) > 13) continue;
    const tx = Math.min(mx + 1.5, 101), ty = my;
    const free = Math.min(4, nearestOpp(M, ti, ...wld(ti, tx, ty)).d);
    const u = 0.075 * (m.a.aer / 85) * (0.45 + free / 6) + xgRaw(tx, ty) * 0.15;
    if (!best || u > best.u) best = { k: 'cross', u, m, mx: tx, my: ty };
  }
  return best;
}

function cross(M, c, ct) {
  const ti = c.ti;
  const [cx, cy] = nrm(ti, c.x, c.y);
  M.dbg.cross[ti]++;
  const err = (100 - c.a.pas) * 0.06;
  const ex = clamp(ct.mx + (M.rng() - 0.5) * err, 80, 103.5), ey = clamp(ct.my + (M.rng() - 0.5) * err * 1.4, 14, 54);
  const d = hyp(ex - cx, ey - cy);
  const [x1, y1] = wld(ti, ex, ey);
  launch(M, { kind: 'cross', ti, from: c.id, x1, y1, T: 0.8 + d / 30, h: 5, to: ct.m.id });
  const m = ct.m; m.tx = x1; m.ty = y1; m.run = 0.8 + d / 30 + 0.2;
  M.chain = { ti, passer: c.id, t: M.t };
  c.run = 0.5;
}

function gkDistribute(M, gk) {
  const ti = gk.ti, rng = M.rng;
  const mates = M.teams[ti].idx.map(i => M.P[i]).filter(p => p.g !== 'G');
  const open = mates.map(m => ({ m, free: nearestOpp(M, ti, m.x, m.y).d, nx: nrm(ti, m.x, m.y)[0] }));
  const shortOpts = open.filter(o => o.m.g === 'D' && o.free > 6 && o.nx < 40);
  let pick;
  if (shortOpts.length && rng() < 0.45 + gk.a.pas * 0.004) pick = shortOpts[Math.floor(rng() * shortOpts.length)];
  else {
    const longs = open.filter(o => o.m.g !== 'D').sort((a, c) => c.free + c.nx * 0.05 - (a.free + a.nx * 0.05));
    pick = longs[Math.floor(rng() * Math.min(3, longs.length))] || open[0];
  }
  const [mx, my] = nrm(ti, pick.m.x, pick.m.y);
  pass(M, gk, clamp(mx + 2, 2, 103), my, pick.m, pick.m.g === 'D' ? undefined : 'long');
}

function goalProb(M, s, x, y, header, press, extra) {
  const gk = M.P[M.teams[1 - s.ti].gk];
  const sk = header ? s.a.aer : s.a.sho;
  const q = Math.exp((sk - 82) / 16) * Math.exp(-(gk.a.kee - 86) / 15);
  const pm = press < 1.2 ? 0.55 : press < 2.5 ? 0.78 : 1;
  const base = extra === 'fk' ? 0.07 : xgRaw(x, y) * (header ? 0.55 : 1);
  return clamp(base * q * pm, 0.004, 0.6);
}

function shoot(M, s, o) {
  const ti = s.ti, rng = M.rng;
  const [sx, sy] = nrm(ti, s.x, s.y);
  const press = o.pen || o.fk ? 9 : nearestOpp(M, ti, s.x, s.y).d;
  let g;
  if (o.pen) {
    const gk = M.P[M.teams[1 - ti].gk];
    g = clamp(0.76 * Math.exp((s.a.sho - 82) / 40) * Math.exp(-(gk.a.kee - 84) / 50), 0.6, 0.92);
  } else g = goalProb(M, s, sx, sy, o.header, press, o.fk ? 'fk' : '');
  M.st.shots[ti]++; M.dbg.xg[ti] += g;
  const xs = M.ball.x, ys = M.ball.y;
  let res, gy, gx = 105.6, h;
  // block
  if (!o.pen && !o.fk) {
    const d = hyp(PL - sx, 34 - sy), ux = (PL - sx) / d, uy = (34 - sy) / d;
    for (const id of M.teams[1 - ti].idx) {
      const q = M.P[id];
      if (q.g === 'G') continue;
      const [qx, qy] = nrm(ti, q.x, q.y);
      const along = (qx - sx) * ux + (qy - sy) * uy;
      if (along < 0.6 || along > Math.min(9, d * 0.7)) continue;
      const side = Math.abs((qx - sx) * uy - (qy - sy) * ux);
      if (side < 1.3 && rng() < 0.42 * (q.a.def / 85)) {
        const [x1, y1] = wld(ti, qx - ux * 0.4, qy - uy * 0.4);
        launch(M, { kind: 'shot', ti, from: s.id, x1, y1, T: Math.max(0.12, along / 26), h: 0.4, res: 'block', to: q.id, g });
        M.ball.x = xs; M.ball.y = ys;
        return;
      }
    }
  }
  const onT = clamp(g + 0.2 + (s.a.sho - 75) * 0.004, g + 0.08, 0.93);
  const u = rng();
  if (u < g) { res = 'goal'; gy = 34 + (rng() < 0.5 ? -1 : 1) * (1.2 + rng() * 2.2); h = rng() * 2; }
  else if (u < onT) { res = 'save'; gy = 34 + (rng() - 0.5) * 5.6; h = rng() * 1.8; gx = 104.2; }
  else if (rng() < 0.13) { res = 'post'; gy = 34 + (rng() < 0.5 ? -HG : HG); h = 1; gx = 105; }
  else { res = 'wide'; const over = rng() < 0.4; gy = over ? 34 + (rng() - 0.5) * 7 : 34 + (rng() < 0.5 ? -1 : 1) * (4.3 + rng() * 6); h = over ? 4 : 0.8; }
  const d = hyp(gx - sx, gy - sy);
  const [x1, y1] = wld(ti, gx, gy);
  launch(M, { kind: 'shot', ti, from: s.id, x1, y1, T: Math.max(0.25, d / (23 + s.a.sho * 0.06)), h, res, g, pen: o.pen, header: o.header });
  // the keeper goes for it
  const gk = M.P[M.teams[1 - ti].gk];
  const [kx, ky] = wld(ti, 104, clamp(gy, 30, 38));
  gk.tx = kx; gk.ty = ky; gk.run = 1.2;
}

function flightStep(M) {
  const b = M.ball, fl = b.fl;
  fl.t += DT;
  const k = Math.min(1, fl.t / fl.T);
  b.x = lerp(fl.x0, fl.x1, k); b.y = lerp(fl.y0, fl.y1, k);
  b.z = fl.h * 4 * k * (1 - k);
  if (k >= 1) resolve(M, fl);
}

function resolve(M, fl) {
  const b = M.ball, rng = M.rng;
  b.fl = null; b.z = 0;
  const dirx = (fl.x1 - fl.x0) / Math.max(0.1, hyp(fl.x1 - fl.x0, fl.y1 - fl.y0));
  const diry = (fl.y1 - fl.y0) / Math.max(0.1, hyp(fl.x1 - fl.x0, fl.y1 - fl.y0));
  const from = M.P[fl.from];
  if (fl.kind === 'pass') {
    if (fl.res !== 'loose' && fl.to >= 0) {
      const r = M.P[fl.to];
      if (hyp(r.x - b.x, r.y - b.y) < 3.2) {
        if (fl.res === 'recv') {
          M.st.passOk[fl.ti]++; from.rate += 0.012;
          M.chain = { ti: fl.ti, passer: fl.from, t: M.t };
        } else { r.rate += 0.12; from.rate -= 0.05; }
        give(M, r);
        return;
      }
    }
    from.rate -= 0.04;
    looseBall(M, dirx * 5, diry * 5, fl.ti);
    return;
  }
  if (fl.kind === 'cross') { resolveCross(M, fl); return; }
  if (fl.kind === 'clear') { looseBall(M, dirx * 6, diry * 6, fl.ti); return; }
  if (fl.kind === 'shot') resolveShot(M, fl);
}

function looseBall(M, vx, vy, lastTi) {
  const b = M.ball;
  b.owner = -1; b.fl = null; b.vx = vx; b.vy = vy; b.last = lastTi;
  if (b.x < 0 || b.x > PL || b.y < 0 || b.y > PW) outOfPlay(M);
  M.shapeAt = 0;
}

function looseStep(M) {
  const b = M.ball;
  b.x += b.vx * DT; b.y += b.vy * DT;
  const f = 1 - 1.5 * DT;
  b.vx *= f; b.vy *= f;
  if (b.x < 0 || b.x > PL || b.y < 0 || b.y > PW) { outOfPlay(M); return; }
  let best = null, bd = 99;
  for (const p of M.P) {
    if (p.stun > 0) continue;
    const lim = p.g === 'G' && inOwnBox(p, b.x, b.y) ? 1.9 : 1.15;
    const d = hyp(p.x - b.x, p.y - b.y);
    if (d < lim && d < bd) { bd = d; best = p; }
  }
  if (best && hyp(b.vx, b.vy) < 16) give(M, best);
}

function resolveCross(M, fl) {
  const b = M.ball, rng = M.rng, ti = fl.ti;
  const [ex, ey] = nrm(ti, b.x, b.y);
  const gk = M.P[M.teams[1 - ti].gk];
  if (ex > 98 && Math.abs(ey - 34) < 10 && rng() < 0.22 + (gk.a.kee - 80) * 0.01) {
    gk.x = lerp(gk.x, b.x, 0.7); gk.y = lerp(gk.y, b.y, 0.7);
    give(M, gk);
    log(M, N(gk) + ' comes and claims it', 'info', gk.ti);
    return;
  }
  const att = M.P[fl.to];
  const near = nearestOpp(M, ti, b.x, b.y);
  if (hyp(att.x - b.x, att.y - b.y) > 3.2) {
    if (near.d < 2.5) clearance(M, near.who); else looseBall(M, 0, 0, ti);
    return;
  }
  const pDef = near.d < 2.6 ? clamp(0.5 + (near.who.a.aer - att.a.aer) / 55, 0.15, 0.85) : 0;
  if (rng() < pDef) { near.who.rate += 0.1; clearance(M, near.who); return; }
  att.x = lerp(att.x, b.x, 0.6); att.y = lerp(att.y, b.y, 0.6);
  M.ball.owner = -1;
  shoot(M, att, { header: true });
}

function clearance(M, d) {
  const rng = M.rng;
  const [nx, ny] = nrm(d.ti, M.ball.x, M.ball.y);
  const ex = nx + 14 + rng() * 16, ey = clamp(ny + (rng() - 0.5) * 40, -3, 71);
  const [x1, y1] = wld(d.ti, ex, ey);
  launch(M, { kind: 'clear', ti: d.ti, from: d.id, x1, y1, T: 1.0, h: 6 });
}

function resolveShot(M, fl) {
  const b = M.ball, rng = M.rng, ti = fl.ti, s = M.P[fl.from];
  const gk = M.P[M.teams[1 - ti].gk];
  const big = fl.g > 0.25;
  if (fl.res === 'block') {
    const q = M.P[fl.to];
    q.rate += 0.1;
    log(M, N(s) + "'s shot is blocked by " + N(q), 'chance', ti);
    if (rng() < 0.3) { setRestart(M, 'corner', ti, b.x, b.y); return; }
    looseBall(M, (rng() - 0.5) * 12, (rng() - 0.5) * 12, 1 - ti);
    return;
  }
  if (fl.res === 'goal') { M.st.onT[ti]++; goal(M, s, fl); return; }
  if (fl.res === 'save') {
    M.st.onT[ti]++; M.st.saves[1 - ti]++;
    s.rate += 0.1; gk.rate += 0.3 + fl.g;
    gk.x = lerp(gk.x, b.x, 0.85); gk.y = lerp(gk.y, b.y, 0.85);
    const lines = big ? ['What a save by ' + N(gk) + '!', N(gk) + ' denies ' + N(s) + '!', 'Huge stop from ' + N(gk) + '!']
      : [N(s) + ' shoots… saved by ' + N(gk), N(gk) + ' gathers ' + N(s) + "'s effort"];
    log(M, fl.pen ? N(gk) + ' SAVES the penalty from ' + N(s) + '!' : lines[Math.floor(rng() * lines.length)], big || fl.pen ? 'save' : 'chance', ti);
    const u = rng();
    if (u < 0.5) { give(M, gk); gk.decide = 1.4 + rng(); }
    else if (u < 0.78) setRestart(M, 'corner', ti, b.x, b.y);
    else {
      const [nx, ny] = nrm(ti, b.x, b.y);
      b.x = wld(ti, 103, ny)[0]; b.y = wld(ti, 103, ny)[1];
      looseBall(M, ...(() => { const [x1, y1] = wld(ti, 94 - rng() * 6, 34 + (rng() - 0.5) * 22); const dx = x1 - b.x, dy = y1 - b.y, d = hyp(dx, dy); return [dx / d * 9, dy / d * 9]; })(), 1 - ti);
    }
    return;
  }
  if (fl.res === 'post') {
    log(M, N(s) + ' hits the ' + (rng() < 0.5 ? 'post' : 'bar') + '!', 'chance', ti);
    const [x1, y1] = wld(ti, 95 - rng() * 6, 34 + (rng() - 0.5) * 18);
    const dx = x1 - b.x, dy = y1 - b.y, d = hyp(dx, dy);
    b.x = wld(ti, 104.5, nrm(ti, b.x, b.y)[1])[0];
    looseBall(M, dx / d * 10, dy / d * 10, ti);
    return;
  }
  const misses = big ? [N(s) + ' misses a big chance!', 'Oh! ' + N(s) + ' should have scored'] : [N(s) + ' fires wide', N(s) + ' shoots over the bar', 'Off target from ' + N(s)];
  log(M, fl.pen ? N(s) + ' misses the penalty!' : misses[Math.floor(rng() * misses.length)], big || fl.pen ? 'chance' : 'info', ti);
  setRestart(M, 'gk', 1 - ti, b.x, b.y);
}

function goal(M, s, fl) {
  const ti = s.ti;
  M.score[ti]++;
  s.goals++; s.rate += 1.1;
  let ast = null;
  if (!fl.pen && M.chain && M.chain.ti === ti && M.t - M.chain.t < 9 && M.chain.passer !== s.id) {
    ast = M.P[M.chain.passer]; ast.ast++; ast.rate += 0.6;
  }
  M.P[M.teams[1 - ti].gk].rate -= 0.25;
  M.goals.push({ ti, pid: s.id, min: minuteOf(M), ast: ast ? ast.id : -1, pen: !!fl.pen, header: !!fl.header });
  const how = fl.pen ? ' (pen)' : fl.header ? ' with a header' : '';
  log(M, 'GOAL! ' + s.pl.name + how + (ast ? ', set up by ' + N(ast) : '') + '. ' + scoreLine(M), 'goal', ti);
  M.phase = 'goal'; M.pt = 0; M.scorer = s.id;
  const b = M.ball; b.fl = null; b.owner = -1; b.vx = b.vy = 0;
  b.x = ti === 0 ? 106.5 : -1.5;
}

function celebrate(M) {
  const s = M.P[M.scorer];
  const [cx, cy] = wld(s.ti, 99, s.y < 34 === (s.ti === 0) ? 4 : 64);
  s.tx = cx; s.ty = cy;
  M.teams[s.ti].idx.forEach(id => {
    const p = M.P[id];
    if (p.id === s.id || p.g === 'G') return;
    const [nx] = nrm(p.ti, p.x, p.y);
    if (nx > 60 || p.g === 'F') { p.tx = s.x + Math.cos(p.wob) * 2; p.ty = s.y + Math.sin(p.wob) * 2; }
  });
  M.teams[1 - s.ti].idx.forEach(id => {
    const p = M.P[id];
    const [x, y] = wld(p.ti, p.g === 'G' ? 4 : clamp(p.bx - 8, 8, 46), p.by);
    p.tx = x; p.ty = y;
  });
}

function smother(M, gk, c) {
  gk.cd = 1.2;
  if (M.rng() < clamp(0.45 + (gk.a.kee - c.a.dri) / 60, 0.2, 0.8)) {
    gk.rate += 0.25; give(M, gk); gk.decide = 1.3;
    log(M, N(gk) + ' dives at the feet of ' + N(c), 'save', gk.ti);
  } else { gk.stun = 1.0; }
}

function tackle(M, q, c) {
  const rng = M.rng;
  q.cd = 1.3;
  const [cx, cy] = nrm(c.ti, c.x, c.y);
  const inBox = cx > 88.5 && Math.abs(cy - 34) < 20.16;
  if (rng() < (0.055 + (q.a.def < 60 ? 0.05 : 0)) * (inBox ? 0.35 : 1)) {
    M.st.fouls[q.ti]++;
    if (cx > 88.5 && Math.abs(cy - 34) < 20.16) {
      log(M, 'PENALTY! ' + N(q) + ' brings down ' + N(c), 'pen', c.ti);
      setRestart(M, 'pen', c.ti, ...wld(c.ti, 94, 34));
    } else {
      log(M, 'Free kick: ' + N(q) + ' fouls ' + N(c), 'info', c.ti);
      setRestart(M, 'fk', c.ti, c.x, c.y);
    }
    return;
  }
  const pw = clamp(0.5 + (q.a.def * q.f - c.a.dri * c.f) / 45, 0.18, 0.85);
  if (rng() < pw) {
    M.st.tackles[q.ti]++; M.dbg.tackleLost[c.ti]++; q.rate += 0.15; c.rate -= 0.06;
    if (q.a.def >= 88 && rng() < 0.25) log(M, 'Great tackle by ' + N(q), 'info', q.ti);
    if (rng() < 0.6) give(M, q);
    else { const a = rng() * 6.283; looseBall(M, Math.cos(a) * 6, Math.sin(a) * 6, q.ti); }
  } else {
    q.stun = 0.8; c.rate += 0.06;
    if (c.a.dri >= 90 && rng() < 0.15) log(M, N(c) + ' skips past ' + N(q), 'info', c.ti);
  }
}

// ---------- restarts ----------
function outOfPlay(M) {
  const b = M.ball, last = b.last;
  if (b.y < 0 || b.y > PW) { setRestart(M, 'throw', 1 - last, clamp(b.x, 1, PL - 1), b.y < 0 ? 0.3 : PW - 0.3); return; }
  const defTi = b.x < 0 ? 0 : 1;
  if (last === defTi) setRestart(M, 'corner', 1 - defTi, b.x, b.y);
  else setRestart(M, 'gk', defTi, b.x, b.y);
}

function setRestart(M, kind, ti, x, y) {
  const b = M.ball, rng = M.rng;
  M.phase = 'dead'; M.pt = 0;
  b.owner = -1; b.fl = null; b.vx = b.vy = 0; b.z = 0;
  const team = M.teams[ti].idx.map(i => M.P[i]);
  const out = team.filter(p => p.g !== 'G');
  let sx = x, sy = y, taker;
  if (kind === 'gk') {
    [sx, sy] = wld(ti, 5.5, 34 + (rng() < 0.5 ? -7 : 7));
    taker = M.P[M.teams[ti].gk];
  } else if (kind === 'corner') {
    const [, ny] = nrm(ti, x, y);
    [sx, sy] = wld(ti, 104.6, ny < 34 ? 0.6 : 67.4);
    taker = out.slice().sort((a, c) => c.a.pas - a.a.pas)[0];
    M.st.corners[ti]++;
    log(M, 'Corner to ' + M.teams[ti].name, 'info', ti);
  } else if (kind === 'pen') {
    taker = out.slice().sort((a, c) => c.a.sho - a.a.sho)[0];
  } else if (kind === 'fk') {
    const [nx, ny] = nrm(ti, x, y);
    const direct = nx > 74 && Math.abs(ny - 34) < 18;
    taker = direct ? out.slice().sort((a, c) => c.a.sho + c.a.pas - a.a.sho - a.a.pas)[0] : out.slice().sort((a, c) => hyp(a.x - x, a.y - y) - hyp(c.x - x, c.y - y))[0];
    M.restartDirect = direct;
  } else {
    taker = out.slice().sort((a, c) => hyp(a.x - x, a.y - y) - hyp(c.x - x, c.y - y))[0];
  }
  b.x = sx; b.y = sy; b.last = ti;
  M.poss = ti;
  M.restart = { kind, ti, x: sx, y: sy, taker: taker.id };
  M.shapeAt = 0;
}

function restartStep(M) {
  const R = M.restart, b = M.ball, rng = M.rng;
  const tk = M.P[R.taker];
  if (M.t >= M.shapeAt) {
    shape(M);
    M.shapeAt = M.t + 0.25;
    setPiece(M, R);
  }
  tk.tx = R.x; tk.ty = R.y; tk.run = 0.3;
  const ready = hyp(tk.x - R.x, tk.y - R.y) < 1.4;
  if ((M.pt > (R.kind === 'throw' ? 0.6 : R.kind === 'gk' ? 1.2 : 1.6) && ready) || M.pt > 4.5) {
    tk.x = R.x; tk.y = R.y; tk.vx = tk.vy = 0;
    M.phase = 'play'; M.restart = null;
    b.x = R.x; b.y = R.y;
    if (R.kind === 'pen') { shoot(M, tk, { pen: true }); return; }
    if (R.kind === 'fk' && M.restartDirect) { shoot(M, tk, { fk: true }); return; }
    give(M, tk);
    if (R.kind === 'corner') {
      const ct = crossTarget(M, tk);
      if (ct) { cross(M, tk, ct); return; }
    }
    tk.decide = 0.05;
    if (R.kind === 'throw') tk.throwIn = true;
  }
}

function setPiece(M, R) {
  if (R.kind !== 'corner' && R.kind !== 'pen') return;
  const at = M.teams[R.ti].idx.map(i => M.P[i]), df = M.teams[1 - R.ti].idx.map(i => M.P[i]);
  if (R.kind === 'pen') {
    [...at, ...df].forEach((p, i) => {
      if (p.id === R.taker || p.g === 'G') return;
      const [x, y] = wld(R.ti, 84 - (i % 4) * 2, 18 + (i * 2.4) % 32);
      p.tx = x; p.ty = y;
    });
    const gk = M.P[M.teams[1 - R.ti].gk];
    const [gx, gy] = wld(R.ti, 104.6, 34);
    gk.tx = gx; gk.ty = gy;
    return;
  }
  const spots = [[99, 30], [97, 37], [94, 33], [101, 36], [92, 40], [95, 27]];
  const box = at.filter(p => p.g !== 'G' && p.id !== R.taker).sort((a, c) => c.a.aer - a.a.aer).slice(0, 5);
  box.forEach((p, i) => { const [x, y] = wld(R.ti, spots[i][0], spots[i][1]); p.tx = x; p.ty = y; p.role = 'box'; });
  df.filter(p => p.g !== 'G').sort((a, c) => c.a.aer - a.a.aer).slice(0, 7).forEach((p, i) => {
    const m = box[i % box.length];
    p.tx = m.tx + (R.ti === 0 ? 0.8 : -0.8); p.ty = m.ty + 0.6;
  });
}

function finish(M) {
  M.phase = 'ft';
  const w = M.score[0] > M.score[1] ? 0 : M.score[1] > M.score[0] ? 1 : -1;
  M.P.forEach(p => {
    if (w === p.ti) p.rate += 0.3;
    if (w === 1 - p.ti) p.rate -= 0.2;
    if (p.g === 'D' || p.g === 'G') p.rate += M.score[1 - p.ti] === 0 ? 0.5 : -0.1 * M.score[1 - p.ti];
    p.rate = clamp(p.rate, 3, 10);
  });
  M.motm = M.P.slice().sort((a, c) => c.rate - a.rate)[0].id;
  log(M, 'Full-time: ' + scoreLine(M), 'whistle', -1);
}

function runToEnd(M) {
  let guard = 0;
  while (M.phase !== 'ft' && guard++ < 200000) {
    if (M.phase === 'ht') startSecondHalf(M);
    step(M);
  }
  return M;
}

// Penalty shoot-out after a drawn final: five each, then sudden death.
function shootout(M) {
  const rng = M.rng;
  const takers = M.teams.map(T => T.idx.map(i => M.P[i]).filter(p => p.g !== 'G').sort((a, c) => c.a.sho - a.a.sho));
  const kicks = [[], []], s = [0, 0];
  for (let r = 0; r < 40; r++) {
    for (const ti of [0, 1]) {
      const tk = takers[ti][r % takers[ti].length], gk = M.P[M.teams[1 - ti].gk];
      const p = clamp(0.76 * Math.exp((tk.a.sho - 82) / 40) * Math.exp(-(gk.a.kee - 84) / 50), 0.6, 0.92);
      const ok = rng() < p;
      kicks[ti].push({ name: tk.pl.short, ok });
      if (ok) s[ti]++;
      if (r < 5) {
        const left0 = 5 - kicks[0].length, left1 = 5 - kicks[1].length;
        if (s[0] + left0 < s[1] || s[1] + left1 < s[0]) return { s, kicks };
      }
    }
    if (r >= 4 && s[0] !== s[1]) return { s, kicks };
  }
  return { s, kicks };
}


// ---------- manager changes (half-time, or any time for the computer) ----------
function setTactics(M, ti, tac) { Object.assign(M.teams[ti].tac, tac); }

function substitute(M, ti, pid, benchId) {
  const T = M.teams[ti], p = M.P[pid];
  if (T.subs >= 3 || !T.bench.includes(benchId)) return false;
  const pl = playerById(benchId);
  const a = attrsFor(pl);
  if (T.leader || pl.trait === 'L') for (const k in a) a[k] = Math.min(99, a[k] + 1);
  T.bench = T.bench.filter(id => id !== benchId);
  T.subs++;
  const off = p.pl;
  (M.subsOff = M.subsOff || []).push({ ti, pl: off, rate: p.rate, goals: p.goals, ast: p.ast });
  Object.assign(p, { pl, a, sta: 1, f: 1, rate: 6.4, goals: 0, ast: 0, mins: 0 });
  log(M, 'Substitution: ' + pl.short + ' comes on for ' + off.short, 'sub', ti);
  return true;
}

// order: player ids (M.P indexes) for the new formation's slots
function changeFormation(M, ti, f, order) {
  const F = FORMATIONS[f], T = M.teams[ti];
  order.forEach((id, si) => {
    const p = M.P[id];
    Object.assign(p, { si, slot: F[si][0], g: SLOT_GROUP[F[si][0]], bx: F[si][1], by: F[si][2] });
  });
  T.formation = f;
  T.idx = order.slice();
  T.gk = order.find(id => M.P[id].g === 'G');
  log(M, M.teams[ti].name + ' switch to ' + f, 'info', ti);
}

// Fit players to a new formation: same position first, then same group, then anyone left.
function fitFormation(M, ti, f) {
  const F = FORMATIONS[f];
  const pool = M.teams[ti].idx.map(i => M.P[i]);
  const order = Array(11).fill(null);
  for (const pass of [0, 1, 2]) {
    F.forEach((s, si) => {
      if (order[si] != null) return;
      const g = SLOT_GROUP[s[0]];
      let k = -1, best = 1e9;
      pool.forEach((p, j) => {
        if ((g === 'G') !== (p.g === 'G')) return; // the keeper stays in goal
        if (pass === 0 ? p.slot !== s[0] : pass === 1 ? !p.pl.groups.includes(g) : false) return;
        const d = hyp(p.bx - s[1], p.by - s[2]); // nearest to the new spot
        if (d < best) { best = d; k = j; }
      });
      if (k >= 0) { order[si] = pool[k].id; pool.splice(k, 1); }
    });
  }
  return order;
}

// The computer manager's half-time: change mentality on the score, bring on fresh legs.
function cpuHalfTime(M, ti) {
  const T = M.teams[ti], d = M.score[ti] - M.score[1 - ti];
  setTactics(M, ti, { m: d < 0 ? 1 : d > 1 ? -1 : 0, press: d < 0 ? 2 : 1 });
  const tired = T.idx.map(i => M.P[i]).filter(p => p.g !== 'G').sort((a, c) => a.sta - c.sta);
  for (const p of tired) {
    if (T.subs >= 2 || p.sta > 0.82) break;
    const id = T.bench.find(b => playerById(b).groups.includes(p.g));
    if (id != null) substitute(M, ti, p.id, id);
  }
}
