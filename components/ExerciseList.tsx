"use client";

import { useId, useState } from "react";
import { useAppShell } from "@/hooks/useAppShell";
import { useExerciseList } from "@/hooks/useExerciseList";
import { filterExercisesByName } from "@/lib/domain/filterExercisesByName";
import { useMuscleGroupList } from "@/hooks/useMuscleGroupList";
import { colors, spacing } from "@/styles/tokens";
import ExerciseListItem, { exerciseEditHref } from "./ExerciseListItem";
import TextField from "./TextField";

export { exerciseEditHref };

/** The exercise library, A-Z, with a name filter. Updates live. */
export default function ExerciseList() {
  const { db } = useAppShell();
  const exercises = useExerciseList(db);
  const muscleGroups = useMuscleGroupList(db);
  const [filter, setFilter] = useState("");
  const filterId = useId();

  if (exercises.status === "loading" || muscleGroups.status === "loading") {
    return (
      <p role="status" style={{ margin: 0, color: colors.textMuted }}>
        Loading...
      </p>
    );
  }
  if (exercises.status === "failed") {
    return (
      <p role="alert" style={{ margin: 0 }}>
        {"Couldn't load your exercises. Reload storva to try again."}
      </p>
    );
  }
  if (exercises.value.length === 0) {
    return <p style={{ margin: 0 }}>No exercises yet.</p>;
  }

  const visible = filterExercisesByName(exercises.value, filter);

  return (
    <>
      <TextField
        id={filterId}
        label="Filter exercises"
        value={filter}
        onChange={setFilter}
      />
      {visible.length === 0 ? (
        <p role="status" style={{ margin: 0 }}>
          {`No exercises match "${filter.trim()}".`}
        </p>
      ) : (
        <ul
          style={{
            display: "flex",
            flexDirection: "column",
            gap: spacing.sm,
            margin: 0,
            padding: 0,
            listStyle: "none",
          }}
        >
          {visible.map((exercise) => (
            <ExerciseListItem
              key={exercise.id}
              exercise={exercise}
              muscleGroups={
                muscleGroups.status === "ready" ? muscleGroups.value : undefined
              }
            />
          ))}
        </ul>
      )}
    </>
  );
}
