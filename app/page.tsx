import { colors, spacing, typography } from "@/styles/tokens";

const [titleFontSize, titleLineHeight] = typography.scale["2xl"];

export default function HomePage() {
  return (
    <main>
      <h1
        style={{
          margin: 0,
          marginBottom: spacing.sm,
          fontSize: titleFontSize,
          lineHeight: `${titleLineHeight}px`,
        }}
      >
        storva
      </h1>
      <p style={{ margin: 0, color: colors.textMuted }}>
        Your personal, offline workout tracker.
      </p>
    </main>
  );
}
