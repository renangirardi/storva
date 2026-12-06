import type { CSSProperties } from "react";
import { colors, radius, sizing, spacing } from "@/styles/tokens";

export interface UpdateBannerProps {
  onReload: () => void;
  onLater: () => void;
}

const buttonBase: CSSProperties = {
  minHeight: sizing.touchTarget,
  minWidth: sizing.touchTarget,
  paddingInline: spacing.md,
  borderRadius: radius.control,
  font: "inherit",
  cursor: "pointer",
};

export default function UpdateBanner({ onReload, onLater }: UpdateBannerProps) {
  return (
    <div
      role="status"
      style={{
        position: "sticky",
        bottom: spacing.md,
        marginTop: spacing.md,
        padding: spacing.md,
        display: "flex",
        flexWrap: "wrap",
        alignItems: "center",
        justifyContent: "space-between",
        gap: spacing.sm,
        backgroundColor: colors.surface,
        // `colors.border` is under 3:1 against both `surface` and
        // `background` (tokens.ts), and this banner floats over page content,
        // so its edge needs a pair that clears the WCAG 1.4.11 floor.
        border: `1px solid ${colors.borderStrong}`,
        borderRadius: radius.surface,
      }}
    >
      <p style={{ margin: 0 }}>A new version of storva is ready.</p>
      <div style={{ display: "flex", gap: spacing.sm }}>
        <button
          type="button"
          onClick={onReload}
          style={{
            ...buttonBase,
            border: "none",
            backgroundColor: colors.primary,
            color: colors.text,
          }}
        >
          Reload
        </button>
        <button
          type="button"
          onClick={onLater}
          style={{
            ...buttonBase,
            border: `1px solid ${colors.borderStrong}`,
            backgroundColor: "transparent",
            color: colors.text,
          }}
        >
          Later
        </button>
      </div>
    </div>
  );
}
