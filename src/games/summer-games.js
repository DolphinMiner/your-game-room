import { t } from '../i18n/index.js';
export const summerGames = {
  lantern: {
    title: 'LANTERN LANE',
    get subtitle() { return t('summer-games.lanternSubtitle'); },
    get genre() { return t('summer-games.lanternGenre'); },
    year: '1993',
    color: '#f7c172',
    get controls() { return t('summer-games.lanternControls'); },
    get hint() { return t('summer-games.lanternHint'); },
  },
  post: {
    title: 'SUNSET POST',
    get subtitle() { return t('summer-games.postSubtitle'); },
    get genre() { return t('summer-games.postGenre'); },
    year: '1995',
    color: '#ffab76',
    get controls() { return t('summer-games.postControls'); },
    get hint() { return t('summer-games.postHint'); },
  },
};

const puzzles = [[4], [0, 5, 7], [1, 3, 4, 7, 8]];
export function toggleLights(lights, cell) {
  return lights.map((on, i) =>
    Math.abs((i % 3) - (cell % 3)) + Math.abs(Math.floor(i / 3) - Math.floor(cell / 3)) <= 1 ? !on : on,
  );
}
export function street(level) {
  return puzzles[level].reduce(toggleLights, Array(9).fill(true));
}
export function startSummer(id) {
  return id === 'lantern'
    ? { lights: street(0), level: 0, moves: 0, cursor: 4 }
    : { x: 70, target: 329, sent: 0, dir: 1, feedback: '', flash: 0 };
}
export function summerInput(id, game, key) {
  if (id === 'lantern') {
    const diff = { arrowup: -3, arrowdown: 3, arrowleft: -1, arrowright: 1, w: -3, s: 3, a: -1, d: 1 }[key];
    if (diff) {
      const next = game.cursor + diff;
      if (
        next >= 0 &&
        next < 9 &&
        (Math.abs(diff) === 3 || Math.floor(next / 3) === Math.floor(game.cursor / 3))
      )
        game.cursor = next;
    }
    if (key !== ' ') return;
    game.lights = toggleLights(game.lights, game.cursor);
    game.moves++;
    if (!game.lights.every(Boolean)) return { sound: 'click' };
    const score = Math.max(50, 500 - 20 * (game.moves - 1));
    game.level++;
    game.cursor = 4;
    game.moves = 0;
    if (game.level < puzzles.length) game.lights = street(game.level);
    return { score, won: game.level === puzzles.length, sound: 'eat' };
  }
  if (key !== ' ' || game.flash > 0) return;
  game.flash = 0.36;
  const offset = Math.abs(game.x - game.target);
  if (offset > 42) {
    game.feedback = t('summer-games.miss');
    return { miss: true, sound: 'lose' };
  }
  game.feedback = offset < 9 ? t('summer-games.perfect') : t('summer-games.posted');
  game.sent++;
  game.target = 135 + ((game.sent * 217) % 370);
  return { score: Math.round(150 - offset * 2), won: game.sent === 8, sound: 'hit' };
}
export function moveLetter(game, dt) {
  game.flash = Math.max(0, game.flash - dt);
  game.x += game.dir * (200 + game.sent * 38) * dt;
  if (game.x >= 570 || game.x <= 70) {
    game.dir *= -1;
    game.x = Math.max(70, Math.min(570, game.x));
  }
}

export function paintSummer(id, g, rect, text) {
  const lane = id === 'lantern';
  const sky = lane
    ? ['#14243e', '#243657', '#4e4663', '#ad665c']
    : ['#353863', '#845477', '#ce7062', '#ffac65'];
  sky.forEach((c, i) => rect(0, 65 + 75 * i, 640, 80, c));
  for (let i = 0; i < 36; i++) rect((i * 87) % 635, 70 + ((i * 47) % 130), 2, 2, '#f7deab');
  for (let y = -40; y <= 40; y += 4) {
    const w = Math.round(Math.sqrt(1600 - y * y));
    rect(510 - w, 170 + y, 2 * w, 4, '#fee4ad');
  }
  for (let i = 0; i < 17; i++) {
    const top = 193 + ((i * 37) % 91);
    rect(i * 39, top, 40, 200, '#2a2940');
    for (let j = 0; j < 9; j++)
      if ((i * 7 + j * 13) % 5 < 2)
        rect(i * 39 + 7 + (j % 3) * 9, top + 12 + Math.floor(j / 3) * 13, 5, 7, '#da8e64');
  }
  rect(0, 340, 640, 150, '#142632');
  if (lane) {
    rect(193, 96, 254, 288, '#101f2b');
    rect(201, 103, 238, 273, '#25434b');
    text(t('summer-games.street') + Math.min(3, g.level + 1), 320, 129, 18, '#ffe5a2', 'center');
    g.lights.forEach((on, i) => {
      const x = 213 + (i % 3) * 75,
        y = 143 + Math.floor(i / 3) * 75;
      if (i === g.cursor) rect(x - 5, y - 5, 73, 73, '#96ffff');
      rect(x, y, 63, 63, '#102534');
      rect(x + 5, y + 5, 53, 53, on ? '#ffbd5c' : '#385367');
      rect(x + 29, y + 5, 5, 54, '#102534');
      rect(x + 5, y + 22, 53, 5, '#102534');
    });
    text(t('summer-games.moves') + g.moves, 320, 414, 19, '#f5d8a1', 'center');
    text(t('summer-games.switch'), 320, 448, 15, '#95beb4', 'center');
  } else {
    rect(42, 270, 556, 101, '#19283e');
    rect(59, 316, 522, 5, '#788092');
    rect(g.target - 42, 277, 84, 85, '#e99e31');
    rect(g.target - 2, 277, 4, 85, '#ffe59b');
    rect(g.x - 23, 302, 46, 32, '#fff1cf');
    for (let i = 0; i < 10; i++) {
      rect(g.x - 22 + 2 * i, 302 + 2 * i, 5, 3, '#b44939');
      rect(g.x + 18 - 2 * i, 302 + 2 * i, 5, 3, '#b44939');
    }
    text(g.flash > 0 ? g.feedback : t('summer-games.deliver'), 320, 223, 22, '#ffebc2', 'center');
    for (let i = 0; i < 8; i++) rect(155 + i * 42, 404, 33, 14, i < g.sent ? '#ffe190' : '#446371');
    text(g.sent + t('summer-games.letters'), 320, 453, 17, '#ffe190', 'center');
  }
}
