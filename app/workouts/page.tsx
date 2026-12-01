import type { Metadata } from "next";
import Link from "next/link";
import ScreenNav from "@/components/ScreenNav";
import WorkoutList from "@/components/WorkoutList";
import { pageTitleStyle, primaryLinkButtonStyle } from "@/styles/controls";
import { spacing } from "@/styles/tokens";

export const metadata: Metadata = {
  title: "Workouts | storva",
};

export default function WorkoutsPage() {
  return (
    <main>
      <ScreenNav links={[{ href: "/", label: "Home" }]} />
      <h1 style={pageTitleStyle}>Workouts</h1>
      <p style={{ margin: 0, marginBottom: spacing.md }}>
        <Link href="/workouts/new" style={primaryLinkButtonStyle}>
          New workout
        </Link>
      </p>
      <WorkoutList />
    </main>
  );
}
