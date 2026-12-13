import { t } from '../i18n/index.js';
import { COLLECTION } from './collection.js';
import { COVER_PALETTE } from './cover-palette.js';

// A title code can be shared by releases. Only make a suggestion when unique.
// Keep a reference to the existing catalog, never another copy of its artwork.
export function catalogMatch(code) {
  const matches = COLLECTION.filter((e) => !e.personal && e.gameCode && e.gameCode === code);
  return matches.length === 1 ? matches[0] : null;
}
export function prepareBox(box) {
  const match = catalogMatch(box.gameCode);
  return match
    ? {
        ...box,
        title: match.title,
        color: match.color,
        catalogId: match.id,
        description: match.description,
        genre: match.genre,
        saveHint: match.saveHint,
      }
    : { ...box };
}
const artwork = new Set(typeof __ROOM_COVERS__ === 'undefined' ? [] : __ROOM_COVERS__);

export function catalogCover(id, available = artwork) {
  const path = COVER_PALETTE[id]?.image;
  return path && available.has(path.split('/').pop()) ? path : '';
}

export function coverSource(box) {
  return box.cover || (!box.generated && catalogCover(box.catalogId)) || '';
}
export const PER_PAGE = 6;
export function shelfSlot(index) {
  const spot = index % PER_PAGE;
  // Leave space for the fan above and magazines below.
  return {
    page: Math.floor(index / PER_PAGE),
    x: 3.615,
    y: spot < 3 ? 1.074 : 0.406,
    z: (spot < 3 ? 0.295 : -0.31) + (spot % 3) * 0.503,
  };
}

const paper = '#fff1d0',
  ink = '#172e33';
function text(c, str, x, y, max, size, face = 'Room,sans-serif', weight = 700) {
  c.font = weight + ' ' + size + 'px ' + face;
  c.fillText(str, x, y, max);
}
function picture(c, image, x, y, w, h) {
  const factor = Math.min(w / image.width, h / image.height);
  const dw = image.width * factor,
    dh = image.height * factor;
  c.drawImage(image, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
}
function lines(c, str, w) {
  const list = [];
  let current = '';
  for (const ch of str) {
    if (ch === '\n' || c.measureText(current + ch).width > w) {
      list.push(current);
      current = '';
      if (ch === '\n') continue;
    }
    current += ch;
  }
  list.push(current);
  return list;
}
function title(c, str, x, y, max) {
  for (let size = 52; size >= 24; size -= 2) {
    c.font = 'bold ' + size + 'px "Songti SC",serif';
    const rows = lines(c, str, max);
    if (rows.length > 2) continue;
    rows.forEach((line, i) => c.fillText(line, x, y + (i - (rows.length - 1) / 2) * (size + 3), max));
    return;
  }
}
function front(c, box) {
  c.fillStyle = ink;
  c.fillRect(0, 0, 512, 58);
  c.fillStyle = paper;
  text(c, box.platform || 'GBA', 24, 41, 100, 34);
  text(c, box.personal ? t('case-art.edition') : t('room.print'), 135, 36, 273, 16);
  text(c, box.year, 433, 37, 65, 19, 'monospace');
  // A printed landscape, varied deterministically with the cartridge fingerprint.
  const shift = [...box.id].reduce((n, ch) => (31 * n + ch.charCodeAt(0)) % 256, 0);
  const x = 300 + (shift % 96);
  c.fillStyle = '#ffc56e';
  c.beginPath();
  c.arc(x, 219, 95, 0, Math.PI * 2);
  c.fill();
  for (let i = 0; i < 8; i++) {
    c.fillStyle = box.color;
    c.fillRect(0, 218 + i * 10, 512, 1 + i * 0.85);
  }
  for (let i = 0; i < 20; i++) {
    c.fillStyle = paper;
    c.fillRect(18 + ((i * 147 + shift) % 477), 78 + ((i * 53) % 111), i % 4 ? 2 : 4, 3);
  }
  for (let layer = 0; layer < 3; layer++) {
    c.fillStyle = [paper, '#c88250', ink][layer];
    c.beginPath();
    c.moveTo(0, 394);
    for (let j = 0; j < 14; j++) {
      const y = 240 + layer * 48 + Math.sin(j * 1.22 + layer + shift) * 37 + Math.cos(j * 2.8) * 14;
      c.lineTo(j * 40, y);
    }
    c.lineTo(512, 396);
    c.lineTo(0, 396);
    c.fill();
  }
  c.fillStyle = paper;
  c.fillRect(0, 392, 512, 136);
  c.fillStyle = ink;
  title(c, box.title, 24, 466, 465);
  c.fillStyle = box.color;
  text(c, '✦   AFTER SCHOOL    /    ' + box.englishTitle, 26, 509, 402, 15, 'monospace');
  for (let i = 0; i < 3; i++) c.fillRect(456 + 10 * i, 497, 6, 11);
}
function back(c, box, art) {
  c.fillStyle = paper;
  c.fillRect(0, 0, 512, 528);
  c.fillStyle = box.color;
  c.fillRect(0, 0, 512, 14);
  c.save();
  c.translate(27, 41);
  c.scale(0.229, 0.229);
  paintPanel(c, box, 'front', art, 512, 528);
  c.restore();
  c.fillStyle = ink;
  text(c, box.title, 165, 88, 321, 34, '"Songti SC",serif');
  text(c, 'GAME BOY ADVANCE   /   ' + box.year, 166, 126, 313, 17, 'monospace');
  c.fillStyle = box.color;
  c.fillRect(26, 185, 460, 3);
  text(c, t('case-art.notes'), 27, 225, 220, 22);
  c.fillStyle = ink;
  const note = box.notes || t('case-art.story');
  let size = 25,
    parts;
  do {
    c.font = size-- + 'px "Kaiti SC",serif';
    parts = lines(c, note, 454);
  } while (parts.length * (size + 9) > 207 && size >= 17);
  const count = Math.floor(207 / (size + 9));
  parts.slice(0, count).forEach((line, i) => {
    const y = 261 + i * (size + 9);
    c.fillStyle = '#c3b99f';
    c.fillRect(27, y + 7, 458, 1);
    c.fillStyle = ink;
    c.fillText(line + (parts.length > count && i === count - 1 ? '…' : ''), 29, y, 452);
  });
  c.fillStyle = ink;
  for (let i = 0; i < 41; i++)
    c.fillRect(27 + i * 4, 469, (parseInt(box.id.slice(-1), 16) + i) % 3 ? 1 : 3, 25);
  text(c, 'HOSHI  /  ' + box.id.slice(-8).toUpperCase(), 273, 493, 210, 17, 'monospace');
}

// The editor, printed case and the little label on the loose cartridge share this artwork.
export function paintPanel(c, box, side, art, w, h) {
  c.save();
  const width = side === 'spine' ? 104 : 512;
  c.scale(w / width, h / 528);
  c.fillStyle = box.color;
  c.fillRect(0, 0, width, 528);
  if (side === 'spine') {
    c.fillStyle = ink;
    c.fillRect(0, 0, 104, 68);
    c.fillStyle = paper;
    c.fillRect(12, 444, 80, 60);
    c.translate(52, 252);
    c.rotate(Math.PI / 2);
    c.textAlign = 'center';
    text(c, box.title, 0, 12, 325, 40, '"Songti SC",serif');
    c.rotate(-Math.PI / 2);
    c.fillStyle = ink;
    text(c, box.year, 0, 231, 65, 25, 'monospace');
  } else if (art[side]) {
    picture(c, art[side], 0, 0, 512, 528);
  } else if (side === 'back') back(c, box, art);
  else front(c, box);
  c.restore();
}

export function paintSticker(c, box, art, w, h) {
  c.save();
  c.scale(w / 448, h / 250);
  c.fillStyle = box.color;
  c.fillRect(0, 0, 448, 250);
  c.fillStyle = ink;
  c.fillRect(0, 0, 448, 53);
  c.fillStyle = paper;
  text(c, 'HOSHI   /   GAME CARTRIDGE', 15, 37, 320, 21);
  text(c, box.year, 356, 37, 74, 20, 'monospace');
  c.save();
  c.translate(14, 67);
  paintPanel(c, box, 'front', art, 160, 166);
  c.restore();
  c.fillStyle = paper;
  text(c, box.title, 189, 133, 240, 33, '"Songti SC",serif');
  text(c, box.englishTitle, 190, 178, 220, 21, 'monospace');
  c.fillRect(190, 208, 236, 4);
  c.restore();
}
