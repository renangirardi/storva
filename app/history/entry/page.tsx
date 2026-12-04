import type { Metadata } from "next";
import { Suspense } from "react";
import HistoryEntryScreen from "@/components/HistoryEntryScreen";
import ScreenNav from "@/components/ScreenNav";
import { pageTitleStyle } from "@/styles/controls";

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
      <h1 style={pageTitleStyle}>Past workout</h1>
      {/* The id comes from the query string, which only exists in the
          browser: this boundary keeps the page prerenderable (and so
          precached for offline use). */}
      <Suspense fallback={null}>
        <HistoryEntryScreen />
      </Suspense>
    </main>
  );
}
