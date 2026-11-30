import Link from "next/link";
import PersistenceWarning from "@/components/PersistenceWarning";
import { colors, sizing, spacing, typography } from "@/styles/tokens";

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
      <PersistenceWarning linkToSettings />
      <nav aria-label="Main" style={{ marginTop: spacing.md }}>
        <Link
          href="/settings"
          style={{
            display: "inline-flex",
            alignItems: "center",
            minHeight: sizing.touchTarget,
            color: colors.text,
          }}
        >
          Settings
        </Link>
      </nav>
    </main>
  );
}
