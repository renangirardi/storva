import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";

// focus-on-unavailable-controls, criterion 6: a button that becomes
// unavailable while focused uses `aria-disabled` and a guard (UX/Frontend
// Guild), so no component sets the native attribute.

function componentFiles(folder: string): string[] {
  return readdirSync(resolve(folder), { recursive: true, encoding: "utf8" })
    .filter((file) => file.endsWith(".tsx") && !file.endsWith(".test.tsx"))
    .map((file) => join(folder, file));
}

/** `file:line` of every JSX `disabled` attribute in `source`. */
function nativeDisabled(file: string, source: string): string[] {
  const tree = ts.createSourceFile(
    file,
    source,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );
  const found: string[] = [];
  function visit(node: ts.Node) {
    if (ts.isJsxAttribute(node) && node.name.getText() === "disabled") {
      const { line } = tree.getLineAndCharacterOfPosition(node.getStart());
      found.push(`${file}:${line + 1}`);
    }
    ts.forEachChild(node, visit);
  }
  visit(tree);
  return found;
}

describe("native disabled", () => {
  it("is found by this check, and aria-disabled is not (self-check)", () => {
    const source = `const a = <button disabled={busy} />;
const b = <button aria-disabled={busy} />;
const c = <input disabled />;`;

    expect(nativeDisabled("x.tsx", source)).toEqual(["x.tsx:1", "x.tsx:3"]);
  });

  it("is set by no component or page", () => {
    const files = [...componentFiles("components"), ...componentFiles("app")];

    expect(files).toContain(join("components", "ConfirmDialog.tsx"));
    expect(
      files.flatMap((file) => nativeDisabled(file, readFileSync(file, "utf8"))),
    ).toEqual([]);
  });
});
