import type { Metadata } from "next";
import HistoryList from "@/components/HistoryList";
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
      <HistoryList />
    </main>
  );
}
