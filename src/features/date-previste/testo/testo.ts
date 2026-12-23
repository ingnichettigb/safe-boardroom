/** Date previste (aaaa-mm-gg, vuota = non ancora decisa) in formato italiano. */
export const dataIt = (iso: string | null | undefined) => (iso ? iso.split("-").reverse().join("/") : "");
export function testoDate(date: readonly string[] | null | undefined): string {
  if (!date?.some(Boolean)) return "";
  if (date.length === 1) return `Data prevista: ${dataIt(date[0])}`;
  return `Date previste: ${date.map((d, i) => `${i + 1}ª ${dataIt(d) || "da definire"}`).join(" · ")}`;
}
