import type { Metadata } from "next";
import Link from "next/link";
import { colors, sizing, spacing, typography } from "@/styles/tokens";

export const metadata: Metadata = {
  title: "Page not found | storva",
};

const [titleFontSize, titleLineHeight] = typography.scale["2xl"];

export default function NotFoundPage() {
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
        Page not found
      </h1>
      <Link
        href="/"
        style={{
          display: "inline-flex",
          alignItems: "center",
          minHeight: sizing.touchTarget,
          color: colors.text,
        }}
      >
        Go to Home
      </Link>
    </main>
  );
}
