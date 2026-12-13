import * as THREE from 'three';
import { WINDOW } from './window.js';

const tau = Math.PI * 2;
const top = 3.303 - WINDOW.y;
const drop = 3.253;
const waist = .66;
const pleats = 6;
const samplesPerFold = 18;

// u runs from the opening to the wall, v from the rings to the hem.
// The upper folds fan out from the cord, then fall vertically below it.
function cloth(side, sheer) {
  const columns = pleats * samplesPerFold, rows = 78;
  const geometry = new THREE.PlaneGeometry(1, 1, columns, rows);
  const { position, uv } = geometry.attributes;
  const colors = [], drift = [];
  for (let i = 0; i < position.count; i++) {
    const u = uv.getX(i), v = 1 - uv.getY(i);
    const above = Math.max(0, 1 - v / waist);
    const below = Math.max(0, (v - waist) / (1 - waist));
    const pinch = Math.exp(-Math.pow((v - waist) / .045, 2));
    const billow = Math.sin(v * Math.PI);
    const sweep = Math.pow(above, .64) * (.9 + .1 * above);
    const inner = 1.69 - (.69 + side * .055) * sweep - .38 * Math.pow(below, .66) + .04 * pinch;
    const outer = 2.015 + .14 * sweep + .08 * below - .05 * pinch;
    const x = sheer
      ? .92 + side * .04 + .96 * u + (.37 * billow + .035 * Math.sin(v * 9 + side) * billow) * (1 - u)
      : inner + (outer - inner) * u + .038 * Math.sin(v * 9 + 5 * u + side) * (1 - pinch) * billow;

    // A little slack between the hooks and uneven tension along the bias
    // keep neighbouring folds from tracing parallel lines down the cloth.
    const phase = tau * (pleats * u + .5);
    const gather = 1 - Math.exp(-7 * v);
    const warp = Math.sin(14 * u + side + 4 * v) + .5 * Math.cos(5 * u - 7 * v);
    const angle = phase + warp * (sheer ? .98 : 1.08) * gather + .32 * Math.sin(phase * 2 / 3 + side);
    const fold = Math.cos(angle);
    const flute = fold * (.86 + .19 * Math.sin(10 * u + side * 4 + v))
      + .19 * Math.sin(2 * angle + 7 * u + v * 4) + .065 * Math.cos(3 * angle);
    const tension = .007 * Math.sin(32 * u + 49 * v + side + 4 * warp) * Math.exp(-42 * (v - waist) ** 2);
    const ripple = Math.sin(21 * v + 7 * u + 3 * warp) * .009;
    const y = top - v * drop - .005 * (1 + Math.cos(phase)) * above ** 3
      + (.015 * flute + .009 * warp) * v ** 6 - .033 * (1 - u) * billow;
    const loft = .037 + .05 * sweep + .052 * below - .017 * pinch;
    const z = sheer
      ? .202 + .029 * flute + .021 * billow + ripple
      : .328 + .055 * Math.sin(3.8 * v) * (1 - pinch) + ripple + tension
        + loft * flute * (.45 + .55 * gather) + .003 * Math.sin(v * 170 + u * 6) * pinch;
    position.setXYZ(i, x, y, z);
    const edge = u < .025 || u > .976 || v > .973 || v < .027;
    const light = (.66 + .21 * flute + .05 * warp) * (edge ? .76 : 1) * (1 - .64 * v ** 14);
    if (sheer) {
      colors.push(light, light, light, (edge ? .48 : .29) + .14 * Math.sin(angle));
      const free = v * (1 - u);
      drift.push(x + free * .052 * Math.sin(6 * v), y + free * .012, z + free * .035);
    } else {
      const transmission = light * (.56 + .64 * (1 - u)) * (1 - .27 * pinch) * (.87 + .13 * billow);
      colors.push(transmission, transmission, transmission);
    }
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, sheer ? 4 : 3));
  if (sheer) geometry.morphAttributes.position = [new THREE.Float32BufferAttribute(drift, 3)];
  geometry.computeVertexNormals();
  return geometry;
}

function tieback({ add, cylinder, brass }, panel, braid) {
  const height = top - waist * drop;
  const cord = (path, width) => {
    const curve = new THREE.CatmullRomCurve3(path.map(p => new THREE.Vector3(...p)));
    add(new THREE.TubeGeometry(curve, 28, width, 8), braid, [0, height, 0], panel);
  };
  for (const offset of [0, .024]) {
    cord([[1.84, 0, .19], [1.705, 0, .32], [1.74, -.021, .373],
      [1.86, -.04 + offset, .395], [1.96, -.006 + offset, .36], [2.055, .09, .06]], .011);
  }
  cord([[1.74, -.02, .37], [1.733, -.098, .401], [1.74, -.18, .403]], .007);
  add(new THREE.SphereGeometry(.023, 14, 10), brass, [1.74, height - .18, .403], panel);
  cylinder(.013, .037, .14, [1.74, height - .264, .403], braid, panel, 20);
}

export function hangCurtains({ window, add, cylinder, brass, pbr }) {
  const linen = pbr('fabric', [5, 12], '#e0c5a5', .22);
  linen.side = THREE.DoubleSide;
  linen.vertexColors = true;
  // Backlight through the weave is dimmer in the doubled-over folds.
  linen.emissiveMap = linen.map;
  linen.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= vColor.rgb;',
    );
  };
  const voile = new THREE.MeshBasicMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexColors: true,
  });
  voile.forceSinglePass = true;
  const braid = new THREE.MeshStandardMaterial({ color: '#b78743', roughness: .72 });
  const rod = cylinder(.017, .017, 4.55, [0, top + .051, .328], brass, window);
  rod.rotation.z = Math.PI / 2;
  const track = cylinder(.012, .012, 4.06, [0, top + .008, .202], brass, window);
  track.rotation.z = Math.PI / 2;
  const veils = [];
  for (const side of [-1, 1]) {
    const panel = new THREE.Group();
    panel.scale.x = side;
    window.add(panel);
    add(new THREE.SphereGeometry(.045, 18, 12), brass, [2.28, top + .052, .328], panel);
    const fabric = add(cloth(side, false), linen, [0, 0, 0], panel);
    const veil = add(cloth(side, true), voile, [0, 0, 0], panel);
    veil.receiveShadow = veil.castShadow = false;
    veils.push(veil);
    cylinder(.016, .016, .36, [2.19, top + .05, .16], brass, panel, 12).rotation.x = Math.PI / 2;
    for (let n = 0; n <= pleats; n++) {
      const x = fabric.geometry.attributes.position.getX(n * samplesPerFold);
      const ring = add(new THREE.TorusGeometry(.054, .006, 7, 20), brass, [x, top + .041, .328], panel);
      ring.rotation.y = Math.PI / 2;
    }
    tieback({ add, cylinder, brass }, panel, braid);
  }

  function setLight({ time: hour, weather }) {
    const night = hour === 'night', warm = weather === 'clear';
    linen.emissive.set(night ? '#3d5168' : warm ? '#ffdba6' : '#b9cee3');
    linen.emissiveIntensity = night ? .4 : .64;
    voile.color.set(night ? '#7284a5' : warm ? '#fff0d3' : '#dee7e9');
  }

  function breeze(time) {
    veils[0].morphTargetInfluences[0] = .5 + .5 * Math.sin(time * .73);
    veils[1].morphTargetInfluences[0] = .5 + .5 * Math.sin(time * .57 + 1.4);
  }
  return { setLight, breeze };
}
