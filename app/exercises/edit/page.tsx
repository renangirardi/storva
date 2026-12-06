import type { Metadata } from "next";
import { Suspense } from "react";
import EditExerciseScreen from "@/components/EditExerciseScreen";
import ScreenNav from "@/components/ScreenNav";
import { areaTitleStyle } from "@/styles/controls";
import { colors } from "@/styles/tokens";

export const metadata: Metadata = {
  title: "Edit exercise | storva",
};

export default function EditExercisePage() {
  return (
    <main>
      <ScreenNav
        links={[
          { href: "/", label: "Home" },
          { href: "/exercises", label: "Back to exercises" },
        ]}
      />
      <h1 style={areaTitleStyle(colors.accentExercises)}>Edit exercise</h1>
      {/* The id comes from the query string, which only exists in the
          browser: this boundary keeps the page prerenderable (and so
          precached for offline use). */}
      <Suspense fallback={null}>
        <EditExerciseScreen />
      </Suspense>
    </main>
  );
}
