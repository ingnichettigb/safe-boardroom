/* ==========================================================================
 * Titolo:         excel.ts
 * Revisione:      01
 * Data revisione: 23/12/2026 19:45
 * Percorso:       src/features/test/gestione/excel.ts
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Descrizione:    Esportazione e importazione delle domande in Excel.
 * Modifiche:      Prima emissione.
 * ========================================================================== */
import * as XLSX from "xlsx";

export type Voce = { testo: string; opzioni: string[]; esatta: number; attiva: boolean };

export function esporta(voci: Voce[], nome: string) {
  const righe = voci.map((v) => ({
    Domanda: v.testo,
    ...Object.fromEntries([0, 1, 2, 3].map((i) => [`Risposta ${i + 1}`, v.opzioni[i] ?? ""])),
    Esatta: v.esatta || "",
    Attiva: v.attiva ? "SI" : "NO",
  }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(righe), "Domande");
  XLSX.writeFile(wb, `test_${nome}.xlsx`);
}

export async function importa(file: File): Promise<Voce[]> {
  const wb = XLSX.read(await file.arrayBuffer());
  const righe = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[wb.SheetNames[0]!]!);
  const s = (x: unknown) => String(x ?? "").trim();
  return righe.filter((r) => s(r["Domanda"])).map((r) => ({
    testo: s(r["Domanda"]),
    opzioni: [1, 2, 3, 4].map((i) => s(r[`Risposta ${i}`])).filter(Boolean),
    esatta: Number(r["Esatta"]) || 0,
    attiva: s(r["Attiva"]).toUpperCase() !== "NO",
  }));
}
