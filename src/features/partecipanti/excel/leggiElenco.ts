/** Legge un Excel di partecipanti (stesse colonne dell'elenco alunni). */
import { leggiTabella, type Lettura } from "@/features/alunni/importa";

export async function leggiElenco(file: File): Promise<Lettura> {
  const XLSX = await import("xlsx");
  const wb = XLSX.read(await file.arrayBuffer(), { type: "array", cellDates: true });
  const ws = wb.Sheets[wb.SheetNames[0] ?? ""];
  return leggiTabella(ws ? XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, raw: true, defval: "" }) : []);
}
