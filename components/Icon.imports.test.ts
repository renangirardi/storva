import { readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { describe, expect, it } from "vitest";

// ui-icons-navigation criterion 1: `components/Icon.tsx` is the only file
// that imports `lucide-react`, by named imports only, so unused icons stay
// out of the bundle.

const ROOT = join(__dirname, "..");
const SCANNED = ["app", "components", "hooks", "lib", "styles"];
const ICON_FILE = "components/Icon.tsx";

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

/** Every module specifier from `lucide-react` (or a subpath) in `source`. */
function lucideSpecifiers(source: string): string[] {
  const pattern =
    /(?:\bfrom\s*|\bimport\s*\(?\s*|\brequire\s*\(\s*)["'](lucide-react(?:\/[^"']*)?)["']/g;
  return [...source.matchAll(pattern)].map(([, specifier]) => specifier);
}

/** Whether `source` has a namespace import (`import * as X`) of lucide-react. */
function hasLucideNamespaceImport(source: string): boolean {
  return /\bimport\s+(?:type\s+)?\*\s+as\s+\w+\s+from\s*["']lucide-react["']/.test(
    source,
  );
}

/** Whether `source` names lucide's dynamic loader. */
function usesLucideDynamic(source: string): boolean {
  return /lucide-react\/dynamic|dynamicIconImports/.test(source);
}

const files = SCANNED.flatMap((dir) => sourceFiles(join(ROOT, dir))).map(
  (path) => ({
    name: relative(ROOT, path).split(sep).join("/"),
    source: readFileSync(path, "utf8"),
  }),
);

describe("lucide-react import boundary (ui-icons-navigation criterion 1)", () => {
  it("imports lucide-react only in components/Icon.tsx", () => {
    const importers = files
      .filter(({ source }) => lucideSpecifiers(source).length > 0)
      .map(({ name }) => name);

    expect(importers).toEqual([ICON_FILE]);
  });

  it("imports lucide-react in Icon.tsx by name: no import *, no lucide-react/dynamic, no dynamicIconImports", () => {
    const icon = files.find(({ name }) => name === ICON_FILE);

    expect(icon).toBeDefined();
    expect(lucideSpecifiers(icon!.source)).toEqual(["lucide-react"]);
    expect(hasLucideNamespaceImport(icon!.source)).toBe(false);
    expect(usesLucideDynamic(icon!.source)).toBe(false);
  });

  it("lists lucide-react under package.json dependencies, not devDependencies", () => {
    const pkg = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8"));

    expect(pkg.dependencies["lucide-react"]).toEqual(expect.any(String));
    expect(pkg.devDependencies?.["lucide-react"]).toBeUndefined();
  });

  it("scans the app, components, hooks, lib and styles trees (boundary: the scan is not empty)", () => {
    for (const dir of SCANNED) {
      expect(files.some(({ name }) => name.startsWith(`${dir}/`))).toBe(true);
    }
  });
});

describe("lucide import detectors (failure cases)", () => {
  it("finds a static, a subpath, a dynamic and a require import of lucide-react", () => {
    expect(
      lucideSpecifiers(
        [
          'import { House } from "lucide-react";',
          "import { Pencil } from 'lucide-react/icons/pencil';",
          'const icons = await import("lucide-react/dynamic");',
          'const lucide = require("lucide-react");',
        ].join("\n"),
      ),
    ).toEqual([
      "lucide-react",
      "lucide-react/icons/pencil",
      "lucide-react/dynamic",
      "lucide-react",
    ]);
  });

  it("does not mistake another package or prose for a lucide-react import", () => {
    expect(
      lucideSpecifiers(
        'import x from "lucide-reactive";\n// lucide-react is great\n',
      ),
    ).toEqual([]);
  });

  it("flags import * as Icons from lucide-react", () => {
    expect(
      hasLucideNamespaceImport('import * as Icons from "lucide-react";'),
    ).toBe(true);
    expect(
      hasLucideNamespaceImport('import { House } from "lucide-react";'),
    ).toBe(false);
  });

  it("flags lucide-react/dynamic and dynamicIconImports", () => {
    expect(
      usesLucideDynamic('import { DynamicIcon } from "lucide-react/dynamic";'),
    ).toBe(true);
    expect(
      usesLucideDynamic('import { dynamicIconImports } from "lucide-react";'),
    ).toBe(true);
    expect(usesLucideDynamic('import { House } from "lucide-react";')).toBe(
      false,
    );
  });
});
