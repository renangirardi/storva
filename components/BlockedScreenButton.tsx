import { colors, radius, sizing, spacing } from "@/styles/tokens";

export interface BlockedScreenButtonProps {
  label: string;
  onClick: () => void;
}

export default function BlockedScreenButton({
  label,
  onClick,
}: BlockedScreenButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      style={{
        marginTop: spacing.md,
        minHeight: sizing.touchTarget,
        paddingInline: spacing.md,
        border: "none",
        borderRadius: radius.control,
        backgroundColor: colors.primary,
        color: colors.text,
        font: "inherit",
        cursor: "pointer",
      }}
    >
      {label}
    </button>
  );
}
