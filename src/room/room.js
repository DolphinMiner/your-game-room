import { t, locale } from '../i18n/index.js';
import * as THREE from 'three';
import { catalogCover, coverSource, paintPanel, paintSticker, PER_PAGE, shelfSlot } from '../library/case-art.js';
import {windowSun,addStudyCorner,contactShadows} from './finishes.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { COLLECTION, COLLECTION_BY_ID } from '../library/collection.js';
import { createDetailCache, createLoadQueue } from '../library/cover-queue.js';
import { COVER_PALETTE } from '../library/cover-palette.js';
import { BOX_SIZES, SHELF, layoutShelf, shelfOrder } from './shelf-layout.js';
import { furnishShelf } from './shelf-props.js';
import { television, gameDeck } from './hardware.js';
import { standingLamp } from './lamps.js';
import { addWindow, plant, WINDOW } from './window.js';
import { hangCurtains } from './curtains.js';
import { createGbaScreen } from './gba-screen.js';
import { furnishEvening } from './evening.js';
import { furnishHousehold } from './household.js';

const TAU = Math.PI * 2;
const PLASTIC_COLOR = '#c1b9a3';

function random(seed = 137) {
  return () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
}

function texture(draw, width = 1024, height = 1024) {
  const canvas = document.createElement('canvas');
  canvas.width = width; canvas.height = height;
  draw(canvas.getContext('2d'), width, height);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}

function surfaceTexture(kind, base) {
  return texture((ctx, w, h) => {
    const rand = random(kind.length * 1987);
    ctx.fillStyle = base; ctx.fillRect(0, 0, w, h);
    const pixels = ctx.getImageData(0, 0, w, h);
    for (let i = 0; i < pixels.data.length; i += 4) {
      const variation = (rand() - .5) * (kind === 'plaster' ? 13 : 8);
      pixels.data[i] += variation; pixels.data[i + 1] += variation; pixels.data[i + 2] += variation;
    }
    ctx.putImageData(pixels, 0, 0);
    if (kind === 'plastic') {
      for (let i = 0; i < 190; i++) {
        const x = rand() * w, y = rand() * h;
        ctx.strokeStyle = 'rgba(245,235,206,.14)'; ctx.lineWidth = .6;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 4 + rand() * 30, y + rand() * 3); ctx.stroke();
      }
    }
  });
}

function printTexture(draw, width = 512, height = 640, create = texture) {
  return create((ctx, w, h) => {
    draw(ctx, w, h);
    const rand = random(941);
    for (let i = 0; i < 14000; i++) {
      ctx.fillStyle = rand() > .5 ? 'rgba(255,248,218,.045)' : 'rgba(24,21,19,.06)';
      ctx.fillRect(rand() * w, rand() * h, 1 + rand() * 2, 1 + rand() * 2);
    }
  }, width, height);
}

function textLines(ctx, value, maxWidth) {
  const lines = [];
  for (const paragraph of String(value).split('\n')) {
    let line = '';
    const tokens = paragraph.match(/[a-zA-Z0-9’'-]+|./gu) || [];
    for (const token of tokens) {
      if (line && ctx.measureText(line + token).width > maxWidth) {
        lines.push(line.trimEnd());
        line = token.trimStart();
      } else line += token;
    }
    lines.push(line);
  }
  return lines;
}

function drawContained(ctx, image, x, y, width, height) {
  const scale = Math.min(width / image.width, height / image.height);
  const w = image.width * scale, h = image.height * scale;
  ctx.drawImage(image, x + (width - w) / 2, y + (height - h) / 2, w, h);
}

const HAND = '"Kaiti SC", "STKaiti", "KaiTi", "BiauKai", serif';
const SONG = '"Songti SC", "STSong", "SimSun", "Noto Serif CJK SC", serif';
const hashId = (id) => [...id].reduce((total, character) => (total * 31 + character.charCodeAt(0)) >>> 0, 7);

// Face textures follow each platform's box proportions so covers are never stretched.
function faceSize(platform) {
  const { width, height } = BOX_SIZES[platform];
  return width >= height ? [560, Math.round(560 * height / width)] : [Math.round(528 * width / height), 528];
}

function grain(ctx, w, h, seed, amount = 1) {
  const rand = random(seed);
  for (let i = 0; i < w * h / 22 * amount; i++) {
    ctx.fillStyle = rand() > .5 ? 'rgba(255,248,218,.045)' : 'rgba(24,21,19,.06)';
    ctx.fillRect(rand() * w, rand() * h, 1 + rand() * 2, 1 + rand() * 2);
  }
}

// Handled cardboard whitens along its edges and corners first.
function edgeWear(ctx, w, h, rand, strength = 1) {
  for (let i = 0; i < 260 * strength; i++) {
    const edge = Math.floor(rand() * 4), along = rand(), depth = Math.pow(rand(), 3) * 7;
    const x = edge === 0 ? depth : edge === 1 ? w - depth : along * w;
    const y = edge === 2 ? depth : edge === 3 ? h - depth : along * h;
    ctx.fillStyle = `rgba(243,236,218,${.18 + rand() * .35})`;
    ctx.fillRect(x - 1, y - 1, 1 + rand() * 2.5, 1 + rand() * 2.5);
  }
  for (const [x, y] of [[0, 0], [w, 0], [0, h], [w, h]]) {
    const corner = ctx.createRadialGradient(x, y, 0, x, y, 16 + rand() * 12);
    corner.addColorStop(0, 'rgba(240,232,212,.55)'); corner.addColorStop(1, 'rgba(240,232,212,0)');
    ctx.fillStyle = corner; ctx.fillRect(x - 30, y - 30, 60, 60);
  }
}

function priceSticker(ctx, x, y, price, angle, scale = 1) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(angle); ctx.scale(scale, scale);
  ctx.fillStyle = '#f4efe2'; ctx.beginPath(); ctx.roundRect(-38, -17, 76, 34, 5); ctx.fill();
  ctx.fillStyle = '#d4552c'; ctx.fillRect(-38, -17, 76, 8);
  ctx.fillStyle = '#2b2620'; ctx.font = `bold 19px ${SONG}`; ctx.textAlign = 'center'; ctx.fillText(`¥${price}`, 0, 13);
  ctx.restore();
}

function maskingTape(ctx, x, y, width, height, angle, text, font) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(angle);
  ctx.fillStyle = 'rgba(226,212,166,.92)'; ctx.fillRect(-width / 2, -height / 2, width, height);
  ctx.fillStyle = 'rgba(255,255,255,.12)'; for (let i = -width / 2; i < width / 2; i += 5) ctx.fillRect(i, -height / 2, 1, height);
  if (text) { ctx.fillStyle = '#2d3550'; ctx.font = font; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, 0, 1, width * .95); }
  ctx.restore();
}

// Shelved boxes show only their spines, so faces start small and are redrawn at full
// resolution while a box is in hand; covers arrive later through the load queue.
const LOW_DETAIL = .25;

function personalPrints(entry) {
  const images = {};
  let high = false, requested = false;
  const face = (side) => {
    const scale = high ? 1 : .5;
    return texture((ctx,w,h) => {
      paintPanel(ctx,entry,side,images,w,h);
      edgeWear(ctx,w,h,random(hashId(entry.id)),.55);
    },512*scale,528*scale);
  };
  const sticker = () => texture((ctx,w,h)=>paintSticker(ctx,entry,images,w,h),448,250);
  const material = map => new THREE.MeshStandardMaterial({map,color:'#f1ebdf',roughness:.82,envMapIntensity:.35});
  const front=material(face('front')), back=material(face('back')), label=material(sticker());
  const spine=texture((ctx,w,h)=>paintPanel(ctx,entry,'spine',images,w,h),104,528);
  function replace(m,map){m.map.dispose();m.map=map;}
  function redraw(){
    replace(front,face('front'));
    replace(back,face('back'));
  }
  return {
    front,back,spine,label,
    localize() {
      redraw();
      replace(label,sticker());
      const ctx = spine.image.getContext('2d');
      ctx.reset();
      paintPanel(ctx,entry,'spine',images,104,528);
      spine.needsUpdate = true;
    },
    setDetail(value){if(high!==value){high=value;redraw();}},
    load(current){
      if(requested)return;
      requested=true;
      for(const [side,url] of [['front',coverSource(entry)],['back',entry.backCover]]){
        if(!url)continue;
        const image=new Image();
        image.src=url;
        image.decode().then(()=>{
          if(!current())return;
          images[side]=image;
          redraw();
          if(side==='front')replace(label,sticker());
        }).catch(()=>{}); // The generated artwork remains printable on decode failure.
      }
    }
  };
}

function imagePath(entry) {
  return entry?.cover?.startsWith('/games/') ? entry.cover : catalogCover(entry?.id);
}

function collectionPrints(entry, index) {
  if(entry.personal)return personalPrints(entry);
  let coverImage = null, coverFailed = false, high = false;
  const ink = '#282d27', paper = '#eee9dc';
  const palette = COVER_PALETTE[entry.id] || { base: entry.color, accent: '#e2d7b8', ink: new THREE.Color(entry.color).getHSL({}).l > .55 ? '#2a2620' : '#f1eadb' };
  // Each box gets its own history: sun fading, a shop price tag, an owner's name on tape.
  const traits = random(hashId(entry.id));
  const fade = traits() < .3 ? .07 + traits() * .16 : 0, price = traits() < .28 ? 28 + Math.floor(traits() * 9) * 5 : 0;
  const nameTape = traits() < .1, wearStrength = .5 + traits(), seed = hashId(entry.id);
  const [faceW, faceH] = faceSize(entry.platform);
  const drawOriginalArt = (ctx, w, h) => {
    ctx.fillStyle = entry.color; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(20,18,16,.85)'; ctx.fillRect(0, 0, w, 54);
    ctx.fillStyle = paper; ctx.font = 'bold 21px sans-serif'; ctx.fillText(t('games.case'), 20, 35);
    ctx.font = '15px monospace'; ctx.textAlign = 'right'; ctx.fillText(entry.year, w - 20, 34); ctx.textAlign = 'left';
    const scale = Math.min(w, h) / 560;
    ctx.save(); ctx.translate(w / 2, h * .44); ctx.scale(scale, scale); ctx.strokeStyle = paper; ctx.fillStyle = paper; ctx.lineWidth = 12;
    if(entry.id==='post'){
      ctx.strokeRect(-155,-95,310,190);ctx.beginPath();ctx.moveTo(-155,-95);ctx.lineTo(0,20);ctx.lineTo(155,-95);ctx.stroke();
    } else if(entry.id==='lantern'){
      for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++)(i*j===0?ctx.strokeRect.bind(ctx):ctx.fillRect.bind(ctx))(i*88-31,j*88-31,62,62);
    } else if (entry.playableId === 'breaker') {
      for (let row = 0; row < 4; row++) for (let col = 0; col < 5; col++) ctx.fillRect(col * 76 - 184, row * 37 - 122, 64, 26);
      ctx.beginPath(); ctx.moveTo(-115, 132); ctx.lineTo(0, 38); ctx.lineTo(56, 115); ctx.stroke();
      ctx.beginPath(); ctx.arc(56, 115, 13, 0, TAU); ctx.fill();
    } else if (entry.playableId === 'invaders') {
      ctx.lineWidth = 3;
      for (let ring = 0; ring < 5; ring++) { ctx.beginPath(); ctx.ellipse(0, 0, 70 + ring * 24, 137, -.45, 0, TAU); ctx.stroke(); }
      ctx.beginPath(); ctx.moveTo(0, -104); ctx.lineTo(58, 76); ctx.lineTo(0, 43); ctx.lineTo(-58, 76); ctx.closePath(); ctx.fill();
    } else {
      ctx.lineWidth = 35; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-143, 117); ctx.lineTo(-143, -82); ctx.lineTo(-27, -82); ctx.lineTo(-27, 100); ctx.lineTo(130, 100); ctx.lineTo(130, -33); ctx.stroke();
      ctx.beginPath(); ctx.arc(130, -121, 20, 0, TAU); ctx.fill();
    }
    ctx.restore();
    ctx.fillStyle = paper; ctx.font = `bold 40px ${SONG}`; ctx.fillText(entry.title, 22, h - 64,w-46);
    ctx.font = 'bold 22px sans-serif'; ctx.fillText(locale === 'en' ? entry.genre : entry.englishTitle, 24, h - 28, w - 48);
  };
  // The front is the printed box itself: full-bleed art when the proportions agree, framed otherwise.
  const drawFront = (ctx, w, h) => {
    ctx.fillStyle = palette.base; ctx.fillRect(0, 0, w, h);
    if (coverImage) {
      const ratio = (coverImage.width / coverImage.height) / (w / h);
      if (ratio > .86 && ratio < 1.16) {
        const scale = Math.max(w / coverImage.width, h / coverImage.height);
        ctx.drawImage(coverImage, (w - coverImage.width * scale) / 2, (h - coverImage.height * scale) / 2, coverImage.width * scale, coverImage.height * scale);
      } else {
        drawContained(ctx, coverImage, 14, 14, w - 28, h - 28);
        ctx.strokeStyle = 'rgba(255,248,230,.25)'; ctx.lineWidth = 2; ctx.strokeRect(10, 10, w - 20, h - 20);
      }
    } else if (entry.cover && (!imagePath(entry) || coverFailed)) {
      paintPanel(ctx, entry, 'front', {}, w, h);
    } else if (entry.cover) {
      ctx.fillStyle = palette.ink; ctx.font = 'bold 29px sans-serif';
      textLines(ctx, entry.englishTitle, w - 78).forEach((line, i) => ctx.fillText(line, 39, h * .42 + i * 38));
      ctx.font = '21px sans-serif'; ctx.fillText(t('room.loading'), 39, h * .78);
    } else drawOriginalArt(ctx, w, h);
    if (fade) { ctx.fillStyle = `rgba(238,228,204,${fade})`; ctx.fillRect(0, 0, w, h); }
    if (price && !entry.personal) priceSticker(ctx, w - 62, 40, price, .06 + (seed % 7) * .01);
    if (!high) return;
    edgeWear(ctx, w, h, random(seed + 1), wearStrength);
    grain(ctx, w, h, seed + 2);
  };
  const drawBack = (ctx, w, h) => {
    ctx.fillStyle = paper; ctx.fillRect(0, 0, w, h); ctx.fillStyle = palette.base; ctx.fillRect(0, 0, w, 10);
    if (!high) {
      ctx.fillStyle = '#d8d3c6'; ctx.fillRect(22, 120, 96, 96);
      if (coverImage) drawContained(ctx, coverImage, 22, 120, 96, 96);
      ctx.fillStyle = '#9d978a'; for (let y = 250; y < h - 80; y += 34) ctx.fillRect(22, y, w - 44 - (y % 3) * 40, 12);
      return;
    }
    ctx.fillStyle = ink; ctx.font = `bold 30px ${SONG}`;
    const titles = textLines(ctx, entry.title, w - 44); titles.forEach((line, i) => ctx.fillText(line, 22, 48 + i * 36));
    ctx.font = '16px sans-serif'; const englishY = 52 + titles.length * 36;
    const english = locale === 'en' ? [] : textLines(ctx, entry.englishTitle, w - 44); english.forEach((line, i) => ctx.fillText(line, 22, englishY + i * 21));
    const thumbY = englishY + english.length * 21 + 8;
    ctx.fillStyle = '#d8d3c6'; ctx.fillRect(22, thumbY, 96, 96);
    if (coverImage) drawContained(ctx, coverImage, 22, thumbY, 96, 96);
    else { ctx.fillStyle = entry.platform === 'ORIGINAL' ? entry.color : palette.base; ctx.fillRect(28, thumbY + 6, 84, 84); }
    ctx.fillStyle = ink; ctx.font = 'bold 25px sans-serif'; ctx.fillText(entry.platform === 'ORIGINAL' ? t('room.original') : entry.platform, 138, thumbY + 28);
    ctx.font = '20px sans-serif'; ctx.fillText(entry.year, 138, thumbY + 58);
    textLines(ctx, entry.genre, w - 160).forEach((line, i) => ctx.fillText(line, 138, thumbY + 86 + i * 23));
    const textTop = thumbY + 136, textBottom = h - 76;
    let fontSize = 22, descriptions, notes;
    do {
      ctx.font = `${fontSize}px sans-serif`;
      descriptions = textLines(ctx, entry.description, w - 44); notes = textLines(ctx, entry.notes, w - 44);
      if ((descriptions.length + notes.length + 1) * (fontSize + 7) + 12 <= textBottom - textTop) break;
      fontSize--;
    } while (fontSize > 14);
    let y = textTop;
    ctx.fillStyle = ink; descriptions.forEach(line => { ctx.fillText(line, 22, y); y += fontSize + 7; });
    y += 12; ctx.fillStyle = '#555d4e'; ctx.font = `bold ${fontSize}px ${HAND}`; ctx.fillText(t('room.notes'), 22, y); y += fontSize + 7;
    ctx.font = `${fontSize}px ${HAND}`; notes.forEach(line => { ctx.fillText(line, 22, y); y += fontSize + 7; });
    ctx.fillStyle = ink;
    for (let bar = 0; bar < 48; bar++) ctx.fillRect(22 + bar * 4, h - 62, (bar + seed) % 3 ? 1 : 2.5, 24);
    ctx.font = '15px monospace'; ctx.fillText(`ARCHIVE ${String(index + 1).padStart(3, '0')}`, w - 150, h - 42);
    ctx.font = '13px sans-serif'; ctx.fillText(t('room.archive'), 22, h - 16);
    if (fade) { ctx.fillStyle = `rgba(238,228,204,${fade * .6})`; ctx.fillRect(0, 0, w, h); }
    edgeWear(ctx, w, h, random(seed + 3), wearStrength * .7);
    grain(ctx, w, h, seed + 4);
  };
  const narrow = entry.platform === 'NDS';
  const drawSpine = (ctx, w, h) => {
    const characters = [...entry.title];
    if (narrow) {
      // A DS case is white plastic with the paper insert showing through its spine.
      ctx.fillStyle = '#e9e8e3'; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = palette.base; ctx.fillRect(7, 0, w - 14, h);
      ctx.fillStyle = '#1d1d1f'; ctx.fillRect(7, 0, w - 14, 52);
      ctx.fillStyle = '#f2f0ea'; ctx.textAlign = 'center'; ctx.font = 'bold 24px sans-serif'; ctx.fillText('DS', w / 2, 35);
    } else {
      ctx.fillStyle = entry.platform === 'ORIGINAL' ? entry.color : palette.base; ctx.fillRect(0, 0, w, h);
      const badge = entry.platform === 'ORIGINAL';
      ctx.fillStyle = badge ? '#ebe3cf' : '#2c2a35'; ctx.fillRect(0, 0, w, 58);
      ctx.fillStyle = badge ? '#2c2a35' : '#efe9dc'; ctx.textAlign = 'center'; ctx.font = 'bold 24px sans-serif'; ctx.fillText(badge ? t('room.original') : 'GBA', w / 2, 38, w - 18);
      ctx.fillStyle = palette.accent; ctx.fillRect(0, 58, w, 6);
    }
    ctx.fillStyle = narrow ? palette.ink : (entry.platform === 'ORIGINAL' ? (new THREE.Color(entry.color).getHSL({}).l > .5 ? '#2a2620' : '#f1eadb') : palette.ink);
    if (locale === 'en') {
      ctx.save();
      ctx.translate(w / 2, (h - 40) / 2);
      ctx.rotate(Math.PI / 2);
      ctx.font = 'bold ' + (narrow ? 31 : 40) + 'px sans-serif';
      ctx.textBaseline = 'middle';
      const lines = textLines(ctx, entry.title, h - 196);
      const rows = !narrow && lines.length === 2 ? lines : [entry.title];
      rows.forEach((line, i) => ctx.fillText(line, 0, (i - (rows.length - 1) / 2) * 43, h - 194));
      ctx.restore();
    } else {
      const columns = !narrow && characters.length > 12 ? 2 : 1, perColumn = Math.ceil(characters.length / columns);
      const area = h - 170, fontSize = Math.min(narrow ? 34 : columns === 2 ? 40 : 45, Math.floor(area / perColumn));
      ctx.font = `bold ${fontSize}px ${SONG}`; ctx.textAlign = 'center';
      const advance = Math.min(fontSize + 4, area / perColumn), start = 100 + (area - advance * perColumn) / 2;
      characters.forEach((character, i) => ctx.fillText(character, columns === 1 ? w / 2 : w * (i < perColumn ? .69 : .31), start + (i % perColumn) * advance));
    }
    // Collectors number their boxes on small stickers in their own handwriting.
    ctx.fillStyle = '#f3efe4'; ctx.fillRect(narrow ? 9 : 16, h - 50, w - (narrow ? 18 : 32), 34);
    ctx.fillStyle = '#26324f'; ctx.font = `bold ${narrow ? 17 : 22}px ${HAND}`; ctx.fillText(String(index + 1).padStart(3, '0'), w / 2, h - 26);
    if (nameTape && !narrow) maskingTape(ctx, w / 2, h - 96, w + 8, 34, -.05, t('room.name'), `bold 22px ${HAND}`);
    if (price && narrow) priceSticker(ctx, w / 2, h - 90, price, -.04, .7);
    ctx.fillStyle = 'rgba(0,0,0,.16)'; ctx.fillRect(0, 0, 3, h); ctx.fillRect(w - 3, 0, 3, h);
    if (fade) { ctx.fillStyle = `rgba(238,228,204,${fade * 1.3})`; ctx.fillRect(0, 0, w, h); }
    edgeWear(ctx, w, h, random(seed + 5), wearStrength * .6);
    grain(ctx, w, h, seed + 6, 1.4);
  };
  const spine = texture(drawSpine, narrow ? 64 : 128, 640);
  const face = (draw) => {
    const scale = high ? 1 : LOW_DETAIL;
    return texture((ctx) => { ctx.scale(scale, scale); draw(ctx, faceW, faceH); }, Math.round(faceW * scale), Math.round(faceH * scale));
  };
  const faceMaterial = (draw) => new THREE.MeshStandardMaterial({ map: face(draw), color: '#e2ddd2', roughness: .88, metalness: 0, envMapIntensity: .35 });
  const front = faceMaterial(drawFront), back = faceMaterial(drawBack);
  const redraw = () => {
    for (const [material, draw] of [[front, drawFront], [back, drawBack]]) { const old = material.map; material.map = face(draw); old.dispose(); }
  };
  return {
    spine, front, back,
    localize() {
      const canvas = spine.image;
      const ctx = canvas.getContext('2d');
      ctx.reset();
      drawSpine(ctx, canvas.width, canvas.height);
      spine.needsUpdate = true;
      if (high || !coverImage) redraw();
    },
    setCover(image) {
      if (image ? image === coverImage : coverFailed) return;
      coverImage = image; coverFailed = !image; redraw();
    },
    setDetail(value) { if (high !== value) { high = value; redraw(); } }
  };
}

export function buildRoom(scene, screenTexture) {
  // Refresh only the printed labels, leaving the camera, controller and cartridge in place.
  const labels = [];
  function localizedTexture(draw, width = 512, height = 640) {
    const map = texture(draw, width, height);
    labels.push(() => {
      const ctx = map.image.getContext('2d');
      ctx.reset();
      draw(ctx, width, height);
      map.needsUpdate = true;
    });
    return map;
  }
  const localizedPrint = (draw, w, h) => printTexture(draw, w, h, localizedTexture);
  const room = new THREE.Group(); room.name = 'Your Game Room room'; scene.add(room);
  const plasticMap = surfaceTexture('plastic', PLASTIC_COLOR);
  const loader = new THREE.TextureLoader();
  const pbr = (name, repeat, color = '#ffffff', strength = .4) => {
    const maps = ['diff', 'normal', 'rough'].map((suffix) => {
      if(name==='plaster'&&suffix==='diff')return null;
      const map = loader.load(`/textures/${name}-${suffix}.jpg`);
      map.wrapS = map.wrapT = THREE.RepeatWrapping;
      map.repeat.set(...repeat); map.anisotropy = 8;
      if (suffix === 'diff') map.colorSpace = THREE.SRGBColorSpace;
      return map;
    });
    return new THREE.MeshStandardMaterial({ color, map: maps[0], normalMap: maps[1], normalScale: new THREE.Vector2(strength, strength), roughnessMap: maps[2], roughness: .93 });
  };
  const wood = pbr('timber', [1, 1], '#ffffff', .18); wood.roughness = .91; wood.userData.timber = true;
  const darkWood = wood.clone(); darkWood.color.set('#a99b85');
  const wall = pbr('plaster', [8.2 / 1.5, 3.5 / 1.5], '#40545b', .165);
  const sideWall = pbr('plaster', [6.9 / 1.5, 3.5 / 1.5], '#40545a', .145);
  const ceilingMat = pbr('plaster', [8.2 / 1.5, 6.9 / 1.5], '#66716f', .105);
  for (const surface of [wall, sideWall, ceilingMat]) surface.map = null;
  const fabric = pbr('fabric', [3.5, 4.5], '#a0a291', .55);
  const plastic = new THREE.MeshStandardMaterial({ map: plasticMap, roughness: .68, bumpMap:plasticMap,bumpScale:.0009 });
  const black = new THREE.MeshStandardMaterial({ color: '#242a28', roughness: .63 });
  const rubber = new THREE.MeshStandardMaterial({ color: '#191e1c', roughness: .93 });
  const brass = new THREE.MeshStandardMaterial({ color: '#8b7750', roughness: .42, metalness: .65 });
  const paper = new THREE.MeshStandardMaterial({ color: '#d5c9a6', roughness: 1 });
  const skirting = new THREE.MeshStandardMaterial({ color: '#aaa394', roughness: .86 });
  const cornice = new THREE.MeshStandardMaterial({ color: '#586865', roughness: .92 });
  const add = (geo, mat, position, parent = room) => {
    const mesh = new THREE.Mesh(geo, mat); mesh.position.set(...position); mesh.castShadow = true; mesh.receiveShadow = true; parent.add(mesh); return mesh;
  };
  const box = (size, position, mat, radius = 0, parent = room) => {
    const geometry = radius ? new RoundedBoxGeometry(...size, 3, radius) : new THREE.BoxGeometry(...size);
    if (mat.userData.timber) {
      const positions = geometry.attributes.position, normals = geometry.attributes.normal, uv = geometry.attributes.uv;
      for (let i = 0; i < positions.count; i++) {
        const x = positions.getX(i), y = positions.getY(i), z = positions.getZ(i);
        const nx = Math.abs(normals.getX(i)), ny = Math.abs(normals.getY(i)), nz = Math.abs(normals.getZ(i));
        let cross, grain;
        if (ny >= nx && ny >= nz) { cross = z; grain = x; }
        else if (nz >= nx) { cross = size[0] >= size[1] ? y : x; grain = size[0] >= size[1] ? x : y; }
        else { cross = z; grain = y; }
        uv.setXY(i, cross / 1.5 + .18, grain / 1.5 + .27);
      }
    }
    return add(geometry, mat, position, parent);
  };
  const cylinder = (radiusTop, radiusBottom, height, position, mat, parent = room, segments = 32) => add(new THREE.CylinderGeometry(radiusTop, radiusBottom, height, segments), mat, position, parent);
  const plane = (width, height, position, map, parent = room) => add(new THREE.PlaneGeometry(width, height), new THREE.MeshStandardMaterial({ map, roughness: .92, side: THREE.DoubleSide }), position, parent);
  const cord = (points, radius = .014, parent = room) => add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p))), 50, radius, 8, false), rubber, [0, 0, 0], parent);

  const contact=contactShadows({texture,room});
  // Full-height walls and a ceiling keep the eye inside a room at human height.
  box([8.2, .15, 6.9], [0, -.095, .655], darkWood);
  const floorMat = pbr('wood', [6.9 / 1.7, 8.2 / 1.7], '#ac9a7d', .34);
  floorMat.roughness = .82;
  for (const map of [floorMat.map, floorMat.normalMap, floorMat.roughnessMap]) { map.center.set(.5, .5); map.rotation = Math.PI / 2; }
  const floor = add(new THREE.PlaneGeometry(8.2, 6.9), floorMat, [0, .014, .655]);
  floor.rotation.x = -Math.PI / 2; floor.castShadow = false;
  box([8.34, 3.5, .14], [0, 1.75, -2.79], wall);
  box([.14, 3.5, 6.9], [-4.1, 1.75, .655], sideWall);
  box([.14, 3.5, 6.9], [4.1, 1.75, .655], sideWall);
  box([8.34, 3.5, .14], [0, 1.75, 4.1], wall);
  const ceiling = add(new THREE.PlaneGeometry(8.2, 6.9), ceilingMat, [0, 3.5, .655]);
  ceiling.rotation.x = Math.PI / 2;
  for (const z of [-2.68, 3.99]) {
    box([8.05, .15, .065], [0, .075, z], skirting, .009);
    box([8.05, .045, .045], [0, 3.44, z], cornice, .008);
  }
  for (const x of [-4, 4]) {
    box([.065, .15, 6.7], [x, .075, .655], skirting, .009);
    box([.045, .045, 6.7], [x, 3.44, .655], cornice, .008);
  }
  const scuffMap = texture((ctx, w, h) => {
    const rand = random(241);
    for (let i = 0; i < 50; i++) {
      const x = rand() * w, y = h * (.5 + rand() * .5), radius = 15 + rand() * 45;
      const smudge = ctx.createRadialGradient(x, y, 0, x, y, radius);
      smudge.addColorStop(0, 'rgba(73,63,47,.035)'); smudge.addColorStop(1, 'rgba(73,63,47,0)');
      ctx.fillStyle = smudge; ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
    }
  }, 1024, 128);
  const scuffs = plane(7.9, .31, [0, .245, -2.713], scuffMap);
  scuffs.material.transparent = true; scuffs.material.depthWrite = false; scuffs.castShadow = false;
  const doorMat = new THREE.MeshStandardMaterial({ color: '#52615e', roughness: .79 });
  box([1.10, 2.37, .10], [2.7, 1.185, 3.987], darkWood, .006);
  box([.97, 2.27, .12], [2.7, 1.15, 3.96], doorMat, .009);
  for (const y of [.65, 1.68]) box([.70, .77, .025], [2.7, y, 3.887], doorMat, .018);
  box([.065, .19, .025], [2.34, 1.05, 3.87], brass, .012);
  box([.18, .022, .035], [2.40, 1.07, 3.83], brass, .01);

  const rugMap = texture((ctx, w, h) => {
    ctx.fillStyle = '#754d3c'; ctx.fillRect(0, 0, w, h);
    const rand = random(34);
    for (let i = 0; i < 85000; i++) {
      ctx.fillStyle = rand() > .5 ? 'rgba(226,191,139,.13)' : 'rgba(25,19,17,.16)';
      ctx.fillRect(rand() * w, rand() * h, 2, 1);
    }
    ctx.strokeStyle = '#b29469'; ctx.lineWidth = 18; ctx.strokeRect(49, 50, w - 98, h - 100);
    ctx.strokeStyle = '#353e33'; ctx.lineWidth = 15; ctx.strokeRect(77, 78, w - 154, h - 156);
    ctx.strokeStyle = '#b29469'; ctx.lineWidth = 4; ctx.strokeRect(95, 96, w - 190, h - 192);
    for (let y = 145; y < h - 100; y += 110) for (let x = 155; x < w - 120; x += 140) {
      ctx.fillStyle = '#9b7853'; ctx.beginPath(); ctx.moveTo(x, y - 19); ctx.lineTo(x + 15, y); ctx.lineTo(x, y + 19); ctx.lineTo(x - 15, y); ctx.closePath(); ctx.fill();
    }
  });
  const rug=box([4.65, .035, 3.15], [.30, .026, .88], new THREE.MeshStandardMaterial({ map: rugMap, roughness: 1, normalMap: fabric.normalMap, normalScale: new THREE.Vector2(.45, .45) }), .025);
  const fringes = new THREE.InstancedMesh(new THREE.BoxGeometry(.014, .009, .11), paper, 190);
  const fringeTransform = new THREE.Object3D();
  for (let edge = 0; edge < 2; edge++) for (let i = 0; i < 95; i++) {
    fringeTransform.position.set(-1.96 + i * .048, .037, .88 + (edge ? 1 : -1) * 1.62);
    fringeTransform.rotation.y = Math.sin(i) * .14; fringeTransform.updateMatrix();
    fringes.setMatrixAt(edge * 95 + i, fringeTransform.matrix);
  }
  fringes.receiveShadow = true; room.add(fringes);

  // Low walnut cabinet with recessed doors, brass pulls and a shadow gap.
  const cabinet = new THREE.Group(); cabinet.position.set(.35, 0, -1.77); room.add(cabinet);
  for (const x of [-1.23, 1.23]) for (const z of [-.32, .32]) cylinder(.045, .033, .20, [x, .1, z], darkWood, cabinet);
  box([2.85, .59, .95], [0, .49, 0], darkWood, .025, cabinet);
  box([2.94, .10, 1.03], [0, .83, 0], wood, .035, cabinet);
  for (const x of [-.94, 0, .94]) {
    box([.9, .48, .035], [x, .48, .493], wood, .014, cabinet);
    box([.78, .355, .02], [x, .48, .516], darkWood, .008, cabinet);
    box([.12, .025, .04], [x + .24, .59, .55], brass, .009, cabinet);
  }

  // CRT glass has a shallow convex surface and softened corners.
  const tv = new THREE.Group(); tv.position.set(.35, 1.628, -1.49); tv.scale.setScalar(.84); room.add(tv);
  const tvIndicators=television({tv,box,cylinder,plane,texture,plastic,black,rubber});
  const screenGeo = new THREE.PlaneGeometry(1.53, 1.115, 48, 36);
  const positions = screenGeo.attributes.position;
  for (let i = 0; i < positions.count; i++) {
    let x = positions.getX(i), y = positions.getY(i);
    const halfW = .765, halfH = .5575, radius = .095;
    if (Math.abs(y) > halfH - radius) {
      const limit = halfW - radius + Math.sqrt(Math.max(0, radius * radius - (Math.abs(y) - halfH + radius) ** 2));
      x = x / halfW * limit;
    }
    positions.setXYZ(i, x, y, .055 * (1 - (x / halfW) ** 2) * (1 - (y / halfH) ** 2));
  }
  screenGeo.computeVertexNormals();
  const screen = add(screenGeo, new THREE.MeshBasicMaterial({ map: screenTexture, toneMapped: false, fog: false }), [-.105, .055, .652], tv);
  screen.castShadow = false; screen.receiveShadow = false; screen.name = 'CRT curved glass'; screen.userData.action = 'screen';
  // Keep a faint upper-edge reflection without reflecting the TV's own nearby light.
  const glassReflection = texture((ctx, w, h) => {
    const reflection = ctx.createRadialGradient(w * .38, -h * .26, 0, w * .38, -h * .26, h * .55);
    reflection.addColorStop(0, 'rgba(219,230,225,.16)');
    reflection.addColorStop(1, 'rgba(219,230,225,0)');
    ctx.fillStyle = reflection; ctx.fillRect(0, 0, w, h);
    const edge=ctx.createRadialGradient(128,132,90,128,132,174);
    edge.addColorStop(0,'rgba(2,9,16,0)');edge.addColorStop(1,'rgba(2,9,16,.67)');
    ctx.fillStyle=edge;ctx.fillRect(0,0,w,h);
    const gleam=ctx.createRadialGradient(253,89,1,253,89,48);
    gleam.addColorStop(0,'rgba(255,194,107,.13)');gleam.addColorStop(1,'rgba(255,210,156,0)');
    ctx.fillStyle=gleam;ctx.fillRect(196,35,60,115);
    ctx.fillStyle='rgba(169,211,230,.075)';ctx.transform(1,-.2,-.19,1,0,0);
    for(let x=0;x<2;x++)for(let y=0;y<2;y++)ctx.fillRect(19+x*21,26+y*28,18,25);
  }, 256, 256);
  const glass = add(screenGeo.clone(), new THREE.MeshBasicMaterial({ map: glassReflection, transparent: true, depthWrite: false, toneMapped: false, fog: false }), [-.105, .055, .654], tv);
  glass.castShadow = false; glass.receiveShadow = false; glass.userData.action = 'screen';
  const setGbaScreen = createGbaScreen(screen, glass);
  contact(.35,.887,-1.72,2.17,1.04,.85);
  contact(.35,.016,-1.77,3.96,1.72,.84);
  tv.traverse(child => { child.userData.action = 'screen'; });
  cord([[1.23, .97, -1.65], [1.45, .45, -1.95], [1.55, .12, -2.55], [2.11, .34, -2.66]], .015);

  // A two-bay display bookcase filling the back-left corner, as tall as the old collection wall.
  const shelfX = -2.66, shelfFront = -2.716 + SHELF.depth;
  const shelf = new THREE.Group(); shelf.name = 'game-collection-shelf'; shelf.position.set(shelfX, 0, shelfFront); room.add(shelf);
  {
    const { width, depth, side, divider, board, levels, top } = SHELF;
    box([width - 2 * side, top - levels[0] + board, .01], [0, (top + levels[0]) / 2, -depth + .005], darkWood, 0, shelf);
    for (const x of [-1, 1]) box([side, top, depth], [x * (width / 2 - side / 2), top / 2, -depth / 2], wood, .004, shelf);
    for (const y of levels) box([width - 2 * side, board, depth - .012], [0, y - board / 2, -depth / 2 - .006], wood, .003, shelf);
    box([width + .03, .026, depth + .02], [0, top + .013, -depth / 2 + .006], wood, .006, shelf);
    box([width - 2 * side, levels[0] - board, .018], [0, (levels[0] - board) / 2, -.03], darkWood, .002, shelf);
    box([divider, top - levels[0], depth - .02], [0, (top + levels[0]) / 2, -depth / 2 - .01], wood, .003, shelf);
  }
  const ordered = shelfOrder(COLLECTION.filter(e=>!e.personal));
  const layout = layoutShelf(ordered.map(entry => ({ id: entry.id, platform: entry.platform, pull: entry.id === 'apotris' ? .04 : entry.playableId ? .023 : undefined })));
  // Handwritten tape on the board edges, the way collectors sort their own shelves.
  for (const label of layout.labels) {
    const map = localizedTexture((ctx, w, h) => maskingTape(ctx, w / 2, h / 2, w, h, 0, label.text === 'DS' ? label.text : t(label.text), `bold ${h * .72}px ${HAND}`), 512, 64);
    const tape = plane(.42, .03, [label.x, SHELF.levels[label.row] - SHELF.board / 2, -.0105], map, shelf);
    tape.rotation.z = (label.x * 7 % 1 - .5) * .05; tape.castShadow = false;
  }
  const caseGeometry = Object.fromEntries(Object.entries(BOX_SIZES).map(([platform, size]) => [platform, new RoundedBoxGeometry(size.width, size.height, size.thickness, 2, platform === 'NDS' ? .0025 : .0035)]));
  const caseMaterials = {
    GBA: new THREE.MeshStandardMaterial({ color: '#e1ddcb', roughness: .82 }),
    NDS: new THREE.MeshStandardMaterial({ color: '#d8d7d2', roughness: .42 }),
    ORIGINAL: new THREE.MeshStandardMaterial({ color: '#585f51', roughness: .67 })
  };
  const up = new THREE.Vector3(0, 1, 0), spineAxis = new THREE.Vector3(0, 0, 1);
  const printsById = {};
  const coverQueue = createLoadQueue(url => { const image = new Image(); image.src = url; return image.decode().then(() => image); }, 3);
  const detail = createDetailCache(6, (id, value) => printsById[id]?.setDetail(value));
  const requestCover = (id, urgent = false) => {
    const url = imagePath(COLLECTION_BY_ID[id]);
    if(COLLECTION_BY_ID[id]?.personal){
      const prints=printsById[id];
      prints.load(()=>printsById[id]===prints);
      return;
    }
    if (url) coverQueue.request(url, urgent).then(image => printsById[id]?.setCover(image), () => printsById[id]?.setCover(null));
  };
  const makeCase = (placement, shelfIndex) => {
    const entry = COLLECTION.find(item => item.id === placement.id), size = BOX_SIZES[entry.platform];

    const group = new THREE.Group(); group.name = `cartridge-${entry.id}`;
    group.position.set(shelfX + placement.x, placement.y, shelfFront + placement.z);
    // Swivel around the vertical after tipping, so a box lying flat still turns on the board.
    group.quaternion.setFromAxisAngle(up, placement.yaw).multiply(new THREE.Quaternion().setFromAxisAngle(spineAxis, placement.roll)).multiply(new THREE.Quaternion().setFromAxisAngle(up, Math.PI / 2));
    room.add(group); add(caseGeometry[entry.platform], caseMaterials[entry.platform], [0, 0, 0], group);
    const prints = collectionPrints(entry, shelfIndex); printsById[entry.id] = prints;
    const label = (name, width, height, position, material, rotation = 0) => {
      const mesh = add(new THREE.PlaneGeometry(width, height), material, position, group);
      mesh.name = `cartridge-${entry.id}-${name}`; mesh.rotation.y = rotation;
      mesh.castShadow = false; mesh.receiveShadow = true; return mesh;
    };
    label('front-label', size.width - .004, size.height - .004, [0, 0, size.thickness / 2 + .0006], prints.front);
    label('back-label', size.width - .004, size.height - .004, [0, 0, -size.thickness / 2 - .0006], prints.back, Math.PI);
    label('spine', size.thickness * .92, size.height - .004, [-size.width / 2 - .0006, 0, 0], new THREE.MeshStandardMaterial({ map: prints.spine, color: '#e2ddd2', roughness: .88, metalness: 0, envMapIntensity: .35 }), -Math.PI / 2);
    group.traverse(child => { child.userData.action = 'cartridge'; child.userData.gameId = entry.id; });
    const badge=label('ready',size.thickness*.90,.072,[-size.width/2-.0016,size.height/2-.04,0],new THREE.MeshBasicMaterial({map:readyMark}),-Math.PI/2);
    badge.userData={action:'cartridge',gameId:entry.id};badge.visible=!!entry.playableId||!!entry.personal;
    return { id: entry.id, group, prints, badge, upright:placement.pose==='upright', homePosition: group.position.clone(), homeQuaternion: group.quaternion.clone(), size: { width: size.width, height: size.height }, shelfIndex };
  };
  const readyMark=texture((c,w,h)=>{
    c.fillStyle='#c43f29';c.fillRect(0,0,w,h);c.fillStyle='#fff4da';
    c.beginPath();c.moveTo(34,19);c.lineTo(79,48);c.lineTo(34,77);c.fill();
  },96,96);
  const cartridges=layout.placements.map(makeCase);
  const sticker=plane(.92,.155,[-.80,1.31,.018],localizedTexture((c,w,h)=>{
    c.fillStyle='#f6dfa2';c.fillRect(0,0,w,h);c.fillStyle='#993e2a';c.font='bold 48px '+HAND;c.fillText(t('room.play'),30,62,w-60);
  },512,88),shelf);
  sticker.rotation.z=.038;sticker.userData={action:'info',infoId:'library'};
  let shelfPage=0;
  const personalCases=()=>cartridges.filter(c=>COLLECTION_BY_ID[c.id]?.personal);
  const addPersonal=(entry,index)=>{
    const cart=makeCase({id:entry.id,x:0,y:0,z:0,yaw:0,roll:0},index);
    cart.group.quaternion.identity();cart.homeQuaternion.identity();
    cart.group.rotation.y=-Math.PI/2;cart.homeQuaternion.copy(cart.group.quaternion);
    cartridges.push(cart);return cart;
  };
  function arrangePersonal(active,focusId){
    const cases=personalCases();
    const pages=Math.max(1,Math.ceil(cases.length/PER_PAGE));
    const focus=focusId && cases.findIndex(cart=>cart.id===focusId);
    if(focusId && focus>=0)shelfPage=Math.floor(focus/PER_PAGE);
    shelfPage=Math.max(0,Math.min(shelfPage,pages-1));
    cases.forEach((cart,i)=>{
      const slot=shelfSlot(i);
      cart.homePosition.set(slot.x,slot.y,slot.z);
      if(cart.id===active)return;
      cart.group.position.copy(cart.homePosition);
      cart.group.visible=slot.page===shelfPage;
      if(cart.group.visible)requestCover(cart.id,true);
    });
    return {page:shelfPage,pages,count:cases.length};
  }
  function turnShelf(step,active) {
    shelfPage+=step;
    arrangePersonal(active);
  }
  function removePersonal(id){
    const i=cartridges.findIndex(c=>c.id===id);
    if(i<0)return;
    const [cart]=cartridges.splice(i,1);cart.group.removeFromParent();
    for(const mesh of cart.group.children.slice(1)){
      mesh.geometry.dispose();if(mesh!==cart.badge)mesh.material.map?.dispose();mesh.material.dispose();
    }
    cart.prints.label.map.dispose();cart.prints.label.dispose();
    delete printsById[id];
  }
  furnishShelf({ shelf, box, cylinder, plane, add, cord, texture, localizedTexture, printTexture: localizedPrint, random, maskingTape, HAND, SONG, materials: { wood, darkWood, plastic, black, rubber, brass, paper } }, layout.free);
  const bookColors = ['#7e4937', '#c4b28c', '#394b4d', '#9b8b61', '#566248', '#9f6948'];
  // The clock moved onto the cabinet to leave the expanded shelves for games.
  const clockBody = cylinder(.21, .21, .065, [-.86, 1.11, -1.62], brass); clockBody.rotation.x = Math.PI / 2;
  const clockFace = texture((ctx, w, h) => {
    ctx.fillStyle = '#d8cfad'; ctx.fillRect(0, 0, w, h); ctx.translate(w / 2, h / 2);
    ctx.strokeStyle = '#373e32'; ctx.lineWidth = 8;
    for (let i = 0; i < 12; i++) { ctx.rotate(TAU / 12); ctx.beginPath(); ctx.moveTo(0, -195); ctx.lineTo(0, -220); ctx.stroke(); }
    ctx.lineWidth = 12; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-95, -55); ctx.moveTo(0, 0); ctx.lineTo(80, -140); ctx.stroke();
  }, 512, 512);
  const clock = add(new THREE.CircleGeometry(.187, 48), new THREE.MeshStandardMaterial({ map: clockFace, roughness: .7 }), [-.86, 1.11, -1.581]); clock.castShadow = false;

  // Coffee table and top-loading console use actual receiving geometry.
  const table = new THREE.Group(); table.position.set(.9, 0, .67); room.add(table);
  box([2.25, .095, 1.45], [0, .655, 0], wood, .025, table);
  for (const x of [-.88, .88]) for (const z of [-.50, .50]) {
    const leg = box([.09, .60, .09], [x, .30, z], darkWood, .015, table); leg.rotation.z = -x * .055;
  }
  box([1.90, .05, .95], [0, .23, 0], darkWood, .015, table);
  for (let i = 0; i < 3; i++) box([.61, .025, .43], [-.40 + i * .035, .27 + i * .032, .10], new THREE.MeshStandardMaterial({ color: bookColors[i], roughness: .92 }), .005, table);

  const cupMarkMap = texture((ctx, w, h) => {
    ctx.strokeStyle = 'rgba(39,26,12,.24)'; ctx.lineWidth = 9;
    ctx.beginPath(); ctx.ellipse(w / 2, h / 2, 185, 180, -.1, .15, TAU - .30); ctx.stroke();
    ctx.strokeStyle = 'rgba(239,222,178,.13)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(w / 2, h / 2, 192, 0, TAU); ctx.stroke();
  }, 512, 512);
  const cupMark = plane(.26, .26, [1.80, .704, .34], cupMarkMap);
  cupMark.rotation.x = -Math.PI / 2; cupMark.material.transparent = true; cupMark.material.depthWrite = false; cupMark.castShadow = false;
  const magazineMap = localizedPrint((ctx, w, h) => {
    ctx.fillStyle = '#ece5d2'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#c4362c'; ctx.fillRect(0, 0, w, 118);
    ctx.fillStyle = '#fff6e0'; ctx.font = `bold 78px ${SONG}`; ctx.fillText(t('room.magazine'), 22, 90, w - 144);
    ctx.font = '17px monospace'; ctx.fillText('2004.07', w - 104, 40); ctx.fillText('NO.35', w - 84, 64); ctx.fillText('¥8.80', w - 84, 88);
    const art = ctx.createLinearGradient(0, 130, w, 440); art.addColorStop(0, '#2e3f78'); art.addColorStop(1, '#7a3f74');
    ctx.fillStyle = art; ctx.fillRect(20, 132, w - 40, 318);
    ctx.fillStyle = 'rgba(255,240,200,.85)'; for (let i = 0; i < 26; i++) ctx.fillRect(30 + (i * 97) % (w - 60), 142 + (i * 53) % 290, 3, 3);
    ctx.fillStyle = '#d9d4c6'; ctx.beginPath(); ctx.roundRect(150, 230, 210, 130, 24); ctx.fill();
    ctx.fillStyle = '#26302c'; ctx.fillRect(205, 252, 100, 70); ctx.fillStyle = '#2f2f33'; ctx.fillRect(170, 285, 26, 8); ctx.fillRect(179, 276, 8, 26);
    ctx.fillStyle = '#a84038'; ctx.beginPath(); ctx.arc(330, 282, 9, 0, TAU); ctx.arc(312, 296, 9, 0, TAU); ctx.fill();
    ctx.fillStyle = '#ffd25a'; ctx.font = `bold 44px ${SONG}`; ctx.fillText(t('room.summer'), 30, 510, w - 70);
    ctx.fillStyle = '#2a2a2e'; ctx.font = `bold 24px ${SONG}`; ctx.fillText(t('room.rpg'), 30, 552); ctx.fillText(t('room.secrets'), 30, 586);
    ctx.fillStyle = '#c4362c'; ctx.beginPath(); ctx.arc(w - 74, 560, 52, 0, TAU); ctx.fill();
    ctx.fillStyle = '#fff6e0'; ctx.font = `bold 24px ${SONG}`; ctx.textAlign = 'center'; ctx.fillText(t('room.free'), w - 74, 552); ctx.fillText(t('room.map'), w - 74, 582); ctx.textAlign = 'left';
  });
  const magazine = new THREE.Group(); magazine.position.set(-.04, .709, .45); magazine.rotation.y = -.23; room.add(magazine);
  box([.47, .012, .61], [0, 0, 0], paper, .003, magazine);
  const magazineCover = plane(.47, .61, [0, .007, 0], magazineMap, magazine); magazineCover.rotation.x = -Math.PI / 2;
  magazine.traverse(child => { child.userData.action = 'info'; child.userData.infoId = 'magazine'; });
  const edgeWear = new THREE.MeshStandardMaterial({ color: '#ad8960', roughness: .94 });
  for (const [x, length] of [[-.56, .31], [.38, .16], [.87, .12]]) box([length, .004, .006], [x, .67, .727], edgeWear, .002, table).castShadow = false;

  const shell=plastic.clone();
  const consoleTarget = new THREE.Group(); consoleTarget.position.set(.9, .812, .58); consoleTarget.userData.action = 'console'; room.add(consoleTarget);
  const {powerButton,powerLed}=gameDeck({deck:consoleTarget,box,add,cylinder,plane,texture,shell,black,rubber});
  const trim=new THREE.MeshStandardMaterial({color:'#655e52',roughness:.62});
  consoleTarget.scale.setScalar(.86);consoleTarget.position.y=.797;
  const slotPosition = new THREE.Vector3(.9, .973, .606);
  const slotQuaternion = new THREE.Quaternion();
  contact(.9,.704,.58,1.32,.984,.83);
  contact(1.76,.704,.28,.32,.25,.78);
  const controller = (x, z, angle) => {
    const group = new THREE.Group(); group.position.set(x, .742, z); group.rotation.y = angle; room.add(group);
    box([.55, .075, .24], [0, 0, 0], plastic, .04, group);
    box([.48, .009, .18], [0, .042, 0], black, .025, group);
    cylinder(.079,.079,.008,[-.14,.048,0],trim,group);
    for(const [bx,bz] of [[.13,.025],[.2,-.025]])cylinder(.038,.04,.008,[bx,.048,bz],rubber,group);
    const marks=plane(.144,.062,[.015,.048,-.032],texture((c,w,h)=>{
      c.fillStyle='#a23227';c.fillRect(0,5,w,16);c.fillStyle='#cec7ac';c.textAlign='center';
      c.font='bold 34px sans-serif';c.fillText('HOSHI',w/2,62);c.font='20px sans-serif';c.fillText('SELECT    START',w/2,103);
    },238,118),group);marks.rotation.x=-Math.PI/2;marks.material.transparent=true;
    contact(x,.704,z,.754,.353,.79);
    box([.12, .025, .042], [-.14, .058, 0], rubber, .006, group);
    box([.042, .025, .12], [-.14, .058, 0], rubber, .006, group);
    for (const [bx, bz] of [[.13, .025], [.20, -.025]]) cylinder(.029, .03, .026, [bx, .059, bz], new THREE.MeshStandardMaterial({ color: '#a1261c', roughness: .29 }), group, 20);
    for (const bx of [-.015, .04]) box([.035, .011, .014], [bx, .052, .04], rubber, .005, group);
    const legends=plane(.133,.035,[.168,.049,.065],texture((c,w,h)=>{
      c.fillStyle='#ead8bb';c.font='bold 28px Arial';c.fillText('B',36,47);c.fillText('A',139,35);
    },200,48),group);
    legends.rotation.x=-Math.PI/2;legends.material.transparent=true;
    group.traverse(child => { child.userData.action = 'controller'; });
    return group;
  };
  controller(.22, 1.08, -.17); controller(1.545, 1.063, .17);
  cord([[.728,.752,.927],[.717,.732,1.045],[.58,.718,1.28],[.185,.718,1.288],[.18,.742,1.182]],.012);
  cord([[1.072,.752,.927],[1.108,.729,1.054],[1.243,.718,1.284],[1.515,.718,1.271],[1.561,.742,1.17]],.012);

  // A space poster from the kid's room and a wall outlet; the household pieces live in household.js.
  let posterMaterial,initialPoster;
  const poster = (x, y, width, height, kind) => {
    const map = printTexture((ctx, w, h) => {
      ctx.fillStyle = '#243d43'; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#ddd2ae'; ctx.font = 'bold 60px sans-serif'; ctx.fillText('OUT OF', 36, 83); ctx.fillText('THIS WORLD.', 36, 148);
      ctx.strokeStyle = '#a2b8a9'; ctx.lineWidth = 3;
      for (let i = 0; i < 8; i++) { ctx.beginPath(); ctx.ellipse(253, 345, 80 + i * 15, 140, -.65, 0, TAU); ctx.stroke(); }
      ctx.fillStyle = '#d18a51'; ctx.beginPath(); ctx.arc(253, 345, 90, 0, TAU); ctx.fill();
      ctx.fillStyle = '#ddd2ae'; ctx.font = '20px monospace'; ctx.fillText('KEEP LOOKING UP.', 37, 580);
    });
    const geometry = new THREE.PlaneGeometry(width, height, 24, 24);
    const positions = geometry.attributes.position;
    for (let i = 0; i < positions.count; i++) {
      const u = positions.getX(i) / width, v = positions.getY(i) / height;
      const lowerEdge = Math.max(0, -v - .23) / .27;
      positions.setZ(i, .003 + lowerEdge * lowerEdge * (.012 + Math.pow(Math.abs(u) * 2, 5) * .055));
    }
    geometry.computeVertexNormals();
    const posterPrint = add(geometry, new THREE.MeshStandardMaterial({ map, roughness: .94, side: THREE.DoubleSide }), [x, y, -2.701]);
    posterMaterial=posterPrint.material;initialPoster=map;
    posterPrint.userData = { action: 'info', infoId: `poster-${kind}` };
    const agedTape = new THREE.MeshStandardMaterial({ color: '#b6a884', transparent: true, opacity: .73, roughness: 1 });
    for (const side of [-1, 1]) {
      const tape = box([.105, .038, .004], [x + side * width * .33, y + height * .49, -2.689], agedTape);
      tape.rotation.z = side * .16; tape.userData = { action: 'info', infoId: `poster-${kind}` };
    }
  };
  poster(-.72, 2.79, .84, 1.07, 'orbit');
  box([.16, .23, .024], [2.09, .37, -2.685], plastic, .014);
  for (const y of [.325, .41]) for (const x of [2.065, 2.115]) box([.012, .025, .01], [x, y, -2.667], black, .003);

  const { window, drawSky } = addWindow({room, box, cylinder, add, wood, darkWood, brass, loader, random, texture});
  const curtains = hangCurtains({window, add, cylinder, brass, pbr});
  // Leave the threshold open and move the windowsill plant onto a three-legged stand.
  const stand = new THREE.Group();
  stand.position.set(-3.28, 0, -.63);
  room.add(stand);
  for (let i = 0; i < 3; i++) {
    const a = TAU * i / 3;
    const leg = cylinder(.023,.017,.37,[.158 * Math.sin(a), .197, .158 * Math.cos(a)], darkWood, stand, 12);
    leg.rotation.set(-.12, a, 0, 'YXZ');
  }
  cylinder(.215,.203,.04,[0,.4,0],wood,stand);
  plant({add,cylinder,random,texture},stand,[0,.42,0],1.55,11);
  contact(-3.28,.017,-.63,.88,.9,.82);
  for (const side of [-1, 1]) contact(-3.76,.017, WINDOW.z + side * 1.76, .78, 1.5, .88);

  plant({add,cylinder,random,texture},room,[3.29,.02,-1.89],2.03,19);
  contact(3.23,.017,-1.82,1.08,.88,.82);
  const lampGlow=standingLamp({room,add,texture,cylinder,black,brass,cord});

  // A floor cushion and a mug avoid the sterile showroom read.
  const cushionMat = pbr('fabric', [3.7, 3.7], '#6e795b', .6);
  const cushion = box([1.11, .26, 1.06], [2.37, .19, 1.86], cushionMat, .15); cushion.rotation.y = -.21;
  const seam = box([1.13, .015, 1.08], [2.37, .20, 1.86], new THREE.MeshStandardMaterial({ color: '#879077', roughness: 1 }), .14); seam.rotation.y = -.21;
  for(const m of [cushion,seam])m.userData={action:'info',infoId:'cushion'};
  const cushionPos=cushion.geometry.attributes.position;
  for(let i=0;i<cushionPos.count;i++){
    const x=cushionPos.getX(i),y=cushionPos.getY(i),z=cushionPos.getZ(i);
    if(y>0)cushionPos.setY(i,y*(1-.46*Math.exp(-9*(x*x+z*z))+.026*Math.sin(x*28+z*4)));
  }
  cushion.geometry.computeVertexNormals();
  // A white enamel mug with a blue rim, a red 奖 and a few chips knocked out of it.
  const enamelMap = localizedTexture((ctx, w, h) => {
    ctx.fillStyle = '#efece3'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#c4352c'; ctx.font = `bold ${h * .48}px ${SONG}`; ctx.textAlign = 'center'; ctx.fillText(t('room.award'), w * .25, h * .66, w * .38);
    ctx.font = `bold ${h * .1}px ${SONG}`; ctx.fillText(t('room.pupil'), w * .25, h * .86);
    const chips = random(19);
    for (let i = 0; i < 7; i++) { ctx.fillStyle = '#23262b'; ctx.beginPath(); ctx.ellipse(chips() * w, h * (.1 + chips() * .85), 3 + chips() * 7, 2 + chips() * 5, chips() * 3, 0, TAU); ctx.fill(); }
  }, 512, 256);
  const mugMat = new THREE.MeshStandardMaterial({ map: enamelMap, roughness: .2 });
  const rimMat = new THREE.MeshStandardMaterial({ color: '#2b4f8f', roughness: .25 });
  const mug = cylinder(.085, .08, .16, [1.76, .783, .28], mugMat);
  mug.geometry.dispose();mug.geometry=new THREE.CylinderGeometry(.085,.08,.16,32,1,true);
  mugMat.side=THREE.DoubleSide;mug.rotation.y = -1.87;
  const rim = add(new THREE.TorusGeometry(.085, .006, 8, 40), rimMat, [1.76, .863, .28]); rim.rotation.x = Math.PI / 2;
  const coffee = cylinder(.079, .079, .004, [1.76, .845, .28], new THREE.MeshStandardMaterial({ color: '#5b4a22', roughness: .1 }));
  const handle = add(new THREE.TorusGeometry(.05, .009, 10, 24, Math.PI * 1.15), rimMat, [1.85, .79, .28]); handle.rotation.z = -Math.PI * .57;
  for (const part of [mug, rim, coffee, handle]) part.userData = { action: 'info', infoId: 'mug' };

  furnishHousehold({ room, box, cylinder, plane, add, cord, texture, localizedTexture, printTexture: localizedPrint, random, maskingTape, HAND, SONG, materials: { wood, darkWood, plastic, black, rubber, brass, paper, fabric } });

  scene.background = new THREE.Color('#26363b');
  scene.fog = null;
  RectAreaLightUniformsLib.init();
  const evening=furnishEvening({room,box,plane,texture,localizedTexture,add,wood,darkWood,brass,paper,fabric,random});
  const deskLight=addStudyCorner({room,box,plane,texture:localizedTexture,add,cord,cylinder,wood,darkWood,brass,paper,black,contact});
  const sun=windowSun([floorMat,rug.material,wood,wall]);
  contact(-2.28,.016,-2.12,3.55,1.65,.74);
  contact(2.65,.016,-1.5,1.03,1.07,.79);
  contact(3.615,.016,.58,1.54,3.28,.75);
  const hemi=new THREE.HemisphereLight('#c6c4e5','#ad8167',.64);scene.add(hemi);
  const warm = new THREE.PointLight('#ffb26a', 10.5, 6.8, 2);
  warm.position.set(2.65, 2.37, -1.50); scene.add(warm);
  const lampDown = new THREE.SpotLight('#ffc58b', 19, 7, 1.03, .92, 2);
  lampDown.position.set(2.65, 2.30, -1.5); lampDown.target.position.set(2.25, .2, -1.4);
  lampDown.castShadow = true; lampDown.shadow.mapSize.set(1024, 1024); lampDown.shadow.bias = -.0003; lampDown.shadow.normalBias = .015; lampDown.shadow.radius = 5;
  scene.add(lampDown, lampDown.target);
  const lampBounce = new THREE.RectAreaLight('#f5d5ae', 2.5, 1.2, 1.4);
  lampBounce.position.set(2.90, 2.0, -1.9); lampBounce.lookAt(-1.1, 1.15, -.4); scene.add(lampBounce);
  const windowLight = new THREE.RectAreaLight('#a9c1cb', 2.6, WINDOW.width - .65, WINDOW.height - .12);
  windowLight.position.set(-3.79, WINDOW.y, WINDOW.z); windowLight.lookAt(1.1, 1.2, -.7); scene.add(windowLight);
  const windowCast = new THREE.SpotLight('#b4c8d0', 11, 9, 1.02, .90, 2);
  windowCast.position.set(-3.79, 2.6, WINDOW.z); windowCast.target.position.set(.8, .5, -1.4);
  windowCast.castShadow = true; windowCast.shadow.mapSize.set(2048, 2048); windowCast.shadow.bias = -.0003; windowCast.shadow.normalBias = .018; windowCast.shadow.radius = 5;
  scene.add(windowCast, windowCast.target);
  const tvLight = new THREE.PointLight('#83b3af', 1.0, 3.7, 2); tvLight.position.set(.262, 1.674, -.75); scene.add(tvLight);
  const dustGeo=new THREE.BufferGeometry(), dustRand=random(174);
  dustGeo.setAttribute('position',new THREE.Float32BufferAttribute(Array.from({length:105},()=>[2.65+(dustRand()-.5)*1.6,.6+dustRand()*1.6,-1.5+dustRand()]).flat(),3));
  const dust=new THREE.Points(dustGeo,new THREE.PointsMaterial({color:'#ffe4a3',transparent:true,opacity:.38,size:.006,depthWrite:false}));room.add(dust);
  function setMood(settings){
    sun(settings);
    curtains.setLight(settings);
    const night=settings.time==='night', glow={warm:1,dim:.42,off:0}[settings.lamp]??1;
    hemi.intensity=night?.21:settings.weather==='rain'?.43:.54;
    hemi.color.set(night?'#8295db':settings.weather==='rain'?'#afcae8':'#b4c3e4');
    warm.intensity=glow*5.6;lampDown.intensity=glow*17;lampBounce.intensity=glow*3.2;
    lampGlow(glow);deskLight(settings.deskLamp);dust.visible=glow>0;
    windowCast.intensity=night?4:settings.weather==='rain'?13:25;windowLight.intensity=night?.56:2.85;
    windowCast.color.set(night?'#839cd6':settings.weather==='clear'?'#ffb979':'#b6d4f2');
    windowLight.color.set(night?'#809edf':settings.weather==='clear'?'#fbd2b3':'#a7c8ed');
    shell.color.set({ivory:'#ffffff',sage:'#82b8ad',rose:'#e19a82'}[settings.shell]);
    rug.material.color.set({brick:'#ffffff',blue:'#6299ed',moss:'#92d2a1'}[settings.rug]);
  }
  scene.updateMatrixWorld(true);
  const sampler=document.createElement('canvas').getContext('2d',{willReadFrequently:true});
  const spillColor=new THREE.Color();let lastSample=-1,spillPower=1;
  const screenCenter = screen.getWorldPosition(new THREE.Vector3());
  return {
    addPersonal,arrangePersonal,turnShelf,removePersonal,setMood,medals:evening.medals,
    personalView:{position:new THREE.Vector3(1.68,1.31,.77),target:new THREE.Vector3(3.67,.89,.53)},
    localize() {
      for (const update of labels) update();
      for (const cart of cartridges) cart.prints.localize();
    },
    refreshCase(id) {
      const cart=cartridges.find(c=>c.id===id);
      const entry=COLLECTION_BY_ID[id];
      const old=cart.prints, next=collectionPrints(entry,cart.shelfIndex);
      cart.prints=printsById[id]=next;next.setDetail(detail.has(id));
      cart.group.getObjectByName('cartridge-'+id+'-front-label').material=next.front;
      cart.group.getObjectByName('cartridge-'+id+'-back-label').material=next.back;
      cart.group.getObjectByName('cartridge-'+id+'-spine').material.map=next.spine;
      for(const m of [old.front,old.back]){m.map.dispose();m.dispose();}
      old.label?.map.dispose();old.label?.dispose();old.spine.dispose();requestCover(id,true);
    },
    async setPoster(image){
      const map=image?await loader.loadAsync(image):initialPoster;
      map.colorSpace=THREE.SRGBColorSpace;if(posterMaterial.map!==initialPoster)posterMaterial.map.dispose();
      posterMaterial.map=map;
    },
    cartridges, consoleTarget, slotPosition, slotQuaternion, screen, screenCenter, powerLed, tvLight,
    audioAnchors: { clock: clockBody.position.clone(), window: new THREE.Vector3(-4.4, WINDOW.y, WINDOW.z), tv: screenCenter.clone(), console: consoleTarget.position.clone() },
    shelfView: { position: new THREE.Vector3(shelfX + .17, 1.80, shelfFront + 2.1), target: new THREE.Vector3(shelfX, 1.70, shelfFront - .2) },
    navigationBounds: { minX: -3.75, maxX: 3.75, minZ: -2.4, maxZ: 3.75 },
    obstacles: [
      { minX: shelfX - SHELF.width / 2 - .05, maxX: shelfX + SHELF.width / 2 + .05, minZ: -2.75, maxZ: shelfFront + .06 },
      { minX: -1.18, maxX: 1.88, minZ: -2.33, maxZ: -1.15 },
      { minX: -.28, maxX: 2.08, minZ: -.10, maxZ: 1.45 },
      { minX:-4, maxX:-2.77, minZ:1.56, maxZ:3.55 },
      { minX:-2.84, maxX:-2.26, minZ:2.07, maxZ:2.7 },
      { minX:-4, maxX:-3.05, minZ:-1.33, maxZ:-.38 },
      { minX: 3.33,maxX:4,minZ:-.69,maxZ:1.68 },
      { minX: 2.31, maxX: 2.99, minZ: -1.84, maxZ: -1.16 }
    ],
    // Prioritize what is visible, including exposed faces at the end of each run.
    loadCovers() {
      layout.placements.forEach(({id,pose,row,bay},i,boxes)=>{
        const next=boxes[i+1];
        if(pose!=='upright'||COLLECTION_BY_ID[id].playableId||next?.row!==row||next.bay!==bay||next.pose!=='upright') requestCover(id);
      });
    },
    prefetchCover(id) { requestCover(id, true); },
    focusCartridge(id) {
      requestCover(id, true); detail.touch(id);
      if (COLLECTION_BY_ID[id]?.personal) return;
      const at = ordered.findIndex(entry => entry.id === id);
      for (const step of [1, -1]) requestCover(ordered[(at + step + ordered.length) % ordered.length].id, true);
    },
    update(t,settings,powered,reduce,gbaFrame,focused) {
      setGbaScreen(gbaFrame, settings.filter, focused);
      const time=reduce?0:t;
      drawSky(time,settings);
      tvIndicators(powered);
      powerButton.position.y=powered?.119:.129;
      evening.update(time);dust.position.y=Math.sin(time*.37)*.1;
      curtains.breeze(time);
      glass.material.opacity=powered?.42:1;
      if(powered){
        if(Math.floor(t*8)!==lastSample){
          lastSample=Math.floor(t*8);
          sampler.drawImage(gbaFrame ?? screenTexture.image,0,0,1,1);
          const [r,g,b]=sampler.getImageData(0,0,1,1).data;
          spillColor.setRGB(.10+r/255,.18+g/255,.32+b/255);
          spillPower=1.5+(r+g+b)/145;
        }
        tvLight.color.lerp(spillColor,.15);tvLight.intensity+=(spillPower-tvLight.intensity)*.18;
      } else tvLight.intensity=.16;
    }
  };
}
