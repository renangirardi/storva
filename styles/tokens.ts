// UX/Frontend Guild, "Default token values". The single source of truth for
// color, spacing, typography, radius and sizing in /app and /components.

export const colors = {
  background: "#18181b",
  surface: "#27272a",
  text: "#f4f4f5",
  textMuted: "#a1a1aa",
  // Below the 3:1 non-text contrast floor against `background` (Guild known
  // gap): never rely on this border alone to mark a component boundary.
  border: "#3f3f46",
  primary: "#2563eb",
  danger: "#991b1b",
  success: "#16a34a",
  warning: "#ca8a04",
} as const;

/** Pixels. */
export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  "2xl": 48,
} as const;

/** `scale` entries are `[fontSize, lineHeight]` in pixels. */
export const typography = {
  fontFamily:
    '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
  scale: {
    xs: [12, 16],
    sm: [14, 20],
    md: [16, 24],
    lg: [18, 28],
    xl: [20, 28],
    "2xl": [24, 32],
  },
} as const;

/** Pixels, by role. */
export const radius = {
  control: 6,
  surface: 8,
  sheet: 12,
  pill: 9999,
} as const;

/** Pixels. */
export const sizing = {
  touchTarget: 48,
} as const;
