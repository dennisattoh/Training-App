// The player card: Bronze, Silver, Gold or Elite by overall rating, with the frame,
// armband and boots he has unlocked.
import { state, overall, rating } from './state.js';
import { RATINGS } from './drills.js';
import { avatarSvg } from './avatar.js';
import { cardTier } from './rewards.js';
import { esc } from './ui.js';

export function displayLook() {
  const c = state.progress.cosmetics || {};
  return Object.assign({}, state.profile.avatar, c.boots ? { boots: c.boots } : {}, { armband: !!c.armband });
}

export function playerCard({ compact = false } = {}) {
  const p = state.profile;
  const tier = cardTier();
  const frame = (state.progress.cosmetics && state.progress.cosmetics.frame) || 'classic';
  return `<div class="player-card tier-${tier.id} frame-${frame} ${compact ? 'compact' : ''}" style="--card-bg:${tier.bg};--card-accent:${tier.accent};--card-soft:${tier.soft}" aria-label="${esc(tier.name)} player card">
    <div class="pc-left"><div class="pc-rating">${overall()}</div><div class="pc-pos">CM</div>${p.number ? `<div class="pc-number">#${esc(p.number)}</div>` : ''}<div class="pc-tier">${esc(tier.name.toUpperCase())}</div></div>
    <div class="pc-avatar">${avatarSvg(displayLook(), { number: p.number, ball: false, viewBox: '70 40 260 430', label: `${esc(p.name)}'s cartoon player` })}</div>
    <div class="pc-name">${esc(p.name)}</div>
    <div class="pc-stats">${RATINGS.map((r) => `<div class="pc-stat"><b>${rating(r.id)}</b><span>${r.short}</span></div>`).join('')}</div>
  </div>`;
}
