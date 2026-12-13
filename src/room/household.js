import { t } from '../i18n/index.js';
import * as THREE from 'three';

const TAU = Math.PI * 2;

// Paper hung on a wall lifts a little at its lower corners.
function curledPaper(width, height, curl = .04) {
  const geometry = new THREE.PlaneGeometry(width, height, 20, 20), positions = geometry.attributes.position;
  for (let i = 0; i < positions.count; i++) {
    const u = positions.getX(i) / width, v = positions.getY(i) / height;
    const lower = Math.max(0, -v - .2) / .3;
    positions.setZ(i, .002 + lower * lower * (curl * .3 + Math.pow(Math.abs(u) * 2, 4) * curl));
  }
  geometry.computeVertexNormals();
  return geometry;
}

// Crochet lace: a sheer ground with opaque thread motifs; tiles repeat along a runner.
function laceTexture(texture, shape) {
  const thread = '#f5f1e8', ground = 'rgba(245,241,232,.3)';
  const map = texture((ctx, w, h) => {
    ctx.clearRect(0, 0, w, h); ctx.strokeStyle = thread; ctx.fillStyle = thread; ctx.lineCap = 'round';
    if (shape === 'round') {
      ctx.translate(w / 2, h / 2);
      ctx.fillStyle = ground; ctx.beginPath(); ctx.arc(0, 0, w / 2 - 20, 0, TAU); ctx.fill(); ctx.fillStyle = thread;
      for (let petal = 0; petal < 8; petal++) { ctx.save(); ctx.rotate(petal / 8 * TAU); ctx.lineWidth = 6; ctx.beginPath(); ctx.ellipse(0, -42, 16, 36, 0, 0, TAU); ctx.stroke(); ctx.restore(); }
      for (let ring = 3; ring <= 9; ring++) {
        const radius = ring * (w / 2 - 26) / 9, count = ring * 8;
        ctx.lineWidth = ring % 2 ? 5 : 3; ctx.beginPath(); ctx.arc(0, 0, radius, 0, TAU); ctx.stroke();
        for (let i = 0; i < count; i++) {
          const angle = (i + ring * .5) / count * TAU; ctx.lineWidth = 4;
          ctx.beginPath(); ctx.arc(Math.cos(angle) * (radius - 11), Math.sin(angle) * (radius - 11), 9, 0, TAU); ctx.stroke();
        }
      }
      for (let i = 0; i < 40; i++) { const angle = i / 40 * TAU, r = w / 2 - 18; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(Math.cos(angle) * r, Math.sin(angle) * r, 15, angle - 1.6, angle + 1.6); ctx.stroke(); }
    } else if (shape === 'edge') {
      ctx.fillStyle = ground; ctx.fillRect(0, 0, w, h * .45); ctx.fillStyle = thread;
      ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(0, 4); ctx.lineTo(w, 4); ctx.stroke();
      for (let x = 0; x < w; x += 64) {
        ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(x + 32, h * .42, 30, 0, Math.PI); ctx.stroke();
        ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(x + 32, h * .55, 8, 0, TAU); ctx.stroke();
      }
    } else {
      ctx.fillStyle = ground; ctx.fillRect(0, 0, w, h); ctx.fillStyle = thread;
      const c = w / 2;
      for (let petal = 0; petal < 8; petal++) { ctx.save(); ctx.translate(c, c); ctx.rotate(petal / 8 * TAU); ctx.lineWidth = 6; ctx.beginPath(); ctx.ellipse(0, -30, 13, 26, 0, 0, TAU); ctx.stroke(); ctx.restore(); }
      ctx.beginPath(); ctx.arc(c, c, 9, 0, TAU); ctx.fill();
      ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(c, c, 82, 0, TAU); ctx.stroke();
      for (let i = 0; i < 16; i++) { const angle = i / 16 * TAU; ctx.beginPath(); ctx.arc(c + Math.cos(angle) * 96, c + Math.sin(angle) * 96, 10, 0, TAU); ctx.stroke(); }
      for (const [x, y] of [[0, 0], [w, 0], [0, h], [w, h]]) { ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(x, y, 26, 0, TAU); ctx.stroke(); }
      ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, c); ctx.lineTo(w * .1, c); ctx.moveTo(w * .9, c); ctx.lineTo(w, c); ctx.moveTo(c, 0); ctx.lineTo(c, h * .1); ctx.moveTo(c, h * .9); ctx.lineTo(c, h); ctx.stroke();
    }
  }, 256, shape === 'edge' ? 64 : 256);
  if (shape !== 'round') map.wrapS = map.wrapT = THREE.RepeatWrapping;
  return map;
}

// July 2004: summer holiday, with the lunar calendar printed under each date.

export function furnishHousehold(kit) {
  const { room, box, cylinder, plane, add, cord, texture, localizedTexture, printTexture, random, maskingTape, HAND, SONG, materials } = kit;
  const rand = random(2004);
  const info = (object, infoId) => object.traverse(child => { child.userData.action = 'info'; child.userData.infoId = infoId; });
  const lace = (map) => new THREE.MeshStandardMaterial({ map, transparent: true, alphaTest: .02, depthWrite: false, roughness: 1, side: THREE.DoubleSide });

  // Crochet runners under and on top of the television.
  const runner = laceTexture(texture, 'runner'); runner.repeat.set(2.3 / .2, .6 / .2);
  const edge = laceTexture(texture, 'edge'); edge.repeat.set(2.3 / .14, 1);
  const cabinetLace = add(new THREE.PlaneGeometry(2.3, .6), lace(runner), [.35, .8815, -1.55]); cabinetLace.rotation.x = -Math.PI / 2; cabinetLace.castShadow = false;
  const cabinetDrop = add(new THREE.PlaneGeometry(2.3, .06), lace(edge), [.35, .851, -1.247]); cabinetDrop.castShadow = false;
  const doily = add(new THREE.CircleGeometry(.33, 64), lace(laceTexture(texture, 'round')), [.27, 2.309, -1.5]); doily.rotation.x = -Math.PI / 2; doily.scale.set(1.35, 1, 1); doily.castShadow = false;
  for (const part of [cabinetLace, cabinetDrop, doily]) info(part, 'lace');
  // A small vase of plastic flowers stands on the doily.
  const vase = new THREE.Group(); vase.position.set(.62, 2.309, -1.55); room.add(vase);
  cylinder(.035, .05, .16, [0, .08, 0], new THREE.MeshStandardMaterial({ color: '#2f6f8f', roughness: .18, metalness: .1 }), vase, 24);
  for (let i = 0; i < 5; i++) {
    const angle = i / 5 * TAU, lean = .18 + rand() * .15;
    const stem = cylinder(.0025, .0025, .2, [Math.cos(angle) * .02, .24, Math.sin(angle) * .02], new THREE.MeshStandardMaterial({ color: '#4e7a3c', roughness: .7 }), vase, 6);
    stem.rotation.set(Math.sin(angle) * lean, 0, -Math.cos(angle) * lean);
    add(new THREE.SphereGeometry(.024, 12, 8), new THREE.MeshStandardMaterial({ color: ['#d2485a', '#e8a33c', '#d76a8e'][i % 3], roughness: .6 }), [Math.cos(angle) * .055, .335, Math.sin(angle) * .055], vase);
  }
  info(vase, 'lace');

  // Wall calendar opened at July 2004.
  const calendarMap = printTexture((ctx, w, h) => {
    ctx.fillStyle = '#f2ecdc'; ctx.fillRect(0, 0, w, h);
    const sky = ctx.createLinearGradient(0, 0, 0, h * .5); sky.addColorStop(0, '#7fb0cf'); sky.addColorStop(1, '#d9e6dc');
    ctx.fillStyle = sky; ctx.fillRect(20, 20, w - 40, h * .48);
    ctx.fillStyle = '#5f7f8c'; ctx.beginPath(); ctx.moveTo(20, h * .36); ctx.lineTo(w * .3, h * .16); ctx.lineTo(w * .5, h * .3); ctx.lineTo(w * .72, h * .12); ctx.lineTo(w - 20, h * .34); ctx.lineTo(w - 20, h * .5); ctx.lineTo(20, h * .5); ctx.fill();
    ctx.fillStyle = '#3d6b4a'; ctx.beginPath(); ctx.moveTo(20, h * .42); ctx.quadraticCurveTo(w * .4, h * .33, w - 20, h * .44); ctx.lineTo(w - 20, h * .5); ctx.lineTo(20, h * .5); ctx.fill();
    ctx.fillStyle = '#9cc3cf'; ctx.fillRect(20, h * .44, w - 40, h * .06);
    ctx.fillStyle = '#f8f1dd'; ctx.font = `bold 34px ${SONG}`; ctx.fillText(t('props.land'), 44, 70);
    const top = h * .53;
    ctx.fillStyle = '#c3352b'; ctx.font = `bold 120px ${SONG}`; ctx.fillText('7', 40, top + 110);
    ctx.font = `bold 34px ${SONG}`; ctx.fillText(t('props.july'), 130, top + 60);
    ctx.fillStyle = '#3a342b'; ctx.font = `22px ${SONG}`; ctx.fillText(t('props.monkey'), 130, top + 98);
    const LUNAR = t('props.lunar').split(' ');
    const SOLAR_TERMS = { 7: t('props.heat'), 22: t('props.hot') };
    const days = [...t('props.days')], cellW = (w - 60) / 7, gridTop = top + 150, cellH = (h - gridTop - 24) / 5;
    days.forEach((day, i) => { ctx.fillStyle = i === 0 || i === 6 ? '#c3352b' : '#3a342b'; ctx.font = `bold 22px ${SONG}`; ctx.textAlign = 'center'; ctx.fillText(day, 30 + cellW * (i + .5), gridTop - 14); });
    for (let date = 1; date <= 31; date++) {
      const slot = date + 3, col = slot % 7, row = Math.floor(slot / 7), x = 30 + cellW * (col + .5), y = gridTop + row * cellH;
      ctx.fillStyle = col === 0 || col === 6 ? '#c3352b' : '#2d2923'; ctx.font = `bold 34px ${SONG}`; ctx.fillText(String(date), x, y + 36);
      ctx.fillStyle = SOLAR_TERMS[date] ? '#c3352b' : '#7a7266'; ctx.font = `15px ${SONG}`; ctx.fillText(SOLAR_TERMS[date] || LUNAR[date - 1], x, y + 58, cellW - 4);
      // Days already gone are crossed off in red ballpoint; today is ringed.
      if (date < 15) { ctx.strokeStyle = 'rgba(200,40,40,.75)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x - 22, y + 10); ctx.lineTo(x + 20, y + 52); ctx.moveTo(x + 20, y + 12); ctx.lineTo(x - 20, y + 50); ctx.stroke(); }
      if (date === 15) { ctx.strokeStyle = '#d12f2f'; ctx.lineWidth = 4; ctx.beginPath(); ctx.ellipse(x, y + 32, 34, 30, -.1, 0, TAU); ctx.stroke(); }
      if (date === 9) { ctx.fillStyle = '#d12f2f'; ctx.font = `bold 20px ${HAND}`; ctx.fillText(t('props.break'), x + 4, y + 2); }
      if (date === 31) { ctx.fillStyle = '#2d4fa0'; ctx.font = `bold 20px ${HAND}`; ctx.fillText(t('props.due'), x - 6, y + 82); }
    }
    ctx.textAlign = 'left';
  }, 512, 768);
  // Hung on the left wall between the shelf and the window, where the shelf no longer leaves room above it.
  const calendarGroup = new THREE.Group(); calendarGroup.position.set(-4.025, 0, -1.78); calendarGroup.rotation.y = Math.PI / 2; room.add(calendarGroup);
  const calendar = add(curledPaper(.46, .69, .05), new THREE.MeshStandardMaterial({ map: calendarMap, roughness: .9, side: THREE.DoubleSide }), [0, 1.95, .002], calendarGroup);
  const nail = add(new THREE.SphereGeometry(.007, 8, 6), materials.brass, [0, 2.41, .009], calendarGroup);
  const hanger = new THREE.MeshStandardMaterial({ color: '#9b3d32', roughness: .8 });
  for (const side of [-1, 1]) { const string = box([.003, .14, .003], [side * .07, 2.355, .006], hanger, 0, calendarGroup); string.rotation.z = side * -.9; }
  box([.47, .018, .012], [0, 2.30, .01], new THREE.MeshStandardMaterial({ color: '#7d2a24', roughness: .6, metalness: .2 }), .004, calendarGroup);
  for (const part of [calendar, nail]) info(part, 'calendar');

  // A thermos flask on the floor between the shelf and the cabinet.
  const thermos = new THREE.Group(); thermos.position.set(-1.19, 0, -2.5); thermos.rotation.y = .5; room.add(thermos);
  const shellMap = texture((ctx, w, h) => {
    ctx.fillStyle = '#a3302c'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#d7b35c'; ctx.fillRect(0, 20, w, 8); ctx.fillRect(0, h - 28, w, 8);
    for (let i = 0; i < 4; i++) {
      const x = 70 + i * 260, y = h * (.38 + (i % 2) * .22);
      for (let p = 0; p < 6; p++) { ctx.fillStyle = p % 2 ? '#f0a7b4' : '#e47d92'; ctx.beginPath(); ctx.ellipse(x + Math.cos(p) * 22, y + Math.sin(p) * 22, 26, 16, p, 0, TAU); ctx.fill(); }
      ctx.fillStyle = '#f6d57a'; ctx.beginPath(); ctx.arc(x, y, 12, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#4f7c3d'; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(x + 30, y + 30); ctx.quadraticCurveTo(x + 80, y + 60, x + 120, y + 30); ctx.stroke();
    }
    const scratches = random(77); ctx.strokeStyle = 'rgba(240,220,200,.25)'; ctx.lineWidth = 1;
    for (let i = 0; i < 60; i++) { const x = scratches() * w, y = scratches() * h; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 10 + scratches() * 20, y + scratches() * 4); ctx.stroke(); }
  }, 1024, 512);
  shellMap.wrapS = THREE.RepeatWrapping;
  const shell = new THREE.MeshStandardMaterial({ map: shellMap, roughness: .38, metalness: .45 });
  const steel = new THREE.MeshStandardMaterial({ color: '#b9b6ad', roughness: .3, metalness: .85 });
  add(new THREE.CylinderGeometry(.068, .068, .34, 40, 1, true), shell, [0, .2, 0], thermos).material.side = THREE.DoubleSide;
  cylinder(.072, .072, .03, [0, .015, 0], steel, thermos, 40);
  cylinder(.045, .068, .06, [0, .4, 0], steel, thermos, 40);
  cylinder(.03, .034, .04, [0, .45, 0], steel, thermos, 24);
  cylinder(.026, .022, .045, [0, .485, 0], new THREE.MeshStandardMaterial({ color: '#b48a5a', roughness: .95 }), thermos, 20);
  const handle = add(new THREE.TorusGeometry(.06, .007, 8, 24, Math.PI), steel, [.068, .25, 0], thermos); handle.rotation.z = -Math.PI / 2;
  info(thermos, 'thermos');


  // A school merit certificate taped to the wall where a design poster used to be.
  const awardMap = printTexture((ctx, w, h) => {
    ctx.fillStyle = '#f4ead2'; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#c0362b'; ctx.lineWidth = 22; ctx.strokeRect(18, 18, w - 36, h - 36);
    ctx.strokeStyle = '#d4a944'; ctx.lineWidth = 5; ctx.strokeRect(38, 38, w - 76, h - 76);
    for (let x = 60; x < w - 50; x += 36) for (const y of [28, h - 28]) { ctx.fillStyle = '#e8c35e'; ctx.beginPath(); ctx.arc(x, y, 5, 0, TAU); ctx.fill(); }
    ctx.fillStyle = '#d4a944'; ctx.beginPath();
    for (let i = 0; i < 10; i++) { const r = i % 2 ? 14 : 34, a = -Math.PI / 2 + i * Math.PI / 5; ctx.lineTo(w / 2 + Math.cos(a) * r, 92 + Math.sin(a) * r); }
    ctx.fill();
    ctx.fillStyle = '#c0362b'; ctx.font = `bold 88px ${SONG}`; ctx.textAlign = 'center'; ctx.fillText(t('props.award'), w / 2, 210);
    ctx.textAlign = 'left'; ctx.fillStyle = '#2a2520'; ctx.font = `30px ${SONG}`;
    ctx.font = `bold 34px ${HAND}`; ctx.fillText(t('props.recipient'), 96, 280); ctx.font = `30px ${SONG}`;
    ctx.fillText(t('props.semester'), 140, 332);
    ctx.fillStyle = '#c0362b'; ctx.font = `bold 52px ${SONG}`; ctx.textAlign = 'center'; ctx.fillText(t('props.honor'), w / 2, 404);
    ctx.fillStyle = '#2a2520'; ctx.font = `30px ${SONG}`; ctx.textAlign = 'left'; ctx.fillText(t('props.prize'), 140, 456);
    ctx.textAlign = 'right'; ctx.fillText(t('props.school'), w - 110, 532); ctx.fillText(t('props.month'), w - 96, 572);
    ctx.strokeStyle = 'rgba(200,40,40,.78)'; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(w - 170, 540, 58, 0, TAU); ctx.stroke();
    ctx.fillStyle = 'rgba(200,40,40,.78)'; ctx.beginPath();
    for (let i = 0; i < 10; i++) { const r = i % 2 ? 9 : 22, a = -Math.PI / 2 + i * Math.PI / 5; ctx.lineTo(w - 170 + Math.cos(a) * r, 540 + Math.sin(a) * r); }
    ctx.fill(); ctx.textAlign = 'left';
  }, 900, 640);
  const award = add(curledPaper(.74, .53, .03), new THREE.MeshStandardMaterial({ map: awardMap, roughness: .9, side: THREE.DoubleSide }), [.5, 2.82, -2.701]);
  const tape = new THREE.MeshStandardMaterial({ color: '#d6c99a', transparent: true, opacity: .7, roughness: 1 });
  for (const side of [-1, 1]) { const strip = box([.1, .036, .004], [.5 + side * .3, 3.07, -2.69], tape); strip.rotation.z = side * .2; info(strip, 'award'); }
  info(award, 'award');

  // A print from the photo lab with the orange date stamp in its corner.
  const photoMap = printTexture((ctx, w, h) => {
    ctx.fillStyle = '#f3efe6'; ctx.fillRect(0, 0, w, h);
    const sky = ctx.createLinearGradient(0, 16, 0, h * .55); sky.addColorStop(0, '#6fa7d2'); sky.addColorStop(1, '#cfe3e8');
    ctx.fillStyle = sky; ctx.fillRect(16, 16, w - 32, h * .5);
    ctx.fillStyle = '#3f7fa0'; ctx.fillRect(16, h * .5, w - 32, h * .14);
    ctx.fillStyle = '#e6d2a4'; ctx.fillRect(16, h * .64, w - 32, h - 16 - h * .64);
    ctx.fillStyle = 'rgba(255,255,255,.6)'; for (let x = 16; x < w - 16; x += 26) ctx.fillRect(x, h * .63, 16, 3);
    const figure = (x, scale, color) => {
      ctx.fillStyle = '#5a3a28'; ctx.beginPath(); ctx.arc(x, h * .52 - 70 * scale, 14 * scale, 0, TAU); ctx.fill();
      ctx.fillStyle = color; ctx.fillRect(x - 15 * scale, h * .52 - 56 * scale, 30 * scale, 50 * scale);
      ctx.fillStyle = '#c99872'; ctx.fillRect(x - 12 * scale, h * .52 - 6 * scale, 9 * scale, 40 * scale); ctx.fillRect(x + 3 * scale, h * .52 - 6 * scale, 9 * scale, 40 * scale);
    };
    figure(w * .38, 1.6, '#d4553e'); figure(w * .58, 1.1, '#2f6db0');
    ctx.strokeStyle = '#f0c24a'; ctx.lineWidth = 9; ctx.beginPath(); ctx.ellipse(w * .58, h * .53, 30, 14, 0, 0, TAU); ctx.stroke();
    ctx.fillStyle = '#ff8a2a'; ctx.shadowColor = '#ff6a00'; ctx.shadowBlur = 8; ctx.font = 'bold 30px monospace'; ctx.textAlign = 'right'; ctx.fillText("'04 7 15", w - 36, h - 34);
    ctx.shadowBlur = 0; ctx.textAlign = 'left';
  }, 512, 360);
  const photo = add(curledPaper(.3, .21, .015), new THREE.MeshStandardMaterial({ map: photoMap, roughness: .45, side: THREE.DoubleSide }), [1.5, 2.6, -2.703]);
  photo.rotation.z = -.1;
  const photoTape = box([.09, .03, .004], [1.49, 2.71, -2.69], tape); photoTape.rotation.z = -.05;
  for (const part of [photo, photoTape]) info(part, 'photo');

  // A TV remote still in its protective plastic sleeve.
  const remote = new THREE.Group(); remote.position.set(1.58, .7025, .08); remote.rotation.y = .42; room.add(remote);
  box([.052, .02, .19], [0, .01, 0], new THREE.MeshStandardMaterial({ color: '#2c2d30', roughness: .55 }), .008, remote);
  const keyMat = new THREE.MeshStandardMaterial({ color: '#8d9095', roughness: .5 });
  for (let row = 0; row < 6; row++) for (let col = 0; col < 3; col++) cylinder(.0045, .0045, .004, [(col - 1) * .014, .021, .035 - row * .016], keyMat, remote, 10);
  cylinder(.006, .006, .004, [.012, .021, -.07], new THREE.MeshStandardMaterial({ color: '#b8352c', roughness: .45 }), remote, 12);
  const sleeve = box([.058, .027, .2], [0, .0125, 0], new THREE.MeshPhysicalMaterial({ color: '#f4f6f4', transparent: true, opacity: .2, roughness: .18, clearcoat: 1, clearcoatRoughness: .3, normalMap: materials.fabric.normalMap, normalScale: new THREE.Vector2(.6, .6), depthWrite: false }), .01, remote);
  sleeve.castShadow = false;
  info(remote, 'remote');

  // Maths homework left on top of the game magazine.
  const homeworkMap = printTexture((ctx, w, h) => {
    ctx.fillStyle = '#b9cdb4'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#f2eedf'; ctx.fillRect(40, 60, w - 80, 120);
    ctx.fillStyle = '#2f4a3a'; ctx.font = `bold 64px ${SONG}`; ctx.textAlign = 'center'; ctx.fillText(t('props.math'), w / 2, 145); ctx.textAlign = 'left';
    ctx.font = `30px ${SONG}`;
    t('props.fields').split(' ').forEach((field, i) => { const y = 300 + i * 70; ctx.fillText(field, 62, y, 90); ctx.fillRect(160, y + 8, w - 230, 2); });
    ctx.fillStyle = '#26324f'; ctx.font = `bold 34px ${HAND}`; ctx.fillText(t('props.school'), 180, 296, 264); ctx.fillText(t('props.class'), 180, 366, 264); ctx.fillText(t('props.student'), 180, 436, 264);
    ctx.fillStyle = '#2f4a3a'; ctx.font = `24px ${SONG}`; ctx.fillText(t('props.book'), w / 2 - 50, h - 60);
  }, 512, 720);
  const homework = new THREE.Group(); homework.position.set(-.02, .7195, .52); homework.rotation.y = .38; room.add(homework);
  box([.175, .006, .25], [0, 0, 0], new THREE.MeshStandardMaterial({ color: '#f1ece0', roughness: .95 }), .001, homework);
  const homeworkCover = plane(.175, .25, [0, .0032, 0], homeworkMap, homework); homeworkCover.rotation.x = -Math.PI / 2; homeworkCover.castShadow = false;
  const pencil = cylinder(.0035, .0035, .17, [.11, .0065, -.02], new THREE.MeshStandardMaterial({ color: '#e0b43c', roughness: .6 }), homework, 6);
  pencil.rotation.set(Math.PI / 2, 0, .3);
  info(homework, 'homework');

  // A bootleg multicart beside the controller, its contents written on masking tape.
  const multicart = new THREE.Group(); multicart.position.set(-.1, .7075, 1.08); multicart.rotation.set(-Math.PI / 2, 0, .5); room.add(multicart);
  box([.068, .042, .01], [0, 0, 0], new THREE.MeshStandardMaterial({ color: '#2d2c30', roughness: .5 }), .003, multicart);
  const multiLabel = plane(.06, .034, [0, 0, .0054], localizedTexture((ctx, w, h) => {
    ctx.fillStyle = '#f0e9d4'; ctx.fillRect(0, 0, w, h); ctx.fillStyle = '#c23b31'; ctx.fillRect(0, 0, w, 26);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 22px sans-serif'; ctx.fillText('SUPER 128 IN 1', 10, 20);
    maskingTape(ctx, w / 2, h * .66, w * .9, h * .38, -.04, t('props.tape'), `bold 26px ${HAND}`);
  }, 256, 144), multicart);
  multiLabel.castShadow = false;
  info(multicart, 'multicart');
}
