"use client";

import { useAppShell } from "@/hooks/useAppShell";
import { useExerciseLibrary } from "@/hooks/useExerciseList";
import { useMuscleGroupList } from "@/hooks/useMuscleGroupList";
import { colors } from "@/styles/tokens";
import ExerciseLibrary from "./ExerciseLibrary";
import { exerciseEditHref } from "./ExerciseListItem";

export { exerciseEditHref };

/** The exercise library once it has been read. Updates live. */
export default function ExerciseList() {
  const { db } = useAppShell();
  const library = useExerciseLibrary(db);
  const muscleGroups = useMuscleGroupList(db);

  if (
    !db ||
    library.status === "loading" ||
    muscleGroups.status === "loading"
  ) {
    return (
      <p role="status" style={{ margin: 0, color: colors.textMuted }}>
        Loading...
      </p>
    );
  }
  if (library.status === "failed") {
    return (
      <p role="alert" style={{ margin: 0 }}>
        {"Couldn't load your exercises. Reload storva to try again."}
      </p>
    );
  }
  return (
    <ExerciseLibrary
      db={db}
      library={library.value}
      muscleGroups={
        muscleGroups.status === "ready" ? muscleGroups.value : undefined
      }
    />
  );
}
