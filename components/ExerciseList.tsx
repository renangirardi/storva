"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { useAppShell } from "@/hooks/useAppShell";
import { useExerciseList } from "@/hooks/useExerciseList";
import { filterExercisesByName } from "@/lib/domain/filterExercisesByName";
import { formatExerciseSummary } from "@/lib/domain/formatExerciseSummary";
import { hintTextStyle, iconNameLineStyle } from "@/styles/controls";
import { colors, radius, sizing, spacing } from "@/styles/tokens";
import Icon from "./Icon";
import TextField from "./TextField";

export function exerciseEditHref(id: string): string {
  return `/exercises/edit?id=${encodeURIComponent(id)}`;
}

/** The exercise library, A-Z, with a name filter. Updates live. */
export default function ExerciseList() {
  const { db } = useAppShell();
  const exercises = useExerciseList(db);
  const [filter, setFilter] = useState("");
  const filterId = useId();

  if (exercises.status === "loading") {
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
            <li key={exercise.id}>
              <Link
                href={exerciseEditHref(exercise.id)}
                style={{
                  display: "block",
                  minHeight: sizing.touchTarget,
                  padding: spacing.sm,
                  boxSizing: "border-box",
                  borderRadius: radius.surface,
                  backgroundColor: colors.surface,
                  color: colors.text,
                  textDecoration: "none",
                }}
              >
                <span style={iconNameLineStyle}>
                  <Icon name="exercises" color={colors.accentExercises} />
                  {exercise.name}
                </span>
                <span style={{ ...hintTextStyle, display: "block" }}>
                  {formatExerciseSummary(exercise)}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
