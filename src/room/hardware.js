import * as THREE from 'three';

const finish = (color, roughness = 0.4, metalness = 0.12) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness });

// Dark bakelite rear, separate graphite fascia, satin nickel trim, and a
// charcoal gasket around the curved tube. Leave its optical surface untouched.
export function television({ tv, box, cylinder, plane, texture, plastic, black, rubber }) {
  const housing = plastic.clone();
  housing.color.set('#494c50');
  housing.roughness = 0.52;
  const graphite = finish('#494947', 0.4, 0.24),
    pewter = finish('#9f998b', 0.35, 0.55);
  const steel = finish('#c1b79e', 0.28, 0.6);
  const block = (size, at, m, r) => box(size, at, m, r, tv);
  const disc = (r, h, at, mat) => {
    const mesh = cylinder(r, r, h, at, mat, tv, 48);
    mesh.rotation.x = Math.PI / 2;
    return mesh;
  };
  block([1.88, 1.39, 0.8], [0, 0.04, -0.31], housing, 0.19);
  block([2.115, 1.58, 0.4], [0, 0, 0.091], housing, 0.108);
  block([2.125, 1.59, 0.076], [0, 0, 0.292], rubber, 0.036);
  block([2.15, 1.62, 0.256], [0, 0, 0.416], graphite, 0.092);
  block([1.789, 1.365, 0.13], [-0.105, 0.056, 0.502], rubber, 0.063);
  block([1.755, 1.34, 0.126], [-0.105, 0.056, 0.523], pewter, 0.061);
  block([1.733, 1.318, 0.125], [-0.105, 0.056, 0.541], black, 0.062);
  block([1.66, 1.251, 0.096], [-0.105, 0.055, 0.577], housing, 0.045);
  block([1.587, 1.174, 0.082], [-0.105, 0.055, 0.606], rubber, 0.04);
  // Vents across the top and each side are recessed behind a stamped lip.
  const vents = texture(
    (c, w, h) => {
      for (let i = 0; i < 34; i++) {
        c.fillStyle = '#7f817d';
        c.fillRect(i * 30, 16, 17, h - 18);
        c.fillStyle = '#121313';
        c.fillRect(i * 30, 13, 17, h - 19);
      }
    },
    1024,
    128,
  );
  for (const side of [-1, 1]) {
    const vent = plane(0.94, 0.196, [1.059 * side, 0.05, 0.085], vents, tv);
    vent.rotation.order = 'YXZ';
    vent.rotation.y = (side * Math.PI) / 2;
    vent.rotation.z = Math.PI / 2;
    vent.material.transparent = true;
    const top = plane(0.64, 0.15, [0.43 * side, 0.811, 0.408], vents, tv);
    top.rotation.x = -Math.PI / 2;
    top.material.transparent = true;
  }
  const x = 0.907;
  block([0.218, 1.348, 0.043], [x, 0.048, 0.546], rubber, 0.019);
  block([0.195, 1.321, 0.026], [x, 0.048, 0.563], housing, 0.012);
  // A real dot pitch on the speaker prevents moire in the distant room view.
  const grille = texture(
    (c, w, h) => {
      c.fillStyle = '#444541';
      c.fillRect(0, 0, w, h);
      for (let y = 7; y < h - 4; y += 11)
        for (let x = 6 + (y % 2) * 6; x < w - 3; x += 12) {
          c.fillStyle = '#71726d';
          c.beginPath();
          c.arc(x, y + 1.7, 4.7, 0, 7);
          c.fill();
          c.fillStyle = '#090b0d';
          c.beginPath();
          c.arc(x, y, 4.7, 0, 7);
          c.fill();
        }
    },
    256,
    1024,
  );
  const grilleMesh = plane(0.173, 0.691, [x, 0.177, 0.579], grille, tv);
  grilleMesh.material.bumpMap = grille;
  grilleMesh.material.bumpScale = 0.00027;
  const channel = plane(
    0.171,
    0.098,
    [x, 0.606, 0.581],
    texture(
      (c, w, h) => {
        c.fillStyle = '#10181a';
        c.fillRect(0, 0, w, h);
        c.fillStyle = '#f5aa48';
        c.textAlign = 'center';
        c.font = 'bold 70px monospace';
        c.fillText('AV 1', w / 2, 82);
        c.fillStyle = '#b0aa93';
        c.font = 'bold 20px sans-serif';
        c.fillText('S T E R E O', w / 2, 124);
      },
      256,
      146,
    ),
    tv,
  );
  channel.material.emissiveMap = channel.material.map;
  channel.material.emissive.set('#ffc28b');
  for (const [y, angle, label] of [
    [-0.291, 0.85, 'CH'],
    [-0.496, -0.58, 'VOL'],
  ]) {
    disc(0.087, 0.012, [x, y, 0.58], rubber);
    const scale = plane(
      0.196,
      0.197,
      [x, y, 0.587],
      texture(
        (c, w, h) => {
          c.translate(w / 2, h / 2);
          c.fillStyle = '#eee4cf';
          for (let j = -8; j <= 8; j++) {
            c.save();
            c.rotate(j * 0.306);
            c.fillRect(-2, -118, 4, j % 2 ? 8 : 14);
            c.restore();
          }
          c.textAlign = 'center';
          c.font = 'bold 26px sans-serif';
          c.fillText(label, 0, 121);
        },
        256,
        256,
      ),
      tv,
    );
    scale.material.transparent = true;
    disc(0.065, 0.047, [x, y, 0.605], black);
    disc(0.062, 0.008, [x, y, 0.632], steel);
    disc(0.054, 0.006, [x, y, 0.638], graphite);
    block(
      [0.008, 0.036, 0.005],
      [x + 0.028 * Math.sin(angle), y + 0.028 * Math.cos(angle), 0.643],
      steel,
      0.002,
    ).rotation.z = -angle;
  }
  const brand = plane(
    0.356,
    0.075,
    [-0.105, -0.699, 0.55],
    texture(
      (c, w, h) => {
        c.fillStyle = '#eee5d4';
        c.font = 'italic 900 82px Arial';
        c.textAlign = 'center';
        c.fillText('H O S H I', w / 2, 83);
      },
      512,
      112,
    ),
    tv,
  );
  brand.material.transparent = true;
  block([0.434, 0.074, 0.026], [0.422, -0.699, 0.545], rubber, 0.01);
  for (let i = 0; i < 5; i++) block([0.064, 0.032, 0.025], [0.258 + i * 0.082, -0.693, 0.56], pewter, 0.005);
  for (const [i, color] of ['#f0be42', '#fff5d5', '#b64532'].entries()) {
    const x = -0.879 + i * 0.078;
    disc(0.033, 0.02, [x, -0.695, 0.55], pewter);
    disc(0.028, 0.017, [x, -0.695, 0.565], finish(color));
    disc(0.014, 0.006, [x, -0.695, 0.574], black);
  }
  block([0.139, 0.062, 0.038], [0.906, -0.698, 0.548], black, 0.01);
  block([0.11, 0.041, 0.026], [0.906, -0.697, 0.57], graphite, 0.008);
  const led = disc(0.012, 0.011, [0.772, -0.695, 0.549], new THREE.MeshBasicMaterial());
  for (const x of [-0.72, 0.72]) block([0.22, 0.1, 0.56], [x, -0.84, -0.02], black, 0.035);
  return (powered) => {
    led.material.color.set(powered ? '#bdf8b4' : '#e54321');
    channel.material.emissiveIntensity = powered ? 1.45 : 0;
  };
}

export function gameDeck({ deck, box, add, cylinder, plane, texture, shell, black, rubber }) {
  const burgundy = finish('#8c3029', 0.42),
    charcoal = finish('#494641', 0.47),
    metal = finish('#afa58d', 0.38, 0.62);
  const block = (size, at, mat, r) => box(size, at, mat, r, deck);
  const top = (w, d, x, y, z, map) => {
    const mesh = plane(w, d, [x, y, z], map, deck);
    mesh.rotation.x = -Math.PI / 2;
    mesh.material.transparent = true;
    mesh.material.depthWrite = false;
    mesh.castShadow = false;
    return mesh;
  };
  const lettering = (str, color = '#543f35') =>
    texture(
      (c, w, h) => {
        c.fillStyle = color;
        c.font = '900 54px Arial';
        c.textAlign = 'center';
        c.fillText(str, w / 2, 65, w - 10);
      },
      384,
      96,
    );
  shell.roughness = 0.48;
  block([1.009, 0.071, 0.704], [0, -0.068, 0], charcoal, 0.029);
  block([1.003, 0.025, 0.699], [0, -0.032, 0], rubber, 0.01);
  block([1.03, 0.145, 0.72], [0, 0.036, 0], shell, 0.038);
  for (const i of [-1, 1]) block([0.147, 0.017, 0.48], [0.35 * i, -0.101, -0.02], black, 0.008);
  // Maroon trim wraps over the deck. The slot stays aligned with the
  // cartridge trajectory and its recessed row of spring contacts.
  block([0.758, 0.012, 0.254], [-0.04, 0.109, 0.016], burgundy, 0.006);
  block([0.63, 0.012, 0.166], [0, 0.117, 0.03], rubber, 0.006);
  const dark = new THREE.MeshBasicMaterial({ color: '#06070a' });
  block([0.543, 0.011, 0.109], [0, 0.126, 0.03], dark, 0.004);
  for (const sign of [-1, 1]) {
    block([0.647, 0.039, 0.047], [0, 0.137, 0.03 + sign * 0.076], charcoal, 0.009);
    block([0.052, 0.039, 0.139], [sign * 0.297, 0.137, 0.03], charcoal, 0.007);
    block([0.493, 0.005, 0.007], [0, 0.134, 0.03 + sign * 0.047], metal, 0.002);
  }
  top(0.406, 0.029, 0, 0.16, -0.046, lettering('▼   CARTRIDGE   ▼', '#efe3bf'));
  top(
    0.32,
    0.022,
    0,
    0.134,
    0.066,
    texture(
      (c, w, h) => {
        c.fillStyle = '#c29542';
        for (let i = 0; i < 32; i++) c.fillRect(16 * i, 0, 10, h);
      },
      512,
      32,
    ),
  );
  const vents = texture(
    (c, w, h) => {
      for (let i = 0; i < 22; i++) {
        c.fillStyle = '#fff8de';
        c.fillRect(i * 23, 2, 15, h);
        c.fillStyle = '#655448';
        c.fillRect(i * 23, 0, 14, h - 3);
        c.fillStyle = '#231f1b';
        c.fillRect(i * 23, 0, 11, h - 9);
      }
    },
    512,
    108,
  );
  for (const x of [-0.24, 0.24]) top(0.382, 0.09, x, 0.11, -0.229, vents);
  for (const x of [-0.46, 0.416]) {
    const grill = top(0.33, 0.046, x, 0.11, 0.02, vents);
    grill.rotation.z = Math.PI / 2;
  }
  for (const x of [-0.445, 0.445])
    for (const z of [-0.296, 0.289]) {
      cylinder(0.013, 0.013, 0.003, [x, 0.109, z], charcoal, deck, 16);
      cylinder(0.009, 0.009, 0.003, [x, 0.111, z], metal, deck, 12);
      block([0.013, 0.002, 0.003], [x, 0.113, z], black, 0.001).rotation.y = x * 3 + z;
    }
  for (const x of [-0.329, -0.154]) {
    block([0.147, 0.012, 0.104], [x, 0.11, 0.227], charcoal, 0.005);
    block([0.132, 0.01, 0.089], [x, 0.117, 0.227], rubber, 0.005);
  }
  const key = finish('#aa3426', 0.31);
  const powerButton = block([0.117, 0.038, 0.076], [-0.329, 0.128, 0.227], key, 0.012);
  const ejectButton = block([0.113, 0.027, 0.072], [-0.154, 0.124, 0.227], charcoal, 0.009);
  top(0.121, 0.026, -0.329, 0.11, 0.306, lettering('POWER'));
  top(0.107, 0.026, -0.154, 0.11, 0.306, lettering('EJECT'));
  top(
    0.344,
    0.082,
    0.206,
    0.111,
    0.231,
    texture(
      (c, w, h) => {
        c.fillStyle = '#792d25';
        c.fillRect(0, 0, w, 5);
        c.font = 'italic 900 70px Arial';
        c.fillText('HOSHI', 0, 76);
        c.font = 'bold 25px monospace';
        c.fillText('HS-16', 333, 73);
        c.font = 'bold 19px sans-serif';
        c.fillText('F A M I L Y    C O M P U T E R    S Y S T E M', 0, 108);
      },
      440,
      120,
    ),
  );
  block([0.81, 0.082, 0.026], [0, 0.008, 0.36], burgundy, 0.012);
  const name = plane(0.194, 0.043, [0.009, 0.009, 0.375], lettering('H O S H I', '#ffe4a2'), deck);
  name.material.transparent = true;
  for (const x of [-0.2, 0.2]) {
    block([0.161, 0.075, 0.025], [x, -0.035, 0.373], charcoal, 0.008);
    block([0.14, 0.054, 0.035], [x, -0.038, 0.394], black, 0.008);
    for (let j = 0; j < 3; j++)
      cylinder(
        0.022 - j * 0.002,
        0.023 - j * 0.002,
        0.014,
        [x, -0.045, 0.412 + 0.012 * j],
        rubber,
        deck,
        16,
      ).rotation.x = Math.PI / 2;
    const mark = plane(0.056, 0.022, [x, 0.022, 0.375], lettering(x < 0 ? '1 P' : '2 P', '#fff0c5'), deck);
    mark.material.transparent = true;
  }
  const powerLed = add(
    new THREE.SphereGeometry(0.012, 16, 12),
    new THREE.MeshStandardMaterial({
      color: '#ad3f19',
      emissive: '#ff4a07',
      emissiveIntensity: 0.15,
      roughness: 0.19,
    }),
    [-0.346, 0.01, 0.378],
    deck,
  );
  deck.traverse((child) => {
    child.userData.action = 'console';
  });
  ejectButton.userData.action = 'eject';
  return { powerLed, powerButton };
}
