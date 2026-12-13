import * as THREE from 'three';

// The west wall is at x = -4. Local x runs along the wall toward the bookshelf.
export const WINDOW = { z: 0.82, y: 1.65, width: 3.6, height: 3.16, post: 1.04 };

// Sample the vista from the eye ray, separately from the weather at the glass.
// Both sides of each mullion therefore show the same continuous view.
function addVista({ window, loader, add, random, texture }) {
  const dusk = loader.load('/scenery/dusk.webp');
  const night = loader.load('/scenery/night.webp');
  for (const map of [dusk, night]) {
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 8;
  }
  const film = texture(() => {}, 512, 640);
  film.generateMipmaps = false;
  film.minFilter = THREE.LinearFilter;
  const material = new THREE.ShaderMaterial({
    uniforms: { sky: { value: dusk }, weather: { value: film }, mist: { value: 0 }, evening: { value: 1 } },
    toneMapped: false,
    vertexShader: `
    varying vec2 pane;
    varying vec3 sight;
    void main(){
      pane=uv;
      vec4 world = modelMatrix * vec4(position, 1.);
      sight=world.xyz-cameraPosition;
      gl_Position=projectionMatrix*viewMatrix*world;
    }`,
    fragmentShader: `
    uniform sampler2D sky,weather;
    uniform float mist,evening;
    varying vec2 pane;
    varying vec3 sight;
    void main(){
      vec3 ray=normalize(sight);
      vec2 shift=vec2(-ray.z*.215,ray.y*.095);
      vec2 coord=vec2(.5,.50)+(pane-.5)*vec2(.64,.80)+shift;
      vec4 layer=texture2D(weather,pane);
      vec3 scene=texture2D(sky,clamp(coord+layer.r*.004,.001,.999)).rgb;
      float luma=dot(scene,vec3(.3,.6,.1));
      scene=mix(scene,scene*.28+vec3(.53,.74,1.)*(luma*.58+.05*evening),mist);
      // The glass catches a little warm light near the frame.
      vec2 edge=min(pane,1.-pane);
      scene*=.78+.22*smoothstep(.0,.07,min(edge.x,edge.y));
      scene+=vec3(.16,.19,.23)*(.015+.08*pow(1.-abs(ray.x),2.));
      gl_FragColor=vec4(mix(scene*(1.+.19*evening),vec3(.8,.91,1.),layer.a),1.);
      #include <colorspace_fragment>
    }`,
  });
  const background = add(new THREE.PlaneGeometry(WINDOW.width, WINDOW.height), material, [0, 0, 0.041], window);
  background.castShadow = background.receiveShadow = false;
  const ctx = film.image.getContext('2d'),
    rng = random(37);
  const drops = Array.from({ length: 390 }, () => [rng() * 512, rng() * 640, 0.25 + rng()]);
  let last = -10,
    previous;
  return (t, { time, weather }) => {
    const u = material.uniforms;
    u.sky.value = time === 'night' ? night : dusk;
    u.evening.value = time === 'night' ? 0 : 1;
    u.mist.value = weather === 'clear' ? 0 : weather === 'snow' ? 0.88 : 0.66;
    if (previous === weather && (weather === 'clear' || t - last < 0.05)) return;
    previous = weather;
    last = t;
    ctx.clearRect(0, 0, 512, 640);
    if (weather !== 'clear') {
      const snow = weather === 'snow';
      for (const [x, y, v] of drops) {
        const sy = (y + t * v * (snow ? 46 : 620)) % 640;
        ctx.beginPath();
        if (snow) {
          ctx.fillStyle = 'rgba(247,252,255,' + v * 0.73 + ')';
          ctx.arc(x + Math.sin(t * v) * 16, sy, 1.42 * v, 0, 2 * Math.PI);
          ctx.fill();
        } else {
          ctx.strokeStyle = 'rgba(142,173,213,' + v * 0.095 + ')';
          ctx.lineWidth = v;
          ctx.moveTo(x, sy);
          ctx.lineTo(x - 2.8, sy + 13 * v);
          ctx.stroke();
          ctx.fillStyle = 'rgba(255,255,255,.21)';
          ctx.fillRect(x, y + Math.sin(t * v) * 2, v, 2 * v);
        }
      }
    }
    film.needsUpdate = true;
  };
}

export function addWindow({ room, box, cylinder, add, wood, darkWood, brass, loader, random, texture }) {
  const window = new THREE.Group();
  window.position.set(-4, WINDOW.y, WINDOW.z);
  window.rotation.y = Math.PI / 2;
  window.userData = { action: 'info', infoId: 'window' };
  room.add(window);
  const { width, height, post } = WINDOW;
  const frame = new THREE.MeshStandardMaterial({ color: '#49423a', roughness: .48, metalness: .22 });
  const seal = new THREE.MeshStandardMaterial({ color: '#262b2b', roughness: .8 });
  for (const side of [-1, 1]) {
    const x = side * post;
    // Tall sidelights let the central pane stay clear down to the threshold.
    box([.075, height, .055], [x, 0, .06], seal, .004, window);
    box([.052, height, .092], [x, 0, .093], frame, .005, window);
    box([.012, height, .018], [x + side * .012, 0, .143], darkWood, .002, window);
    box([.085, height + .1, .16], [side * width / 2, 0, .04], wood, .008, window);
    box([width, .064, .14], [0, side * height / 2, .056], frame, .005, window);
    box([width + .16, .055, .19], [0, side * (height / 2 + .052), .055], wood, .006, window);
    // Narrow brass pulls with a short offset from each stile.
    for (const y of [-.697, -.483]) {
      cylinder(.019, .019, .052, [x, y, .175], brass, window, 16).rotation.x = Math.PI / 2;
    }
    cylinder(.013, .013, .252, [x, -.59, .204], brass, window, 16);
  }
  box([width, .011, .024], [0, -height / 2 + .032, .103], brass, .003, window);
  return { window, drawSky: addVista({ window, loader, add, random, texture }) };
}

// A rosette of curved, folded leaves, joined in a single mesh. Each blade
// has its own length, bend, midrib and a pale leaf edge.
export function plant({ add, cylinder, random, texture }, parent, at, size, seed) {
  const group = new THREE.Group();
  parent.add(group);
  group.position.set(...at);
  group.scale.setScalar(size);
  const rng = random(seed);
  const ceramic = new THREE.MeshStandardMaterial({
    color: seed === 11 ? '#b35e3e' : '#9b7752',
    roughness: 0.59,
  });
  const clay = new THREE.MeshStandardMaterial({ color: '#ca8760', roughness: 0.77 });
  cylinder(0.112, 0.075, 0.166, [0, 0.093, 0], ceramic, group);
  cylinder(0.12, 0.119, 0.031, [0, 0.166, 0], clay, group);
  cylinder(0.1, 0.092, 0.009, [0, 0.181, 0], new THREE.MeshStandardMaterial({ color: '#221713' }), group);
  cylinder(0.122, 0.112, 0.019, [0, 0.01, 0], ceramic, group);
  const blade = texture(
    (c, w, h) => {
      const grad = c.createLinearGradient(0, 0, w, 0);
      for (const [offset, color] of [
        [0, '#c4ca73'],
        [0.06, '#647834'],
        [0.44, '#7e9444'],
        [0.49, '#aec96d'],
        [0.51, '#9ba85e'],
        [0.54, '#455f27'],
        [0.93, '#597333'],
        [1, '#cdd47b'],
      ])
        grad.addColorStop(offset, color);
      c.fillStyle = grad;
      c.fillRect(0, 0, w, h);
      for (let j = 0; j < 38; j++) {
        c.strokeStyle = 'rgba(200,215,109,.18)';
        c.lineWidth = 1.5;
        c.beginPath();
        c.moveTo(0, j * 14 - 35);
        c.lineTo(w * 0.5, j * 14);
        c.lineTo(w, j * 14 - 43);
        c.stroke();
      }
    },
    128,
    512,
  );
  const pos = [],
    uv = [],
    idx = [];
  for (let i = 0; i < 29; i++) {
    const angle = i * 2.4,
      x = Math.cos(angle),
      z = Math.sin(angle),
      f = i / 29;
    const length = 0.27 + rng() * 0.21,
      spread = 0.08 + 0.77 * f,
      fold = 0.07 + rng() * 0.055;
    for (let j = 0; j <= 14; j++) {
      const t = j / 14;
      const r = 0.014 + length * (t * spread + 0.17 * t * t);
      const y = 0.163 + length * (t * (1.36 - f * 0.2) - 1.31 * t * t * f);
      for (let k = -1; k <= 1; k++) {
        const offset = k * length * fold * (0.08 + Math.sin(Math.PI * t) ** 0.71);
        const n = pos.length / 3;
        pos.push(
          x * r - z * offset,
          y + Math.abs(offset) * (0.15 + t * 0.5) + offset * Math.sin(i) * 0.46,
          z * r + x * offset,
        );
        uv.push((k + 1) / 2, t);
        if (j && k > -1) idx.push(n - 4, n - 1, n, n, n - 3, n - 4);
      }
    }
  }
  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geom.setIndex(idx);
  geom.computeVertexNormals();
  add(
    geom,
    new THREE.MeshStandardMaterial({
      map: blade,
      side: THREE.DoubleSide,
      roughness: 0.57,
      emissiveMap: blade,
      emissive: '#61552a',
      emissiveIntensity: 0.52,
    }),
    [0, 0, 0],
    group,
  );
  return group;
}
