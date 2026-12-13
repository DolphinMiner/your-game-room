import * as THREE from 'three';

const enamel = (color, metalness = 0.15) =>
  new THREE.MeshStandardMaterial({ color, metalness, roughness: 0.32 });
const up = new THREE.Vector3(0, 1, 0);
function lathe(add, group, profile, material) {
  const points = profile.map(([r, y]) => new THREE.Vector2(r, y));
  return add(new THREE.LatheGeometry(points, 56), material, [0, 0, 0], group);
}
function tube(cylinder, parent, a, b, r, material) {
  const start = new THREE.Vector3(...a),
    end = new THREE.Vector3(...b);
  const rod = cylinder(
    r,
    r,
    start.distanceTo(end),
    start.clone().lerp(end, 0.5).toArray(),
    material,
    parent,
    12,
  );
  rod.quaternion.setFromUnitVectors(up, end.sub(start).normalize());
  return rod;
}

export function taskLamp({ desk, add, box, cylinder, cord, black, brass }) {
  const jade = enamel('#267e72', 0.23),
    steel = enamel('#b1a78f', 0.68);
  const lamp = new THREE.Group();
  desk.add(lamp);
  lamp.position.set(-0.698, 0.87, 0.02);
  cylinder(0.147, 0.142, 0.012, [0, 0.006, 0], black, lamp);
  lathe(
    add,
    lamp,
    [
      [0.146, 0.01],
      [0.15, 0.019],
      [0.145, 0.03],
      [0.127, 0.05],
      [0.1, 0.058],
      [0, 0.064],
    ],
    jade,
  );
  cylinder(0.036, 0.055, 0.038, [0, 0.073, -0.035], steel, lamp);
  cylinder(0.023, 0.025, 0.027, [0.061, 0.065, 0.063], black, lamp);
  const switchCap = enamel('#ab8b4a');
  cylinder(0.018, 0.018, 0.008, [0.061, 0.081, 0.063], switchCap, lamp);
  const base = [0, 0.105, -0.035],
    elbow = [-0.109, 0.39, -0.04],
    tip = [0.274, 0.562, -0.025];
  for (const [x, y, z] of [base, elbow, tip]) {
    for (const [r, depth, mat] of [
      [0.032, 0.048, black],
      [0.026, 0.054, jade],
      [0.013, 0.063, steel],
    ]) {
      cylinder(r, r, depth, [x, y, z], mat, lamp, 24).rotation.x = Math.PI / 2;
    }
    box([0.015, 0.002, 0.002], [x, y, z + 0.032], black, 0.0005, lamp).rotation.z = 0.6;
  }
  for (const side of [-1, 1]) {
    const offset = side * 0.015;
    tube(cylinder, lamp, [offset, 0.105, -0.035], [elbow[0] + offset, 0.39, -0.04], 0.009, jade);
    tube(cylinder, lamp, [elbow[0], 0.39 + offset, -0.04], [tip[0], 0.562 + offset, -0.025], 0.009, jade);
  }
  tube(cylinder, lamp, [0.025, 0.145, -0.035], [-0.068, 0.36, -0.04], 0.006, steel);
  cord(
    [
      [0, 0.095, -0.053],
      [-0.137, 0.384, -0.068],
      [0.064, 0.479, -0.044],
      [0.28, 0.562, -0.049],
    ],
    0.004,
    lamp,
  );
  const cap = new THREE.Group();
  lamp.add(cap);
  cap.position.set(...tip);
  cap.rotation.set(-0.34, 0, 0.5);
  lathe(
    add,
    cap,
    [
      [0.145, -0.203],
      [0.146, -0.191],
      [0.12, -0.124],
      [0.093, -0.082],
      [0.071, -0.067],
      [0.06, -0.06],
      [0.06, -0.015],
      [0.05, 0.003],
      [0, 0.012],
    ],
    jade,
  );
  const liner = enamel('#efe4ca');
  liner.side = THREE.DoubleSide;
  lathe(
    add,
    cap,
    [
      [0.144, -0.207],
      [0.087, -0.087],
      [0.001, -0.041],
    ],
    liner,
  );
  for (const y of [-0.193, -0.048, -0.031]) {
    const rim = add(
      new THREE.TorusGeometry(y < -0.1 ? 0.145 : 0.061, 0.003, 6, 48),
      y < -0.1 ? steel : black,
      [0, y, 0],
      cap,
    );
    rim.rotation.x = Math.PI / 2;
  }
  const glass = enamel('#ffe9be');
  add(new THREE.SphereGeometry(0.049, 32, 20), glass, [0, -0.142, 0], cap);
  lamp.traverse((m) => {
    m.userData = { action: 'info', infoId: 'desk-lamp' };
  });
  const spot = new THREE.SpotLight('#ffb755', 0, 1.45, 0.87, 0.8, 2);
  spot.position.set(0, -0.181, 0);
  spot.target.position.set(0.49, 0, 0.11);
  cap.add(spot);
  lamp.add(spot.target);
  return (on) => {
    spot.intensity = on ? 1.6 : 0;
    switchCap.emissive.set(on ? '#ff801a' : '#000000');
    liner.emissive.set(on ? '#ffba67' : '#000000');
    glass.emissive.set(on ? '#ffedbb' : '#000000');
    glass.emissiveIntensity = on ? 3 : 0;
  };
}

export function standingLamp({ room, add, texture, cylinder, black, brass, cord }) {
  const lamp = new THREE.Group();
  lamp.position.set(2.65, 0, -1.5);
  room.add(lamp);
  const walnut = enamel('#693c29'),
    gold = enamel('#ae844c', 0.67);
  lathe(
    add,
    lamp,
    [
      [0.28, 0.017],
      [0.3, 0.03],
      [0.306, 0.052],
      [0.3, 0.072],
      [0.244, 0.088],
      [0.202, 0.098],
      [0.082, 0.118],
      [0.065, 0.142],
      [0.031, 0.147],
    ],
    walnut,
  );
  cylinder(0.023, 0.024, 2.33, [0, 1.29, 0], gold, lamp);
  for (const [r, y, h, m] of [
    [0.306, 0.054, 0.009, gold],
    [0.047, 0.172, 0.09, brass],
    [0.033, 0.248, 0.077, black],
    [0.036, 1.856, 0.044, brass],
    [0.038, 2.153, 0.23, walnut],
    [0.059, 2.281, 0.072, brass],
  ]) {
    cylinder(r, r, h, [0, y, 0], m, lamp);
  }
  const map = texture(
    (c, w, h) => {
      const gradient = c.createLinearGradient(0, 0, 0, h);
      for (const [t, col] of [
        [0, '#79553d'],
        [0.05, '#c39760'],
        [0.41, '#ffeabc'],
        [0.65, '#ffebb4'],
        [0.94, '#e7b974'],
        [1, '#a97c4d'],
      ])
        gradient.addColorStop(t, col);
      c.fillStyle = gradient;
      c.fillRect(0, 0, w, h);
      for (let x = 0; x < w; x++) {
        c.fillStyle = 'rgba(78,45,16,' + (0.17 * (1 + Math.cos((x * Math.PI) / 16)) + 0.08 * (x % 2)) + ')';
        c.fillRect(x, 0, 1, h);
      }
      for (let y = 0; y < h; y += 3) {
        c.fillStyle = '#5b442320';
        c.fillRect(0, y, w, 1);
      }
    },
    2048,
    512,
  );
  const fabric = new THREE.MeshStandardMaterial({
    map,
    emissiveMap: map,
    roughness: 0.97,
    emissive: '#ffc47b',
    side: THREE.DoubleSide,
  });
  const shell = new THREE.CylinderGeometry(0.33, 0.55, 0.635, 256, 6, true);
  const pts = shell.attributes.position;
  for (let i = 0; i < pts.count; i++) {
    const pleat = 1 + 0.021 * Math.cos(shell.attributes.uv.getX(i) * Math.PI * 128);
    pts.setXYZ(i, pts.getX(i) * pleat, pts.getY(i), pts.getZ(i) * pleat);
  }
  shell.computeVertexNormals();
  add(shell, fabric, [0, 2.496, 0], lamp).castShadow = false;
  const liner = enamel('#ffebc8');
  liner.side = THREE.BackSide;
  add(new THREE.CylinderGeometry(0.318, 0.534, 0.622, 80, 1, true), liner, [0, 2.496, 0], lamp).castShadow =
    false;
  for (const [y, r] of [
    [2.811, 0.334],
    [2.183, 0.552],
  ]) {
    add(new THREE.TorusGeometry(r, 0.014, 10, 96), walnut, [0, y, 0], lamp).rotation.x = Math.PI / 2;
    add(new THREE.TorusGeometry(r + 0.006, 0.004, 6, 96), gold, [0, y, 0], lamp).rotation.x = Math.PI / 2;
  }
  for (let i = 0; i < 3; i++) {
    const angle = (i * 2 * Math.PI) / 3;
    tube(
      cylinder,
      lamp,
      [0, 2.3, 0],
      [0.55 * Math.cos(angle), 2.183, 0.55 * Math.sin(angle)],
      0.005,
      brass,
    ).castShadow = false;
  }
  const bulb = add(
    new THREE.SphereGeometry(0.078, 28, 16),
    new THREE.MeshBasicMaterial({ color: '#ffde93' }),
    [0, 2.38, 0],
    lamp,
  );
  bulb.castShadow = false;
  cylinder(0.003, 0.003, 0.61, [-0.234, 1.995, 0.16], brass, lamp, 8);
  add(new THREE.SphereGeometry(0.024, 20, 12), gold, [-0.234, 1.686, 0.16], lamp).scale.y = 1.5;
  cord(
    [
      [2.65, 0.05, -1.5],
      [2.95, 0.025, -1.95],
      [2.75, 0.035, -2.54],
      [2.12, 0.35, -2.66],
    ],
    0.011,
  );
  lamp.traverse((m) => {
    m.userData = { action: 'info', infoId: 'lamp' };
  });
  return (glow) => {
    fabric.emissiveIntensity = glow * 1.78;
    liner.emissive.set('#ffdb91').multiplyScalar(glow * 1.2);
    bulb.visible = glow > 0;
  };
}
