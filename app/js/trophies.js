// The trophy cabinet: card tier, level rewards to equip, badges, ratings and bests.
import { state, saveProgress, playerLevel, overall, rating, drillState, currentStage, tacticsProgress } from './state.js';
import { DRILLS, RATINGS } from './drills.js';
import {
  BADGES, TIER_COLORS, LEVEL_REWARDS, badgeState, tierName, metrics, cardTier, nextCardTier, unlockedRewards,
} from './rewards.js';
import { playerCard } from './card.js';
import { view, esc, toast } from './ui.js';

const ICONS = {
  ball: '<circle r="9"/><path d="M0 -4 L3.8 -1.2 L2.4 3.2 L-2.4 3.2 L-3.8 -1.2 Z"/>',
  calendar: '<rect x="-9" y="-7" width="18" height="16" rx="2"/><path d="M-9 -2 H9 M-4 -10 V-5 M4 -10 V-5"/>',
  three: '<path d="M-5 -8 H4 L-1 -1 C4 -1 6 2 5 5 C4 9 -3 9 -6 6"/>',
  flame: '<path d="M0 10 C-7 10 -8 3 -5 -1 C-4 2 -2 2 -2 2 C-3 -4 0 -8 2 -10 C2 -5 8 -2 7 4 C6 8 3 10 0 10 Z"/>',
  eye: '<path d="M-10 0 C-6 -6 6 -6 10 0 C6 6 -6 6 -10 0 Z"/><circle r="3"/>',
  gate: '<path d="M-8 9 V-7 M8 9 V-7 M-11 -7 H-5 M5 -7 H11 M-3 3 H3 M1 1 L3 3 L1 5"/>',
  foot: '<path d="M-6 -9 H1 V2 C6 2 9 4 9 7 V9 H-6 Z"/>',
  clock: '<circle r="9"/><path d="M0 -5 V0 L4 3"/>',
  target: '<circle r="9"/><circle r="5"/><circle r="1.5"/>',
  feet: '<ellipse cx="-4" cy="1" rx="3.5" ry="7"/><ellipse cx="5" cy="-1" rx="3.5" ry="7"/>',
  bolt: '<path d="M2 -10 L-6 2 H0 L-2 10 L6 -2 H0 Z"/>',
  mask: '<path d="M-10 -3 C-6 -6 6 -6 10 -3 C10 4 4 6 0 3 C-4 6 -10 4 -10 -3 Z"/><circle cx="-4" cy="-1" r="1.5"/><circle cx="4" cy="-1" r="1.5"/>',
  mic: '<rect x="-3.5" y="-10" width="7" height="12" rx="3.5"/><path d="M-7 -1 C-7 6 7 6 7 -1 M0 5 V10 M-4 10 H4"/>',
  armband: '<rect x="-10" y="-6" width="20" height="12" rx="2"/><path d="M3 -2.5 C1 -4 -3 -3.5 -3 0 C-3 3.5 1 4 3 2.5"/>',
  shirt: '<path d="M-5 -9 L-10 -5 L-7 -1 L-6 -2 V9 H6 V-2 L7 -1 L10 -5 L5 -9 C3 -6 -3 -6 -5 -9 Z"/>',
  film: '<rect x="-9" y="-7" width="18" height="14" rx="2"/><path d="M-2 -3 L3 0 L-2 3 Z"/>',
  check: '<path d="M-8 0 L-3 5 L8 -6"/>',
  trophy: '<path d="M-6 -9 H6 V-3 C6 2 3 4 0 4 C-3 4 -6 2 -6 -3 Z M0 4 V8 M-5 9 H5 M-6 -7 H-9 C-9 -2 -7 -1 -6 -1 M6 -7 H9 C9 -2 7 -1 6 -1"/>',
  star: '<path d="M0 -10 L2.9 -3.6 L9.5 -3.1 L4.5 1.4 L6 8 L0 4.6 L-6 8 L-4.5 1.4 L-9.5 -3.1 L-2.9 -3.6 Z"/>',
  flag: '<path d="M-7 10 V-10 M-7 -9 H7 L4 -5 L7 -1 H-7"/>',
  card: '<rect x="-7" y="-10" width="14" height="20" rx="2"/><path d="M-3 -5 H3 M-4 4 H4"/>',
  pitch: '<rect x="-10" y="-7" width="20" height="14" rx="1.5"/><path d="M0 -7 V7"/><circle r="2.6"/>',
};

// A medal: tier 0, 1, 2 for Bronze, Silver, Gold; -1 when not earned yet.
export function medal(badge, tier, size = 64) {
  const locked = tier < 0;
  const fill = locked ? '#D5DDD8' : TIER_COLORS[Math.min(tier + (badge.colorOffset || 0), 2)];
  const ink = locked ? '#8A978F' : '#FFFFFF';
  return `<svg class="medal" viewBox="0 0 64 72" width="${size}" height="${Math.round(size * 1.125)}" aria-hidden="true">
    <path d="M18 2 L29 2 L35 28 L24 28 Z" fill="${locked ? '#C3CCC6' : '#16794A'}"/>
    <path d="M46 2 L35 2 L29 28 L40 28 Z" fill="${locked ? '#B9C3BD' : '#EA7A1E'}"/>
    <circle cx="32" cy="45" r="24" fill="${fill}"/>
    <circle cx="32" cy="45" r="19" fill="none" stroke="#FFFFFF" stroke-opacity="${locked ? 0.5 : 0.55}" stroke-width="2"/>
    <g transform="translate(32 45)" fill="none" stroke="${ink}" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round">${ICONS[badge.icon] || ICONS.star}</g>
  </svg>`;
}

export function badgeEvent(e) {
  return `<div class="badge-won">${medal(e.badge, e.tier, 56)}<div><div class="eyebrow">New badge</div><b class="display" style="font-size:22px">${esc(e.badge.name)}</b><div class="muted">${esc(tierName(e.badge, e.tier))} · ${esc(e.badge.desc)}</div></div></div>`;
}

function progressText(badge, st) {
  if (st.maxed) return `${tierName(badge, st.earnedTier - 1)} · complete`;
  const nextName = tierName(badge, st.earnedTier);
  if (badge.id === 'card') return `${nextName} at overall ${st.next}`;
  return `${st.value} / ${st.next} for ${nextName}`;
}

function formatBest(d) {
  const ds = drillState(d.id);
  const mode = currentStage(d).mode;
  if (mode === 'time') return `${Number(ds.best).toFixed(1)} s`;
  if (mode === 'inARow') return `${ds.best} in a row`;
  if (mode === 'outOf') return `${ds.best} / 10`;
  return String(ds.best);
}

export function renderTrophies() {
  const lvl = playerLevel();
  const m = metrics();
  const tier = cardTier();
  const nextTier = nextCardTier();
  const unlocked = unlockedRewards();
  const nextReward = LEVEL_REWARDS.find((r) => r.level > lvl.level);
  const cos = state.progress.cosmetics;
  const earnedCount = BADGES.reduce((n, b) => n + badgeState(b, m).earnedTier, 0);
  const totalTiers = BADGES.reduce((n, b) => n + b.tiers.length, 0);
  const frames = [{ id: 'classic', name: 'Classic' }, ...LEVEL_REWARDS.filter((r) => r.type === 'frame')];
  const bootsRewards = LEVEL_REWARDS.filter((r) => r.type === 'boots');
  const tried = DRILLS.filter((d) => drillState(d.id).sessions > 0);

  view.innerHTML = `<div class="stack"><h1>Trophies</h1>
    <div class="grid2" style="align-items:start">
      ${playerCard({ compact: true })}
      <div class="stack" style="gap:12px">
        <div class="card stack" style="gap:6px"><div class="eyebrow">Your card</div>
          <b class="display" style="font-size:26px">${esc(tier.name)} card · ${overall()}</b>
          <p class="muted">${nextTier ? `${nextTier.min - overall()} more ${nextTier.min - overall() === 1 ? 'point' : 'points'} of overall rating for a ${esc(nextTier.name)} card. Hit targets to raise your ratings.` : 'The best card there is!'}</p></div>
        <div class="card stack" style="gap:8px"><div class="spread"><b class="display" style="font-size:24px">Level ${lvl.level}</b><span class="muted">${lvl.into} / ${lvl.need} XP</span></div>
          <div class="xpbar"><div style="width:${Math.round((lvl.into / lvl.need) * 100)}%"></div></div>
          <p class="muted">${nextReward ? `Next reward at level ${nextReward.level}: <b>${esc(nextReward.name)}</b>` : 'Every reward unlocked!'}</p></div>
      </div>
    </div>

    <div class="card stack" style="gap:12px"><h3>My rewards</h3>
      <div class="stack" style="gap:8px"><b>Card style</b><div class="row">${frames.map((f) => {
        const ok = f.id === 'classic' || unlocked.some((u) => u.id === f.id);
        return `<button class="pill ${cos.frame === f.id ? 'on' : ''}" data-frame="${f.id}" ${ok ? '' : 'disabled'}>${esc(f.name)}${ok ? '' : ` · L${f.level}`}</button>`;
      }).join('')}</div></div>
      <div class="stack" style="gap:8px"><b>Boots</b><div class="row">
        <button class="pill ${!cos.boots ? 'on' : ''}" data-boots="">My own boots</button>
        ${bootsRewards.map((r) => { const ok = unlocked.some((u) => u.id === r.id); return `<button class="pill ${cos.boots === r.id ? 'on' : ''}" data-boots="${r.id}" ${ok ? '' : 'disabled'}>${esc(r.name)}${ok ? '' : ` · L${r.level}`}</button>`; }).join('')}
      </div></div>
      <div class="setting"><div><b>Captain's armband</b><div class="muted" style="font-size:14px">${unlocked.some((u) => u.id === 'armband') ? 'Wear it on your card' : 'Unlocks at level 3'}</div></div>
        <button class="toggle ${cos.armband ? 'on' : ''}" id="armband" aria-pressed="${cos.armband ? 'true' : 'false'}" aria-label="Captain's armband" ${unlocked.some((u) => u.id === 'armband') ? '' : 'disabled'}></button></div>
    </div>

    <div class="stack" style="gap:10px"><div class="spread"><h2>Badges</h2><span class="chip orange">${earnedCount} of ${totalTiers}</span></div>
      <div class="badge-grid">${BADGES.map((b) => {
        const st = badgeState(b, m);
        const pct = st.maxed ? 100 : Math.round((Math.min(st.value, st.next) - (st.earnedTier ? b.tiers[st.earnedTier - 1] : 0)) / (st.next - (st.earnedTier ? b.tiers[st.earnedTier - 1] : 0)) * 100);
        return `<div class="badge ${st.earnedTier ? '' : 'locked'}">${medal(b, st.earnedTier - 1, 58)}
          <b>${esc(b.name)}</b><span class="muted">${esc(b.desc)}</span>
          <div class="minibar"><div style="width:${Math.max(0, pct)}%"></div></div><span class="badge-progress">${esc(progressText(b, st))}</span></div>`;
      }).join('')}</div></div>

    <div class="card stack" style="gap:10px"><h3>My ratings</h3>
      ${RATINGS.map((r) => `<div class="statbar"><span>${r.label}</span><div class="bar"><div style="width:${rating(r.id)}%"></div></div><b>${rating(r.id)}</b></div>`).join('')}
    </div>
    <div class="card stack" style="gap:8px"><h3>My bests</h3>
      ${tried.length ? tried.map((d) => `<div class="spread"><span>${esc(d.title)}</span><b>${drillState(d.id).best != null ? formatBest(d) : '-'}</b></div>`).join('') : '<p class="muted">Finish a session to see your bests here.</p>'}
      <div class="spread"><span>Target square, right foot</span><b>${state.progress.lofted.right} m</b></div>
      <div class="spread"><span>Target square, left foot</span><b>${state.progress.lofted.left} m</b></div>
      <div class="spread"><span>Best session rating</span><b>${state.progress.stats.bestRating ? state.progress.stats.bestRating.toFixed(1) : '-'}</b></div>
    </div>
    ${(() => {
      const t = tacticsProgress();
      if (!t.rounds) return '';
      return `<div class="card stack" style="gap:8px"><h3>Footy Tactics</h3>
      <div class="spread"><span>Rounds played</span><b>${t.rounds}</b></div>
      <div class="spread"><span>Through the press</span><b>${t.wins}</b></div>
      <div class="spread"><span>3-star rounds</span><b>${t.threeStars || 0}</b></div>
      <div class="spread"><span>Won on Hard</span><b>${t.hardWins || 0}</b></div>
      ${Object.keys(t.bestRating || {}).length ? `<div class="spread"><span>Best match rating</span><b>${Math.max(...Object.values(t.bestRating)).toFixed(1)}</b></div>` : ''}
      ${t.receptions ? `<div class="spread"><span>Looked over your shoulder</span><b>${Math.round((100 * t.looked) / t.receptions)}%</b></div>` : ''}
      <a class="btn block" href="#/tactics">Play Footy Tactics</a></div>`;
    })()}
  </div>`;

  view.querySelectorAll('[data-frame]').forEach((b) => b.addEventListener('click', async () => { cos.frame = b.dataset.frame; await saveProgress(); renderTrophies(); }));
  view.querySelectorAll('[data-boots]').forEach((b) => b.addEventListener('click', async () => { cos.boots = b.dataset.boots || null; await saveProgress(); renderTrophies(); }));
  const arm = view.querySelector('#armband');
  arm.addEventListener('click', async () => { cos.armband = !cos.armband; await saveProgress(); toast(cos.armband ? "Captain's armband on" : 'Armband off'); renderTrophies(); });
}
