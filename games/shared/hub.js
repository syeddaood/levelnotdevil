// The games hub: player level, daily banner, "Continue playing", search and filter.
// The cards themselves are plain HTML (so the page works and indexes without JS);
// this only adds the personal parts and the filtering.
import { GAMES, bySlug } from './catalog.js';
import { getProfile } from './profile.js';
import { touchVisit, isDailyDone } from './streaks.js';
import { recentGames } from './recent.js';
import { dayNumber, todayKey } from './daily.js';

const $ = sel => document.querySelector(sel);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const streaks = touchVisit();
const ready = GAMES.filter(g => g.ready);

// ── Player strip ──
const me = $('[data-gm-me]');
if (me) {
  const p = getProfile();
  me.querySelector('[data-gm-level]').textContent = `Level ${p.level}`;
  me.querySelector('[data-gm-xp]').textContent = `${p.levelXp} / ${p.levelSize} XP`;
  const bar = me.querySelector('[data-gm-bar]');
  bar.style.width = Math.round(p.progress * 100) + '%';
  bar.parentElement.setAttribute('aria-valuenow', String(Math.round(p.progress * 100)));
  me.querySelector('[data-gm-visit]').textContent = String(streaks.visit.count);
  me.querySelector('[data-gm-dstreak]').textContent = String(streaks.daily.count);
  me.hidden = false;
}

// ── Daily challenge: one game a day, the same for everyone ──
const daily = $('[data-gm-daily]');
const dailyGames = ready.filter(g => g.daily);
if (daily && dailyGames.length) {
  const g = dailyGames[dayNumber() % dailyGames.length];
  const done = isDailyDone(g.slug);
  daily.querySelector('[data-gm-daily-title]').textContent = g.name;
  daily.querySelector('[data-gm-daily-note]').textContent = done
    ? `Done for ${todayKey()}. Come back tomorrow for a new one.`
    : 'Today\'s puzzle is the same for everyone. +50 XP the first time you finish it.';
  const a = daily.querySelector('[data-gm-daily-go]');
  a.href = `/games/${g.slug}/?daily=1`;
  a.textContent = done ? 'Play again' : 'Play the daily';
  daily.hidden = false;
}

// ── Continue playing ──
// (the page's inline script usually builds this row before the first paint; this is the fallback)
const cont = $('[data-gm-continue]');
if (cont && cont.hidden) {
  const recent = recentGames().map(r => ({ ...r, g: bySlug(r.slug) })).filter(r => r.g && r.g.ready && !r.g.hidden).slice(0, 6);
  if (recent.length) {
    cont.querySelector('ul').innerHTML = recent.map(({ g, note }) => `
      <li><a class="gm-card" href="/games/${g.slug}/" style="--gm-c:${g.color}">
        <img src="/games/shared/thumbs/${g.slug}.svg" width="320" height="200" alt="" loading="lazy">
        <h3 class="gm-card-name">${esc(g.name)}</h3>
        ${note ? `<span class="gm-card-note">${esc(note)}</span>` : ''}
        <span class="gm-card-go">Continue &rarr;</span>
      </a></li>`).join('');
    cont.hidden = false;
  }
}

// ── Search and category filter ──
const grid = $('[data-gm-grid]');
const search = $('[data-gm-search]');
const chips = [...document.querySelectorAll('[data-gm-cat]')];
const empty = $('[data-gm-empty]');
let cat = 'All';

function filter() {
  const q = (search ? search.value : '').trim().toLowerCase();
  let shown = 0;
  for (const li of grid.querySelectorAll('li[data-slug]')) {
    const g = bySlug(li.dataset.slug);
    const text = `${g.name} ${g.blurb} ${g.category}`.toLowerCase();
    const ok = (cat === 'All' || g.category === cat) && (!q || text.includes(q));
    li.hidden = !ok;
    if (ok) shown++;
  }
  if (empty) {
    empty.hidden = shown > 0;
    empty.textContent = shown ? '' : 'No games match. Try another word or category.';
  }
}

if (grid) {
  if (search) search.addEventListener('input', filter);
  for (const c of chips) {
    c.addEventListener('click', () => {
      cat = c.dataset.gmCat;
      for (const o of chips) o.setAttribute('aria-pressed', String(o === c));
      filter();
    });
  }
  const tools = $('[data-gm-tools]');
  if (tools) tools.hidden = false;
}
