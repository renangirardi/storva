import type { Metadata } from "next";
import NewExerciseScreen from "@/components/NewExerciseScreen";
import ScreenNav from "@/components/ScreenNav";
import { pageTitleStyle } from "@/styles/controls";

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
      <h1 style={pageTitleStyle}>New exercise</h1>
      <NewExerciseScreen />
    </main>
  );
}
