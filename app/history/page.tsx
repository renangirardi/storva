import type { Metadata } from "next";
import HistoryList from "@/components/HistoryList";
import ScreenNav from "@/components/ScreenNav";
import { pageTitleStyle } from "@/styles/controls";

export const metadata: Metadata = {
  title: "History | storva",
};

export default function HistoryPage() {
  return (
    <main>
      <ScreenNav links={[{ href: "/", label: "Home" }]} />
      <h1 style={pageTitleStyle}>History</h1>
      <HistoryList />
    </main>
  );
}
