import { colors, radius, sizing, spacing, typography } from "@/styles/tokens";

export type DatabaseBlockReason =
  | { status: "newer-version" }
  | { status: "failed"; errorName: string }
  | { status: "updated-elsewhere" };

export interface DatabaseBlockedMessageProps {
  reason: DatabaseBlockReason;
  onCheckAgain: () => void;
  onReload: () => void;
}

const [titleFontSize, titleLineHeight] = typography.scale["2xl"];

const MESSAGES: Record<DatabaseBlockReason["status"], string> = {
  "newer-version":
    "Your data was saved by a newer version of storva. Connect to the internet and reopen storva to update.",
  failed: "storva can't open its storage on this device.",
  "updated-elsewhere":
    "storva was updated in another window. Reload to continue.",
};

export default function DatabaseBlockedMessage({
  reason,
  onCheckAgain,
  onReload,
}: DatabaseBlockedMessageProps) {
  // The newer-version block deliberately offers nothing beyond a retry: no
  // wipe and no downgrade.
  const action =
    reason.status === "newer-version"
      ? { label: "Check again", onClick: onCheckAgain }
      : reason.status === "updated-elsewhere"
        ? { label: "Reload", onClick: onReload }
        : null;

  return (
    <main>
      <h1
        style={{
          margin: 0,
          marginBottom: spacing.md,
          fontSize: titleFontSize,
          lineHeight: `${titleLineHeight}px`,
        }}
      >
        storva
      </h1>
      <div
        role="alert"
        style={{
          padding: spacing.md,
          backgroundColor: colors.surface,
          borderRadius: radius.surface,
        }}
      >
        <p style={{ margin: 0 }}>{MESSAGES[reason.status]}</p>
        {reason.status === "failed" && (
          <p
            style={{
              margin: 0,
              marginTop: spacing.sm,
              color: colors.textMuted,
            }}
          >
            Error: {reason.errorName}
          </p>
        )}
      </div>
      {action && (
        <button
          type="button"
          onClick={action.onClick}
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
          {action.label}
        </button>
      )}
    </main>
  );
}
