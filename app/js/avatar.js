// The player's cartoon footballer, front view, built from his chosen look.
import { DEFAULT_AVATAR } from './state.js';

export const SKINS = ['#F3D2B5', '#E0AC83', '#C68B5E', '#A86B44', '#8A5535', '#5E3A24'];
export const HAIR_STYLES = [
  { id: 'curly', label: 'Curly' }, { id: 'short', label: 'Short' },
  { id: 'buzz', label: 'Buzz' }, { id: 'long', label: 'Long' },
];
export const HAIR_COLORS = ['#1A120E', '#4A2E1E', '#8C5A2B', '#D9B26A'];
export const SHIRTS = ['#1E4FB3', '#C8102E', '#1B7F3B', '#F4F4F2', '#F2C200', '#111827'];
export const SHORTS = ['#1B2547', '#111827', '#F4F4F2', '#C8102E'];
export const BOOTS = [
  { id: 'gold', label: 'Gold and pink', body: '#E8CBA6', accent: '#EC4E8A' },
  { id: 'black', label: 'Black', body: '#1F2328', accent: '#F4F4F2' },
  { id: 'white', label: 'White and blue', body: '#F4F4F2', accent: '#2563EB' },
  { id: 'orange', label: 'Orange', body: '#F97316', accent: '#111827' },
  { id: 'lime', label: 'Electric lime', body: '#A3E635', accent: '#111827', reward: true },
  { id: 'platinum', label: 'Platinum', body: '#D9DEE3', accent: '#7C3AED', reward: true },
  { id: 'rainbow', label: 'Rainbow', body: '#F472B6', accent: '#22D3EE', reward: true },
];

let uid = 0;

export function shade(hex, amount) {
  const n = parseInt(hex.slice(1), 16);
  const clamp = (v) => Math.max(0, Math.min(255, Math.round(v)));
  const r = clamp(((n >> 16) & 255) * (1 + amount));
  const g = clamp(((n >> 8) & 255) * (1 + amount));
  const b = clamp((n & 255) * (1 + amount));
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
}

function isLight(hex) {
  const n = parseInt(hex.slice(1), 16);
  return (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) > 170;
}

function hair(style, color) {
  const dark = shade(color, -0.25);
  const line = shade(color, 0.6);
  const cap = `<path d="M124 150 C120 100 150 70 200 68 C250 70 280 100 276 150 C270 128 262 116 250 110 L150 110 C138 116 130 128 124 150 Z" fill="${shade(color, 0.12)}"/>`;
  if (style === 'curly') {
    const curls = [[140, 108, 20], [160, 88, 22], [186, 76, 23], [214, 76, 23], [240, 86, 22], [260, 106, 20], [172, 104, 20], [200, 96, 22], [228, 102, 20], [200, 62, 18], [174, 64, 15], [228, 66, 15]]
      .map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join('');
    const marks = ['M150 92 q6 -8 12 0', 'M180 70 q6 -8 12 0', 'M208 70 q6 -8 12 0', 'M236 84 q6 -8 12 0', 'M190 96 q6 -8 12 0', 'M220 98 q6 -8 12 0', 'M162 104 q6 -8 12 0']
      .map((d) => `<path d="${d}"/>`).join('');
    return `${cap}<g fill="${color}">${curls}</g><g fill="none" stroke="${line}" stroke-opacity="0.35" stroke-width="2.5" stroke-linecap="round">${marks}</g>`;
  }
  if (style === 'short') {
    return `<path d="M122 150 C116 92 152 62 200 62 C248 62 284 92 278 150 C272 124 260 112 244 108 C222 118 186 120 156 110 C140 116 128 130 122 150 Z" fill="${color}"/><path d="M156 110 C186 120 222 118 244 108" stroke="${dark}" stroke-width="3" fill="none"/>`;
  }
  if (style === 'buzz') {
    return `<path d="M124 146 C120 98 152 72 200 72 C248 72 280 98 276 146 C268 120 250 106 200 104 C150 106 132 120 124 146 Z" fill="${color}" fill-opacity="0.85"/>`;
  }
  // long
  return `<path d="M118 210 C104 120 140 62 200 62 C260 62 296 120 282 210 C276 186 272 160 266 130 C250 116 226 110 200 112 C174 110 150 116 134 130 C128 160 124 186 118 210 Z" fill="${color}"/>`;
}

export function avatarSvg(look = {}, opts = {}) {
  const a = Object.assign({}, DEFAULT_AVATAR, look);
  const id = `av${uid += 1}`;
  const skin = a.skin;
  const skinDark = shade(skin, -0.18);
  const skinLine = shade(skin, -0.3);
  const shirt = a.shirt;
  const shirtDark = shade(shirt, -0.22);
  const boot = BOOTS.find((b) => b.id === a.boots) || BOOTS[0];
  const numberColor = isLight(shirt) ? '#111827' : '#FFFFFF';
  const number = opts.number != null && opts.number !== '' ? String(opts.number).slice(0, 2) : '';
  const ball = opts.ball === false ? '' : `
    <circle cx="318" cy="552" r="27" fill="#FFFFFF" stroke="#1B1B1B" stroke-width="3"/>
    <path d="M318 541 L328 548 L324 560 L312 560 L308 548 Z" fill="#1B1B1B"/>
    <path d="M318 541 L318 526 M328 548 L342 543 M324 560 L333 573 M312 560 L303 573 M308 548 L294 543" stroke="#1B1B1B" stroke-width="2.5"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${opts.viewBox || '0 0 400 600'}" ${opts.attrs || ''} role="img" aria-label="${opts.label || 'Cartoon player'}" class="${opts.className || ''}">
  <defs><linearGradient id="${id}-shirt" x1="0" x2="1"><stop offset="0" stop-color="${shirtDark}"/><stop offset="0.5" stop-color="${shirt}"/><stop offset="1" stop-color="${shirtDark}"/></linearGradient></defs>
  <ellipse cx="200" cy="584" rx="120" ry="12" fill="#000" opacity="0.12"/>
  <rect x="150" y="446" width="34" height="44" rx="14" fill="${skinDark}"/>
  <rect x="216" y="446" width="34" height="44" rx="14" fill="${skinDark}"/>
  <rect x="148" y="482" width="38" height="70" rx="10" fill="${a.socks}"/>
  <rect x="214" y="482" width="38" height="70" rx="10" fill="${a.socks}"/>
  <rect x="150" y="540" width="34" height="12" rx="5" fill="#F4F4F2"/>
  <rect x="216" y="540" width="34" height="12" rx="5" fill="#F4F4F2"/>
  <path d="M188 550 L188 570 C188 576 184 578 178 578 L132 578 C124 578 122 570 128 566 C138 560 146 556 150 550 Z" fill="${boot.body}"/>
  <path d="M212 550 L212 570 C212 576 216 578 222 578 L268 578 C276 578 278 570 272 566 C262 560 254 556 250 550 Z" fill="${boot.body}"/>
  <path d="M126 574 L188 574 L188 580 L128 580 Z" fill="${boot.accent}"/>
  <path d="M212 574 L274 574 L272 580 L212 580 Z" fill="${boot.accent}"/>
  <path d="M136 378 L264 378 L272 452 L212 456 L200 426 L188 456 L128 452 Z" fill="${a.shorts}"/>
  <path d="M116 306 C108 330 102 356 100 384" stroke="${skinDark}" stroke-width="24" stroke-linecap="round" fill="none"/>
  <path d="M284 306 C292 330 298 356 300 384" stroke="${skinDark}" stroke-width="24" stroke-linecap="round" fill="none"/>
  <circle cx="99" cy="392" r="14" fill="${skinDark}"/>
  <circle cx="301" cy="392" r="14" fill="${skinDark}"/>
  <rect x="184" y="214" width="32" height="40" rx="10" fill="${skinLine}"/>
  <path d="M146 250 L104 296 L126 320 L144 300 Z" fill="${shirt}"/>
  <path d="M254 250 L296 296 L274 320 L256 300 Z" fill="${shirt}"/>
  <path d="M144 250 Q200 236 256 250 L268 300 L262 388 L138 388 L132 300 Z" fill="url(#${id}-shirt)"/>
  <path d="M104 296 L126 320 M296 296 L274 320" stroke="${shirtDark}" stroke-width="6" stroke-linecap="round"/>
  <path d="M176 246 Q200 268 224 246" fill="none" stroke="${shirtDark}" stroke-width="8" stroke-linecap="round"/>
  ${a.armband ? '<g transform="rotate(10 294 330)"><rect x="281" y="322" width="27" height="15" rx="4" fill="#F5B700" stroke="#B45309" stroke-width="1.5"/><text x="294.5" y="334" font-size="11" font-weight="800" text-anchor="middle" fill="#7C2D12" font-family="system-ui, sans-serif">C</text></g>' : ''}
  <circle cx="234" cy="282" r="10" fill="${numberColor}" opacity="0.9"/>
  ${number ? `<text x="200" y="352" text-anchor="middle" font-family="'Avenir Next Condensed','Roboto Condensed','Arial Narrow',sans-serif" font-weight="800" font-size="46" fill="${numberColor}">${number}</text>` : ''}
  <circle cx="124" cy="160" r="15" fill="${skinDark}"/><circle cx="276" cy="160" r="15" fill="${skinDark}"/>
  <circle cx="124" cy="160" r="7" fill="${skinLine}"/><circle cx="276" cy="160" r="7" fill="${skinLine}"/>
  <ellipse cx="200" cy="156" rx="78" ry="80" fill="${skin}"/>
  ${hair(a.hair, a.hairColor)}
  <path d="M156 132 Q170 124 184 131 M216 131 Q230 124 244 132" stroke="${shade(a.hairColor, -0.1)}" stroke-width="5" fill="none" stroke-linecap="round"/>
  <ellipse cx="170" cy="156" rx="14" ry="15" fill="#FFFFFF"/><ellipse cx="230" cy="156" rx="14" ry="15" fill="#FFFFFF"/>
  <circle cx="172" cy="158" r="9.5" fill="#4A2C1A"/><circle cx="232" cy="158" r="9.5" fill="#4A2C1A"/>
  <circle cx="172" cy="158" r="4.5" fill="#110A06"/><circle cx="232" cy="158" r="4.5" fill="#110A06"/>
  <circle cx="175.5" cy="154.5" r="2.8" fill="#FFFFFF"/><circle cx="235.5" cy="154.5" r="2.8" fill="#FFFFFF"/>
  <path d="M196 178 Q200 184 205 178" stroke="${skinLine}" stroke-width="3.5" fill="none" stroke-linecap="round"/>
  <circle cx="150" cy="186" r="11" fill="#D9776A" opacity="0.22"/><circle cx="250" cy="186" r="11" fill="#D9776A" opacity="0.22"/>
  <path d="M176 194 Q200 230 224 194 Q200 202 176 194 Z" fill="#5E2418"/>
  <path d="M181 197 Q200 204 219 197 L217 204 Q200 210 183 204 Z" fill="#FFFFFF"/>
  <path d="M190 214 Q200 222 210 214 Q200 210 190 214 Z" fill="#C85A5A"/>
  ${ball}
</svg>`;
}
