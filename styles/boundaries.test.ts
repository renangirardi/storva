import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

// ui-palette-refresh criterion 3: `textMuted` is a text colour and is under
// the role a boundary needs, so no `border*` style property may use it.

const ROOT = join(__dirname, "..");
const SCANNED = ["app", "components", "styles"];

/** Every `border*` property value in `source` that reads `textMuted`. */
function textMutedBorders(source: string): string[] {
  const properties = source.matchAll(/\bborder[A-Za-z]*\s*:\s*([^,;\n]*)/g);
  return [...properties]
    .filter(([, value]) => value.includes("textMuted"))
    .map(([property]) => property.trim());
}

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      return sourceFiles(path);
    }
    return /\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name)
      ? [path]
      : [];
  });
}

describe("component boundaries (ui-palette-refresh criterion 3)", () => {
  it("finds no textMuted in a border property under app/, components/ or styles/", () => {
    const offenders = SCANNED.flatMap((dir) =>
      sourceFiles(join(ROOT, dir)),
    ).flatMap((file) =>
      textMutedBorders(readFileSync(file, "utf8")).map(
        (match) => `${relative(ROOT, file)}: ${match}`,
      ),
    );

    expect(offenders).toEqual([]);
  });

  it("scans the files that draw boundaries, so an empty result is not vacuous", () => {
    const files = SCANNED.flatMap((dir) => sourceFiles(join(ROOT, dir))).map(
      (file) => relative(ROOT, file).replaceAll("\\", "/"),
    );

    expect(files).toEqual(
      expect.arrayContaining([
        "styles/controls.ts",
        "components/ConfirmDialog.tsx",
        "components/ExercisePicker.tsx",
        "components/UpdateBanner.tsx",
        "components/SessionSetRow.tsx",
        "components/SessionProgressBar.tsx",
      ]),
    );
  });

  it.each([
    ["border", "border: `1px solid ${colors.textMuted}`,"],
    ["borderTop", "borderTop: `1px solid ${colors.textMuted}`,"],
    ["borderColor", "borderColor: colors.textMuted,"],
  ])("detects textMuted in %s", (_property, line) => {
    expect(textMutedBorders(line)).toHaveLength(1);
  });

  it("ignores textMuted as a text colour and borderStrong as a boundary", () => {
    expect(
      textMutedBorders(
        "color: colors.textMuted,\nborder: `1px solid ${colors.borderStrong}`,",
      ),
    ).toEqual([]);
  });
});
