import type { Metadata } from "next";
import MuscleGroupsScreen from "@/components/MuscleGroupsScreen";
import ScreenNav from "@/components/ScreenNav";
import { areaTitleStyle } from "@/styles/controls";
import { colors } from "@/styles/tokens";

export const metadata: Metadata = {
  title: "Muscle groups | storva",
};

export default function MuscleGroupsPage() {
  return (
    <main>
      <ScreenNav
        links={[
          { href: "/", label: "Home" },
          { href: "/settings", label: "Back to settings" },
        ]}
      />
      <h1 style={areaTitleStyle(colors.accentSettings)}>Muscle groups</h1>
      <MuscleGroupsScreen />
    </main>
  );
}
