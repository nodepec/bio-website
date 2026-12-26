#version 300 es
// A black cat in a wall of ciphertext. One quad: every character cell samples
// the drawing once, then prints a glyph at that brightness.
precision highp float;

uniform vec2 uSize;      // canvas, px
uniform vec2 uCell;      // one character, px
uniform vec3 uCat;       // centre x, centre y, head radius, px
uniform vec2 uGaze;      // -1..1, y up
uniform vec3 uLens;      // pointer x, y, px; strength 0..1
uniform vec3 uRipples[MAX_RIPPLES]; // origin x, y, px; radius px
uniform int uRippleCount;
uniform float uLid;      // 1 open, 0 shut
uniform float uPupil;    // 0 slit, 1 round
uniform float uTime;
uniform vec3 uGround;
uniform vec3 uAccent;
uniform sampler2D uAtlas;   // 16 x 6 printable ASCII
uniform sampler2D uMessage; // plaintext under the cipher
out vec4 color;

float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * .1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
// 1 at or below `low`, easing to 0 at `high`. (smoothstep with reversed edges is undefined.)
float below(float low, float high, float x) { return 1. - smoothstep(low, high, x); }
float smin(float a, float b, float k) {
  float h = max(k - abs(a - b), 0.) / k;
  return min(a, b) - h * h * k * .25;
}
float ellipse(vec2 p, vec2 r) {
  float k = length(p / r);
  return k < .001 ? -min(r.x, r.y) : k * (k - 1.) / length(p / (r * r));
}
float triangle(vec2 p, vec2 a, vec2 b, vec2 c) {
  vec2 e0 = b - a, e1 = c - b, e2 = a - c, v0 = p - a, v1 = p - b, v2 = p - c;
  vec2 q0 = v0 - e0 * clamp(dot(v0, e0) / dot(e0, e0), 0., 1.);
  vec2 q1 = v1 - e1 * clamp(dot(v1, e1) / dot(e1, e1), 0., 1.);
  vec2 q2 = v2 - e2 * clamp(dot(v2, e2) / dot(e2, e2), 0., 1.);
  float s = sign(e0.x * e2.y - e0.y * e2.x);
  vec2 d = min(min(vec2(dot(q0, q0), s * (v0.x * e0.y - v0.y * e0.x)),
                   vec2(dot(q1, q1), s * (v1.x * e1.y - v1.y * e1.x))),
                   vec2(dot(q2, q2), s * (v2.x * e2.y - v2.y * e2.x)));
  return -sqrt(d.x) * sign(d.y);
}
float segment(vec2 p, vec2 a, vec2 b) {
  vec2 q = p - a, e = b - a;
  return length(q - e * clamp(dot(q, e) / dot(e, e), 0., 1.));
}

// Signed distance to the head and ears. The head is mirrored, so work in |x|.
float outline(vec2 p) {
  vec2 m = vec2(abs(p.x), p.y);
  float head = ellipse(p, vec2(1., .8));
  head = smin(head, ellipse(m - vec2(.44, -.27), vec2(.5, .42)), .22);
  float ear = triangle(m, vec2(.2, .58), vec2(.93, .22), vec2(.86, 1.3)) - .05;
  return smin(head, ear, .12);
}

// x: brightness, y: how much of it is eye.
vec2 draw(vec2 p, float px) {
  float d = outline(p);
  vec2 f = p - uGaze * vec2(.07, .05);         // features slide further than the skull
  vec2 m = vec2(abs(f.x), f.y);

  float light = smoothstep(-.9, 1.2, dot(normalize(p + 1e-4), normalize(vec2(-.55, .8))));
  float rim = smoothstep(-.1, 0., d) * .5 * light;
  float body = .02 + rim;
  body += .13 * below(-.06, .09, triangle(vec2(abs(p.x), p.y), vec2(.45, .62), vec2(.8, .44), vec2(.8, 1.08)));

  float nose = triangle(f, vec2(-.1, -.2), vec2(.1, -.2), vec2(0., -.3)) - .015;
  body = mix(body, .62, below(-px, px, nose));
  float mouth = min(segment(m, vec2(0., -.31), vec2(0., -.38)), segment(m, vec2(0., -.38), vec2(.16, -.44)));
  body = max(body, .4 * below(0., px * 1.5, mouth));

  // Almond eyes, tilted up at the outer corner.
  vec2 e = m - vec2(.43, .06);
  e = mat2(.966, -.259, .259, .966) * e;
  float k = clamp(1. - (e.x * e.x) / .0961, 0., 1.);
  float lid = (e.y > 0. ? .2 * uLid : .17 * (.12 + .88 * uLid)) * k;
  float eye = below(-px, px, abs(e.y) - lid) * step(.001, k);
  vec2 look = vec2(uGaze.x * sign(f.x), uGaze.y) * vec2(.1, .05);
  vec2 q = e - look;
  float pupil = smoothstep(-px, px, ellipse(q, vec2(mix(.035, .12, uPupil), .165)));
  float iris = .62 + .38 * below(.05, .3, length(q));
  float glint = below(.02, .05, length(f - vec2(sign(f.x) * .43 - .07, .13)));
  float shine = max(iris * pupil, glint * step(.4, uLid));
  float face = mix(body, shine, eye);

  // Whiskers reach past the head, so they are drawn over everything.
  float w = min(segment(m, vec2(.34, -.2), vec2(1.32, -.02)), min(segment(m, vec2(.35, -.27), vec2(1.38, -.27)), segment(m, vec2(.33, -.34), vec2(1.28, -.52))));
  float whisker = .5 * below(0., px * 1.1, w);

  float inside = below(-px, px, d);
  // Cipher thickens around the silhouette, which is what makes a black cat visible.
  float wall = .16 + .42 * exp(-max(d, 0.) * 2.8);
  float value = mix(wall, face, inside);
  return vec2(max(value, whisker), eye * inside);
}

float glyph(float code, vec2 at) {
  float index = clamp(code - 32., 0., 95.);
  vec2 tile = vec2(mod(index, 16.), floor(index / 16.));
  return texture(uAtlas, (tile + at) / vec2(16., 6.)).r;
}

void main() {
  vec2 pixel = vec2(gl_FragCoord.x, uSize.y - gl_FragCoord.y);
  vec2 cell = floor(pixel / uCell);
  vec2 at = fract(pixel / uCell);
  vec2 centre = (cell + .5) * uCell;
  float px = .6 * uCell.y / uCat.z;

  vec2 p = (centre - uCat.xy) / uCat.z * vec2(1., -1.);
  vec2 tone = draw(p, px);

  // Each cell re-rolls at its own pace. Hex digits: 0-9 then a-f.
  float seed = hash(cell);
  float roll = floor(hash(cell + floor(uTime * (.25 + seed * 1.6) + seed * 40.)) * 16.);
  float code = roll < 10. ? 48. + roll : 87. + roll;
  float value = tone.x * mix(.55 + .75 * seed, 1., tone.y);

  // The pointer and click ripples decrypt what they touch.
  float lens = uLens.z * below(.62, 1., length((centre - uLens.xy) * vec2(.55, 1.)) / (uCell.x * 13.) + seed * .22);
  float ring = 0.;
  for (int i = 0; i < uRippleCount; i++) ring = max(ring, below(0., uCell.x * 7., abs(length(centre - uRipples[i].xy) - uRipples[i].z)));
  float plain = max(lens, ring) * (1. - tone.y);
  float length_ = float(textureSize(uMessage, 0).x);
  float index = mod(cell.x + cell.y * 23., length_);
  float message = floor(texelFetch(uMessage, ivec2(int(index), 0), 0).r * 255. + .5);
  if (plain > .3 + seed * .3) { code = message; value = max(value, .85 * plain); }

  float ink = glyph(code, at);
  vec3 bright = mix(uAccent, vec3(1.), .72);
  vec3 tint = mix(uAccent, bright, smoothstep(.55, 1., value));
  vec3 result = uGround + tint * value * ink;

  // Light from the eyes. Continuous, so it reads as glow and not as text.
  vec2 s = (pixel - uCat.xy) / uCat.z * vec2(1., -1.) - uGaze * vec2(.07, .05);
  float halo = exp(-length((vec2(abs(s.x), s.y) - vec2(.43, .06)) * vec2(1., 1.35)) * 3.4);
  result += uAccent * halo * (.06 + .3 * uLid) * .8;
  color = vec4(result, 1.);
}
