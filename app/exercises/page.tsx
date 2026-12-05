import type { Metadata } from "next";
import Link from "next/link";
import ExerciseList from "@/components/ExerciseList";
import ScreenNav from "@/components/ScreenNav";
import { areaTitleStyle, primaryLinkButtonStyle } from "@/styles/controls";
import { colors, spacing } from "@/styles/tokens";

export const metadata: Metadata = {
  title: "Exercises | storva",
};

export default function ExercisesPage() {
  return (
    <main>
      <ScreenNav links={[{ href: "/", label: "Home" }]} />
      <h1 style={areaTitleStyle(colors.accentExercises)}>Exercises</h1>
      <p style={{ margin: 0, marginBottom: spacing.md }}>
        <Link href="/exercises/new" style={primaryLinkButtonStyle}>
          New exercise
        </Link>
      </p>
      <ExerciseList />
    </main>
  );
}
