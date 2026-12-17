import type { Metadata } from "next";
import { Suspense } from "react";
import HistoryList from "@/components/HistoryList";
import HistoryLoading from "@/components/HistoryLoading";
import ScreenNav from "@/components/ScreenNav";
import { areaTitleStyle } from "@/styles/controls";
import { colors } from "@/styles/tokens";

export const metadata: Metadata = {
  title: "History | storva",
};

export default function HistoryPage() {
  return (
    <main>
      <ScreenNav links={[{ href: "/", label: "Home" }]} />
      <h1 style={areaTitleStyle(colors.accentHistory)}>History</h1>
      {/* The page comes from the query string, which only exists in the
          browser: this boundary keeps the route prerenderable. */}
      <Suspense fallback={<HistoryLoading />}>
        <HistoryList />
      </Suspense>
    </main>
  );
}
