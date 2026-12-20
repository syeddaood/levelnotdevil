// Writes the static HTML for the games hub (games/index.html) and every ready game's
// page (games/<slug>/index.html) from games/shared/catalog.js. Run after changing the
// catalog:  node games/tools/pages.mjs
// The pages are plain HTML (titles, descriptions and Open Graph tags are in the file
// for search engines); the hub and game scripts only add the interactive parts.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { GAMES, CATEGORIES, DEMO } from '../shared/catalog.js';
import { dayNumber } from '../shared/daily.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const SITE = 'https://pawive.com';
const read = p => fs.readFileSync(path.join(ROOT, p), 'utf8');
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const hash = p => crypto.createHash('sha1').update(read(p)).digest('hex').slice(0, 8);

// Use the same stylesheet versions the site pages use, so the browser cache is shared.
const faq = read('faq.html');
const siteCssV = (faq.match(/css\/style\.css\?v=([\w]+)/) || [])[1] || '1';
const pagesCssV = (faq.match(/css\/site-pages\.css\?v=([\w]+)/) || [])[1] || '1';
const gmCssV = hash('games/shared/site.css');

// Same tag as the rest of the site. Not in play.html: it runs inside the game page's
// iframe, so a tag there would count every visit twice.
const GTM = `<!-- Google Tag Manager. No Google cookies in the EEA (with the EU's overseas regions) or the UK.
     The consent defaults must be set before gtm.js loads. -->
<script>
  window.dataLayer = window.dataLayer || [];
  function gtag(){dataLayer.push(arguments);}
  gtag('consent', 'default', {
    analytics_storage: 'denied', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied',
    region: ['AT','BE','BG','HR','CY','CZ','DK','EE','FI','FR','DE','GR','HU','IE','IT','LV','LT','LU','MT','NL','PL','PT','RO','SK','SI','ES','SE',
      'IS','LI','NO','GB','AX','GF','GP','MQ','RE','YT','MF']
  });
  gtag('js', new Date());
</script>
<script async src="https://www.googletagmanager.com/gtm.js?id=GTM-PFHFRRVL"></script>
<!-- Christmas touch: on from 1 December to 6 January (?xmas=1 / ?xmas=0 to preview or hide) -->
<script>(function(d,n,q){var m=n.getMonth();if(/[?&]xmas=0/.test(q)||!(/[?&]xmas=1/.test(q)||m==11||(m==0&&n.getDate()<7)))return;d.documentElement.classList.add('xmas');var l=d.createElement('link');l.rel='stylesheet';l.href='/css/christmas.css?v=1';d.head.appendChild(l)})(document,new Date,location.search)</script>
`;

const head = ({ title, description, url, image = `${SITE}/og-image.png`, robots = 'index, follow', jsonld = null }) => `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
${robots.startsWith('index') ? GTM : ''}<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<meta name="robots" content="${robots}">
<meta name="theme-color" content="#0E2430">
<link rel="canonical" href="${url}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Pawive">
<meta property="og:url" content="${url}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:image" content="${image}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(description)}">
<meta name="twitter:image" content="${image}">
${jsonld ? `<script type="application/ld+json">\n${JSON.stringify(jsonld, null, 2)}\n</script>\n` : ''}<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Bungee&family=IBM+Plex+Mono:wght@500;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/css/style.css?v=${siteCssV}">
<link rel="stylesheet" href="/css/site-pages.css?v=${pagesCssV}">
<link rel="stylesheet" href="/games/shared/site.css?v=${gmCssV}">
</head>
<body class="site-page">
  <nav class="site-nav" aria-label="Site">
    <a class="site-nav-brand" href="/">PAWIVE</a>
    <div class="site-nav-links">
      <a href="/">Play</a>
      <a class="is-active" href="/games/">Games</a>
      <a href="/faq">FAQ</a>
      <a href="/about">About</a>
      <a href="/contact">Contact</a>
      <a href="/privacy">Privacy</a>
      <a href="/terms">Terms</a>
    </div>
  </nav>
`;

const foot = script => `
  <footer class="site-footer">
    <span>&copy; Pawive</span>
    <a href="/about">About</a>
    <a href="/contact">Contact</a>
    <a href="/privacy">Privacy</a>
    <a href="/terms">Terms</a>
  </footer>
  <script type="module" src="${script}"></script>
</body>
</html>
`;

const card = (g, { tag = 'li' } = {}) => {
  const inner = `
        <img src="/games/shared/thumbs/${g.slug}.svg" width="320" height="200" alt="" loading="lazy">
        <h3 class="gm-card-name">${esc(g.name)}</h3>
        <p class="gm-card-blurb">${esc(g.blurb)}</p>
        <div class="gm-card-foot"><span class="gm-tag">${esc(g.category)}</span><span class="gm-card-go">${g.ready ? 'Play &rarr;' : 'Soon'}</span></div>`;
  const body = g.ready
    ? `<a class="gm-card" href="/games/${g.slug}/" style="--gm-c:${g.color}">${inner}\n      </a>`
    : `<div class="gm-card is-soon" style="--gm-c:${g.color}" aria-label="${esc(g.name)}, coming soon">${inner}\n      </div>`;
  return `      <${tag} data-slug="${g.slug}">${body}</${tag}>`;
};

// ── Hub ──
const listed = GAMES;
// The hub's personal parts are in the HTML from the start, so filling them in moves nothing.
// The daily banner shows the game for the day the page was built; hub.js swaps in today's.
const dailyGames = GAMES.filter(g => g.ready && g.daily);
const builtDaily = dailyGames.length ? dailyGames[dayNumber() % dailyGames.length] : null;
// "Continue playing" is built by a tiny inline script while the page is still being read
// (before the first paint), from the saved list of recent games. No globals.
const readyMap = Object.fromEntries(GAMES.filter(g => g.ready).map(g => [g.slug, [g.name, g.color]]));
const continueScript = `<script>(function(){try{var G=${JSON.stringify(readyMap)},r=JSON.parse(localStorage.getItem('gm_recent')||'null'),d=(r&&r.v===1&&r.d)||[],h='',n=0,e=function(t){return String(t).replace(/[&<>"']/g,function(c){return'&#'+c.charCodeAt(0)+';'})};for(var i=0;i<d.length&&n<6;i++){var g=G[d[i].slug];if(!g)continue;n++;h+='<li><a class="gm-card" href="/games/'+d[i].slug+'/" style="--gm-c:'+g[1]+'"><img src="/games/shared/thumbs/'+d[i].slug+'.svg" width="320" height="200" alt=""><h3 class="gm-card-name">'+e(g[0])+'</h3>'+(d[i].note?'<span class="gm-card-note">'+e(d[i].note)+'</span>':'')+'<span class="gm-card-go">Continue &rarr;</span></a></li>'}if(n){var s=document.getElementById('gm-continue');s.querySelector('ul').innerHTML=h;s.hidden=false}}catch(x){}})()</script>`;
const hub = head({
  title: 'Free Games — Pawive',
  description: 'Free browser games on Pawive: puzzles, cards, word games, arcade and more. No download, no sign-up, progress saved on your device.',
  url: `${SITE}/games/`,
  jsonld: {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: 'Pawive Games',
    url: `${SITE}/games/`,
    hasPart: listed.filter(g => g.ready).map(g => ({ '@type': 'VideoGame', name: g.name, url: `${SITE}/games/${g.slug}/` }))
  }
}) + `
  <main class="site-main gm-main">
    <p class="site-eyebrow">Pawive</p>
    <h1>Games</h1>
    <p class="gm-lede">Quick games for a coffee break. Free, no download, and your progress stays on this device.</p>

    <section class="gm-me" data-gm-me aria-label="Your progress">
      <div class="gm-me-level">
        <strong data-gm-level>Level 1</strong>
        <div class="gm-bar" role="progressbar" aria-label="Progress to the next level" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><span data-gm-bar></span></div>
        <span class="gm-me-stat" data-gm-xp>0 / 100 XP</span>
      </div>
      <span class="gm-me-stat">Visit streak <b data-gm-visit>1</b></span>
      <span class="gm-me-stat">Daily streak <b data-gm-dstreak>0</b></span>
    </section>

${builtDaily ? `    <section class="gm-daily" data-gm-daily aria-label="Daily challenge">
      <div class="gm-daily-text">
        <span class="gm-daily-kicker">Daily challenge</span>
        <span class="gm-daily-title" data-gm-daily-title>${esc(builtDaily.name)}</span>
        <span class="gm-daily-note" data-gm-daily-note>Today's puzzle is the same for everyone. +50 XP the first time you finish it.</span>
      </div>
      <a class="gm-btn gm-btn-fill" data-gm-daily-go href="/games/${builtDaily.slug}/?daily=1">Play the daily</a>
    </section>
` : ''}
    <section id="gm-continue" data-gm-continue hidden aria-labelledby="gm-continue-h">
      <h2 class="gm-h2" id="gm-continue-h">Continue playing</h2>
      <ul class="gm-row"></ul>
    </section>
    ${continueScript}

    <section aria-labelledby="gm-all-h">
      <h2 class="gm-h2" id="gm-all-h">All games</h2>
      <div class="gm-tools" data-gm-tools>
        <label class="gm-sr" for="gm-search">Search games</label>
        <input class="gm-search" id="gm-search" data-gm-search type="search" placeholder="Search games" autocomplete="off">
        <div class="gm-chips" role="group" aria-label="Category">
          <button type="button" class="gm-chip" data-gm-cat="All" aria-pressed="true">All</button>
${CATEGORIES.filter(c => listed.some(g => g.category === c)).map(c => `          <button type="button" class="gm-chip" data-gm-cat="${c}" aria-pressed="false">${c}</button>`).join('\n')}
        </div>
      </div>
      <p class="gm-empty" data-gm-empty hidden aria-live="polite"></p>
      <ul class="gm-grid" data-gm-grid>
${listed.map(g => card(g)).join('\n')}
      </ul>
    </section>
  </main>
` + foot('/games/shared/hub.js');

fs.writeFileSync(path.join(ROOT, 'games/index.html'), hub);

// ── Game pages ──
const pages = [...GAMES.filter(g => g.ready), DEMO];
for (const g of pages) {
  const url = `${SITE}/games/${g.slug}/`;
  const ogFile = `games/${g.slug}/og.png`;
  const image = fs.existsSync(path.join(ROOT, ogFile)) ? `${SITE}/${ogFile}` : `${SITE}/og-image.png`;
  const more = GAMES.filter(o => o.ready && o.slug !== g.slug).slice(0, 4);
  const html = head({
    title: `${g.name} — Free ${g.category} Game | Pawive`,
    description: g.description,
    url,
    image,
    robots: g.hidden ? 'noindex, nofollow' : 'index, follow',
    jsonld: g.hidden ? null : {
      '@context': 'https://schema.org',
      '@type': 'VideoGame',
      name: g.name,
      description: g.description,
      url,
      genre: g.category,
      gamePlatform: 'Web browser',
      applicationCategory: 'Game',
      operatingSystem: 'Any',
      isAccessibleForFree: true,
      publisher: { '@type': 'Organization', name: 'Pawive', url: SITE }
    }
  }) + `
  <main class="site-main gm-main">
    <p class="site-eyebrow"><a href="/games/">Games</a> &middot; ${esc(g.category)}</p>
    <h1 class="gm-title">${esc(g.name)}</h1>
    <p class="gm-lede gm-tagline">${esc(g.blurb)}</p>

    <div class="gm-box" data-gm-box>
      <div class="gm-stage" data-gm-stage data-slug="${g.slug}" data-title="${esc(g.name)}" style="--gm-ar-d:${g.ar};--gm-ar-m:${g.arM}">
        <div class="gm-loading" aria-hidden="true">
          <img src="/games/shared/thumbs/${g.slug === '_demo' ? 'block-drop' : g.slug}.svg" width="320" height="200" alt="">
          <span>Loading&hellip;</span>
        </div>
      </div>
      <div class="gm-controls" role="group" aria-label="Game controls">
        <button type="button" class="gm-btn" data-gm-action="restart">Restart</button>
        <button type="button" class="gm-btn" data-gm-action="mute" aria-pressed="false">Sound: off</button>
        <button type="button" class="gm-btn" data-gm-action="fullscreen" aria-pressed="false">Full screen</button>
      </div>
    </div>

    <section class="gm-how" aria-labelledby="gm-how-h">
      <div>
        <h2 id="gm-how-h">How to play</h2>
        <ol>
${g.how.map(s => `          <li>${esc(s)}</li>`).join('\n')}
        </ol>
      </div>
      <div>
        <h2>Controls</h2>
        <p class="gm-keys">${esc(g.keys)}</p>
        <p class="gm-keys">Sound is off until you turn it on. Progress is saved on this device.</p>
      </div>
    </section>
${more.length ? `
    <section aria-labelledby="gm-more-h">
      <h2 id="gm-more-h">More games</h2>
      <ul class="gm-row">
${more.map(o => card(o)).join('\n')}
      </ul>
    </section>
` : ''}  </main>
` + foot('/games/shared/frame.js');
  fs.mkdirSync(path.join(ROOT, 'games', g.slug), { recursive: true });
  fs.writeFileSync(path.join(ROOT, 'games', g.slug, 'index.html'), html);
}

console.log('wrote games/index.html and', pages.length, 'game page(s):', pages.map(g => g.slug).join(', '));
