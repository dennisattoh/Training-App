// Cartoon drill demos, seen from above. The player is drawn in his own kit and hair,
// so the demo looks like him. Each script is a function of time that moves the pieces.
import { DEFAULT_AVATAR } from './state.js';
import { shade } from './avatar.js';

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const ease = (p) => (p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2);
const seg = (t, a, b) => clamp01((t - a) / (b - a));
const lerp = (a, b, p) => a + (b - a) * p;
const between = (t, a, b) => t >= a && t < b;

function topPlayer(key, look, { partner = false } = {}) {
  const a = Object.assign({}, DEFAULT_AVATAR, look);
  const skin = partner ? '#C8916A' : a.skin;
  const shirt = partner ? '#6B7280' : a.shirt;
  const hairColor = partner ? '#3B2A20' : a.hairColor;
  const curly = !partner && a.hair === 'curly';
  const curls = curly
    ? [[-8, 4], [-4, 8], [2, 9], [7, 6], [9, 0], [-9, -1], [-6, -4], [6, -4], [0, 3]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4.3"/>`).join('')
    : '';
  return `<g data-k="${key}">
    <g data-k="${key}-body">
      <ellipse cx="-19" cy="3" rx="6" ry="9" fill="${shade(skin, -0.15)}"/>
      <ellipse cx="19" cy="3" rx="6" ry="9" fill="${shade(skin, -0.15)}"/>
      <ellipse cx="0" cy="3" rx="20" ry="11.5" fill="${shirt}" stroke="${shade(shirt, -0.3)}" stroke-width="1.5"/>
    </g>
    <g data-k="${key}-head">
      <circle r="11" fill="${skin}"/>
      <circle cx="0" cy="2.8" r="10.2" fill="${hairColor}"/>
      <g fill="${hairColor}">${curls}</g>
      <circle cx="-4.2" cy="-8.2" r="1.5" fill="#1A1A1A"/>
      <circle cx="4.2" cy="-8.2" r="1.5" fill="#1A1A1A"/>
    </g>
  </g>`;
}

const ball = (key) => `<g data-k="${key}-shadow"><ellipse rx="6" ry="3" fill="#000" opacity="0.22"/></g>
  <g data-k="${key}"><circle r="6.5" fill="#FFFFFF" stroke="#1B1B1B" stroke-width="1.6"/><path d="M0 -2.6 L2.5 -0.8 L1.5 2.2 L-1.5 2.2 L-2.5 -0.8 Z" fill="#1B1B1B"/></g>`;

const bubble = (key, text, { fill = '#FFFFFF', stroke = '#2563EB', color = '#1D4ED8', w = 44 } = {}) =>
  `<g data-k="${key}" opacity="0"><rect x="${-w / 2}" y="-15" width="${w}" height="30" rx="15" fill="${fill}" stroke="${stroke}" stroke-width="2"/><text y="6" text-anchor="middle" font-size="16" font-weight="800" fill="${color}" font-family="system-ui, sans-serif">${text}</text></g>`;

const cone = (x, y) => `<path d="M${x - 7} ${y + 6} L${x} ${y - 8} L${x + 7} ${y + 6} Z" fill="#F5B700" stroke="#7A5B00" stroke-width="1"/>`;

const pitch = (w, h) => `<rect width="${w}" height="${h}" rx="18" fill="#DDEFE3"/>
  ${Array.from({ length: Math.ceil(h / 40) }, (_, i) => (i % 2 ? `<rect y="${i * 40}" width="${w}" height="40" fill="#D3E9DA"/>` : '')).join('')}`;

const wall = `<rect x="30" y="10" width="340" height="22" rx="4" fill="#6F746E"/>
  <text x="200" y="26" text-anchor="middle" font-size="12" font-weight="800" letter-spacing="3" fill="#FFFFFF" font-family="system-ui, sans-serif">WALL</text>`;

function place(el, x, y, rot = 0, scale = 1) {
  if (el) el.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${rot.toFixed(1)}) scale(${scale.toFixed(3)})`);
}
function show(el, on) { if (el) el.setAttribute('opacity', on ? '1' : '0'); }

// ---------- scripts ----------
const SCRIPTS = {
  wallFingers: {
    duration: 10,
    svg: (look) => `<svg viewBox="0 0 400 340" class="demo-svg" role="img" aria-label="Cartoon demo: pass at the wall, look over your shoulder, shout the number">
      ${pitch(400, 340)}${wall}
      ${topPlayer('p', look, { partner: true })}
      ${bubble('pnum', '3')}
      ${bubble('parrow', '← LEFT', { w: 76 })}
      ${topPlayer('a', look)}
      ${bubble('acall', '3!', { stroke: '#EA7A1E', color: '#B4530F' })}
      ${bubble('acall2', 'Left!', { stroke: '#EA7A1E', color: '#B4530F', w: 58 })}
      ${ball('ball')}
      <path data-k="look" d="M236 176 C262 204 262 238 240 258" fill="none" stroke="#16794A" stroke-width="3" stroke-dasharray="5 5" opacity="0"/>
    </svg>`,
    update(q, t) {
      // two reps: call the number, then call and turn
      const rep = t < 3.2 ? 0 : 1;
      const r = t - rep * 3.2;
      let bx = 200; let by = 148; let ax = 200; let ay = 180; let arot = 0; let head = 0;
      if (r < 0.8) by = lerp(148, 38, ease(seg(r, 0, 0.8)));
      else if (r < 1.7) by = lerp(38, 148, ease(seg(r, 0.8, 1.7)));
      if (between(r, 0.9, 1.8)) head = r < 1.25 ? lerp(0, 150, ease(seg(r, 0.9, 1.25))) : r < 1.45 ? 150 : lerp(150, 0, ease(seg(r, 1.45, 1.8)));
      if (rep === 1 && t >= 5.0) {
        const p = ease(seg(t, 5.0, 5.8));
        arot = lerp(0, -80, p); ax = lerp(200, 176, p); bx = lerp(200, 138, p); by = lerp(148, 170, p);
        if (t >= 8.0) {
          const back = ease(seg(t, 8.0, 8.8));
          arot = lerp(-80, 0, back); ax = lerp(176, 200, back); bx = lerp(138, 200, back); by = lerp(170, 148, back);
        }
      }
      place(q.a, ax, ay, arot, 1.7);
      place(q['a-head'], 0, 0, head);
      place(q.p, 200, 290, 0, 1.9);
      place(q.ball, bx, by, 0, 1.3);
      place(q['ball-shadow'], bx + 2, by + 4, 0, 1.3);
      place(q.pnum, 278, 290); show(q.pnum, rep === 0 && between(r, 0.9, 2.7));
      place(q.parrow, 298, 290); show(q.parrow, rep === 1 && between(r, 0.9, 2.9));
      place(q.acall, 132, 150); show(q.acall, rep === 0 && between(r, 1.5, 2.7));
      place(q.acall2, 124, 150); show(q.acall2, rep === 1 && between(r, 1.5, 2.6));
      show(q.look, between(r, 1.0, 1.6));
      if (rep === 0) {
        if (r < 0.8) return 'Pass at the wall';
        if (r < 1.5) return 'Look over your shoulder';
        return 'Shout the number before your first touch';
      }
      if (r < 0.8) return 'Pass again';
      if (r < 1.5) return 'Look over your shoulder';
      if (t < 8.0) return 'Turn where your partner points';
      return 'Your turn: 3 rounds of 10';
    },
  },

  leftWall: {
    duration: 6,
    svg: (look) => `<svg viewBox="0 0 400 340" class="demo-svg" role="img" aria-label="Cartoon demo: left-foot passes against a wall, counting in a row">
      ${pitch(400, 340)}${wall}
      <g data-k="foot" opacity="0"><ellipse rx="7" ry="10" fill="#EA7A1E"/></g>
      ${topPlayer('a', look)}
      ${ball('ball')}
      <text data-k="count" x="330" y="120" text-anchor="middle" font-size="54" font-weight="800" fill="#0F3D2A" font-family="system-ui, sans-serif">1</text>
      <text x="330" y="146" text-anchor="middle" font-size="12" font-weight="700" fill="#3C4A41" font-family="system-ui, sans-serif">IN A ROW</text>
      <rect x="120" y="292" width="160" height="30" rx="15" fill="#FFFFFF" stroke="#EA7A1E" stroke-width="2"/>
      <text x="200" y="312" text-anchor="middle" font-size="13" font-weight="800" fill="#B4530F" font-family="system-ui, sans-serif">LEFT FOOT ONLY</text>
    </svg>`,
    update(q, t) {
      const c = t % 1.5;
      const n = Math.floor(t / 1.5) + 1;
      const fx = 186; let by = 150; let bx = fx;
      if (c < 0.45) by = lerp(150, 38, ease(seg(c, 0, 0.45)));
      else if (c < 0.9) by = lerp(38, 150, ease(seg(c, 0.45, 0.9)));
      else if (c < 1.2) { by = lerp(150, 146, seg(c, 0.9, 1.2)); bx = lerp(fx, fx + 3, seg(c, 0.9, 1.2)); }
      else { by = 146; bx = fx + 3; }
      place(q.a, 200, 186, 0, 1.7);
      place(q['a-head'], 0, 0, 0);
      place(q.ball, bx, by, 0, 1.3);
      place(q['ball-shadow'], bx + 2, by + 4, 0, 1.3);
      const kick = (c < 0.12) || between(c, 0.9, 1.0);
      place(q.foot, 186, 160, 0, kick ? 1.5 : 1.25);
      show(q.foot, kick || c > 1.35);
      if (q.count) q.count.textContent = String(n);
      return c < 0.9 ? 'Pass with your left foot' : 'Soft touch, then pass again';
    },
  },

  lofted: {
    duration: 7,
    svg: (look) => `<svg viewBox="0 0 400 340" class="demo-svg" role="img" aria-label="Cartoon demo: approach at an angle, strike under the ball and land it in the target square">
      ${pitch(400, 340)}
      <rect x="166" y="26" width="68" height="68" rx="4" fill="#BFE3CB" stroke="#16794A" stroke-width="2.5"/>
      ${cone(166, 26)}${cone(234, 26)}${cone(166, 94)}${cone(234, 94)}
      <line x1="320" y1="94" x2="320" y2="268" stroke="#4B5A50" stroke-width="1.5"/>
      <line x1="314" y1="94" x2="326" y2="94" stroke="#4B5A50" stroke-width="1.5"/>
      <line x1="314" y1="268" x2="326" y2="268" stroke="#4B5A50" stroke-width="1.5"/>
      <text x="330" y="186" font-size="14" font-weight="800" fill="#3C4A41" font-family="system-ui, sans-serif">15 m</text>
      <g data-k="steps" fill="#3C4A41" opacity="0.6">
        <ellipse data-k="s1" cx="128" cy="312" rx="4" ry="7" transform="rotate(35 128 312)"/>
        <ellipse data-k="s2" cx="146" cy="300" rx="4" ry="7" transform="rotate(35 146 300)"/>
        <ellipse data-k="s3" cx="152" cy="286" rx="4" ry="7" transform="rotate(35 152 286)"/>
        <ellipse data-k="s4" cx="170" cy="278" rx="4" ry="7" transform="rotate(35 170 278)"/>
      </g>
      <g data-k="plant" opacity="0"><ellipse cx="180" cy="258" rx="5" ry="10" fill="#0F3D2A"/><text x="130" y="246" font-size="11" font-weight="800" fill="#0F3D2A" font-family="system-ui, sans-serif">PLANT</text></g>
      ${topPlayer('a', look)}
      ${ball('ball')}
      <g data-k="in" opacity="0"><rect x="246" y="40" width="58" height="32" rx="16" fill="#16794A"/><text x="275" y="62" text-anchor="middle" font-size="17" font-weight="800" fill="#FFFFFF" font-family="system-ui, sans-serif">IN!</text></g>
    </svg>`,
    update(q, t) {
      // approach
      let ax = 120; let ay = 320; let arot = 35;
      if (t < 1.0) { const p = ease(seg(t, 0, 1.0)); ax = lerp(120, 166, p); ay = lerp(320, 282, p); }
      else if (t < 4.4) { ax = 166; ay = 282; arot = lerp(35, 8, ease(seg(t, 1.0, 1.4))); }
      else { const p = ease(seg(t, 4.4, 5.2)); ax = lerp(166, 120, p); ay = lerp(282, 320, p); arot = lerp(8, 35, p); }
      if (t >= 5.2) { ax = 120; ay = 320; arot = 35; }
      // ball flight with height
      let gx = 194; let gy = 256; let h = 0;
      if (t >= 1.3 && t < 2.9) { const p = seg(t, 1.3, 2.9); gx = lerp(194, 200, p); gy = lerp(256, 60, p); h = Math.sin(Math.PI * p); }
      else if (t >= 2.9 && t < 4.4) { gx = 200; gy = 60; }
      else if (t >= 4.4 && t < 5.2) { gx = 200; gy = 60; }
      place(q.a, ax, ay, arot, 1.55);
      place(q['a-head'], 0, 0, 0);
      place(q.ball, gx, gy - 44 * h, 0, 1.25 + 1.2 * h);
      place(q['ball-shadow'], gx + 3, gy + 4, 0, 1.25 - 0.5 * h);
      if (q['ball-shadow']) q['ball-shadow'].setAttribute('opacity', String(1 - 0.5 * h));
      show(q.ball, t < 4.6 || t >= 5.4);
      show(q['ball-shadow'], t < 4.6 || t >= 5.4);
      if (t >= 5.4) { place(q.ball, 194, 256, 0, 1.25); place(q['ball-shadow'], 197, 260, 0, 1.25); }
      ['s1', 's2', 's3', 's4'].forEach((k, i) => show(q[k], t >= i * 0.22 && t < 4.4));
      show(q.plant, between(t, 1.0, 2.9));
      show(q.in, between(t, 2.9, 4.4));
      if (t < 1.0) return '1. Come in at an angle';
      if (t < 1.3) return '2. Plant foot beside the ball';
      if (t < 1.8) return '3. Lean back, laces under the ball';
      if (t < 2.9) return '4. Follow through up';
      if (t < 4.4) return 'In the square? Tap it!';
      return '10 with each foot';
    },
  },
};

export const hasDemo = (kind) => !!SCRIPTS[kind];

export function createDemo(container, kind, look, { caption = true } = {}) {
  const script = SCRIPTS[kind];
  if (!script) {
    container.innerHTML = '<div class="demo-missing">Cartoon demo coming in the next update. Follow the steps below.</div>';
    return { stop() {}, pause() {}, play() {}, setSpeed() {}, restart() {} };
  }
  container.innerHTML = `<div class="demo">${script.svg(look)}${caption ? '<div class="demo-caption" aria-live="polite"></div>' : ''}</div>`;
  const q = {};
  container.querySelectorAll('[data-k]').forEach((el) => { q[el.getAttribute('data-k')] = el; });
  const cap = container.querySelector('.demo-caption');
  let raf = 0; let last = performance.now(); let elapsed = 0; let speed = 1; let paused = false; let lastText = '';
  const frame = (now) => {
    if (!paused) elapsed += ((now - last) / 1000) * speed;
    last = now;
    const text = script.update(q, elapsed % script.duration);
    if (cap && text !== lastText) { cap.textContent = text; lastText = text; }
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);
  return {
    stop() { cancelAnimationFrame(raf); },
    pause() { paused = true; },
    play() { paused = false; },
    setSpeed(s) { speed = s; },
    restart() { elapsed = 0; },
  };
}

// A still frame of a demo, for drill cards and thumbnails.
export function renderDemoFrame(container, kind, look, t) {
  const script = SCRIPTS[kind];
  if (!script) return false;
  container.innerHTML = script.svg(look);
  const q = {};
  container.querySelectorAll('[data-k]').forEach((el) => { q[el.getAttribute('data-k')] = el; });
  script.update(q, t);
  return true;
}
