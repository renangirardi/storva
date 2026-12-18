import type { Metadata } from "next";
import ProgressScreen from "@/components/ProgressScreen";
import ScreenNav from "@/components/ScreenNav";
import { areaTitleStyle } from "@/styles/controls";
import { colors } from "@/styles/tokens";

export const metadata: Metadata = {
  title: "Progress | storva",
};

export default function ProgressPage() {
  return (
    <main>
      <ScreenNav links={[{ href: "/", label: "Home" }]} />
      <h1 style={areaTitleStyle(colors.accentProgress)}>Progress</h1>
      <ProgressScreen />
    </main>
  );
}
