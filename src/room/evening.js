import { t } from '../i18n/index.js';
import * as THREE from 'three';

// Stationery, a small rental shelf, a desk fan and the schoolbag on the return wall.
export function furnishEvening({
  room,
  box,
  plane,
  texture,
  localizedTexture,
  add,
  wood,
  darkWood,
  brass,
  paper,
  fabric,
  random,
}) {
  const wall = new THREE.Group();
  wall.rotation.y = -Math.PI / 2;
  wall.position.set(4.02, 0, 0.5);
  room.add(wall);
  const back = new THREE.Group();
  back.rotation.y = Math.PI;
  back.position.set(-0.6, 0, 4.02);
  room.add(back);
  const mat = (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.7 });
  const enamel = mat('#92b4a0'),
    red = mat('#a64431'),
    black = mat('#273638'),
    gold = mat('#cf993d');
  const rand = random(842);
  const ink = (text, color = '#383126', bg = '#f0deae') =>
    localizedTexture(
      (c, w, h) => {
        c.fillStyle = bg;
        c.fillRect(0, 0, w, h);
        c.fillStyle = color;
        c.textAlign = 'center';
        c.font = 'bold 42px serif';
        c.fillText(text.startsWith("evening.") ? t(text) : text, w / 2, h * 0.66, w * 0.89);
      },
      512,
      92,
    );
  const action = (mesh, id) => {
    mesh.traverse((o) => {
      o.userData = { action: 'info', infoId: id };
    });
  };
  box([2.35, 0.08, 0.6], [0, 0.82, 0.316], wood, 0.016, wall);
  for (const x of [-1.12, 1.12]) box([0.08, 0.82, 0.56], [x, 0.41, 0.3], darkWood, 0.012, wall);
  box([2.26, 0.065, 0.56], [0, 0.16, 0.3], wood, 0.005, wall);
  box([2.19, 0.63, 0.03], [0, 0.49, 0.04], darkWood, 0.003, wall);
  for (let i = 0; i < 6; i++) {
    const book = box(
      [0.36, 0.055, 0.4],
      [0.71, 0.22 + i * 0.056, 0.345],
      i % 2 ? enamel : paper,
      0.003,
      wall,
    );
    book.rotation.y = 0.06 * i;
    action(book, 'magazine');
  }
  action(plane(0.58, 0.092, [0, 0.82, 0.619], ink('evening.shelf'), wall), 'my-shelf');
  // Real geometry behind the fan grille.
  const fan = new THREE.Group();
  wall.add(fan);
  fan.position.set(-0.75, 0.86, 0.32);
  box([0.42, 0.055, 0.35], [0, 0.03, 0], enamel, 0.035, fan);
  box([0.09, 0.44, 0.075], [0, 0.22, -0.06], enamel, 0.02, fan);
  for (let i = 0; i < 3; i++)
    box([0.045, 0.028, 0.05], [-0.075 + i * 0.075, 0.067, 0.095], i === 0 ? red : paper, 0.006, fan);
  const blades = new THREE.Group();
  fan.add(blades);
  blades.position.y = 0.51;
  for (let i = 0; i < 3; i++) {
    const a = (i * Math.PI * 2) / 3,
      blade = add(
        new THREE.SphereGeometry(1, 18, 12),
        enamel,
        [0.143 * Math.cos(a), 0.143 * Math.sin(a), 0],
        blades,
      );
    blade.scale.set(0.15, 0.083, 0.016);
    blade.rotation.set(0.27, 0, a + 0.26);
  }
  for (const r of [0.068, 0.18, 0.275, 0.311])
    add(new THREE.TorusGeometry(r, 0.006, 6, 44), black, [0, 0.51, 0.04], fan);
  for (let i = 0; i < 12; i++)
    box([0.615, 0.004, 0.004], [0, 0.51, 0.05], black, 0, fan).rotation.z = (i * Math.PI) / 12;
  add(new THREE.SphereGeometry(0.062, 18, 12), brass, [0, 0.51, 0.055], fan);
  const board = box([1.92, 1.05, 0.052], [0, 2.33, 0.035], wood, 0.01, wall);
  box([1.84, 0.97, 0.02], [0, 2.33, 0.068], mat('#a07752'), 0.01, wall);
  const flags = [];
  const titles = ['evening.plan', 'evening.loans', 'evening.soccer'];
  titles.forEach((title, i) => {
    const note = localizedTexture(
      (c, w, h) => {
        c.fillStyle = ['#f6e4ae', '#dadfd6', '#f1b996'][i];
        c.fillRect(0, 0, w, h);
        c.fillStyle = '#363943';
        c.font = 'bold 44px serif';
        c.fillText(t(title), 33, 83, w - 66);
        c.font = '32px serif';
        const lines = [
          [t('evening.street'), t('evening.post'), t('evening.fruit')],
          [t('evening.july'), t('evening.loanGames'), t('evening.return')],
          [t('evening.time'), t('evening.place'), t('evening.soda')],
        ][i];
        lines.forEach((l, n) => {
          c.fillText(l, 32, 166 + 68 * n, w - 64);
          c.fillRect(28, 182 + 68 * n, w - 54, 1);
        });
      },
      384,
      448,
    );
    const x = -0.57 + 0.56 * i,
      y = 2.36 + rand() * 0.1;
    const sheet = plane(0.48, 0.55, [x, y, 0.082], note, wall);
    sheet.rotation.z = (rand() - 0.5) * 0.38;
    add(new THREE.SphereGeometry(0.018, 10, 8), red, [x, y + 0.24, 0.09], wall);
    action(sheet, 'journal');
  });
  action(board, 'journal');
  for (let i = 0; i < 5; i++) {
    const medal = new THREE.Group();
    wall.add(medal);
    medal.position.set(-0.6 + i * .30, 2.005, 0.13);
    medal.scale.setScalar(1.32);
    box([0.08, 0.135, 0.01], [0, 0, 0], red, 0.003, medal);
    add(new THREE.CylinderGeometry(0.069, 0.069, 0.023, 6), gold, [0, -0.074, 0], medal).rotation.x =
      Math.PI / 2;
    const disc=plane(.115,.115,[0,-.074,.014],texture((c,w,h)=>{
      c.fillStyle='#f5cf7a'; c.beginPath(); c.arc(w/2,h/2,w*.49,0,Math.PI*2);c.fill();
      c.font='bold 81px serif';c.fillStyle='#923b22';c.textAlign='center';c.fillText('★',w/2,89);
    },128,128),medal);
    disc.material.transparent=true;
    flags.push(medal);
    action(medal, 'journal');
  }
  // Peg rail, fabric satchel with straps, and a school pennant.
  box([2.4, 0.12, 0.07], [0.1, 1.85, 0.045], wood, 0.01, back);
  for (let i = -2; i <= 2; i++) box([0.04, 0.04, 0.145], [0.1 + i * 0.5, 1.86, 0.14], brass, 0.008, back);
  const bagMat = fabric.clone();
  bagMat.color.set('#627979');
  const bag = new THREE.Group();
  back.add(bag);
  bag.position.set(0.63, 1.37, 0.18);
  bag.rotation.z = -0.1;
  add(new THREE.TorusGeometry(0.086, 0.019, 8, 20), black, [0, 0.402, 0], bag);
  box([0.6, 0.75, 0.25], [0, 0, 0], bagMat, 0.112, bag);
  box([0.5, 0.3, 0.126], [0, -0.135, 0.131], bagMat, 0.046, bag);
  for (const x of [-0.17, 0.17]) {
    box([0.055, 0.57, 0.03], [x, 0.045, 0.134], black, 0.01, bag);
    box([0.066, 0.065, 0.03], [x, -0.034, 0.19], brass, 0.007, bag);
  }
  plane(0.25, 0.06, [0, 0.21, 0.13], ink('SUMMER 04'), bag);
  const cloth = box([0.55, 0.79, 0.015], [-0.87, 1.43, 0.097], red, 0.004, back);
  cloth.rotation.z = -0.05;
  plane(0.44, 0.095, [-0.87, 1.47, 0.115], ink('evening.team', '#f2c554', '#973625'), back);
  for (let i = 0; i < 15; i++) box([0.019, 0.09, 0.018], [-1.14 + i * 0.036, 0.999, 0.1], gold, 0.001, back);
  for (let i = 0; i < 4; i++) {
    const photo = texture(
      (c, w, h) => {
        c.fillStyle = '#eee5ce';
        c.fillRect(0, 0, w, h);
        c.fillStyle = ['#a5cfd5', '#e5ab83', '#808eb1', '#e7c975'][i];
        c.fillRect(16, 16, w - 32, h - 66);
        c.fillStyle = '#f7ebbd';
        c.beginPath();
        c.arc(90, 88, 38, 0, Math.PI * 2);
        c.fill();
        for (let j = 0; j < 2; j++) {
          c.fillStyle = j ? '#2f4845' : '#688080';
          c.beginPath();
          c.moveTo(16, 232);
          c.lineTo(65 + j * 120, 120);
          c.lineTo(240, 219);
          c.lineTo(240, 232);
          c.fill();
        }
        c.fillStyle = '#493d36';
        c.font = '18px monospace';
        c.fillText('JUL  0' + (i + 1) + "   '04", 40, 264);
      },
      256,
      282,
    );
    const card = plane(0.38, 0.42, [-0.7 + i * 0.499, 2.37, 0.033], photo, back);
    card.rotation.z = (rand() - 0.5) * 0.22;
    action(card, 'photo');
    box([0.149, 0.042, 0.005], [-0.7 + i * 0.499, 2.57, 0.04], paper, 0.001, back);
  }
  const bounce = new THREE.PointLight('#ffce96', 4, 5);
  bounce.position.set(1.95, 2.37, 2.25);
  room.add(bounce);
  return {
    medals(count) {
      flags.forEach((o, i) => (o.visible = i < count));
    },
    update(t) {
      blades.rotation.z = t * 3.75;
    },
  };
}
