import { t } from '../i18n/index.js';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// One reusable hinge, inner tray and cartridge. The case keeps its shelf identity.
export function makeInsertKit(scene) {
  const tray = new THREE.Group(),
    lid = new THREE.Group(),
    chip = new THREE.Group();
  const plastic = new THREE.MeshStandardMaterial({ color: '#474653', roughness: 0.6 });
  const paper = new THREE.MeshStandardMaterial({ color: '#e8dbc0', roughness: 0.82 });
  const inset = new THREE.MeshStandardMaterial({ color: '#292833', roughness: 0.8 });
  const brass = new THREE.MeshStandardMaterial({ color: '#d6a450', metalness: 0.45 });
  function part(parent, material, size, pos, bevel = 0.002) {
    const mesh = new THREE.Mesh(new RoundedBoxGeometry(...size, 2, bevel), material);
    mesh.position.set(...pos);
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }
  part(tray, paper, [0.412, 0.426, 0.018], [0, 0, -0.036]);
  for (const edge of [-1, 1]) {
    part(tray, paper, [0.412, 0.035, 0.056], [0, edge * 0.195, 0.002]);
    part(tray, paper, [0.036, 0.354, 0.056], [edge * 0.188, 0, 0.002]);
    part(tray, paper, [0.06, 0.011, 0.035], [0, edge * 0.111, -0.006]);
  }
  tray.add(lid);
  lid.position.set(-0.206, 0, 0.032);
  part(lid, paper, [0.412, 0.426, 0.013], [0.206, 0, 0]);
  const front = new THREE.Mesh(new THREE.PlaneGeometry(0.409, 0.422));
  front.position.set(0.206, 0, 0.007);
  lid.add(front);
  const manual = document.createElement('canvas');
  manual.width = 512;
  manual.height = 576;
  const ctx = manual.getContext('2d');
  const leaflet = new THREE.CanvasTexture(manual);
  leaflet.colorSpace = THREE.SRGBColorSpace;
  const page = new THREE.Mesh(
    new THREE.PlaneGeometry(0.36, 0.388),
    new THREE.MeshStandardMaterial({ map: leaflet }),
  );
  page.position.set(0.206, 0, -0.009);
  page.rotation.y = Math.PI;
  lid.add(page);
  for (const edge of [-1, 1]) part(lid, plastic, [0.044, 0.012, 0.008], [0.206, edge * 0.186, -0.012]);
  part(chip, plastic, [0.29, 0.21, 0.043], [0, 0, 0], 0.01);
  part(chip, plastic, [0.316, 0.039, 0.054], [0, 0.093, 0], 0.007);
  // Two offset impressions catch the light along the moulded grip.
  const stamp = document.createElement('canvas');
  stamp.width = 512;
  stamp.height = 64;
  const ink = stamp.getContext('2d');
  ink.font = 'bold 40px sans-serif';
  ink.textAlign = 'center';
  for (const [offset, color] of [
    [3, '#7b7883'],
    [0, '#21202a'],
  ]) {
    ink.fillStyle = color;
    ink.fillText('▾    H O S H I    ▾', 256, 46 + offset);
  }
  const lettering = new THREE.CanvasTexture(stamp);
  lettering.colorSpace = THREE.SRGBColorSpace;
  const grip = new THREE.Mesh(
    new THREE.PlaneGeometry(0.235, 0.029),
    new THREE.MeshStandardMaterial({ map: lettering, transparent: true, depthWrite: false }),
  );
  grip.position.set(0, 0.093, 0.0272);
  chip.add(grip);
  part(chip, inset, [0.242, 0.14, 0.006], [0, -0.004, 0.023]);
  for (const side of [-1, 1])
    for (let i = 0; i < 6; i++)
      part(chip, inset, [0.016, 0.006, 0.004], [side * 0.131, 0.057 - i * 0.015, 0.022]);
  for (let i = 0; i < 20; i++) part(chip, brass, [0.008, 0.018, 0.003], [-0.114 + i * 0.012, -0.095, 0.022]);
  const label = new THREE.Mesh(new THREE.PlaneGeometry(0.224, 0.125));
  label.position.set(0, -0.004, 0.027);
  chip.add(label);
  chip.userData.action = 'console';
  let current = null,
    hidden = [],
    angle = 0;
  const deskPosition = new THREE.Vector3(1.54, 0.737, 0.68);
  const deskRotation = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0.05, -0.22, 'YXZ'));
  function open(cart, entry) {
    current = cart;
    hidden = cart.group.children.filter((o) => o.visible);
    hidden.forEach((o) => (o.visible = false));
    cart.group.add(tray);
    tray.add(chip);
    chip.position.set(0, 0, 0);
    chip.quaternion.identity();
    chip.scale.setScalar(1);
    angle = lid.rotation.y = 0;
    front.material = cart.prints.front;
    label.material = cart.prints.label || cart.prints.front;
    ctx.fillStyle = '#f8edcf';
    ctx.fillRect(0, 0, 512, 576);
    ctx.fillStyle = entry.color;
    ctx.fillRect(32, 55, 448, 210);
    ctx.fillStyle = '#fff7dc';
    ctx.font = 'bold 42px sans-serif';
    ctx.fillText(entry.title, 54, 161, 402);
    ctx.font = '19px monospace';
    ctx.fillText('HOSHI   /   PLAY SYSTEM', 55, 229);
    ctx.fillStyle = '#40382c';
    ctx.font = 'bold 28px serif';
    ctx.fillText(t('unbox.manual'), 32, 322);
    ctx.font = '22px sans-serif';
    (entry.controls || t('unbox.controls'))
      .split(' · ')
      .slice(0, 5)
      .forEach((line, i) => ctx.fillText(line, 36, 365 + i * 36, 436));
    leaflet.needsUpdate = true;
  }
  function detach() {
    scene.attach(chip);
  }
  function close() {
    tray.removeFromParent();
    hidden.forEach((o) => (o.visible = true));
    current.group.position.copy(deskPosition);
    current.group.quaternion.copy(deskRotation);
    current.group.scale.setScalar(0.72);
    current = null;
  }
  return {
    open,
    close,
    deskPosition,
    deskRotation,
    detach,
    chip,
    setAngle(value) {
      angle = value;
    },
    update(dt, skip) {
      if (current) lid.rotation.y = skip ? angle : THREE.MathUtils.damp(lid.rotation.y, angle, 10, dt);
    },
    putAway() {
      chip.removeFromParent();
    },
  };
}
