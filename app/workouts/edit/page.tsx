import type { Metadata } from "next";
import { Suspense } from "react";
import EditWorkoutScreen from "@/components/EditWorkoutScreen";
import ScreenNav from "@/components/ScreenNav";
import { areaTitleStyle } from "@/styles/controls";
import { colors } from "@/styles/tokens";

export const metadata: Metadata = {
  title: "Edit workout | storva",
};

export default function EditWorkoutPage() {
  return (
    <main>
      <ScreenNav
        links={[
          { href: "/", label: "Home" },
          { href: "/workouts", label: "Back to workouts" },
        ]}
      />
      <h1 style={areaTitleStyle(colors.accentWorkouts)}>Edit workout</h1>
      {/* The id comes from the query string, which only exists in the
          browser: this boundary keeps the page prerenderable (and so
          precached for offline use). */}
      <Suspense fallback={null}>
        <EditWorkoutScreen />
      </Suspense>
    </main>
  );
}
