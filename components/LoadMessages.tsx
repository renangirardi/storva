import { colors } from "@/styles/tokens";

export function LoadingMessage() {
  return (
    <p role="status" style={{ margin: 0, color: colors.textMuted }}>
      Loading...
    </p>
  );
}

/** `what` completes "Couldn't load ...", e.g. "this exercise". */
export function LoadFailedMessage({ what }: { what: string }) {
  return (
    <p role="alert" style={{ margin: 0 }}>
      {`Couldn't load ${what}. Reload storva to try again.`}
    </p>
  );
}
