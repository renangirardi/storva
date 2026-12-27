// Source texts the pre-commit hook tests stage.

export const CLEAN = "export const a = 1;\n";
export const BAD_FORMAT = "export const a   =  1;\n";
export const THIS_ALIAS = "@typescript-eslint/no-this-alias";

/** Formatted, with one `no-this-alias` error per name. */
export function aliasing(...names: string[]): string {
  return names
    .map(
      (name) =>
        `export function ${name}(this: unknown) {\n` +
        "  const self = this;\n  return self;\n}\n",
    )
    .join("");
}

export function suppressionsFor(...paths: string[]): string {
  const entry = { [THIS_ALIAS]: { count: 1 } };
  return JSON.stringify(Object.fromEntries(paths.map((p) => [p, entry])));
}
