import type { Metadata } from "next";
import NewWorkoutScreen from "@/components/NewWorkoutScreen";
import ScreenNav from "@/components/ScreenNav";
import { areaTitleStyle } from "@/styles/controls";
import { colors } from "@/styles/tokens";

export const metadata: Metadata = {
  title: "New workout | storva",
};

export default function NewWorkoutPage() {
  return (
    <main>
      <ScreenNav
        links={[
          { href: "/", label: "Home" },
          { href: "/workouts", label: "Back to workouts" },
        ]}
      />
      <h1 style={areaTitleStyle(colors.accentWorkouts)}>New workout</h1>
      <NewWorkoutScreen />
    </main>
  );
}
