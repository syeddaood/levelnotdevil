// Every game on the hub. Plain data: the hub, the game pages and the page generator
// (games/tools/pages.mjs) all read it. A game shows as "Soon" until `ready` is true.
//   ar / arM: the game area's width / height on wide and narrow (<= 700px) screens
//   daily:    has a daily challenge (shown in the hub's Daily banner)

export const CATEGORIES = ['Puzzle', 'Cards', 'Arcade', 'Word', 'Idle', 'Driving'];

export const GAMES = [
  {
    slug: 'block-drop', name: 'Block Drop', category: 'Puzzle', color: '#63DEF7', ar: 0.75, arM: 0.68, daily: true, ready: true,
    blurb: 'Fit the pieces. Fill a line. Watch it go.',
    description: 'Drag blocks onto an 8×8 board and clear full rows and columns. Chain clears for combos, earn bombs and fresh pieces, and try the daily board.',
    how: ['Drag a piece from the tray onto the board, or tap it and then tap where it goes.', 'Fill a whole row or column to clear it.', 'Clear lines on back-to-back turns for a combo. Combos earn bombs; clearing 3 lines at once earns new pieces.', 'The game ends when no piece in the tray fits.'],
    keys: 'Mouse or touch: drag. Keyboard: 1–3 pick a piece, arrows move it, Space places it, B bomb, N new pieces, Z undoes once, P pauses.'
  },
  {
    slug: 'merge-up', name: 'Merge Up', category: 'Puzzle', color: '#FFD84D', ar: 0.75, arM: 0.68, daily: false, ready: true,
    blurb: 'Two of a kind make one bigger one.',
    description: 'Swipe to slide the tiles and merge matching numbers. Boards from 3×3 to 6×6, a 3-minute blitz, optional wildcards and blockers, and six tile themes to earn.',
    how: ['Swipe or press an arrow key: every tile slides that way.', 'Two equal tiles that touch merge into their sum.', 'A star wildcard merges with any number and doubles it. Stone blockers stay put and crumble after a few moves.', 'No moves left, or no time left in Blitz, ends the game.'],
    keys: 'Swipe, or arrow keys / WASD. Z undoes (3 per game). P or Esc pauses.'
  },
  {
    slug: 'solitaire-suite', name: 'Solitaire Suite', category: 'Cards', color: '#3EF0C0', ar: 1.45, arM: 0.62, daily: true, ready: true,
    blurb: 'Five solitaires. One quiet table.',
    description: 'Klondike, Spider, FreeCell, Pyramid and TriPeaks at one table. Unlimited undo, hints that explain the move, a daily deal, and an Easy option that only deals games you can win.',
    how: ['Pick a game from the table menu.', 'Drag a card, or tap it to send it to the best spot.', 'Undo as often as you like.', 'Ask for a hint: it tells you why the move helps.'],
    keys: 'Mouse or touch: drag, or tap to send. Keyboard: arrows move, Space picks up and drops, Enter sends a card to its best spot, Z undo, H hint, N new deal.'
  },
  {
    slug: 'slither-arena', name: 'Slither Arena', category: 'Arcade', color: '#9BE564', ar: 1.6, arM: 0.75, daily: false, ready: true,
    blurb: 'Eat, grow, and make them crash into you.',
    description: 'Steer a snake through an arena of bots. Eat to grow, make others crash into you, and be the longest when the 3-minute round ends. Unlock skins as you grow.',
    how: ['Steer toward the pointer, or with the arrow keys.', 'Eat glowing dots to grow.', 'If your head hits another snake or the wall, you are out.', 'Hold to boost: faster, but you shrink.'],
    keys: 'Mouse or touch to steer, hold (or a second finger, or Boost) to speed up. Keyboard: left/right to turn, Space to boost, P to pause.'
  },
  {
    slug: 'bubble-pop-journey', name: 'Bubble Pop Journey', category: 'Arcade', color: '#FF4A86', ar: 0.75, arM: 0.62, daily: false, ready: true,
    blurb: 'Aim, bank, pop three or more.',
    description: 'Shoot bubbles to make groups of three and drop whole clusters. Sixty levels in six worlds with star ratings, a boss wall every ten, stones and shelled bubbles, and a relaxed endless mode.',
    how: ['Aim with the pointer, or drag and let go on touch; the guide line shows one bounce.', 'Match three or more of a colour to pop them.', 'Bubbles left hanging fall too.', 'Clear the board before you run out of shots, and keep bubbles above the line.'],
    keys: 'Mouse or touch to aim and shoot. Keyboard: left/right to aim, Space to shoot, X to swap, Escape for the menu.'
  },
  {
    slug: 'mahjong-calm', name: 'Mahjong Calm', category: 'Puzzle', color: '#FF9EC4', ar: 1.5, arM: 0.7, daily: true, ready: true,
    blurb: 'Match free tiles. Breathe out.',
    description: 'Clear the stack by matching pairs of free tiles. Every board can be solved. Five layouts, classic, fruit, space and pet tile sets, zen and timed modes, and a daily layout.',
    how: ['Match two identical free tiles to remove them.', 'A tile is free when nothing sits on it and its left or right side is open.', 'Stuck? Use a hint or a shuffle. The shuffle keeps the board clearable.'],
    keys: 'Mouse or touch. Keyboard: arrows move, Space selects, H hint, Z undo, X shuffle.'
  },
  {
    slug: 'word-hunt', name: 'Word Hunt', category: 'Word', color: '#9CFFF0', ar: 0.82, arM: 0.62, daily: true, ready: true,
    blurb: 'Six tries. One word. No pressure.',
    description: 'Guess the hidden word in six tries, with a hint on every letter. A daily puzzle for everyone, unlimited practice, 4 to 7 letters, hard mode, stats and colour-blind friendly hints.',
    how: ['Type a word and press Enter.', 'Green with a tick: right letter, right spot. Yellow with stripes: in the word, wrong spot. Plain: not in the word.', 'Find the word in six guesses.'],
    keys: 'Type with the keyboard or tap the letters on screen. Enter submits, Backspace deletes, Escape opens the menu.'
  },
  {
    slug: 'hex-spin', name: 'Hex Spin', category: 'Arcade', color: '#A99BFF', ar: 1, arM: 0.72, daily: false, ready: true,
    blurb: 'Turn the hexagon. Catch the falling blocks.',
    description: 'Blocks slide in toward a hexagon you can turn. Fill whole rings to clear them, use star blocks for double clears, and keep up as the speed climbs. Classic, Sprint and Chill modes.',
    how: ['Turn the hexagon so blocks land where you want.', 'Fill a whole ring to clear it. Stars clear the layer above too.', 'Hold saves the next block for later.', 'In Classic, a stack that reaches the edge ends the round.'],
    keys: 'Left/right, tap a side or swipe to turn. Down or swipe down drops faster. C, swipe up or Hold to hold. P to pause.'
  },
  {
    slug: 'tiny-space-colony', name: 'Tiny Space Colony', category: 'Idle', color: '#FF8A3D', ar: 1.6, arM: 0.6, daily: false, ready: true,
    blurb: 'Build a colony. It keeps working while you sleep.',
    description: 'Grow a small space colony: build mines, domes and labs, unlock new zones, and collect what it earned while you were away. Rebirth for permanent bonuses.',
    how: ['Tap the planet to mine ore.', 'Spend ore on buildings that mine for you.', 'Unlock new zones for new buildings and resources.', 'Come back later to collect what the colony earned.', 'Rebirth for a permanent bonus when growth slows.'],
    keys: 'Mouse or touch. Keyboard: Space mines, 1–4 buy, Left/Right switch zones, Tab through buttons.'
  },
  {
    slug: 'stunt-wheels', name: 'Stunt Wheels', category: 'Driving', color: '#FFE07A', ar: 1.78, arM: 1.0, daily: false, ready: true,
    blurb: 'Hills, loops and a lot of flipping.',
    description: 'Drive a bouncy buggy over hills, jumps and loops. Thirty levels in three worlds, a garage of upgrades, ghost races against your best time, and a level editor you can share by link.',
    how: ['Hold gas to drive, brake to slow or reverse.', 'In the air, gas and brake tip the car forward and back.', 'Reach the flag without landing on your roof.', 'Crashed? You restart instantly.'],
    keys: 'Right/D gas, Left/A brake, R restart, Esc pause. On touch, the two pedals on screen.'
  }
];

// A small test game used to check the page template and the SDK. Not listed anywhere, not deployed.
export const DEMO = {
  slug: '_demo', name: 'Template Check', category: 'Arcade', color: '#63DEF7', ar: 1.33, arM: 0.75, daily: true, ready: true, hidden: true,
  blurb: 'Tap the dots before they fade.',
  description: 'A tiny test game for the games template.',
  how: ['Tap or click each dot before it fades.', 'Missing three dots ends the round.'],
  keys: 'Mouse or touch. Space starts.'
};

export const bySlug = slug => GAMES.find(g => g.slug === slug) || (slug === DEMO.slug ? DEMO : null);
export const readyGames = () => GAMES.filter(g => g.ready);
