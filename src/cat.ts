import fragment from './cat.frag?raw';
import { createPace } from './pace.ts';
import { createRipples, MAX_RIPPLES } from './ripples.ts';
import { rgb } from './theme.ts';

const VERTEX = `#version 300 es
void main() { gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1., 0., 1.); }`;
// What the cursor uncovers. ASCII only: one byte is one character.
const MESSAGE = 'four flags are hidden on this site. start in the shell: ls -a  //  small hypotheses > quick tests > record > refine  //  ';
const UNIFORMS = ['uSize', 'uCell', 'uCat', 'uGaze', 'uLens', 'uRipples', 'uRippleCount', 'uLid', 'uPupil', 'uTime', 'uGround', 'uAccent', 'uAtlas', 'uMessage'] as const;
const MAX_RATIO = 2;
// About 60 a second, however fast the screen. A shade under 16.7, so that a 60 Hz screen never skips one.
const FRAME_MS = 16;

interface Options { animate: () => boolean; colors: () => { ground: string; accent: string }; message?: string }

function compile(gl: WebGL2RenderingContext): WebGLProgram {
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, fragment.replace('MAX_RIPPLES', String(MAX_RIPPLES))]] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const log = gl.getAttachedShaders(program)?.map(shader => gl.getShaderInfoLog(shader)).join('\n');
    throw new Error(log || gl.getProgramInfoLog(program) || 'Shader failed to link');
  }
  return program;
}

function texture(gl: WebGL2RenderingContext, unit: number, filter: number) {
  gl.activeTexture(gl.TEXTURE0 + unit);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  for (const [name, value] of [[gl.TEXTURE_MIN_FILTER, filter], [gl.TEXTURE_MAG_FILTER, filter], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]] as const) {
    gl.texParameteri(gl.TEXTURE_2D, name, value);
  }
}

/**
 * The cat on the home page and The Challenges. It draws only while visible, holds a still frame
 * when motion is off, and leaves the plain ASCII cat in place without WebGL 2.
 */
export function createCat(canvas: HTMLCanvasElement, { animate, colors, message = MESSAGE }: Options) {
  const stage = canvas.parentElement!;
  let gl: WebGL2RenderingContext | null = null;
  let at = {} as Record<typeof UNIFORMS[number], WebGLUniformLocation | null>;
  let frame = 0;
  let shown = false;
  let previous = 0;
  let clock = 0;
  let head = { x: 0, y: 0, r: 1 };
  let ratio = 1;

  const pointer = { x: 0, y: 0, near: false, seen: -Infinity };
  const gaze = { x: 0, y: 0 };
  let lens = 0;
  let lid = 0;
  let pupil = .3;
  let awake = true;
  let nextBlink = 2500;
  let blinkAt = -1;
  let happyUntil = 0;
  let alertUntil = 0;
  const due = createPace(FRAME_MS);
  const ripples = createRipples();
  const rippleData = new Float32Array(MAX_RIPPLES * 3);
  // Whatever hides the whole cat, by name. Drawing what nobody can see only burns battery.
  const covers = new Set<string>();

  function paintAtlas() {
    if (!gl) return;
    const small = canvas.clientWidth < 600;
    const width = Math.round((small ? 6 : 8) * ratio);
    const height = Math.round((small ? 10 : 13) * ratio);
    // Not an OffscreenCanvas: Safari before 16.4 has none, and would be left with no cat at all.
    const sheet = document.createElement('canvas');
    sheet.width = width * 16;
    sheet.height = height * 6;
    const context = sheet.getContext('2d')!;
    context.font = `500 ${height * .74}px "Martian Mono", monospace`;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillStyle = '#fff';
    for (let index = 0; index < 96; index++) context.fillText(String.fromCharCode(32 + index), (index % 16 + .5) * width, (Math.floor(index / 16) + .54) * height, width);
    gl.activeTexture(gl.TEXTURE0);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sheet);
    gl.uniform2f(at.uCell, width, height);
  }

  function layout() {
    if (!gl) return;
    const { clientWidth: width, clientHeight: height } = canvas;
    if (!width || !height) return;
    ratio = Math.min(devicePixelRatio || 1, MAX_RATIO);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    // Beside the name when there is room, above it when there is not.
    head = width < 600
      ? { x: width * .5, y: height * .33, r: Math.min(width * .34, height * .21) }
      : { x: width * .64, y: height * .48, r: Math.min(width * .25, height * .27) };
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(at.uSize, canvas.width, canvas.height);
    gl.uniform3f(at.uCat, head.x * ratio, head.y * ratio, head.r * ratio);
    paintAtlas();
    if (!frame) draw(0);
  }

  function setup(): boolean {
    gl = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'low-power' });
    if (!gl) return false;
    const program = compile(gl);
    gl.useProgram(program);
    at = Object.fromEntries(UNIFORMS.map(name => [name, gl!.getUniformLocation(program, name)])) as typeof at;
    texture(gl, 0, gl.LINEAR);
    texture(gl, 1, gl.NEAREST);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, message.length, 1, 0, gl.RED, gl.UNSIGNED_BYTE, new TextEncoder().encode(message));
    gl.uniform1i(at.uAtlas, 0);
    gl.uniform1i(at.uMessage, 1);
    recolor();
    return true;
  }

  function recolor() {
    if (!gl) return;
    const { ground, accent } = colors();
    const paint = [rgb(ground), rgb(accent)];
    if (!paint[0] || !paint[1]) { console.warn('The cat keeps its colours: a theme colour is not hex.', ground, accent); return; }
    gl.uniform3f(at.uGround, ...paint[0]);
    gl.uniform3f(at.uAccent, ...paint[1]);
    if (!frame) draw(0);
  }

  /** Where the eyes want to look: the pointer, or wherever a bored cat looks. */
  function interest(now: number): { x: number; y: number } {
    if (now - pointer.seen < 5000) {
      const dx = (pointer.x - head.x) / (head.r * 2.2);
      const dy = (head.y - pointer.y) / (head.r * 2.2);
      const far = Math.max(1, Math.hypot(dx, dy));
      return { x: dx / far, y: dy / far };
    }
    return { x: Math.sin(clock * .43) * Math.sin(clock * .17 + 1) * .8, y: Math.sin(clock * .29 + 2) * .3 };
  }

  function draw(delta: number) {
    if (!gl || gl.isContextLost()) return;
    const now = performance.now();
    if (delta) {
      const ease = (rate: number) => 1 - Math.exp(-delta * rate);
      clock += delta;
      const target = interest(now);
      gaze.x += (target.x - gaze.x) * ease(7);
      gaze.y += (target.y - gaze.y) * ease(7);
      lens += ((pointer.near ? 1 : 0) - lens) * ease(8);
      if (blinkAt < 0 && now > nextBlink) { blinkAt = now; nextBlink = now + 2200 + Math.random() * 5000; }
      let open = !awake ? 0 : now < happyUntil ? .22 : 1;
      if (blinkAt >= 0) { if (now - blinkAt < 130) open = 0; else blinkAt = -1; }
      lid += (open - lid) * ease(awake && lid < .9 && blinkAt < 0 ? 9 : 26);
      const wide = now < alertUntil ? 1 : pointer.near ? .75 : .3;
      pupil += (wide - pupil) * ease(4);
    } else { lid = awake ? 1 : 0; gaze.x = gaze.y = lens = 0; }
    gl.uniform1f(at.uTime, clock);
    gl.uniform2f(at.uGaze, gaze.x, gaze.y);
    gl.uniform3f(at.uLens, pointer.x * ratio, pointer.y * ratio, lens);
    // A still frame has no ripples.
    const count = delta ? ripples.write(rippleData, now, ratio) : 0;
    if (count) gl.uniform3fv(at.uRipples, rippleData, 0, count * 3);
    gl.uniform1i(at.uRippleCount, count);
    gl.uniform1f(at.uLid, lid);
    gl.uniform1f(at.uPupil, pupil);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  function tick(time: number) {
    frame = requestAnimationFrame(tick);
    if (!due(time)) return;
    const delta = Math.min((time - previous) / 1000, .1);
    previous = time;
    draw(delta || .001);
  }

  function sync() {
    if (!animate()) ripples.clear();
    const run = shown && !covers.size && animate() && !document.hidden && !!gl;
    if (run && !frame) { previous = performance.now(); frame = requestAnimationFrame(tick); }
    if (!run && frame) { cancelAnimationFrame(frame); frame = 0; }
    if (!run && shown && !covers.size) draw(0);
  }

  function ripple(x: number, y: number) {
    if (animate()) ripples.add(x, y, performance.now());
  }

  try {
    if (setup()) {
      stage.classList.add('live');
      new ResizeObserver(layout).observe(canvas);
      void document.fonts.load('500 16px "Martian Mono"').then(() => { paintAtlas(); if (!frame) draw(0); });
      document.addEventListener('visibilitychange', sync);
      canvas.addEventListener('webglcontextlost', event => { event.preventDefault(); });
      canvas.addEventListener('webglcontextrestored', () => { setup(); layout(); });
      const track = (event: PointerEvent) => {
        const box = canvas.getBoundingClientRect();
        pointer.x = event.clientX - box.left;
        pointer.y = event.clientY - box.top;
        pointer.seen = performance.now();
        pointer.near = event.target instanceof Element && stage.contains(event.target);
      };
      const release = (event: PointerEvent) => { if (event.pointerType !== 'mouse') pointer.near = false; };
      // By share in view: Chromium calls a canvas its scroller has clipped away entirely "intersecting", at 0%.
      new IntersectionObserver(entries => cover('scrolled away', entries.at(-1)!.intersectionRatio < .01), { threshold: .01 }).observe(canvas);
      // Nothing is watching while the cat is not being drawn.
      window.addEventListener('pointermove', event => { if (frame) track(event); }, { passive: true });
      document.documentElement.addEventListener('pointerleave', () => { pointer.near = false; });
      // A tap arrives with no move before it, so the press itself says where it is.
      stage.addEventListener('pointerdown', event => { track(event); ripple(pointer.x, pointer.y); });
      // A touch that turns into a scroll ends in a cancel, not an up.
      window.addEventListener('pointerup', release);
      window.addEventListener('pointercancel', release);
    }
  } catch (error) {
    gl = null;
    stage.classList.remove('live');
    console.warn('The cat is hiding: WebGL could not start.', error);
  }

  function cover(layer: string, on: boolean) {
    if (on) covers.add(layer); else covers.delete(layer);
    sync();
  }

  return {
    recolor,
    sync,
    cover,
    show(visible: boolean) {
      shown = visible;
      // Pages open at the top. Draw at once, so that the page transition has a cat to show.
      if (visible) covers.delete('scrolled away');
      sync();
    },
    /** Eyes shut behind the boot screen, then open on arrival. */
    sleep() { awake = false; lid = 0; cover('boot', true); },
    wake() { awake = true; nextBlink = performance.now() + 2500; cover('boot', false); },
    pet() { happyUntil = performance.now() + 3500; ripple(head.x, head.y); },
    celebrate() { alertUntil = performance.now() + 2500; ripple(head.x, head.y); },
  };
}
