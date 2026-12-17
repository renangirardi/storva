import { colors } from "@/styles/tokens";

/** `/history`'s loading state, also the `Suspense` fallback of the route. */
export default function HistoryLoading() {
  return (
    <p role="status" style={{ margin: 0, color: colors.textMuted }}>
      Loading...
    </p>
  );
}
