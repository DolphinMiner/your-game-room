import { t } from '../i18n/index.js';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { BOX_SCALE, SHELF } from './shelf-layout.js';

const TAU = Math.PI * 2;
// Props are modelled at the boxes' own 1.2x life size, then enlarged with the display wall.
const PROP_SCALE = BOX_SCALE / 1.2;
const LABEL_COLORS = ['#b9493c', '#3f6f9e', '#d0a440', '#4f8a57', '#7a5a9c', '#c86f3c', '#2f2f35'];

// The things that live beside a game collection: guides, a cookie tin of loose
// cartridges, the console's own box, a bundle of magazines, a shoebox, a handheld and a piggy bank.
export function furnishShelf(kit, free) {
  const { shelf, box, cylinder, plane, add, cord, texture, localizedTexture, printTexture, random, maskingTape, HAND, SONG, materials } = kit;
  const rand = random(512);
  const slot = (row, bay) => free.find(item => item.row === row && item.bay === bay);
  const info = (object, infoId) => object.traverse(child => { child.userData.action = 'info'; child.userData.infoId = infoId; });
  const middle = -SHELF.depth / 2;
  const prop = (x, y, rotation = 0) => {
    const group = new THREE.Group(); group.position.set(x, y, middle); group.rotation.y = rotation; group.scale.setScalar(PROP_SCALE); shelf.add(group); return group;
  };

  const cartGeometry = new RoundedBoxGeometry(.068, .042, .01, 2, .003);
  const cartPlastic = new THREE.MeshStandardMaterial({ color: '#8e9093', roughness: .55 });
  const cartLabel = (color, handwritten) => localizedTexture((ctx, w, h) => {
    ctx.fillStyle = handwritten ? '#efe9d8' : color; ctx.fillRect(0, 0, w, h);
    if (handwritten) {
      ctx.fillStyle = '#2b3554'; ctx.font = `bold 34px ${HAND}`; ctx.textAlign = 'center'; ctx.fillText(t(handwritten), w / 2, h / 2 + 12, w - 12);
    } else {
      ctx.fillStyle = 'rgba(255,250,235,.85)'; ctx.fillRect(10, 10, w * .55, 14); ctx.fillRect(10, 32, w * .35, 9);
      ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.arc(w * .75, h * .58, h * .26, 0, TAU); ctx.fill();
    }
  }, 160, 96);
  // A loose GBA-sized cartridge; label colours are generic so no real game is implied.
  const looseCart = (parent, position, rotation, labelText) => {
    const group = new THREE.Group(); group.position.set(...position); group.rotation.set(...rotation); parent.add(group);
    add(cartGeometry, cartPlastic, [0, 0, 0], group);
    const label = plane(.052, .03, [0, -.002, .0052], cartLabel(LABEL_COLORS[Math.floor(rand() * LABEL_COLORS.length)], labelText), group);
    label.castShadow = false;
    return group;
  };

  // Strategy guides lying flat, spines out.
  const guides = slot(4, 1);
  if (guides) {
    const stack = prop((guides.x0 + guides.x1) / 2 + .05, guides.y, .05);
    const titles = [['props.guide', '#c6543f'], ['props.codes', '#2f5f86'], ['props.tips', '#e0b54c']];
    let y = 0;
    titles.forEach(([title, color], i) => {
      const thickness = .018 + i * .006;
      const book = new THREE.Group(); book.position.set((rand() - .5) * .02, y + thickness / 2, (rand() - .5) * .015); book.rotation.y = (rand() - .5) * .12; stack.add(book);
      box([.21, thickness, .15], [0, 0, 0], new THREE.MeshStandardMaterial({ color: '#ece4d0', roughness: .95 }), .002, book);
      const spine = plane(.21, thickness * .9, [0, 0, .0756], localizedTexture((ctx, w, h) => {
        ctx.fillStyle = color; ctx.fillRect(0, 0, w, h); ctx.fillStyle = '#f5efe0'; ctx.font = `bold ${h * .62}px ${SONG}`; ctx.textBaseline = 'middle'; ctx.fillText(t(title), 12, h / 2 + 2, w - 24);
      }, 512, Math.round(512 * thickness * .9 / .21)), book);
      spine.castShadow = false;
      if (i === titles.length - 1) {
        const cover = plane(.21, .15, [0, thickness / 2 + .0005, 0], printTexture((ctx, w, h) => {
          ctx.fillStyle = color; ctx.fillRect(0, 0, w, h); ctx.fillStyle = '#f7f0dc'; ctx.fillRect(18, 18, w - 36, 92);
          ctx.fillStyle = '#2a2620'; ctx.font = `bold 58px ${SONG}`; ctx.fillText(t('props.secrets'), 34, 86);
          ctx.fillStyle = '#f7f0dc'; ctx.font = `bold 28px ${SONG}`; ctx.fillText(t('props.extra'), 30, 168);
          ctx.font = '22px monospace'; ctx.fillText('2004 / 07', 30, 330);
          ctx.fillStyle = '#d63d2e'; ctx.beginPath(); ctx.arc(w - 80, 290, 54, 0, TAU); ctx.fill();
          ctx.fillStyle = '#fff6dc'; ctx.font = `bold 30px ${SONG}`; ctx.textAlign = 'center'; ctx.fillText(t('props.free'), w - 80, 284); ctx.fillText(t('props.map'), w - 80, 316);
        }, 512, 366), book);
        cover.rotation.x = -Math.PI / 2; cover.castShadow = false;
      }
      y += thickness;
    });
    info(stack, 'guides');
  }

  // The blue butter-cookie tin that ended up holding loose cartridges.
  const corner = slot(3, 1);
  if (corner) {
    const tin = prop(corner.x0 + .26, corner.y);
    const tinMap = texture((ctx, w, h) => {
      ctx.fillStyle = '#1f3d78'; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#d2b468'; ctx.fillRect(0, 8, w, 6); ctx.fillRect(0, h - 14, w, 6);
      for (let x = 20; x < w; x += 64) { ctx.strokeStyle = '#e8e2d2'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, h / 2, 16, 0, TAU); ctx.stroke(); ctx.beginPath(); ctx.arc(x, h / 2, 7, 0, TAU); ctx.stroke(); }
    }, 1024, 96);
    tinMap.wrapS = THREE.RepeatWrapping;
    const tinMat = new THREE.MeshStandardMaterial({ map: tinMap, roughness: .32, metalness: .55 });
    const body = add(new THREE.CylinderGeometry(.085, .085, .075, 48, 1, true), tinMat, [0, .0375, 0], tin);
    body.material.side = THREE.DoubleSide;
    cylinder(.085, .085, .003, [0, .0015, 0], new THREE.MeshStandardMaterial({ color: '#18305f', roughness: .4, metalness: .5 }), tin, 48);
    const lid = new THREE.Group(); lid.position.set(.105, .088, -.02); lid.rotation.set(.08, 0, 1.25); tin.add(lid);
    cylinder(.088, .088, .016, [0, 0, 0], tinMat, lid, 48);
    const lidFace = add(new THREE.CircleGeometry(.086, 48), new THREE.MeshStandardMaterial({ roughness: .3, metalness: .5, map: texture((ctx, w, h) => {
      ctx.fillStyle = '#1f3d78'; ctx.fillRect(0, 0, w, h); ctx.strokeStyle = '#d2b468'; ctx.lineWidth = 10; ctx.beginPath(); ctx.arc(w / 2, h / 2, w / 2 - 14, 0, TAU); ctx.stroke();
      ctx.fillStyle = '#e8e2d2'; ctx.font = 'italic bold 44px serif'; ctx.textAlign = 'center'; ctx.fillText('Butter', w / 2, h / 2 - 6); ctx.fillText('Cookies', w / 2, h / 2 + 42);
    }, 256, 256) }), [0, .0085, 0], lid);
    lidFace.rotation.x = -Math.PI / 2;
    for (let i = 0; i < 6; i++) {
      const angle = i / 6 * TAU + rand() * .4, radius = .035 + rand() * .02;
      looseCart(tin, [Math.cos(angle) * radius, .045 + rand() * .01, Math.sin(angle) * radius], [(rand() - .5) * .5, -angle + Math.PI / 2, (rand() - .5) * .3], i === 2 ? 'props.multi' : null);
    }
    info(tin, 'cookie-tin');
  }

  // The console's own retail box, kept "in case we move".
  const boxSlot = slot(1, 1);
  if (boxSlot) {
    const retail = prop((boxSlot.x0 + boxSlot.x1) / 2, boxSlot.y, -.04);
    const cardboard = new THREE.MeshStandardMaterial({ color: '#cfc3a6', roughness: .9 });
    box([.46, .2, .27], [0, .1, 0], cardboard, .004, retail);
    const front = plane(.458, .198, [0, .1, .1356], printTexture((ctx, w, h) => {
      const sky = ctx.createLinearGradient(0, 0, w, 0); sky.addColorStop(0, '#2c3c6b'); sky.addColorStop(1, '#5a3c66'); ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#f2e9d2'; ctx.font = 'bold 54px sans-serif'; ctx.fillText('HOSHI', 30, 76);
      ctx.font = '22px sans-serif'; ctx.fillText('PLAY SYSTEM', 34, 108);
      ctx.font = `bold 40px ${SONG}`; ctx.fillText(t('props.console'), 30, 172);
      ctx.fillStyle = '#e4dccb'; ctx.beginPath(); ctx.roundRect(w - 330, 70, 290, 120, 18); ctx.fill();
      ctx.fillStyle = '#2a2a2e'; ctx.fillRect(w - 280, 92, 190, 22); ctx.fillStyle = '#b14a37'; ctx.fillRect(w - 310, 150, 44, 20);
      ctx.fillStyle = '#f0c75a'; ctx.font = `bold 24px ${SONG}`; ctx.fillText(t('props.pads'), 30, 214);
    }, 1024, 446), retail);
    front.castShadow = false;
    const wearTape = plane(.08, .2, [-.12, .1, .1362], texture((ctx, w, h) => { ctx.fillStyle = 'rgba(218,204,160,.8)'; ctx.fillRect(0, 0, w, h); }, 32, 64), retail);
    wearTape.material.transparent = true; wearTape.castShadow = false;
    info(retail, 'console-box');
  }

  // Old magazines tied with plastic string, and a shoebox labelled not to be thrown away.
  const bundleSlot = slot(0, 0);
  if (bundleSlot) {
    const bundle = prop((bundleSlot.x0 + bundleSlot.x1) / 2 - .1, bundleSlot.y, .06);
    const colors = ['#c9c1aa', '#b34a3a', '#e3d9bf', '#36597c', '#d7b456', '#ece6d6', '#7d8f61', '#c9c1aa'];
    colors.forEach((color, i) => {
      const issue = box([.21, .009, .28], [(rand() - .5) * .012, .0045 + i * .0092, (rand() - .5) * .01], new THREE.MeshStandardMaterial({ color, roughness: .9 }), .001, bundle);
      issue.rotation.y = (rand() - .5) * .04;
    });
    const string = new THREE.MeshStandardMaterial({ color: '#c23d3a', roughness: .7 });
    box([.004, .078, .285], [0, .037, 0], string, 0, bundle); box([.215, .078, .004], [0, .037, .02], string, 0, bundle);
    info(bundle, 'magazines');
  }
  const shoeSlot = slot(0, 1);
  if (shoeSlot) {
    const shoebox = prop((shoeSlot.x0 + shoeSlot.x1) / 2, shoeSlot.y, -.05);
    const card = new THREE.MeshStandardMaterial({ color: '#d9cdb2', roughness: .92 });
    box([.34, .115, .21], [0, .0575, 0], card, .003, shoebox);
    box([.35, .03, .22], [0, .123, 0], new THREE.MeshStandardMaterial({ color: '#c24a3b', roughness: .85 }), .003, shoebox);
    const tag = plane(.16, .045, [-.04, .06, .1056], localizedTexture((ctx, w, h) => maskingTape(ctx, w / 2, h / 2, w, h, 0, t('props.old'), `bold ${h * .58}px ${HAND}`), 512, 144), shoebox);
    tag.rotation.z = .04; tag.castShadow = false;
    looseCart(shoebox, [.08, .143, .02], [-Math.PI / 2, 0, .4], null);
    looseCart(shoebox, [-.1, .143, -.03], [-Math.PI / 2, 0, -.2], 'props.mine');
    info(shoebox, 'shoebox');
  }

  // A clamshell handheld left open beside the tin, still on its charger, and a piggy bank.
  if (!corner) return;
  const handheld = prop(corner.x0 + .76, corner.y, -.35);
  const shell = new THREE.MeshStandardMaterial({ color: '#4a5d8c', roughness: .35, metalness: .15 });
  box([.1, .016, .086], [0, .008, 0], shell, .008, handheld);
  const lid = new THREE.Group(); lid.position.set(0, .016, -.043); lid.rotation.x = -1.95; handheld.add(lid);
  box([.1, .012, .086], [0, .006, .043], shell, .008, lid);
  const screen = plane(.07, .05, [0, .0125, .045], texture((ctx, w, h) => {
    const glow = ctx.createLinearGradient(0, 0, w, h); glow.addColorStop(0, '#2c3a33'); glow.addColorStop(1, '#141a17'); ctx.fillStyle = glow; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(210,230,215,.07)'; ctx.fillRect(0, 0, w * .4, h);
  }, 128, 96), lid);
  screen.rotation.x = -Math.PI / 2; screen.castShadow = false;
  const pad = new THREE.MeshStandardMaterial({ color: '#202124', roughness: .5 });
  box([.022, .004, .007], [-.026, .018, .012], pad, .001, handheld); box([.007, .004, .022], [-.026, .018, .012], pad, .001, handheld);
  for (const [x, z] of [[.022, .016], [.034, .006]]) cylinder(.0055, .0055, .004, [x, .018, z], new THREE.MeshStandardMaterial({ color: '#8c3b3b', roughness: .45 }), handheld, 16);
  const led = add(new THREE.SphereGeometry(.0025, 8, 6), new THREE.MeshStandardMaterial({ color: '#d36b2a', emissive: '#ff7a2e', emissiveIntensity: .9 }), [.044, .012, .043], handheld);
  led.castShadow = false;
  box([.05, .03, .035], [-.02, .015, -.085], materials.black, .006, handheld);
  cord([[.048, .01, .03], [.07, .004, -.02], [.04, .003, -.07], [-.02, .012, -.085]], .0025, handheld);
  info(handheld, 'handheld');

  const pig = prop(corner.x1 - .2, corner.y, .5);
  const ceramic = new THREE.MeshStandardMaterial({ color: '#e7a0a6', roughness: .22 });
  const body = add(new THREE.SphereGeometry(.06, 24, 18), ceramic, [0, .062, 0], pig); body.scale.set(1.25, .95, 1);
  cylinder(.022, .025, .025, [.077, .066, 0], ceramic, pig, 18).rotation.z = Math.PI / 2;
  for (const z of [-.012, .012]) add(new THREE.SphereGeometry(.0035, 6, 4), materials.black, [.09, .067, z], pig);
  for (const [x, z] of [[-.04, -.035], [-.04, .035], [.04, -.035], [.04, .035]]) cylinder(.012, .014, .02, [x, .01, z], ceramic, pig, 12);
  for (const z of [-.03, .03]) { const ear = add(new THREE.ConeGeometry(.016, .028, 12), ceramic, [.045, .118, z], pig); ear.rotation.z = -.4; }
  for (const z of [-.022, .022]) add(new THREE.SphereGeometry(.005, 8, 6), materials.black, [.068, .09, z], pig);
  box([.03, .003, .006], [-.005, .119, 0], materials.black, 0, pig);
  info(pig, 'piggy');
}
