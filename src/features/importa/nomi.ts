/* File: src/features/importa/nomi.ts | Abbinamento email → nome (riusabile per il Test). */
const parole = (s: string) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().match(/[a-z]+/g) ?? [];
const chiave = (s: string) => parole(s).sort().join(" ");

/** Abbina solo quando le parole coincidono e il nome è uno solo; il resto si associa a mano. */
export function abbina(voci: string[], nomi: string[]): (string | null)[] {
  const usati = new Set<string>();
  return voci.map((v) => {
    const k = chiave(v.split("@")[0]!);
    const trovati = nomi.filter((n) => !usati.has(n) && chiave(n) === k);
    if (trovati.length !== 1) return null;
    usati.add(trovati[0]!);
    return trovati[0]!;
  });
}
