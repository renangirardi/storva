/** `10 kg`, `12.5 kg`, `1.25 kg`: up to two decimals, trailing zeros dropped. */
export function formatLoadKg(kg: number): string {
  // `+ 0` turns -0 into 0, so it never prints as "-0".
  const rounded = Math.round(kg * 100) / 100 + 0;
  return `${rounded} kg`;
}
