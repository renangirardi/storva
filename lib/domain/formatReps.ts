/** `1 rep`, otherwise `<n> reps`. */
export function formatReps(reps: number): string {
  return reps === 1 ? "1 rep" : `${reps} reps`;
}
