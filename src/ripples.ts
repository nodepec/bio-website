/** One click's ring. `id` is never reused; `x`, `y` are where it began, in CSS px on the canvas. */
export interface Ripple { readonly id: number; readonly x: number; readonly y: number; readonly start: number }

const LIFE_MS = 3000;
const SPEED = 620; // CSS px a second
/** Slots in the shader. Filling them takes over 21 clicks a second, kept up for three seconds. */
export const MAX_RIPPLES = 64;

/**
 * Every click is its own ripple: a start time and a place that nothing changes afterwards. They are
 * plain data read by the frame the cat draws anyway, so there are no elements, timers or listeners
 * to clean up. If the slots ever fill, the new click is dropped, never a ripple already running.
 */
export function createRipples() {
  let active: readonly Ripple[] = [];
  let lastId = 0;
  const expire = (now: number) => { if (active.some(ripple => now - ripple.start > LIFE_MS)) active = active.filter(ripple => now - ripple.start <= LIFE_MS); };

  return {
    add(x: number, y: number, now: number): Ripple | undefined {
      expire(now);
      if (active.length >= MAX_RIPPLES) return undefined;
      const ripple = { id: ++lastId, x, y, start: now };
      active = [...active, ripple];
      return ripple;
    },
    /** Fill `target` with x, y, radius for each running ripple, in device px, and return how many there are. */
    write(target: Float32Array, now: number, ratio: number): number {
      expire(now);
      active.forEach(({ x, y, start }, slot) => target.set([x * ratio, y * ratio, (now - start) / 1000 * SPEED * ratio], slot * 3));
      return active.length;
    },
    clear() { active = []; },
    get active() { return active; },
  };
}
