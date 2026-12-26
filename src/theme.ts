import type { Theme } from './commands.ts';

/**
 * What the shader paints with. The stylesheet carries the same values for everything else,
 * and a test keeps the two in step. The site once read them back through a canvas, which
 * browsers that resist fingerprinting answer with zeros: a black cat on a black wall.
 */
export const themeColors: Readonly<Record<Theme, { ground: string; accent: string }>> = {
  blue: { ground: '#04060b', accent: '#4c9bff' },
  cobalt: { ground: '#04060b', accent: '#8a9bff' },
  ice: { ground: '#04060b', accent: '#7fe0ff' },
};

/** Saved settings can hold anything, including names every object inherits. */
export const isTheme = (value: string | null): value is Theme => value !== null && Object.hasOwn(themeColors, value);

/** A #rgb or #rrggbb colour as 0..1 components, or undefined for anything else. */
export function rgb(color: string): [number, number, number] | undefined {
  const hex = /^#([\da-f]{3}|[\da-f]{6})$/i.exec(color.trim())?.[1];
  if (!hex) return undefined;
  const pairs = hex.length === 3 ? [...hex].map(digit => digit + digit) : [hex.slice(0, 2), hex.slice(2, 4), hex.slice(4)];
  const [r, g, b] = pairs.map(pair => Number.parseInt(pair, 16) / 255);
  return [r!, g!, b!];
}
