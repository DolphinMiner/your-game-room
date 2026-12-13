import { t } from '../i18n/index.js';
import * as THREE from 'three';
import { taskLamp } from './lamps.js';
import { WINDOW } from './window.js';

// Project the three panes into world space. The window stands on the west wall
// at x=-4. Each surface receives the same light, independent of the camera.
export function windowSun(materials) {
  const sunlight = { value: new THREE.Color() };
  for (const material of materials) {
    material.onBeforeCompile = (shader) => {
      shader.uniforms.sunlight = sunlight;
      shader.vertexShader =
        'varying vec3 sunPoint;\n' +
        shader.vertexShader.replace(
          '#include <worldpos_vertex>',
          '#include <worldpos_vertex>\nsunPoint=(modelMatrix*vec4(transformed,1.)).xyz;',
        );
      shader.fragmentShader =
        'varying vec3 sunPoint; uniform vec3 sunlight;\n' +
        shader.fragmentShader.replace(
          '#include <lights_fragment_end>',
          `
        #include <lights_fragment_end>
        float reach=sunPoint.x+4.;
        vec2 aperture=abs(vec2(sunPoint.y+.54*reach-${WINDOW.y},sunPoint.z+.32*reach-${WINDOW.z}));
        float softness=.02+.019*reach;
        vec2 pane=vec2(1.)-smoothstep(vec2(${WINDOW.height / 2},${WINDOW.width / 2 - .22})-softness,
                                       vec2(${WINDOW.height / 2},${WINDOW.width / 2 - .22})+softness,aperture);
        pane.y*=smoothstep(.01-softness, .055+softness,abs(aperture.y-${WINDOW.post}));
        float facing=max(dot(normal,mat3(viewMatrix)*normalize(vec3(-1.,.54,.32))),0.);
        reflectedLight.directDiffuse+=sunlight*diffuseColor.rgb*pane.x*pane.y*facing;
      `,
        );
    };
  }
  return ({ time, weather }) => {
    sunlight.value.set('#ffab56').multiplyScalar(time === 'night' ? 0 : weather === 'clear' ? 2.1 : 0);
  };
}

export function contactShadows({ texture, room }) {
  const shadow = texture(
    (ctx, w, h) => {
      const fade = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
      fade.addColorStop(0, 'rgba(18,10,6,1)');
      fade.addColorStop(0.53, 'rgba(18,10,6,.67)');
      fade.addColorStop(1, 'rgba(18,10,6,0)');
      ctx.fillStyle = fade;
      ctx.fillRect(0, 0, w, h);
    },
    128,
    128,
  );
  const geometry = new THREE.PlaneGeometry(1, 1);
  return (x, y, z, w, h, opacity = 0.65) => {
    const mesh = new THREE.Mesh(
      geometry,
      new THREE.MeshBasicMaterial({ map: shadow, transparent: true, opacity, depthWrite: false }),
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.scale.set(w, h, 1);
    mesh.position.set(x, y, z);
    mesh.raycast = () => {};
    room.add(mesh);
  };
}

export function addStudyCorner({
  room,
  box,
  plane,
  texture,
  add,
  cord,
  cylinder,
  wood,
  darkWood,
  brass,
  paper,
  black,
  contact,
}) {
  const desk = new THREE.Group();
  desk.position.set(-3.19, 0, 2.55);
  desk.rotation.y = Math.PI / 2;
  room.add(desk);
  const mat = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.74 });
  const mint = mat('#4f8982'),
    ochre = mat('#e0a445'),
    red = mat('#a2372c'),
    ivory = mat('#f1d8a1');
  const info = (obj, id) =>
    obj.traverse((o) => {
      o.userData = { action: 'info', infoId: id };
    });
  box([1.93, 0.069, 0.77], [0, 0.835, 0], wood, 0.017, desk);
  for (const x of [-0.89, 0.89]) {
    for (const z of [-0.29, 0.29]) box([0.074, 0.8, 0.074], [x, 0.42, z], darkWood, 0.008, desk);
    box([0.062, 0.065, 0.57], [x, 0.26, 0], wood, 0.004, desk);
  }
  box([1.8, 0.11, 0.6], [0, 0.74, -0.028], darkWood, 0.006, desk);
  for (const x of [-0.42, 0.42]) {
    const drawer = box([0.817, 0.123, 0.46], [x, 0.736, x < 0 ? 0.16 : 0.08], wood, 0.008, desk);
    box([0.13, 0.021, 0.034], [x, 0.73, x < 0 ? 0.404 : 0.324], brass, 0.004, desk);
    info(drawer, 'homework');
  }
  // Worn school stool, graph paper and a striped pencil tin.
  const stool = new THREE.Group();
  desk.add(stool);
  stool.position.set(0.16, 0, 0.65);
  stool.rotation.y = -0.18;
  box([0.53, 0.064, 0.42], [0, 0.472, 0], wood, 0.024, stool);
  for (const x of [-0.2, 0.2])
    for (const z of [-0.145, 0.145]) {
      const leg = box([0.05, 0.46, 0.052], [x, 0.235, z], darkWood, 0.009, stool);
      leg.rotation.z = x * 0.27;
    }
  contact(desk.position.x + stool.position.z, 0.016, desk.position.z - stool.position.x, 0.95, 0.84, 0.58);
  contact(desk.position.x, 0.016, desk.position.z, 1.52, 2.7, 0.63);
  const book = new THREE.Group();
  desk.add(book);
  book.position.set(0.05, 0.878, 0.015);
  book.rotation.y = 0.14;
  box([0.545, 0.016, 0.35], [0, 0, 0], mint, 0.004, book);
  const grid = texture(
    (c, w, h) => {
      c.fillStyle = '#d9ceaf';
      c.fillRect(0, 0, w, h);
      c.fillStyle = '#748694';
      for (let i = 2; i < 16; i++) c.fillRect(26, i * 29, w - 52, 2);
      c.fillStyle = '#ab5443';
      c.fillRect(58, 10, 2, h - 20);
      c.fillRect(w / 2 - 1, 0, 3, h);
      c.fillStyle = '#394762';
      c.font = '24px serif';
      c.fillText(t('props.date'), 68, 48);
      c.fillText(t('props.vacation'), 80, 106);
      c.fillText(' 36 × 12 = 432', 70, 164);
      c.fillText(' 75 + 98 = ', 70, 221);
      c.fillText(t('props.height'), w * 0.55, 106);
      c.beginPath();
      c.moveTo(430, 288);
      c.lineTo(550, 159);
      c.lineTo(623, 288);
      c.closePath();
      c.strokeStyle = '#354057';
      c.lineWidth = 3;
      c.stroke();
    },
    720,
    480,
  );
  plane(0.53, 0.34, [0, 0.009, 0], grid, book).rotation.x = -Math.PI / 2;
  const pencil = new THREE.Group();
  book.add(pencil);
  pencil.position.set(0.115, 0.019, 0.063);
  pencil.rotation.order = 'YXZ';
  pencil.rotation.set(0, 0.36, Math.PI / 2);
  cylinder(0.009, 0.009, 0.226, [0, 0, 0], ochre, pencil, 8);
  cylinder(0.002, 0.009, 0.019, [0, 0.1225, 0], ivory, pencil, 8);
  cylinder(0.0003, 0.002, 0.005, [0, 0.134, 0], black, pencil, 8);
  cylinder(0.0095, 0.0095, 0.019, [0, -0.12, 0], brass, pencil);
  cylinder(0.009, 0.009, 0.012, [0, -0.135, 0], red, pencil);
  info(book, 'homework');
  box([0.29, 0.065, 0.13], [-0.475, 0.902, -0.18], mint, 0.018, desk);
  box([0.29, 0.015, 0.132], [-0.475, 0.92, -0.18], ivory, 0.005, desk);
  const holder = cylinder(0.067, 0.059, 0.157, [0.53, 0.948, 0.052], red, desk);
  cylinder(0.057, 0.057, 0.004, [0.53, 1.027, 0.052], black, desk);
  for (let i = -2; i < 3; i++) {
    const pen = cylinder(
      0.008,
      0.008,
      0.223,
      [0.53 + i * 0.022, 1.015 + i * 0.006, 0.052 + (i % 2) * 0.017],
      [mint, red, ivory, ochre, wood][i + 2],
      desk,
      9,
    );
    pen.rotation.z = -i * 0.15;
  }
  info(holder, 'homework');
  // A hinged reading lamp and a timetable pinned next to the window.
  const deskLight = taskLamp({ desk, add, box, cylinder, cord, black, brass });
  cord(
    [
      [-0.78, 0.89, -0.09],
      [-0.89, 0.84, -0.385],
      [-0.91, 0.34, -0.375],
      [-1.1, 0.26, -0.84],
    ],
    0.007,
    desk,
  );
  const timetable = texture(
    (c, w, h) => {
      c.fillStyle = '#f8edce';
      c.fillRect(0, 0, w, h);
      c.textAlign = 'center';
      c.fillStyle = '#923a2a';
      c.font = 'bold 50px serif';
      c.fillText(t('props.schedule'), w / 2, 77, w - 60);
      c.strokeStyle = '#7e9b98';
      c.lineWidth = 2;
      c.font = '30px serif';
      const rows = t('props.subjects').split(' ');
      rows.forEach((line, j) =>
        [...line].forEach((ch, i) => {
          c.strokeRect(35 + i * 103, 113 + j * 56, 103, 56);
          c.fillStyle = j ? '#385264' : '#944125';
          c.fillText(ch, 87 + i * 103, 150 + j * 56);
        }),
      );
    },
    585,
    485,
  );
  const chart = plane(0.63, 0.52, [-0.94, 1.72, -0.832], timetable, desk);
  chart.rotation.z = 0.043;
  info(chart, 'homework');
  for (const i of [-1, 1])
    box([0.12, 0.035, 0.005], [-0.94 + i * 0.24, 1.976 + i * 0.01, -0.827], paper, 0.001, desk).rotation.z =
      i * 0.29;
  // A few marks from successive summer holidays beside the back wall door.
  const ruler = texture(
    (c, w, h) => {
      c.fillStyle = '#cfab72';
      c.fillRect(0, 0, w, h);
      for (let i = 0; i < 58; i++) {
        c.fillStyle = '#643922';
        c.fillRect(0, 14 + 17 * i, i % 5 ? 24 : 46, 3);
        if (!(i % 5)) {
          c.font = '22px monospace';
          c.fillText(160 - i, 51, 21 + 17 * i);
        }
      }
      c.fillStyle = '#9a3327';
      c.font = 'bold 27px serif';
      for (const [k, y] of [
        [1, 630],
        [2, 545],
        [3, 459],
        [4, 371],
      ]) {
        c.fillRect(24, y, 100, 5);
        c.fillText(t('props.year', k), 42, y - 8);
      }
    },
    128,
    1024,
  );
  plane(0.12, 0.98, [1.35, 1.36, 3.99], ruler).rotation.y = Math.PI;
  return deskLight;
}
