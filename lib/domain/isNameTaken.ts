import { nameKey } from "./nameKey";

/**
 * Whether another record in the same store already has `name`. `excludeId` is
 * the record being edited, so renaming `Push day` to `Push Day` is not a
 * clash with itself.
 */
export function isNameTaken(
  records: readonly { id: string; name: string }[],
  name: string,
  excludeId?: string,
): boolean {
  const key = nameKey(name);
  return records.some(
    (record) => record.id !== excludeId && nameKey(record.name) === key,
  );
}
