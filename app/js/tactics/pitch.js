// The top-down pitch for Footy Tactics, drawn in SVG. Everything is placed in pitch metres;
// the pitch lies sideways on a wide screen and upright (attacking up) on a tall one.
import { PITCH } from './engine.js';

const NS = 'http://www.w3.org/2000/svg';
const { L, W } = PITCH;
const PAD = 2.2;
const BLIND = (110 * Math.PI) / 180;

function el(tag, attrs = {}, parent = null) {
  const node = document.createElementNS(NS, tag);
  Object.entries(attrs).forEach(([k, v]) => { if (v != null) node.setAttribute(k, String(v)); });
  if (parent) parent.append(node);
  return node;
}
const f2 = (n) => Math.round(n * 100) / 100;

export function createPitch(host, { onDown, onMove, onUp, view = { from: 0, to: L } } = {}) {
  const svg = el('svg', { class: 'ft-svg', role: 'img', 'aria-label': 'Football pitch seen from above', preserveAspectRatio: 'xMidYMid meet' });
  host.append(svg);
  const defs = el('defs', {}, svg);
  const clip = el('clipPath', { id: 'ft-clip' }, defs);
  const clipRect = el('rect', {}, clip);
  const grass = el('g', {}, svg);
  const lines = el('g', { class: 'ft-lines' }, svg);
  const under = el('g', { 'clip-path': 'url(#ft-clip)' }, svg);
  const playersLayer = el('g', {}, svg);
  const ballLayer = el('g', {}, svg);
  const over = el('g', {}, svg);
  let portrait = false;
  const nodes = {};
  let ballNode = null;
  let lastPlace = null;
  let lastOverlay = null;

  const map = (p) => (portrait ? { x: PAD + p.y, y: PAD + (L - p.x) } : { x: PAD + p.x, y: PAD + p.y });
  const unmap = (s) => (portrait ? { x: L - (s.y - PAD), y: s.x - PAD } : { x: s.x - PAD, y: s.y - PAD });
  const pts = (list) => list.map((p) => { const m = map(p); return `${f2(m.x)},${f2(m.y)}`; }).join(' ');

  function poly(parent, list, attrs) { return el('polygon', Object.assign({ points: pts(list) }, attrs), parent); }
  function line(parent, a, b, attrs) {
    const A = map(a); const B = map(b);
    return el('line', Object.assign({ x1: f2(A.x), y1: f2(A.y), x2: f2(B.x), y2: f2(B.y) }, attrs), parent);
  }
  function rect(parent, x0, y0, x1, y1, attrs) {
    return poly(parent, [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }], attrs);
  }
  function circle(parent, c, r, attrs) { const m = map(c); return el('circle', Object.assign({ cx: f2(m.x), cy: f2(m.y), r }, attrs), parent); }

  function drawStatic() {
    grass.replaceChildren(); lines.replaceChildren();
    // The camera frames the part of the pitch where the play is.
    const span = view.to - view.from + 2 * PAD;
    if (portrait) svg.setAttribute('viewBox', `0 ${f2(L - view.to)} ${W + 2 * PAD} ${f2(span)}`);
    else svg.setAttribute('viewBox', `${f2(view.from)} 0 ${f2(span)} ${W + 2 * PAD}`);
    // Keep the goal where the action is on the edge of the screen (his own when building up,
    // theirs when pressing); any spare room shows more of the rest of the pitch.
    const theirs = view.anchor === 'their';
    svg.setAttribute('preserveAspectRatio', portrait ? (theirs ? 'xMidYMin meet' : 'xMidYMax meet') : (theirs ? 'xMaxYMid meet' : 'xMinYMid meet'));
    el('rect', { x: -20, y: -20, width: 200, height: 200, fill: '#2E8B57' }, grass);
    for (let x = 0; x < L; x += 6.1) rect(grass, x, 0, Math.min(L, x + 3.05), W, { fill: '#33975F' });
    const c = map({ x: 0, y: 0 }); const d = map({ x: L, y: W });
    clipRect.setAttribute('x', Math.min(c.x, d.x)); clipRect.setAttribute('y', Math.min(c.y, d.y));
    clipRect.setAttribute('width', Math.abs(d.x - c.x)); clipRect.setAttribute('height', Math.abs(d.y - c.y));
    const s = { fill: 'none', stroke: '#FFFFFF', 'stroke-width': 0.22, 'stroke-opacity': 0.9 };
    rect(lines, 0, 0, L, W, s);
    line(lines, { x: L / 2, y: 0 }, { x: L / 2, y: W }, s);
    circle(lines, { x: L / 2, y: W / 2 }, 6, s);
    circle(lines, { x: L / 2, y: W / 2 }, 0.3, { fill: '#FFFFFF' });
    [[0, 1], [L, -1]].forEach(([gx, dir]) => {
      rect(lines, gx, W / 2 - 15, gx + dir * 12, W / 2 + 15, s);
      rect(lines, gx, W / 2 - 6, gx + dir * 4, W / 2 + 6, s);
      circle(lines, { x: gx + dir * 8, y: W / 2 }, 0.3, { fill: '#FFFFFF' });
      rect(lines, gx, W / 2 - 2.45, gx - dir * 1.2, W / 2 + 2.45, { fill: 'rgba(255,255,255,0.35)', stroke: '#FFFFFF', 'stroke-width': 0.2 });
    });
    if (view.to < L) {
      const at = portrait ? map({ x: view.to + 1.0, y: W }) : map({ x: view.to - 0.4, y: -0.75 });
      const t = el('text', { x: f2(at.x), y: f2(at.y), class: 'ft-label', 'font-size': 1.05, 'text-anchor': 'end' }, lines);
      t.textContent = portrait ? 'Their goal this way ↑' : 'Their goal this way →';
    }
    if (view.from > 0) {
      const at = portrait ? map({ x: view.from - 1.6, y: W }) : map({ x: view.from + 0.4, y: -0.75 });
      const t = el('text', { x: f2(at.x), y: f2(at.y), class: 'ft-label', 'font-size': 1.05, 'text-anchor': portrait ? 'end' : 'start' }, lines);
      t.textContent = portrait ? 'Your goal this way ↓' : '← Your goal this way';
    }
  }

  function layout() {
    const box = host.getBoundingClientRect();
    if (!box.width || !box.height) return;
    // Upright (attacking up) when the device is held upright, sideways when it is held sideways.
    // It follows the screen, not the panel, so the pitch never turns between turns.
    const want = window.innerHeight > window.innerWidth;
    if (want !== portrait || !svg.getAttribute('viewBox')) {
      portrait = want;
      drawStatic();
      if (lastPlace) place(...lastPlace);
      if (lastOverlay) overlays(lastOverlay);
    }
  }

  // Players are made once and then moved, so animation stays smooth.
  function setPlayers(players, { me, homeColor, awayColor, homeGk, awayGk, avatar }) {
    playersLayer.replaceChildren();
    Object.keys(nodes).forEach((k) => delete nodes[k]);
    players.forEach((p) => {
      const g = el('g', { class: `ft-player ${p.team}${p.id === me ? ' me' : ''}`, 'data-id': p.id }, playersLayer);
      const fill = p.team === 'home' ? (p.role === 'gk' ? homeGk : homeColor) : (p.role === 'gk' ? awayGk : awayColor);
      el('circle', { r: 2.6, fill: 'transparent', class: 'ft-hit' }, g);
      el('circle', { r: 1.9, class: 'ft-ring', fill: 'none' }, g);
      if (p.id === me) {
        el('circle', { r: 1.55, fill, stroke: '#F5B700', 'stroke-width': 0.4 }, g);
        const face = el('g', { 'clip-path': 'url(#ft-face)' }, g);
        const oldClip = defs.querySelector('#ft-face');
        if (oldClip) oldClip.remove();
        const faceClip = el('clipPath', { id: 'ft-face' }, defs);
        el('circle', { r: 1.33 }, faceClip);
        face.innerHTML = avatar.replace('<svg ', '<svg x="-1.42" y="-1.47" width="2.84" height="2.84" ');
        const badge = el('g', { transform: 'translate(1.2,1.15)' }, g);
        el('circle', { r: 0.68, fill: '#F5B700' }, badge);
        el('text', { class: 'ft-num', 'font-size': 0.88, fill: '#111827' }, badge).textContent = p.num;
        el('text', { class: 'ft-you', y: -2.25, 'font-size': 1.1 }, g).textContent = 'YOU';
        el('polygon', { class: 'ft-facing', points: '0,0 0,0 0,0', fill: '#F5B700' }, g);
      } else {
        el('circle', { r: 1.1, fill, stroke: 'rgba(0,0,0,0.35)', 'stroke-width': 0.15 }, g);
        el('text', { class: 'ft-num', 'font-size': 1.1, fill: '#FFFFFF' }, g).textContent = p.num;
      }
      nodes[p.id] = g;
    });
    ballLayer.replaceChildren();
    ballNode = el('g', { class: 'ft-ball' }, ballLayer);
    el('circle', { r: 0.62, fill: '#FFFFFF', stroke: '#111827', 'stroke-width': 0.16 }, ballNode);
    el('circle', { r: 0.22, fill: '#111827' }, ballNode);
  }

  // Moves the players and the ball. `hidden` players are drawn as ghosts by overlays().
  function place(positions, ball, opts = {}) {
    lastPlace = [positions, ball, opts];
    const { hidden = new Set(), me = null, facing = 0, carrier = null } = opts;
    Object.entries(nodes).forEach(([id, g]) => {
      const p = positions[id];
      if (!p) return;
      const m = map(p);
      g.setAttribute('transform', `translate(${f2(m.x)},${f2(m.y)})`);
      g.style.display = hidden.has(id) ? 'none' : '';
      if (id === me) {
        const tri = g.querySelector('.ft-facing');
        const a = facing; const tip = 2.6; const base = 1.95; const half = 0.55;
        const w = (ang, rr) => ({ x: p.x + rr * Math.cos(ang), y: p.y + rr * Math.sin(ang) });
        const a1 = w(a, tip); const a2 = w(a + half, base); const a3 = w(a - half, base);
        const loc = [a1, a2, a3].map((q) => { const s = map(q); return `${f2(s.x - m.x)},${f2(s.y - m.y)}`; }).join(' ');
        if (tri) tri.setAttribute('points', loc);
      }
    });
    if (ballNode && ball) {
      let b = ball;
      const c = carrier && positions[carrier];
      if (c && Math.hypot(c.x - ball.x, c.y - ball.y) < 0.3) {
        const ang = carrier === me ? facing : (carrier.startsWith('h-') ? 0 : Math.PI);
        b = { x: c.x + 1.25 * Math.cos(ang), y: c.y + 1.25 * Math.sin(ang) };
      }
      const m = map(b);
      ballNode.setAttribute('transform', `translate(${f2(m.x)},${f2(m.y)})`);
    }
  }

  // Everything drawn on top of the grass that isn't a player: lanes, fog, targets, arrows, ghosts.
  function overlays(model) {
    lastOverlay = model;
    under.replaceChildren(); over.replaceChildren();
    const o = model || {};
    if (o.lineX != null) {
      line(under, { x: o.lineX, y: 0 }, { x: o.lineX, y: W }, { stroke: '#F5B700', 'stroke-width': 0.3, 'stroke-dasharray': '1.2 0.9', 'stroke-opacity': 0.95 });
      const lab = map({ x: o.lineX + (portrait ? 0.6 : 0.4), y: portrait ? -0.9 : -0.7 });
      const t = el('text', { x: f2(lab.x), y: f2(lab.y), class: 'ft-label', 'font-size': 1.1, 'text-anchor': portrait ? 'start' : 'middle' }, over);
      t.textContent = o.lineLabel || 'Their midfield line';
    }
    if (o.fog) {
      const { at, facing } = o.fog;
      const list = [at];
      for (let a = facing + BLIND; a <= facing + 2 * Math.PI - BLIND + 1e-6; a += Math.PI / 24) list.push({ x: at.x + 90 * Math.cos(a), y: at.y + 90 * Math.sin(a) });
      poly(under, list, { fill: '#06180F', 'fill-opacity': 0.5 });
    }
    (o.lanes || []).forEach((ln) => {
      line(under, ln.from, ln.to, { stroke: ln.color, 'stroke-width': 0.42, 'stroke-opacity': 0.9, 'stroke-linecap': 'round', 'stroke-dasharray': ln.dash || null });
    });
    // Where players are heading: a thin arrow from each to a faint dot where he will be. The
    // line starts under the player's own dot, so even a short move shows which way he goes.
    (o.paths || []).forEach((pth) => {
      const A = map(pth.from); const B = map(pth.to);
      const dx = B.x - A.x; const dy = B.y - A.y; const len = Math.hypot(dx, dy) || 1;
      const ux = dx / len; const uy = dy / len;
      el('circle', { cx: f2(B.x), cy: f2(B.y), r: 1.1, fill: pth.color, 'fill-opacity': 0.3, stroke: pth.color, 'stroke-width': 0.16, 'stroke-opacity': 0.95, class: 'ft-path-end' }, under);
      // The arrowhead pokes out of the far side of the dot, so it shows past the player's own
      // dot even when he only moves a couple of metres.
      const sz = 0.7;
      const tip = { x: B.x + ux * (1.1 + sz * 0.55), y: B.y + uy * (1.1 + sz * 0.55) };
      const base = { x: tip.x - ux * sz, y: tip.y - uy * sz };
      el('line', { x1: f2(A.x), y1: f2(A.y), x2: f2(base.x), y2: f2(base.y), stroke: pth.color, 'stroke-width': 0.26, 'stroke-opacity': 0.95, 'stroke-linecap': 'round', class: 'ft-path' }, under);
      el('polygon', { points: `${f2(tip.x)},${f2(tip.y)} ${f2(base.x - uy * sz * 0.6)},${f2(base.y + ux * sz * 0.6)} ${f2(base.x + uy * sz * 0.6)},${f2(base.y - ux * sz * 0.6)}`, fill: pth.color, 'fill-opacity': 0.95 }, under);
    });
    if (o.runCircle) circle(under, o.runCircle.at, o.runCircle.r, { fill: 'rgba(255,255,255,0.10)', stroke: '#FFFFFF', 'stroke-width': 0.2, 'stroke-dasharray': '0.8 0.6' });
    (o.ghosts || []).forEach((g) => {
      const m = map(g.at);
      const node = el('g', { transform: `translate(${f2(m.x)},${f2(m.y)})`, class: 'ft-ghost' }, over);
      el('circle', { r: 1.25, fill: 'none', stroke: g.color, 'stroke-width': 0.22, 'stroke-dasharray': '0.5 0.35' }, node);
      el('text', { class: 'ft-num', 'font-size': 1.2, fill: '#FFFFFF' }, node).textContent = '?';
    });
    (o.arrows || []).forEach((a) => {
      const A = map(a.from); const B = map(a.to);
      const dx = B.x - A.x; const dy = B.y - A.y; const len = Math.hypot(dx, dy) || 1;
      const ux = dx / len; const uy = dy / len;
      const end = { x: B.x - ux * (a.short || 1.6), y: B.y - uy * (a.short || 1.6) };
      el('line', { x1: f2(A.x), y1: f2(A.y), x2: f2(end.x), y2: f2(end.y), stroke: a.color, 'stroke-width': a.width || 0.45, 'stroke-dasharray': a.dashed ? '1 0.7' : null, 'stroke-linecap': 'round' }, over);
      const hx = end.x; const hy = end.y; const s = 1.1;
      el('polygon', { points: `${f2(hx + ux * s)},${f2(hy + uy * s)} ${f2(hx - uy * s * 0.6)},${f2(hy + ux * s * 0.6)} ${f2(hx + uy * s * 0.6)},${f2(hy - ux * s * 0.6)}`, fill: a.color }, over);
    });
    (o.spots || []).forEach((s) => {
      const m = map(s.at);
      el('circle', { cx: f2(m.x), cy: f2(m.y), r: s.r || 1.6, fill: s.fill || 'none', stroke: s.color, 'stroke-width': 0.3, 'stroke-dasharray': s.dashed ? '0.7 0.5' : null }, over);
      if (s.label) {
        const t = el('text', { x: f2(m.x), y: f2(m.y + (s.r || 1.6) + 1.5), class: 'ft-label', 'font-size': 1.05, 'text-anchor': 'middle' }, over);
        t.textContent = s.label;
      }
    });
    Object.entries(nodes).forEach(([id, g]) => {
      g.classList.toggle('selected', !!(o.selected && o.selected === id));
      g.classList.toggle('pick', !!(o.pickable && o.pickable.includes(id)));
      g.classList.toggle('dim', !!(o.dim && o.dim.includes(id)));
    });
  }


  function clientToWorld(evt) {
    const ctm = svg.getScreenCTM();
    if (!ctm) return null;
    const pt = svg.createSVGPoint();
    pt.x = evt.clientX; pt.y = evt.clientY;
    const s = pt.matrixTransform(ctm.inverse());
    return unmap(s);
  }

  svg.addEventListener('pointerdown', (e) => { const w = clientToWorld(e); if (w && onDown) { onDown(w, e); svg.setPointerCapture(e.pointerId); } });
  svg.addEventListener('pointermove', (e) => { const w = clientToWorld(e); if (w && onMove) onMove(w, e); });
  svg.addEventListener('pointerup', (e) => { const w = clientToWorld(e); if (onUp) onUp(w, e); });
  svg.addEventListener('pointercancel', (e) => { if (onUp) onUp(null, e); });

  const ro = new ResizeObserver(() => layout());
  ro.observe(host);
  window.addEventListener('resize', layout);
  layout();

  return {
    svg, layout, setPlayers, place, overlays, clientToWorld,
    isPortrait: () => portrait,
    destroy() { ro.disconnect(); window.removeEventListener('resize', layout); svg.remove(); },
  };
}
