// @vitest-environment node
import { quotePath } from "./quotePath.mts";

describe("quotePath", () => {
  it.each([
    ["leaves a bare path alone", "app/a-b_1.ts", "app/a-b_1.ts"],
    ["single-quotes a space", "two words.ts", "'two words.ts'"],
    ["single-quotes a `$`, kept literal", "$id.ts", "'$id.ts'"],
    ["double-quotes a single quote alone", "it's.ts", `"it's.ts"`],
    [
      "asks for hand quoting of a single quote with `$`",
      "it's $1.ts",
      "<quote for your shell: it's $1.ts>",
    ],
    [
      "double-quotes a typographic single quote",
      "it\u2019s.ts",
      '"it\u2019s.ts"',
    ],
    ["single-quotes a typographic double quote", "\u201Ca.ts", "'\u201Ca.ts'"],
    [
      "asks for hand quoting of both typographic quotes",
      "\u2019\u201C.ts",
      "<quote for your shell: \u2019\u201C.ts>",
    ],
  ])("%s", (_, path, quoted) => {
    expect(quotePath(path)).toBe(quoted);
  });
});
