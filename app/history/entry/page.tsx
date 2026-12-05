import type { Metadata } from "next";
import { Suspense } from "react";
import HistoryEntryScreen from "@/components/HistoryEntryScreen";
import ScreenNav from "@/components/ScreenNav";
import { areaTitleStyle } from "@/styles/controls";
import { colors } from "@/styles/tokens";

export const metadata: Metadata = {
  title: "Past workout | storva",
};

export default function HistoryEntryPage() {
  return (
    <main>
      <ScreenNav
        links={[
          { href: "/", label: "Home" },
          { href: "/history", label: "Back to history" },
        ]}
      />
      <h1 style={areaTitleStyle(colors.accentHistory)}>Past workout</h1>
      {/* The id comes from the query string, which only exists in the
          browser: this boundary keeps the page prerenderable (and so
          precached for offline use). */}
      <Suspense fallback={null}>
        <HistoryEntryScreen />
      </Suspense>
    </main>
  );
}
