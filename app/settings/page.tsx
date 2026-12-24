import type { Metadata } from "next";
import BackupSection from "@/components/BackupSection";
import MuscleGroupsLinkSection from "@/components/MuscleGroupsLinkSection";
import ScreenNav from "@/components/ScreenNav";
import StorageStatusSection from "@/components/StorageStatusSection";
import { areaTitleStyle } from "@/styles/controls";
import { colors } from "@/styles/tokens";

export const metadata: Metadata = {
  title: "Settings | storva",
};

export default function SettingsPage() {
  return (
    <main>
      <ScreenNav links={[{ href: "/", label: "Home" }]} />
      <h1 style={areaTitleStyle(colors.accentSettings)}>Settings</h1>
      <MuscleGroupsLinkSection />
      <BackupSection />
      <StorageStatusSection />
    </main>
  );
}
