// Template Check: a tiny test game that uses every part of the SDK, to prove the
// game page template works. Not listed on the hub and not deployed.
import { initGame } from '../shared/sdk.js';
import { gameOver, panel, closePanel, toast, el } from '../shared/game-ui.js';

const sdk = initGame('_demo');
const { audio, input, theme } = sdk;
const canvas = document.getElementById('c');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const isDaily = new URLSearchParams(location.search).has('daily');

let W = 0, H = 0, dpr = 1;
function resize() {
  dpr = Math.min(2, window.devicePixelRatio || 1);
  W = canvas.clientWidth || innerWidth;
  H = canvas.clientHeight || innerHeight;
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  draw();
}
canvas.style.width = '100%';
canvas.style.height = '100%';
addEventListener('resize', resize);

let state = 'menu', dots = [], score = 0, misses = 0, spawnTimer = null, rand = sdk.rng(Date.now());

function start() {
  state = 'play';
  score = 0; misses = 0; dots = [];
  rand = isDaily ? sdk.dailyRng() : sdk.rng(Date.now());
  sdk.start(isDaily ? 'daily' : 'classic');
  spawnTimer = sdk.timer(spawn, 650, { repeat: true });
  status.textContent = 'Round started';
}

function spawn() {
  const r = Math.max(16, Math.min(W, H) * 0.06);
  dots.push({ x: r + rand.next() * (W - 2 * r), y: r + rand.next() * (H - 2 * r), r, life: 1.6, age: 0 });
}

async function end() {
  state = 'over';
  if (spawnTimer) spawnTimer();
  audio.play('lose');
  const result = await sdk.over({ mode: isDaily ? 'daily' : 'classic', score, xp: score * 2, isDaily, note: `Best ${Math.max(score, sdk.best() || 0)}` });
  gameOver(sdk, { score, result, stats: [['Dots', score]], onAgain: start });
}

input.attach(canvas, {
  onTap(p) {
    if (state !== 'play') return;
    const hit = dots.findIndex(d => Math.hypot(d.x - p.x, d.y - p.y) <= d.r + 6);
    if (hit >= 0) {
      dots.splice(hit, 1);
      score++;
      audio.play('pop', { pitch: 1 + (score % 5) * 0.08 });
      if (score % 10 === 0) toast(`${score} dots!`);
    } else audio.play('tap');
  }
});
input.keys({ onKey(name) { if (name === 'action' && state === 'menu') { closeMenu(); start(); } } });

sdk.onRestart(() => { if (spawnTimer) spawnTimer(); closePanel(); start(); });
theme.onThemeChange(draw);

sdk.loop(dt => {
  if (state === 'play') {
    for (const d of dots) d.age += dt;
    const gone = dots.filter(d => d.age >= d.life).length;
    if (gone) { misses += gone; dots = dots.filter(d => d.age < d.life); audio.play('error'); }
    if (misses >= 3) end();
  }
  draw();
});

function draw() {
  if (!W) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = theme.color('bg');
  ctx.fillRect(0, 0, W, H);
  for (const d of dots) {
    ctx.globalAlpha = Math.max(0.15, 1 - d.age / d.life);
    ctx.fillStyle = theme.color('accent');
    ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = theme.color('text');
  ctx.font = '700 16px "IBM Plex Mono", monospace';
  ctx.fillText(`Score ${score}   Misses ${misses}/3${isDaily ? '   Daily' : ''}`, 12, 26);
}

let closeMenu = () => {};
function menu() {
  closeMenu = panel({
    title: 'Template Check',
    body: [el('p', {}, 'Tap the dots before they fade. Three misses and the round ends.')],
    buttons: [{ label: 'Play', primary: true, onClick: start }]
  });
}

resize();
menu();

// for the automated checks (this test game is never deployed)
window.__demo = { get dots() { return dots; }, get score() { return score; }, get state() { return state; } };
