import type { Metadata } from "next";
import ScreenNav from "@/components/ScreenNav";
import SessionScreen from "@/components/SessionScreen";

export const metadata: Metadata = {
  title: "Workout | storva",
};

// A static route with no query string: at most one session is in progress,
// so the screen finds it in the database (architecture 2.1).
export default function SessionPage() {
  return (
    <main>
      <ScreenNav links={[{ href: "/", label: "Home" }]} />
      <SessionScreen />
    </main>
  );
}
