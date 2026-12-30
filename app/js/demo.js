// Cartoon drill demos, seen from above. The player is drawn in his own kit and hair,
// so the demo looks like him. Each script is a function of time that moves the pieces.
import { DEFAULT_AVATAR } from './state.js';
import { shade, avatarSvg, BOOTS } from './avatar.js';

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

// ---------- more drills ----------
const sin = Math.sin; const cos = Math.cos;
const label = (x, y, text, color, k = '', size = 12) => `<text ${k ? `data-k="${k}"` : ''} x="${x}" y="${y}" text-anchor="middle" font-size="${size}" font-weight="800" fill="${color}" font-family="system-ui, sans-serif">${text}</text>`;
const tag = (x, y, w, text, color = '#B4530F', stroke = '#EA7A1E') => `<rect x="${x - w / 2}" y="${y - 15}" width="${w}" height="30" rx="15" fill="#FFFFFF" stroke="${stroke}" stroke-width="2"/>${label(x, y + 5, text, color, '', 13)}`;
const foot = (key) => `<g data-k="${key}" opacity="0"><ellipse rx="7" ry="10" fill="#EA7A1E"/></g>`;
const ahead = (x, y, rot, d) => [x + d * sin((rot * Math.PI) / 180), y - d * cos((rot * Math.PI) / 180)];

// A side-on cartoon player for kick-ups. Faces right; the left leg (nearest us) swings at the hip.
function sidePlayer(look) {
  const a = Object.assign({}, DEFAULT_AVATAR, look);
  const skinDark = shade(a.skin, -0.18);
  const boot = BOOTS.find((b) => b.id === a.boots) || BOOTS[0];
  const curls = a.hair === 'curly'
    ? [[176, 76, 14], [190, 66, 15], [207, 66, 14], [221, 74, 11], [170, 92, 12], [182, 80, 13], [198, 76, 12]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join('')
    : '<path d="M166 98 C162 72 182 60 202 62 C220 63 230 72 228 84 C210 80 188 82 172 104 Z"/>';
  return `<g data-k="stand-leg">
      <rect x="176" y="214" width="24" height="60" rx="10" fill="${shade(skinDark, -0.1)}"/>
      <rect x="176" y="258" width="24" height="46" rx="8" fill="${shade(a.socks, -0.15)}"/>
      <path d="M170 302 L210 302 C216 302 218 308 216 316 L168 316 Z" fill="${shade(boot.body, -0.1)}"/>
    </g>
    <path d="M186 150 L156 204" stroke="${skinDark}" stroke-width="12" stroke-linecap="round"/>
    <rect x="166" y="196" width="54" height="36" rx="8" fill="${a.shorts}"/>
    <rect x="168" y="128" width="50" height="88" rx="18" fill="${a.shirt}"/>
    <path d="M202 150 L244 186" stroke="${a.skin}" stroke-width="12" stroke-linecap="round"/>
    <rect x="188" y="116" width="18" height="18" rx="6" fill="${skinDark}"/>
    <circle cx="196" cy="96" r="30" fill="${a.skin}"/>
    <circle cx="184" cy="100" r="7" fill="${skinDark}"/>
    <g fill="${a.hairColor}">${curls}</g>
    <circle cx="214" cy="92" r="3.4" fill="#1A1A1A"/>
    <path d="M212 110 Q218 114 224 108" stroke="#5E2418" stroke-width="3" fill="none" stroke-linecap="round"/>
    <g data-k="kick-leg">
      <rect x="184" y="214" width="24" height="60" rx="10" fill="${a.skin}"/>
      <rect x="184" y="258" width="24" height="46" rx="8" fill="${a.socks}"/>
      <rect x="185" y="296" width="22" height="8" rx="3" fill="#F4F4F2"/>
      <path d="M180 302 L220 302 C226 302 228 308 226 316 L180 316 Z" fill="${boot.body}"/>
      <path d="M180 312 L226 312 L226 316 L180 316 Z" fill="${boot.accent}"/>
    </g>`;
}

function nestedAvatar(look, key, { x, y, w, h, viewBox = '0 0 400 600' }) {
  return `<g data-k="${key}">${avatarSvg(look, { ball: false, viewBox, attrs: `x="${x}" y="${y}" width="${w}" height="${h}"`, label: 'Cartoon player' })}</g>`;
}

Object.assign(SCRIPTS, {
  openGate: {
    duration: 8, thumb: 2.8,
    svg: (look) => `<svg viewBox="0 0 400 340" class="demo-svg" role="img" aria-label="Cartoon demo: pass at the wall, look back, and turn out through the open gate">
      ${pitch(400, 340)}${wall}
      ${cone(95, 292)}${cone(145, 292)}${cone(255, 292)}${cone(305, 292)}
      <g data-k="labels" opacity="0">${label(58, 297, 'OPEN', '#16794A')}${label(280, 264, 'BLOCKED', '#1D4ED8')}</g>
      ${topPlayer('p', look, { partner: true })}
      ${topPlayer('a', look)}
      ${ball('ball')}
      <path data-k="look" d="M226 182 C254 208 270 238 274 262" fill="none" stroke="#16794A" stroke-width="3" stroke-dasharray="5 5" opacity="0"/>
    </svg>`,
    update(q, t) {
      let px = 200; let py = 322;
      if (t >= 0.8) { const p = ease(seg(t, 0.8, 1.4)); px = lerp(200, 280, p); py = lerp(322, 296, p); }
      if (t >= 6.2) { const p = ease(seg(t, 6.2, 6.9)); px = lerp(280, 200, p); py = lerp(296, 322, p); }
      let ax = 200; let ay = 170; let arot = 0; let head = 0; let bx = 200; let by = 140;
      if (t < 0.8) by = lerp(140, 38, ease(seg(t, 0, 0.8)));
      else if (t < 1.7) by = lerp(38, 140, ease(seg(t, 0.8, 1.7)));
      if (between(t, 0.9, 1.9)) head = t < 1.25 ? lerp(0, 150, ease(seg(t, 0.9, 1.25))) : t < 1.55 ? 150 : lerp(150, 0, ease(seg(t, 1.55, 1.9)));
      if (t >= 1.9 && t < 6.2) {
        arot = lerp(0, -152, ease(seg(t, 1.9, 2.4)));
        const p = ease(seg(t, 2.2, 3.8));
        ax = lerp(200, 122, p); ay = lerp(170, 300, p);
        [bx, by] = ahead(ax, ay, arot, 26);
      } else if (t >= 6.2) {
        const p = ease(seg(t, 6.2, 7.0));
        arot = lerp(-152, 0, p); ax = lerp(122, 200, p); ay = lerp(300, 170, p);
        bx = lerp(ahead(122, 300, -152, 26)[0], 200, p); by = lerp(ahead(122, 300, -152, 26)[1], 140, p);
      }
      place(q.p, px, py, 0, 1.9);
      place(q.a, ax, ay, arot, 1.7);
      place(q['a-head'], 0, 0, head);
      place(q.ball, bx, by, 0, 1.3);
      place(q['ball-shadow'], bx + 2, by + 4, 0, 1.3);
      show(q.labels, between(t, 1.4, 6.2));
      show(q.look, between(t, 1.05, 1.6));
      if (t < 0.8) return 'Pass at the wall';
      if (t < 1.4) return 'Your partner steps into a gate';
      if (t < 1.9) return 'Look: which gate is blocked?';
      if (t < 4.2) return 'Turn out through the open gate';
      if (t < 6.2) return 'One touch takes you away';
      return 'Next one: 8 clean turns out of 10';
    },
  },

  across: {
    duration: 6.5, thumb: 1.8,
    svg: (look) => `<svg viewBox="0 0 400 340" class="demo-svg" role="img" aria-label="Cartoon demo: the ball comes to your right side, you take it with your left foot and play forward">
      ${pitch(400, 340)}
      ${cone(80, 40)}${cone(132, 40)}${label(106, 70, 'FORWARD', '#3C4A41')}
      ${foot('foot')}
      ${topPlayer('p', look, { partner: true })}
      ${topPlayer('a', look)}
      ${ball('ball')}
    </svg>`,
    update(q, t) {
      let bx = 306; let by = 206; let arot = 0;
      if (t >= 0.3 && t < 1.2) { const p = seg(t, 0.3, 1.2); bx = lerp(306, 214, p); }
      else if (t >= 1.2 && t < 1.7) { const p = ease(seg(t, 1.2, 1.7)); bx = lerp(214, 168, p); by = lerp(206, 198, p); }
      else if (t >= 1.7 && t < 2.1) { bx = 168; by = 198; }
      else if (t >= 2.1 && t < 4.6) { const p = ease(seg(t, 2.1, 3.1)); bx = lerp(168, 106, p); by = lerp(198, 52, p); }
      else if (t >= 4.6) { const p = ease(seg(t, 4.6, 5.4)); bx = lerp(106, 306, p); by = lerp(52, 206, p); }
      if (t >= 1.6 && t < 4.6) arot = lerp(0, -32, ease(seg(t, 1.6, 2.0)));
      else if (t >= 4.6) arot = lerp(-32, 0, ease(seg(t, 4.6, 5.2)));
      place(q.p, 340, 206, -90, 1.9);
      place(q.a, 190, 214, arot, 1.7);
      place(q['a-head'], 0, 0, 0);
      place(q.ball, bx, by, 0, 1.3);
      place(q['ball-shadow'], bx + 2, by + 4, 0, 1.3);
      place(q.foot, 172, 196, 0, 1.3);
      show(q.foot, between(t, 1.55, 2.2));
      if (t < 1.2) return 'Partner passes to your right side';
      if (t < 1.65) return 'Let it run across you';
      if (t < 2.1) return 'Take it with your LEFT foot';
      if (t < 4.6) return 'Open up and play forward';
      return '8 out of 10 clean';
    },
  },

  // One-bounce kick-ups: tap it up with the left foot, let it bounce once on the ground, tap again.
  juggle: {
    duration: 4.2, thumb: 0.05,
    svg: (look) => `<svg viewBox="0 0 400 340" class="demo-svg" role="img" aria-label="Cartoon demo: tap the ball up with the left foot and let it bounce once on the ground between touches">
      ${pitch(400, 340)}
      <line x1="30" y1="318" x2="370" y2="318" stroke="#9DBFA9" stroke-width="3"/>
      <ellipse data-k="jshadow" cx="262" cy="320" rx="16" ry="4" fill="#000" opacity="0.18"/>
      <g data-k="bounce" opacity="0">${label(316, 300, 'BOUNCE', '#1D4ED8')}</g>
      ${sidePlayer(look)}
      <g data-k="jball"><circle r="14" fill="#FFFFFF" stroke="#1B1B1B" stroke-width="2.5"/><path d="M0 -5.5 L5.2 -1.7 L3.2 4.5 L-3.2 4.5 L-5.2 -1.7 Z" fill="#1B1B1B"/></g>
      <text data-k="count" x="330" y="110" text-anchor="middle" font-size="54" font-weight="800" fill="#0F3D2A" font-family="system-ui, sans-serif">1</text>
      ${label(330, 136, 'TOUCHES', '#3C4A41')}
      ${tag(92, 300, 120, 'LEFT FOOT')}
    </svg>`,
    update(q, t) {
      const P = 1.4; // one touch and one bounce
      const c = (t % P) / P;
      const n = Math.floor(t / P) + 1;
      const LAND = 0.62; // the ball reaches the ground here
      const FOOT = 268; const GROUND = 304;
      const bump = Math.max(0, 1 - Math.min(c, 1 - c) / 0.12);
      const angle = -12 - 30 * bump;
      if (q['kick-leg']) q['kick-leg'].setAttribute('transform', `rotate(${angle.toFixed(1)} 194 214)`);
      let by;
      if (c < LAND) {
        // Up off the foot, then all the way down to the ground.
        const s = c / LAND;
        by = FOOT + (GROUND - FOOT) * s - 4 * 118 * s * (1 - s);
      } else {
        // One bounce back up to the foot.
        const s = (c - LAND) / (1 - LAND);
        by = GROUND - (GROUND - FOOT) * (1 - (1 - s) * (1 - s));
      }
      place(q.jball, 262, by, c * 360);
      if (q.jshadow) q.jshadow.setAttribute('rx', String(10 + 8 * (by - 150) / 154));
      show(q.bounce, between(c, LAND - 0.04, LAND + 0.2));
      if (q.count) q.count.textContent = String(n);
      if (c < 0.45) return 'Tap it up with your LEFT foot';
      if (c < 0.85) return 'Let it bounce once';
      return 'Ankle locked, tap again';
    },
  },

  slalom: {
    duration: 6, thumb: 1.6,
    svg: (look) => `<svg viewBox="0 0 400 340" class="demo-svg" role="img" aria-label="Cartoon demo: dribble through six cones with the left foot while the time runs">
      ${pitch(400, 340)}
      ${[80, 130, 180, 230, 280, 330].map((x) => cone(x, 170)).join('')}
      ${label(105, 140, '1 m', '#3C4A41')}
      <rect x="290" y="24" width="96" height="44" rx="12" fill="#FFFFFF" stroke="#0F3D2A" stroke-width="2"/>
      <text data-k="clock" x="338" y="54" text-anchor="middle" font-size="24" font-weight="800" fill="#0F3D2A" font-family="system-ui, sans-serif">0.0</text>
      ${topPlayer('a', look)}
      ${ball('ball')}
      ${tag(200, 306, 160, 'LEFT FOOT ONLY')}
    </svg>`,
    update(q, t) {
      const path = (x) => 170 + 36 * sin(((x - 55) / 50) * Math.PI);
      let ax = 40; let ay = path(40); let arot = 90; let clock = 0;
      if (t >= 0.2 && t < 4.4) {
        const p = seg(t, 0.2, 4.4);
        ax = lerp(40, 362, p); ay = path(ax);
        const slope = 36 * (Math.PI / 50) * cos(((ax - 55) / 50) * Math.PI);
        arot = (Math.atan2(slope, 1) * 180) / Math.PI + 90;
        clock = (t - 0.2) * 2.6;
      } else if (t >= 4.4) {
        clock = 4.2 * 2.6;
        ax = 362; ay = path(362); arot = 90;
        if (t >= 5.2) { const p = ease(seg(t, 5.2, 6.0)); ax = lerp(362, 40, p); ay = path(40); }
      }
      const [bx, by] = ahead(ax, ay, arot, 22);
      place(q.a, ax, ay, arot, 1.3);
      place(q['a-head'], 0, 0, 0);
      place(q.ball, bx, by, 0, 1.15);
      place(q['ball-shadow'], bx + 2, by + 4, 0, 1.15);
      show(q.a, t < 5.2 || t > 5.95); show(q.ball, t < 5.2 || t > 5.95); show(q['ball-shadow'], t < 5.2 || t > 5.95);
      if (q.clock) q.clock.textContent = clock.toFixed(1);
      if (t < 4.4) return 'Left foot only: inside, outside, sole';
      if (t < 5.2) return 'Stop the clock!';
      return 'Beat your first time';
    },
  },

  lateCall: {
    duration: 6.5, thumb: 1.5,
    svg: (look) => `<svg viewBox="0 0 400 340" class="demo-svg" role="img" aria-label="Cartoon demo: look at one gate and pass into the other when your partner calls late">
      ${pitch(400, 340)}
      ${cone(70, 46)}${cone(122, 46)}${cone(278, 46)}${cone(330, 46)}
      <path data-k="look" d="M188 232 L100 70" fill="none" stroke="#16794A" stroke-width="3" stroke-dasharray="4 6" opacity="0"/>
      <g data-k="lookl" opacity="0">${label(58, 104, 'LOOK HERE', '#16794A')}</g>
      ${topPlayer('p', look, { partner: true })}
      ${bubble('call', 'RIGHT!', { w: 80 })}
      ${topPlayer('a', look)}
      ${ball('ball')}
      <g data-k="in" opacity="0"><rect x="275" y="68" width="58" height="32" rx="16" fill="#16794A"/>${label(304, 90, 'IN!', '#FFFFFF', '', 17)}</g>
    </svg>`,
    update(q, t) {
      let bx = 192; let by = 232;
      if (t >= 1.3 && t < 4.6) { const p = ease(seg(t, 1.3, 2.2)); bx = lerp(192, 304, p); by = lerp(232, 52, p); }
      else if (t >= 4.6) { const p = ease(seg(t, 4.6, 5.3)); bx = lerp(304, 192, p); by = lerp(52, 232, p); }
      place(q.p, 344, 262, -90, 1.9);
      place(q.a, 200, 262, -22, 1.7);
      place(q['a-head'], 0, 0, between(t, 0.2, 1.5) ? -12 : 0);
      place(q.ball, bx, by, 0, 1.3);
      place(q['ball-shadow'], bx + 2, by + 4, 0, 1.3);
      place(q.call, 300, 212);
      show(q.call, between(t, 0.6, 1.9));
      show(q.look, between(t, 0.2, 1.4)); show(q.lookl, between(t, 0.2, 1.4));
      show(q.in, between(t, 2.2, 3.8));
      if (t < 0.6) return 'Face one gate';
      if (t < 1.3) return 'Partner shouts late: RIGHT!';
      if (t < 2.2) return 'Look left, pass right';
      if (t < 3.8) return 'Disguised pass!';
      return 'Open your hips. Mostly left foot';
    },
  },

  power: {
    duration: 4.8, thumb: 0.65,
    svg: (look) => `<svg viewBox="0 0 400 340" class="demo-svg" role="img" aria-label="Cartoon demo: squat jumps, landing soft">
      ${pitch(400, 340)}
      <line x1="30" y1="310" x2="370" y2="310" stroke="#9DBFA9" stroke-width="3"/>
      <ellipse data-k="pshadow" cx="200" cy="312" rx="70" ry="8" fill="#000" opacity="0.15"/>
      ${nestedAvatar(look, 'jumper', { x: -72, y: -216, w: 144, h: 216 })}
      <text data-k="count" x="336" y="110" text-anchor="middle" font-size="54" font-weight="800" fill="#0F3D2A" font-family="system-ui, sans-serif">1</text>
      ${label(336, 136, 'OF 6', '#3C4A41')}
      ${tag(80, 60, 130, 'SQUAT JUMPS', '#0F3D2A', '#16794A')}
    </svg>`,
    update(q, t) {
      const c = t % 1.6;
      let dy = 0; let sy = 1;
      if (c < 0.4) sy = lerp(1, 0.86, ease(seg(c, 0, 0.4)));
      else if (c < 0.9) { const p = seg(c, 0.4, 0.9); dy = -60 * sin(Math.PI * p); sy = lerp(0.86, 1.03, seg(c, 0.4, 0.55)); }
      else if (c < 1.15) sy = lerp(1, 0.88, ease(seg(c, 0.9, 1.15)));
      else sy = lerp(0.88, 1, ease(seg(c, 1.15, 1.6)));
      if (q.jumper) q.jumper.setAttribute('transform', `translate(200 ${(310 + dy).toFixed(1)}) scale(1 ${sy.toFixed(3)})`);
      if (q.pshadow) q.pshadow.setAttribute('rx', String(70 + dy * 0.35));
      if (q.count) q.count.textContent = String(Math.floor(t / 1.6) + 1);
      if (c < 0.4) return 'Bend your knees';
      if (c < 0.9) return 'Jump!';
      if (c < 1.15) return 'Land soft and quiet';
      return 'Knees over toes';
    },
  },

  voiceTv: {
    duration: 8, thumb: 1,
    svg: (look) => `<svg viewBox="0 0 400 340" class="demo-svg" role="img" aria-label="Cartoon demo: coach a midfielder on TV out loud with your calls">
      <rect width="400" height="340" rx="18" fill="#EEF2EF"/>
      <rect x="70" y="16" width="310" height="186" rx="14" fill="#1F2328"/>
      <rect x="82" y="28" width="286" height="162" rx="6" fill="#2E8B57"/>
      <line x1="225" y1="28" x2="225" y2="190" stroke="#7CC39A" stroke-width="2"/>
      <circle cx="225" cy="109" r="26" fill="none" stroke="#7CC39A" stroke-width="2"/>
      <rect x="210" y="202" width="30" height="16" fill="#1F2328"/>
      <g data-k="dots">${[0, 1, 2, 3, 4, 5].map((i) => `<circle data-k="d${i}" r="6" fill="${i < 3 ? '#2563EB' : '#DC2626'}" stroke="#FFFFFF" stroke-width="1.5"/>`).join('')}</g>
      <g data-k="mid"><circle r="13" fill="none" stroke="#EA7A1E" stroke-width="3"/><circle r="6" fill="#2563EB" stroke="#FFFFFF" stroke-width="1.5"/></g>
      ${nestedAvatar(look, 'coach', { x: 0, y: 0, w: 150, h: 196, viewBox: '70 40 260 340' })}
      <g data-k="call" opacity="1"><rect x="168" y="246" width="200" height="56" rx="28" fill="#FFFFFF" stroke="#EA7A1E" stroke-width="3"/><path d="M178 282 L156 300 L190 290 Z" fill="#FFFFFF" stroke="#EA7A1E" stroke-width="3" stroke-linejoin="round"/>
      <text data-k="calltext" x="268" y="284" text-anchor="middle" font-size="26" font-weight="800" fill="#B4530F" font-family="system-ui, sans-serif">SWAP!</text></g>
    </svg>`,
    update(q, t) {
      const pts = [[130, 70], [150, 150], [200, 100], [300, 80], [320, 140], [270, 160]];
      pts.forEach(([x, y], i) => place(q[`d${i}`], x + 8 * sin(t * 1.3 + i), y + 6 * cos(t * 1.1 + i)));
      place(q.mid, 235 + 26 * sin(t * 0.9), 118 + 14 * cos(t * 1.2));
      if (q.coach) q.coach.setAttribute('transform', 'translate(14 150)');
      const calls = ['SWAP!', 'TUCK IN!', 'PRESS NOW!', 'GREAT BALL!'];
      const i = Math.min(3, Math.floor(t / 2));
      if (q.calltext) q.calltext.textContent = calls[i];
      show(q.call, (t % 2) > 0.25);
      if (t < 2) return 'Pick one midfielder on TV';
      if (t < 4) return 'Coach him out loud';
      if (t < 6) return 'Short, loud, clear calls';
      return 'Keep it up for 5 minutes';
    },
  },
});
SCRIPTS.wallFingers.thumb = 1.2;
SCRIPTS.leftWall.thumb = 1.2;
SCRIPTS.lofted.thumb = 2.1;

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
  if (t == null) t = script.thumb != null ? script.thumb : 1;
  container.innerHTML = script.svg(look);
  const q = {};
  container.querySelectorAll('[data-k]').forEach((el) => { q[el.getAttribute('data-k')] = el; });
  script.update(q, t);
  return true;
}
