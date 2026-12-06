import type { Metadata } from "next";
import Link from "next/link";
import Icon from "@/components/Icon";
import ScreenNav from "@/components/ScreenNav";
import WorkoutList from "@/components/WorkoutList";
import { areaTitleStyle, primaryLinkButtonStyle } from "@/styles/controls";
import { colors, spacing } from "@/styles/tokens";

export const metadata: Metadata = {
  title: "Workouts | storva",
};

export default function WorkoutsPage() {
  return (
    <main>
      <ScreenNav links={[{ href: "/", label: "Home" }]} />
      <h1 style={areaTitleStyle(colors.accentWorkouts)}>Workouts</h1>
      <p style={{ margin: 0, marginBottom: spacing.md }}>
        <Link href="/workouts/new" style={primaryLinkButtonStyle}>
          <Icon name="add" />
          New workout
        </Link>
      </p>
      <WorkoutList />
    </main>
  );
}
