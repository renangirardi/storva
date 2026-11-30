import { colors } from "@/styles/tokens";

export default function LoadingScreen() {
  return (
    <main aria-busy="true">
      <p role="status" style={{ margin: 0, color: colors.textMuted }}>
        Loading...
      </p>
    </main>
  );
}
