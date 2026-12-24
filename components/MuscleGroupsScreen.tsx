"use client";

import { useAppShell } from "@/hooks/useAppShell";
import { useMuscleGroupLibrary } from "@/hooks/useMuscleGroupList";
import { colors } from "@/styles/tokens";
import MuscleGroupLibrary from "./MuscleGroupLibrary";

/** `/settings/muscle-groups`: the groups once read. Updates live. */
export default function MuscleGroupsScreen() {
  const { db } = useAppShell();
  const library = useMuscleGroupLibrary(db);

  if (!db) {
    return null;
  }
  if (library.status === "failed") {
    return (
      <p role="alert" style={{ margin: 0 }}>
        {"Couldn't load your muscle groups. Reload storva to try again."}
      </p>
    );
  }
  if (library.status === "loading") {
    return (
      <p role="status" style={{ margin: 0, color: colors.textMuted }}>
        Loading...
      </p>
    );
  }
  return <MuscleGroupLibrary db={db} library={library.value} />;
}
