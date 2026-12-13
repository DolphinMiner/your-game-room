import * as THREE from 'three';
import { hdSampling } from '../player/pixel-scaler.js';

// The screen remains a mesh with the original hit target and rounded bezel.
// With the camera square to the TV, unbend the image across its convex glass.
export function createGbaScreen(screen, glass) {
  const regular = screen.material;
  const frame = new THREE.Texture();
  frame.generateMipmaps = false;
  frame.flipY = false;
  frame.minFilter = frame.magFilter = THREE.NearestFilter;
  const { width, height } = screen.geometry.parameters;
  const uniforms = {
    frame: { value: frame },
    glassSize: { value: new THREE.Vector2(width, height) },
    focused: { value: false },
    filterMode: { value: 0 },
  };
  const material = new THREE.ShaderMaterial({
    toneMapped: false,
    uniforms,
    vertexShader: `
      uniform vec2 glassSize;
      uniform bool focused;
      varying vec2 point;
      varying float viewDepth;
      void main() {
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
        viewDepth = modelViewMatrix[3].z;
        vec2 local = focused ? position.xy : (uv - .5) * glassSize;
        // Leave the extreme corners clear of the bezel.
        float imageWidth = glassSize.x * .985;
        point = local / vec2(imageWidth, -imageWidth / 1.5);
      }
    `,
    fragmentShader: `
      uniform sampler2D frame;
      uniform int filterMode;
      uniform bool focused;
      varying vec2 point;
      varying float viewDepth;
      ${hdSampling}
      void main() {
        // Cancel perspective interpolation on the focused screen. A straight
        // baseline in the cartridge stays straight even near the glass rim.
        vec2 coord = .5 + point * (focused ? -viewDepth * gl_FragCoord.w : 1.);
        vec3 rgb;
        if (filterMode == 0) {
          rgb = sampleHD(frame, coord);
        } else if (filterMode == 2) {
          vec2 size = vec2(textureSize(frame, 0));
          vec2 cell = coord * size - .5;
          vec2 f = fract(cell);
          vec2 p = (floor(cell) + .5) / size;
          vec2 dx = vec2(1. / size.x, 0.);
          vec2 dy = vec2(0., 1. / size.y);
          rgb = mix(mix(texture(frame, p).rgb, texture(frame, p+dx).rgb, f.x),
                    mix(texture(frame, p+dy).rgb, texture(frame, p+dx+dy).rgb, f.x), f.y);
        } else {
          rgb = texture(frame, coord).rgb;
          if (filterMode == 3) rgb *= 1. - .2 * step(2., mod(gl_FragCoord.y, 3.));
        }
        if (any(greaterThan(abs(coord - .5), vec2(.5)))) rgb = vec3(.012);
        gl_FragColor = sRGBTransferEOTF(vec4(rgb, 1.));
        #include <colorspace_fragment>
      }
    `,
  });
  const modes = { clear: 0, pixel: 1, soft: 2, lines: 3 };
  return (source, filter, focused) => {
    if (frame.image !== source) {
      if (frame.image) frame.dispose();
      frame.image = source;
      screen.material = source ? material : regular;
    }
    glass.visible = !source || !focused || filter === 'lines';
    if (!source) return;
    frame.needsUpdate = true;
    uniforms.filterMode.value = modes[filter] ?? 0;
    uniforms.focused.value = focused;
  };
}
