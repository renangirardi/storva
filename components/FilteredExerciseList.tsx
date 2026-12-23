"use client";

import { useState } from "react";
import type { Exercise } from "@/lib/domain/exercise";
import { filterExercisesByName } from "@/lib/domain/filterExercisesByName";
import type { MuscleGroup } from "@/lib/domain/muscleGroup";
import { listStyle } from "@/styles/controls";
import ExerciseListItem from "./ExerciseListItem";
import TextField from "./TextField";

export interface FilteredExerciseListProps {
  exercises: readonly Exercise[];
  muscleGroups: readonly MuscleGroup[] | undefined;
  /** Id of the filter field, which may take focus after a delete. */
  filterId: string;
}

/** The name filter and the rows it keeps. */
export default function FilteredExerciseList({
  exercises,
  muscleGroups,
  filterId,
}: FilteredExerciseListProps) {
  const [filter, setFilter] = useState("");
  const visible = filterExercisesByName(exercises, filter);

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
        <ul style={listStyle}>
          {visible.map((exercise) => (
            <ExerciseListItem
              key={exercise.id}
              exercise={exercise}
              muscleGroups={muscleGroups}
            />
          ))}
        </ul>
      )}
    </>
  );
}
