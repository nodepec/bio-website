const GLYPHS = '01ABCDEFアイウエオカキクケコ';
const CELL = 17;
const FRAME_MS = 60;

export interface MatrixColors { trail: string; head: string }
const defaultColors = (): MatrixColors => ({ trail: '#378dff', head: '#dcecff' });
const glyph = () => GLYPHS.charAt(Math.floor(Math.random() * GLYPHS.length));

/** Explicitly requested Matrix animation is independent of ambient motion preferences. */
export function createMatrix(canvas: HTMLCanvasElement, onStop: () => void = () => {}, colors: () => MatrixColors = defaultColors) {
  const overlay = canvas.parentElement!;
  const context = canvas.getContext('2d');
  const app = document.querySelector<HTMLElement>('#app');
  const stopButton = document.querySelector<HTMLButtonElement>('#matrix-stop');
  const heads: number[] = [];
  let palette = defaultColors();
  let drops: number[] = [];
  let frame = 0;
  let running = false;
  let previous = 0;
  let width = 0;
  let height = 0;
  let returnFocus: HTMLElement | null = null;

  function resize() {
    width = window.innerWidth;
    height = window.innerHeight;
    const ratio = Math.min(devicePixelRatio || 1, 2);
    canvas.width = width * ratio;
    canvas.height = height * ratio;
    if (context) {
      // Resizing resets context state, so the transform and font are set here, not per frame.
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      context.font = `${CELL - 3}px monospace`;
    }
    drops = Array.from({ length: Math.ceil(width / CELL) }, () => -Math.random() * 50);
  }

  function tick(time: number) {
    if (!running || !context) return;
    frame = requestAnimationFrame(tick);
    if (time - previous < FRAME_MS) return;
    previous = time;
    context.fillStyle = '#02050b18';
    context.fillRect(0, 0, width, height);
    // Two passes keep fillStyle changes to two per frame instead of one per column.
    context.fillStyle = palette.trail;
    heads.length = 0;
    for (let index = 0; index < drops.length; index++) {
      const drop = drops[index]!;
      const x = index * CELL;
      const y = drop * CELL;
      if (Math.random() > .95) heads.push(x, y);
      else context.fillText(glyph(), x, y);
      drops[index] = y > height && Math.random() > .97 ? 0 : drop + 1;
    }
    context.fillStyle = palette.head;
    for (let index = 0; index < heads.length; index += 2) context.fillText(glyph(), heads[index]!, heads[index + 1]!);
  }

  function stop() {
    if (!running) return;
    running = false;
    cancelAnimationFrame(frame);
    overlay.hidden = true;
    if (app) app.inert = false;
    window.removeEventListener('resize', resize);
    window.removeEventListener('keydown', dismiss, true);
    returnFocus?.focus({ preventScroll: true });
    onStop();
  }

  function dismiss(event: KeyboardEvent) {
    event.preventDefault();
    event.stopImmediatePropagation();
    stop();
  }

  stopButton?.addEventListener('click', stop);
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });

  return {
    start() {
      if (!context) return false;
      if (running) return true;
      returnFocus = document.activeElement as HTMLElement | null;
      palette = colors();
      overlay.hidden = false;
      if (app) app.inert = true;
      running = true;
      previous = 0;
      resize();
      stopButton?.focus();
      window.addEventListener('resize', resize, { passive: true });
      window.addEventListener('keydown', dismiss, true);
      frame = requestAnimationFrame(tick);
      return true;
    },
    stop,
    get running() { return running; },
  };
}
