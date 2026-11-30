import type { Metadata } from "next";
import Link from "next/link";
import StorageStatusSection from "@/components/StorageStatusSection";
import { colors, sizing, spacing, typography } from "@/styles/tokens";

export const metadata: Metadata = {
  title: "Settings | storva",
};

const [titleFontSize, titleLineHeight] = typography.scale["2xl"];

export default function SettingsPage() {
  return (
    <main>
      <nav aria-label="Main">
        <Link
          href="/"
          style={{
            display: "inline-flex",
            alignItems: "center",
            minHeight: sizing.touchTarget,
            color: colors.text,
          }}
        >
          Home
        </Link>
      </nav>
      <h1
        style={{
          margin: 0,
          marginBottom: spacing.md,
          fontSize: titleFontSize,
          lineHeight: `${titleLineHeight}px`,
        }}
      >
        Settings
      </h1>
      <StorageStatusSection />
    </main>
  );
}
