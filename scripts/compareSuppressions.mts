/** A file's entry in `eslint-suppressions.json`. */
export type Suppressions = Record<string, { count: number }>;

export interface LintMessage {
  ruleId: string | null;
  severity: number;
  line?: number;
  column?: number;
  message: string;
  /** Present when `eslint --fix` can correct it. */
  fix?: object;
}

function countByRule(messages: readonly LintMessage[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const { ruleId, severity } of messages) {
    if (severity !== 2 || ruleId === null) continue;
    counts.set(ruleId, (counts.get(ruleId) ?? 0) + 1);
  }
  return counts;
}

/** The errors the file's entry does not cover. Warnings are never returned. */
export function unsuppressedErrors(
  messages: readonly LintMessage[],
  entry: Suppressions,
): LintMessage[] {
  const counts = countByRule(messages);
  return messages.filter(({ ruleId, severity }) => {
    if (severity !== 2) return false;
    // A parse error has no rule and can't be suppressed.
    if (ruleId === null) return true;
    return (counts.get(ruleId) ?? 0) > (entry[ruleId]?.count ?? 0);
  });
}

/** Rules suppressed more often than they now occur: CI fails on those too. */
export function unusedSuppressions(
  messages: readonly LintMessage[],
  entry: Suppressions,
): string[] {
  const counts = countByRule(messages);
  return Object.keys(entry).filter(
    (rule) => (counts.get(rule) ?? 0) < entry[rule].count,
  );
}
