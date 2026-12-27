// Printed commands are pasted into sh (Git Bash too) or PowerShell, where only
// single quotes keep `$` and backticks literal. PowerShell also reads typographic
// quotes as quotes.
const BARE = /^[\w./-]+$/;
const SINGLE_QUOTES = /['\u2018-\u201B]/;
const UNSAFE_IN_DOUBLE_QUOTES = /["$`\\!\u201C-\u201E]/;

export function quotePath(path: string): string {
  if (BARE.test(path)) return path;
  if (!SINGLE_QUOTES.test(path)) return `'${path}'`;
  if (!UNSAFE_IN_DOUBLE_QUOTES.test(path)) return `"${path}"`;
  // No one spelling means the same in both shells.
  return `<quote for your shell: ${path}>`;
}
