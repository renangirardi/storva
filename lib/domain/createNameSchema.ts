import { z } from "zod";
import { normalizeName } from "./normalizeName";

export interface NameSchemaRules {
  maxLength: number;
  requiredMessage: string;
  tooLongMessage: string;
}

/** Counted in code points, so an emoji is one character, not two. */
function characterCount(text: string): number {
  return Array.from(text).length;
}

/**
 * A record name: normalised first, then required and length-checked, so the
 * stored value is always the normalised one.
 */
export function createNameSchema({
  maxLength,
  requiredMessage,
  tooLongMessage,
}: NameSchemaRules) {
  return z
    .string()
    .transform(normalizeName)
    .pipe(
      z
        .string()
        .min(1, { error: requiredMessage })
        .refine((name) => characterCount(name) <= maxLength, {
          error: tooLongMessage,
        }),
    );
}
