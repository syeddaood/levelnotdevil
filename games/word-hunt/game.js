// Word Hunt: find the hidden word in six tries, with a hint for every letter.
// Answers come from our own list (answers.js). Guesses are checked against a public-domain
// dictionary (ENABLE), loaded per word length after the first paint (words-N.txt).
import { initGame } from '../shared/sdk.js';
import { gameOver, panel, closePanel, isPanelOpen, toast, el } from '../shared/game-ui.js';
import { ANSWERS } from './answers.js';

const sdk = initGame('word-hunt');
const { audio, input, theme, daily } = sdk;
const root = document.getElementById('root');
const boardEl = document.getElementById('board');
const kbEl = document.getElementById('kb');
const status = document.getElementById('status');
const modeLabel = document.getElementById('modeLabel');

const TRIES = 6;
const LENGTHS = [4, 5, 6, 7];
const DAILY_LEN = 5;
const answers = {};
for (const n of LENGTHS) answers[n] = ANSWERS[n].split(' ');
const STATE_WORDS = { c: 'right spot', p: 'in the word, wrong spot', a: 'not in the word' };
const RANK = { a: 1, p: 2, c: 3 };

// ---------- saves ----------
const settings = sdk.store.read('settings', { len: 5, hard: false, hc: false });
const blankStats = () => ({ p: 0, w: 0, cur: 0, max: 0, dist: [0, 0, 0, 0, 0, 0] });
let stats = sdk.store.read('stats', {});
const statFor = key => (stats[key] = stats[key] || blankStats());
const saveSettings = () => sdk.store.write('settings', settings);

// ---------- dictionary (lazy) ----------
const dicts = {};
function loadDict(n) {
  if (!dicts[n]) {
    dicts[n] = fetch(new URL(`words-${n}.txt`, import.meta.url))
      .then(r => (r.ok ? r.text() : Promise.reject(new Error('dictionary'))))
      .then(t => t.trim().toLowerCase())
      .catch(() => null);
  }
  return dicts[n];
}
async function isWord(w) {
  const n = w.length;
  if (answers[n].includes(w)) return true;
  const s = await loadDict(n);
  if (s == null) return true; // offline: accept the guess rather than block the game
  let lo = 0, hi = s.length / n - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const m = s.substr(mid * n, n);
    if (m === w) return true;
    if (m < w) lo = mid + 1; else hi = mid - 1;
  }
  return false;
}

// ---------- scoring ----------
function score(guess, answer) {
  const n = guess.length, out = Array(n).fill('a'), left = {};
  for (let i = 0; i < n; i++) {
    if (guess[i] === answer[i]) out[i] = 'c';
    else left[answer[i]] = (left[answer[i]] || 0) + 1;
  }
  for (let i = 0; i < n; i++) {
    if (out[i] === 'c') continue;
    if (left[guess[i]] > 0) { out[i] = 'p'; left[guess[i]]--; }
  }
  return out;
}

// In hard mode every hint you have seen must be used.
function hardProblem(guess) {
  const need = {};
  for (const g of game.guesses) {
    const r = score(g, game.answer), count = {};
    for (let i = 0; i < g.length; i++) {
      if (r[i] === 'c' && guess[i] !== g[i]) return `Letter ${i + 1} must be ${g[i].toUpperCase()}`;
      if (r[i] !== 'a') count[g[i]] = (count[g[i]] || 0) + 1;
    }
    for (const [ch, k] of Object.entries(count)) need[ch] = Math.max(need[ch] || 0, k);
  }
  for (const [ch, k] of Object.entries(need)) {
    const have = guess.split('').filter(c => c === ch).length;
    if (have < k) return `Use the ${ch.toUpperCase()}${k > 1 ? ` (${k} times)` : ''}`;
  }
  return null;
}

// ---------- game state ----------
const dayNo = daily.dayNumber();
let dailyOrder = null;
function dailyAnswer() {
  // A fixed shuffle of the list, walked one word per day: no repeats until the list runs out.
  if (!dailyOrder) dailyOrder = sdk.rng('word-hunt|daily-order').shuffle(answers[DAILY_LEN]);
  return dailyOrder[((dayNo - 1) % dailyOrder.length + dailyOrder.length) % dailyOrder.length];
}

let game = null;       // { mode: 'practice'|'daily', len, answer, guesses, hard, done, won }
let typed = '';
let busy = false;      // true while a guess is being revealed
let started = false;   // a round has begun this visit
let tiles = [];        // tiles[row][col]
let gen = 0;           // bumps on every new round, so old timers know they are stale
let shownLen = 5;      // word length of the board on screen
const keyEls = {};

function saveGame() {
  if (!game) return;
  if (game.mode === 'daily') sdk.store.write('daily', { day: dayNo, guesses: game.guesses, hard: game.hard, done: game.done, won: game.won });
  else sdk.store.update('practice', {}, s => { s[game.len] = game.done ? null : { answer: game.answer, guesses: game.guesses, hard: game.hard }; });
}

function pickPractice(n) {
  const recent = sdk.store.read('recent', {});
  const seen = new Set(recent[n] || []);
  const pool = answers[n].filter(w => !seen.has(w));
  const r = sdk.rng(Date.now() ^ Math.floor(Math.random() * 1e9));
  const w = r.pick(pool.length ? pool : answers[n]);
  recent[n] = [...(recent[n] || []), w].slice(-Math.floor(answers[n].length * 0.6));
  sdk.store.write('recent', recent);
  return w;
}

function practiceGame(n, fresh) {
  const saved = !fresh && (sdk.store.read('practice', {})[n]);
  if (saved && answers[n].includes(saved.answer)) return { mode: 'practice', len: n, answer: saved.answer, guesses: saved.guesses || [], hard: !!saved.hard, done: false, won: false };
  return { mode: 'practice', len: n, answer: pickPractice(n), guesses: [], hard: settings.hard, done: false, won: false };
}

function dailyGame() {
  const saved = sdk.store.read('daily', null);
  const answer = dailyAnswer();
  if (saved && saved.day === dayNo) return { mode: 'daily', len: DAILY_LEN, answer, guesses: saved.guesses || [], hard: !!saved.hard, done: !!saved.done, won: !!saved.won };
  return { mode: 'daily', len: DAILY_LEN, answer, guesses: [], hard: settings.hard, done: false, won: false };
}

// An unfinished practice word with guesses counts as a loss when it is thrown away.
function abandonSaved(n) {
  const saved = sdk.store.read('practice', {})[n];
  if (saved && saved.guesses && saved.guesses.length) {
    const st = statFor(n);
    st.p++; st.cur = 0; st.last = 0;
    sdk.store.write('stats', stats);
  }
}

function begin(g) {
  gen++;
  game = g;
  typed = '';
  busy = false;
  started = true;
  saveGame();
  buildBoard();
  buildKeys();
  updateLabel();
  loadDict(game.len);
  if (!game.done) {
    sdk.start(game.mode === 'daily' ? 'daily' : `len${game.len}`);
    const left = TRIES - game.guesses.length;
    say(`${game.mode === 'daily' ? `Daily puzzle ${dayNo}` : 'New word'}: ${game.len} letters, ${left} ${left === 1 ? 'try' : 'tries'} left.`);
  }
}

function startPractice(n = settings.len, fresh = false) {
  if (fresh) abandonSaved(n);
  begin(practiceGame(n, fresh));
}

function startDaily() {
  begin(dailyGame());
  if (game.done) dailyDonePanel();
}

function updateLabel() {
  const bits = game.mode === 'daily' ? [`Daily #${dayNo}`] : [`${game.len} letters`];
  if (game.hard) bits.push('Hard');
  modeLabel.textContent = bits.join(' · ');
}

// ---------- board ----------
function buildBoard() {
  boardEl.textContent = '';
  shownLen = game.len;
  const grid = el('ol', { class: 'wh-grid', 'aria-label': 'Guesses' });
  tiles = [];
  for (let r = 0; r < TRIES; r++) {
    const row = el('li', { class: 'wh-row' });
    const rowTiles = [];
    for (let c = 0; c < game.len; c++) {
      const t = el('div', { class: 'wh-tile', 'aria-hidden': 'true' });
      row.append(t);
      rowTiles.push(t);
    }
    grid.append(row);
    tiles.push(rowTiles);
  }
  boardEl.append(grid);
  game.guesses.forEach((g, r) => paintRow(r, g, score(g, game.answer)));
  paintTyped();
  layout();
}

function rowLabel(r) {
  const g = game.guesses[r];
  if (!g) return r === game.guesses.length && typed ? `Typing: ${typed.toUpperCase().split('').join(' ')}` : `Row ${r + 1}, empty`;
  const res = score(g, game.answer);
  return `Guess ${r + 1}, ${g.toUpperCase()}: ` + g.split('').map((ch, i) => `${ch.toUpperCase()} ${STATE_WORDS[res[i]]}`).join(', ');
}

function paintRow(r, g, res) {
  tiles[r].forEach((t, i) => { t.textContent = g[i]; t.classList.add('filled'); t.dataset.s = res[i]; });
  tiles[r][0].parentElement.setAttribute('aria-label', rowLabel(r));
}

function paintTyped() {
  const r = game.guesses.length;
  if (r >= TRIES || game.done) return;
  tiles[r].forEach((t, i) => { t.textContent = typed[i] || ''; t.classList.toggle('filled', !!typed[i]); delete t.dataset.s; });
  tiles[r][0].parentElement.setAttribute('aria-label', rowLabel(r));
}

// ---------- keyboard ----------
const ROWS = ['qwertyuiop', 'asdfghjkl', '+zxcvbnm-'];
const BACK_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5h11v14H9l-6-7z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M12 9l5 6M17 9l-5 6" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
function buildKeys() {
  kbEl.textContent = '';
  for (const row of ROWS) {
    const rowEl = el('div', { class: 'wh-kb-row' });
    for (const ch of row) {
      let b;
      if (ch === '+') b = el('button', { type: 'button', class: 'wh-key wide', 'aria-label': 'Enter' }, 'Enter');
      else if (ch === '-') { b = el('button', { type: 'button', class: 'wh-key wide', 'aria-label': 'Delete letter' }); b.innerHTML = BACK_SVG; }
      else { b = el('button', { type: 'button', class: 'wh-key', 'aria-label': ch.toUpperCase() }, ch); keyEls[ch] = b; }
      b.addEventListener('click', e => {
        if (e.detail > 0) b.blur(); // a mouse or touch press: keep typing keys out of the button
        if (ch === '+') submit(); else if (ch === '-') back(); else addLetter(ch);
      });
      rowEl.append(b);
    }
    kbEl.append(rowEl);
  }
  paintKeys();
}

function paintKeys() {
  const best = {};
  for (const g of game.guesses) {
    const res = score(g, game.answer);
    g.split('').forEach((ch, i) => { if (!best[ch] || RANK[res[i]] > RANK[best[ch]]) best[ch] = res[i]; });
  }
  for (const [ch, b] of Object.entries(keyEls)) {
    if (best[ch]) { b.dataset.s = best[ch]; b.setAttribute('aria-label', `${ch.toUpperCase()}, ${STATE_WORDS[best[ch]]}`); }
    else { delete b.dataset.s; b.setAttribute('aria-label', ch.toUpperCase()); }
  }
}

// ---------- typing ----------
const motion = () => !theme.reducedMotion();
function canType() { return game && !game.done && !busy && !isPanelOpen(); }

function addLetter(ch) {
  if (!canType() || typed.length >= game.len) return;
  typed += ch;
  paintTyped();
  const t = tiles[game.guesses.length][typed.length - 1];
  if (motion()) { t.classList.remove('pop'); void t.offsetWidth; t.classList.add('pop'); }
  audio.play('tap', { pitch: 0.9 + typed.length * 0.05 });
}

function back() {
  if (!canType() || !typed) return;
  typed = typed.slice(0, -1);
  paintTyped();
  audio.play('move');
}

function shake(msg) {
  audio.play('error');
  toast(msg);
  say(msg);
  const row = tiles[game.guesses.length][0].parentElement;
  if (motion()) { row.classList.remove('shake'); void row.offsetWidth; row.classList.add('shake'); }
}

async function submit() {
  if (!canType()) return;
  if (typed.length < game.len) { shake(`Not enough letters: ${game.len} needed`); return; }
  const g = typed;
  if (game.hard) { const p = hardProblem(g); if (p) { shake(p); return; } }
  busy = true;
  const ok = await isWord(g);
  busy = false;
  if (typed !== g || game.done) return;
  if (!ok) { shake('Not in the word list'); return; }
  reveal(g);
}

function reveal(g) {
  busy = true;
  const r = game.guesses.length;
  const res = score(g, game.answer);
  game.guesses.push(g);
  typed = '';
  const won = g === game.answer, lost = !won && game.guesses.length >= TRIES;
  if (won || lost) { game.done = true; game.won = won; }
  saveGame();
  const finish = () => {
    tiles[r][0].parentElement.setAttribute('aria-label', rowLabel(r));
    paintKeys();
    busy = false;
    say(rowLabel(r) + (won || lost ? '' : `. ${TRIES - game.guesses.length} left.`));
    if (won || lost) end(won);
  };
  if (!motion()) { paintRow(r, g, res); finish(); return; }
  const STEP = 280, my = gen;
  tiles[r].forEach((t, i) => {
    sdk.timer(() => { t.classList.remove('pop'); t.classList.add('flip'); }, i * STEP);
    sdk.timer(() => { t.dataset.s = res[i]; if (my === gen) audio.play(res[i] === 'c' ? 'coin' : res[i] === 'p' ? 'pop' : 'move', { pitch: 1 + i * 0.04 }); }, i * STEP + 250);
  });
  sdk.timer(() => { if (my !== gen) return; tiles[r].forEach(t => t.classList.remove('flip')); finish(); }, (g.length - 1) * STEP + 520);
}

// ---------- end of a round ----------
async function end(won) {
  const n = game.guesses.length;
  const key = game.mode === 'daily' ? 'daily' : String(game.len);
  const st = statFor(key);
  st.p++;
  if (won) { st.w++; st.cur++; st.max = Math.max(st.max, st.cur); st.dist[n - 1]++; } else st.cur = 0;
  st.last = won ? n : 0;
  sdk.store.write('stats', stats);

  if (won) {
    audio.play('win');
    if (motion()) tiles[n - 1].forEach((t, i) => { t.style.animationDelay = `${i * 0.08}s`; t.classList.add('win'); });
    toast(['Genius', 'Brilliant', 'Great', 'Nice', 'Good', 'Phew'][n - 1]);
  } else {
    audio.play('lose');
    toast(game.answer.toUpperCase());
  }
  say(won ? `Solved in ${n} of ${TRIES}.` : `Out of tries. The word was ${game.answer.toUpperCase()}.`);

  const isDaily = game.mode === 'daily';
  const xp = won ? Math.min(40, 8 + (TRIES + 1 - n) * 4 + (game.len - 4) * 2 + (game.hard ? 4 : 0)) : 4;
  const note = isDaily ? `Daily #${dayNo}: ${won ? n : 'X'}/${TRIES}` : (st.cur > 1 ? `Streak ${st.cur}` : `Won ${st.w} of ${st.p}`);
  const result = await sdk.over({ mode: isDaily ? 'daily' : `len${game.len}`, score: won ? n : TRIES + 1, lowerIsBetter: true, xp, won, isDaily, note });
  const shown = won ? result : { ...result, isBest: false, best: null };
  const wait = motion() ? 900 : 0, my = gen;
  sdk.timer(() => { if (my === gen) resultPanel(won, shown); }, wait);
}

function resultPanel(won, result) {
  const n = game.guesses.length;
  const key = game.mode === 'daily' ? 'daily' : String(game.len);
  const st = statFor(key);
  gameOver(sdk, {
    title: won ? (n === 1 ? 'First try!' : `Solved in ${n}`) : 'Out of tries',
    scoreLabel: 'The word',
    score: game.answer.toUpperCase(),
    result,
    won,
    stats: [['Played', st.p], ['Win %', pct(st)], ['Streak', st.cur], ['Max', st.max]],
    onAgain: () => (game.mode === 'daily' ? startPractice(settings.len) : startPractice(game.len, true)),
    extra: [{ label: 'Share', close: false, onClick: share }, { label: 'Stats', onClick: () => statsPanel(key) }]
  });
}

function dailyDonePanel() {
  const n = game.guesses.length;
  panel({
    title: `Daily #${dayNo} done`,
    body: [
      el('p', {}, game.won ? `You found ${game.answer.toUpperCase()} in ${n} of ${TRIES}.` : `The word was ${game.answer.toUpperCase()}.`),
      el('p', {}, 'A new word comes tomorrow. Practice as much as you like.')
    ],
    buttons: [
      { label: 'Practice', primary: true, onClick: () => startPractice(settings.len) },
      { label: 'Share', close: false, onClick: share },
      { label: 'Stats', onClick: () => statsPanel('daily') }
    ]
  });
}

const pct = st => (st.p ? Math.round((st.w / st.p) * 100) : 0);

// ---------- share ----------
function shareText() {
  const hc = settings.hc;
  const sq = { c: hc ? '\u{1F7E7}' : '\u{1F7E9}', p: hc ? '\u{1F7E6}' : '\u{1F7E8}', a: '⬛' };
  const head = game.mode === 'daily' ? `Word Hunt #${dayNo}` : `Word Hunt practice (${game.len} letters)`;
  const tries = `${game.won ? game.guesses.length : 'X'}/${TRIES}${game.hard ? '*' : ''}`;
  const grid = game.guesses.map(g => score(g, game.answer).map(s => sq[s]).join('')).join('\n');
  return `${head} ${tries}\n\n${grid}`;
}

async function share() {
  const text = shareText();
  let ok = false;
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(text); ok = true; }
  } catch { ok = false; }
  if (!ok) {
    try {
      const ta = el('textarea', { readonly: true, style: { position: 'fixed', top: '-200px', opacity: '0' } });
      ta.value = text;
      document.body.append(ta);
      ta.select();
      ok = document.execCommand('copy');
      ta.remove();
    } catch { ok = false; }
  }
  if (ok) { toast('Result copied'); say('Result copied to the clipboard.'); audio.play('tap'); return; }
  // Copy is blocked here: show the text so it can be copied by hand.
  const ta = el('textarea', { class: 'wh-share', readonly: true, 'aria-label': 'Your result' });
  ta.value = text;
  panel({
    title: 'Your result',
    body: [el('p', {}, 'Copy is blocked here. Select the text and copy it.'), ta],
    buttons: [{ label: 'Done', primary: true, onClick: () => { if (game.done) resultPanel(game.won, null); } }]
  });
  ta.select();
}

// ---------- panels ----------
function exampleRow(word, states) {
  return el('div', { class: 'wh-ex', 'aria-hidden': 'true' }, word.split('').map((ch, i) => {
    const t = el('div', { class: 'wh-tile filled' }, ch);
    if (states[i]) t.dataset.s = states[i];
    return t;
  }));
}

function helpPanel(after) {
  panel({
    title: 'How to play',
    body: [el('div', { class: 'wh-help' },
      el('p', {}, `Guess the word in ${TRIES} tries. Type a word and press Enter.`),
      exampleRow('plant', ['c', '', '', '', '']),
      el('p', {}, '\u2713 Right letter, right spot.'),
      exampleRow('stone', ['', '', 'p', '', '']),
      el('p', {}, '\u2194 In the word, wrong spot (striped).'),
      exampleRow('mouse', ['', '', '', 'a', '']),
      el('p', {}, 'Plain: not in the word.'),
      el('p', {}, 'Hard mode: use every hint you find. Contrast: orange and blue.')
    )],
    buttons: [{ label: 'Got it', primary: true, onClick: after || null }],
    onEscape: after || (() => {})
  });
}

function statsPanel(tab = game && game.mode === 'daily' ? 'daily' : String(settings.len), after) {
  const box = el('div', { class: 'wh-opts' });
  const tabs = el('div', { class: 'wh-tabs', role: 'group', 'aria-label': 'Which stats' }, el('span', { class: 'wh-sum' }, 'Letters'));
  const keys = [...LENGTHS.map(String), 'daily'];
  const tabBtns = keys.map(k => el('button', { type: 'button', class: 'gm-btn gm-btn-quiet', 'aria-label': k === 'daily' ? 'Daily' : `${k} letters`, onclick: () => show(k) }, k === 'daily' ? 'Daily' : k));
  tabs.append(...tabBtns);
  const body = el('div', { class: 'wh-opts' });
  box.append(tabs, body);
  function show(k) {
    tabBtns.forEach((b, i) => b.setAttribute('aria-pressed', String(keys[i] === k)));
    const st = stats[k] || blankStats();
    const max = Math.max(1, ...st.dist);
    body.textContent = '';
    body.append(
      el('dl', { class: 'gm-stats' }, [['Played', st.p], ['Win %', pct(st)], ['Streak', st.cur], ['Max', st.max]].map(([a, b]) => el('div', {}, el('dt', {}, a), el('dd', {}, String(b))))),
      el('p', {}, 'Guesses needed'),
      el('div', { class: 'wh-dist' }, st.dist.map((v, i) => el('div', { 'aria-label': `${i + 1} ${i ? 'guesses' : 'guess'}: ${v} ${v === 1 ? 'win' : 'wins'}` },
        el('b', { 'aria-hidden': 'true' }, String(i + 1)),
        el('span', { class: st.last === i + 1 ? 'last' : null, style: { width: `${Math.max(8, (v / max) * 100)}%` }, 'aria-hidden': 'true' }, String(v)))))
    );
  }
  show(keys.includes(tab) ? tab : '5');
  panel({ title: 'Stats', body: [box], buttons: [{ label: 'Close', primary: true, onClick: after || null }], onEscape: after || (() => {}) });
}

let menuOpen = false;
function menu() {
  menuOpen = true;
  const lenBtns = LENGTHS.map(n => el('button', { type: 'button', class: 'gm-btn gm-btn-quiet', 'aria-pressed': String(settings.len === n), 'aria-label': `${n} letters`, onclick: () => {
    settings.len = n; saveSettings();
    lenBtns.forEach((b, i) => b.setAttribute('aria-pressed', String(LENGTHS[i] === n)));
    audio.play('tap');
    loadDict(n);
  } }, String(n)));
  const toggle = (label, keyName, apply) => {
    const b = el('button', { type: 'button', class: 'gm-btn gm-btn-quiet', 'aria-pressed': String(!!settings[keyName]), 'aria-label': keyName === 'hc' ? 'High contrast colours' : label }, label);
    b.addEventListener('click', () => {
      settings[keyName] = !settings[keyName]; saveSettings();
      b.setAttribute('aria-pressed', String(settings[keyName]));
      apply && apply();
      audio.play('tap');
    });
    return b;
  };
  const done = sdk.isDailyDone() || (sdk.store.read('daily', null)?.day === dayNo && sdk.store.read('daily', null)?.done);
  const body = [
    el('p', {}, `Find the hidden word in ${TRIES} tries.`),
    el('div', { class: 'wh-opts' },
      el('div', { class: 'wh-opt', role: 'group', 'aria-label': 'Word length' }, el('span', {}, 'Letters'), lenBtns),
      el('div', { class: 'wh-opt' },
        toggle('Hard mode', 'hard', () => {
          if (game && !game.done && game.guesses.length === 0) { game.hard = settings.hard; saveGame(); updateLabel(); }
          else if (game && !game.done) toast('Hard mode starts with your next word');
        }),
        toggle('Contrast', 'hc', applyContrast)),
      el('p', { class: 'wh-sum' }, `Daily #${dayNo}: ${done ? 'done for today' : 'not played yet'}`))
  ];
  const close = panel({
    title: 'Word Hunt',
    body,
    buttons: [
      { label: 'Play', primary: true, onClick: () => { menuOpen = false; startPractice(settings.len); } },
      { label: done ? 'Daily (done)' : 'Daily', onClick: () => { menuOpen = false; startDaily(); } },
      { label: 'How to play', quiet: true, onClick: () => { menuOpen = false; helpPanel(reopen); } },
      { label: 'Stats', quiet: true, onClick: () => { menuOpen = false; statsPanel(undefined, reopen); } }
    ],
    onEscape: () => { menuOpen = false; if (!started) menu(); }
  });
  return close;
}
// Back to the menu after help or stats if no round is on yet.
function reopen() { if (!started) menu(); }

function applyContrast() { root.classList.toggle('hc', !!settings.hc); }

// ---------- layout ----------
function layout() {
  const W = root.clientWidth, H = root.clientHeight;
  const keyH = Math.round(Math.max(40, Math.min(56, H * 0.085)));
  root.style.setProperty('--key-h', keyH + 'px');
  const gap = W < 420 || H < 520 ? 4 : 6;
  root.style.setProperty('--gap', gap + 'px');
  const bw = boardEl.clientWidth, bh = boardEl.clientHeight, n = shownLen;
  const t = Math.floor(Math.min((bw - 8 - (n - 1) * gap) / n, (bh - 4 - (TRIES - 1) * gap) / TRIES, 66));
  root.style.setProperty('--tile', Math.max(24, t) + 'px');
}
addEventListener('resize', layout);

function say(text) { status.textContent = text; }

// ---------- input ----------
input.keys({
  onRaw(e) {
    if (isPanelOpen() || !game) return false;
    const k = e.key;
    if (k === 'Enter') {
      if (e.target && e.target.tagName === 'BUTTON') return false; // the focused button handles it
      submit();
      return true;
    }
    if (k === 'Backspace') { back(); return true; }
    if (/^[a-zA-Z]$/.test(k)) { addLetter(k.toLowerCase()); return true; }
    return false;
  },
  onKey(name) {
    if (name === 'action' && menuOpen && isPanelOpen()) { closePanel(); menuOpen = false; startPractice(settings.len); }
    else if (name === 'back' && !isPanelOpen()) menu();
  }
});

// A mouse or touch press should not leave focus on a header button (Enter would press it again).
const headBtn = (id, fn) => document.getElementById(id).addEventListener('click', e => { if (e.detail > 0) e.currentTarget.blur(); fn(); });
headBtn('menuBtn', () => menu());
headBtn('helpBtn', () => helpPanel());
headBtn('statsBtn', () => statsPanel());

sdk.onRestart(() => {
  closePanel();
  menuOpen = false;
  if (game && game.mode === 'daily' && !game.done) { begin(game); return; }
  startPractice(game && game.mode === 'practice' ? game.len : settings.len, true);
});

// ---------- boot ----------
applyContrast();
const wantDaily = new URLSearchParams(location.search).has('daily');
if (wantDaily) startDaily();
else {
  // Show an empty board behind the menu.
  game = { mode: 'practice', len: settings.len, answer: '', guesses: [], hard: settings.hard, done: false, won: false };
  buildBoard();
  buildKeys();
  updateLabel();
  game = null;
  menu();
}
layout();
// The dictionary for the current length loads after the first paint.
sdk.timer(() => loadDict(wantDaily ? DAILY_LEN : settings.len), 300);
