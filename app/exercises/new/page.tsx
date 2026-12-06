import type { Metadata } from "next";
import NewExerciseScreen from "@/components/NewExerciseScreen";
import ScreenNav from "@/components/ScreenNav";
import { areaTitleStyle } from "@/styles/controls";
import { colors } from "@/styles/tokens";

export const metadata: Metadata = {
  title: "New exercise | storva",
};

export default function NewExercisePage() {
  return (
    <main>
      <ScreenNav
        links={[
          { href: "/", label: "Home" },
          { href: "/exercises", label: "Back to exercises" },
        ]}
      />
      <h1 style={areaTitleStyle(colors.accentExercises)}>New exercise</h1>
      <NewExerciseScreen />
    </main>
  );
}
