// Both displays sample the native mGBA frame, in top-left origin order.
// Work in palette space so the same filter gives the same colors on either display.
export const hdSampling = `
float distanceRGB(vec3 a, vec3 b) {
  return dot(abs(a-b),vec3(.30,.50,.20));
}

vec3 sampleHD(sampler2D image, vec2 coord) {
  vec2 size = vec2(textureSize(image, 0));
  vec2 pos = coord * size;
  vec2 d = fract(pos) - .5;
  vec2 f = abs(d);
  vec2 center = (floor(pos) + .5) / size;
  vec2 dx = vec2(sign(d.x) / size.x, 0.);
  vec2 dy = vec2(0., sign(d.y) / size.y);
  vec3 c = texture(image, center).rgb;
  vec3 x = texture(image, center + dx).rgb;
  vec3 y = texture(image, center + dy).rgb;
  vec3 xy = texture(image, center + dx + dy).rgb;

  // Cover just one output pixel at a straight boundary, regardless of zoom.
  // A fixed fade measured in GBA pixels would blur across several HD pixels.
  vec2 footprint = clamp(fwidth(pos), vec2(.05), vec2(1.));
  vec2 a = smoothstep(.5 - footprint * .72, .5 + footprint * .72, f);
  vec3 straight = mix(mix(c, x, a.x), mix(y, xy, a.x), a.y);

  // Only continue an outline where the two adjacent colors agree and there
  // is evidence of a run on the other side. Keep dots and checkerboards.
  float contrast = min(distanceRGB(c, x), distanceRGB(c, y));
  float tolerance = .012 + .35 * contrast;
  float match = 1. - smoothstep(tolerance * .25, tolerance, distanceRGB(x, y));
  float across = distanceRGB(c, xy);
  float crossing = smoothstep(.02, clamp(tolerance, .04, .12), across);
  vec3 backX = texture(image, center - dx).rgb;
  vec3 backY = texture(image, center - dy).rgb;
  float run = smoothstep(tolerance * .5, tolerance * 1.5,
    distanceRGB(x, backX) + distanceRGB(y, backY));
  float edge = match * crossing * run * smoothstep(.018, .09, contrast);

  // Distinguish a stair step from a right angle in a glyph. A continuing
  // diagonal can cut deeper than a square corner or the end of a stroke.
  vec3 aheadX = texture(image, center + dx - dy).rgb;
  vec3 aheadY = texture(image, center - dx + dy).rgb;
  float stepEdge = smoothstep(tolerance * .4, tolerance * 1.6,
    max(distanceRGB(x, aheadX), distanceRGB(y, aheadY)));
  float cut = mix(.755, .49, stepEdge);
  float reach = length(footprint) * .57;
  float weight = smoothstep(cut - reach, cut + reach, f.x + f.y);
  edge *= smoothstep(0., min(.17, reach), min(f.x, f.y));
  // When this pixel is part of the connected pair, keep the joining
  // corner solid too. Otherwise thin diagonal strokes get a gray seam.
  float join = (1. - smoothstep(tolerance * .25, tolerance, across))
    * smoothstep(.025, .12, distanceRGB(x, y)) * smoothstep(.02, .10, contrast);
  straight = mix(straight, c, join * smoothstep(.18, .44, min(f.x, f.y)));
  return mix(straight, mix(c, (x+y)*.5, weight), edge);
}`;

const vertex = `#version 300 es
out vec2 uv;
void main(){
  vec2 p=vec2(gl_VertexID==1 ? 2.0 : 0.0, gl_VertexID==2 ? 2.0 : 0.0);
  uv=vec2(p.x,1.0-p.y);
  gl_Position=vec4(p*2.0-1.0,0.,1.);
}`;
const fragment = `#version 300 es
precision highp float;
uniform highp sampler2D frame;
in vec2 uv;
out vec4 color;
${hdSampling}
void main() {
  color = vec4(sampleHD(frame, uv), 1.);
}`;

// Match the physical display, with a 3:2 budget up to the height of a 4K panel.
export function hdSize(height, density) {
  const pairs = Math.max(80, Math.min(1080, Math.round(height * density / 2)));
  return { width: pairs * 3, height: pairs * 2 };
}

export function createPixelScaler() {
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false });
  if (!gl) return null;
  const program = gl.createProgram();
  function attach(type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  attach(gl.VERTEX_SHADER, vertex);
  attach(gl.FRAGMENT_SHADER, fragment);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, 240, 160);
  return {
    canvas,
    resize(cssHeight, density) {
      const { width, height } = hdSize(cssHeight, density);
      if (canvas.width === width && canvas.height === height) return;
      canvas.width = width;
      canvas.height = height;
      gl.viewport(0, 0, width, height);
    },
    draw(source) {
      if (gl.isContextLost() || source.width !== 240 || source.height !== 160) return false;
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, source);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      return true;
    },
  };
}
