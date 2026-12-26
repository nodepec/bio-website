const HEX = '0123456789abcdef';
const ROLL_MS = 50;

/** The name resolves out of ciphertext, left to right, the way the pointer decrypts the wall behind it. */
export function createDecoder(element: HTMLElement, animate: () => boolean) {
  const text = element.textContent ?? '';
  let frame = 0;
  let noise = '';
  let rolled = 0;

  function stop() {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    element.textContent = text;
    element.removeAttribute('aria-label');
  }

  function play(duration = 900) {
    if (!animate() || !text) return;
    stop();
    // Assistive technology reads the name, not the hex passing through it.
    element.setAttribute('aria-label', text);
    const start = performance.now();
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      if (now - rolled > ROLL_MS) { noise = Array.from(text, () => HEX[Math.floor(Math.random() * 16)]).join(''); rolled = now; }
      const settled = Math.floor(progress * (text.length + 1));
      element.textContent = Array.from(text, (char, index) => index < settled || char === ' ' ? char : noise[index]!).join('');
      if (progress < 1) frame = requestAnimationFrame(tick);
      else stop();
    };
    frame = requestAnimationFrame(tick);
  }

  return { play, stop };
}
