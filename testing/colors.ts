/**
 * Colour helpers for tests that check design tokens and rendered styles.
 * jsdom reports an inline colour as `rgb(r, g, b)`, so tests compare a
 * token through `toRgb` rather than by its hex text.
 */

/** `#2563eb` as the `rgb(...)` text the DOM reports for an inline style. */
export function toRgb(hex: string): string {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return `rgb(${r}, ${g}, ${b})`;
}

/** WCAG 2 relative luminance of an `rgb(r, g, b)` or `#rrggbb` colour. */
export function luminance(color: string): number {
  const channels = color.startsWith("#")
    ? [1, 3, 5].map((start) => parseInt(color.slice(start, start + 2), 16))
    : (color.match(/\d+/g) ?? []).slice(0, 3).map(Number);
  const [r, g, b] = channels.map((channel) => {
    const value = channel / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG 2 contrast ratio between two colours, from 1 to 21. */
export function contrastRatio(a: string, b: string): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}
