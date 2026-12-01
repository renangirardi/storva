import { nameKey } from "./nameKey";

/**
 * The key two exercise names are compared by for uniqueness: whitespace and
 * case are folded, accents are not (`Cafe walk` and `Café walk` differ).
 */
export const exerciseNameKey = nameKey;
