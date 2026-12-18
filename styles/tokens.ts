// The Quest Brief's "Look" deviation from the UX/Frontend Guild's default
// palette: warm greys, a deep orange primary and one accent per area
// (docs/features/ui-palette-refresh.md). The single source of truth for
// color, spacing, typography, radius and sizing in /app and /components.

export const colors = {
  background: "#1c1917",
  surface: "#292524",
  text: "#f5f5f4",
  // Secondary text only, never a component boundary.
  textMuted: "#a8a29e",
  // Below the 3:1 non-text contrast floor: decorative only, kept for inactive
  // controls. Use `borderStrong` for any boundary that identifies a component.
  border: "#44403c",
  // At least 3:1 against `background` and `surface`.
  borderStrong: "#78716c",
  // A fill for primary buttons and links, never a text colour.
  primary: "#c2410c",
  danger: "#991b1b",
  success: "#16a34a",
  warning: "#ca8a04",
  // One accent per area, on its Home nav entry and its page titles.
  accentWorkouts: "#fbbf24",
  accentExercises: "#34d399",
  accentHistory: "#38bdf8",
  accentProgress: "#f472b6",
  accentSettings: "#a78bfa",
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
  // The rest timer's digits: a system monospace stack, no font file
  // (docs/features/rest-timer-countdown.md, Scope item 7).
  monoFontFamily:
    'ui-monospace, "Roboto Mono", "Droid Sans Mono", "SF Mono", Menlo, Consolas, monospace',
  scale: {
    xs: [12, 16],
    sm: [14, 20],
    md: [16, 24],
    lg: [18, 28],
    xl: [20, 28],
    "2xl": [24, 32],
    timer: [40, 48],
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
  /** Width of an area's accent edge. */
  accentBar: 4,
  /** Width and height of a decorative icon (`components/Icon.tsx`). */
  icon: 20,
} as const;
