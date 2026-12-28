/* File: elenco.ts | Percorso: src/features/test/elenco.ts | Ultima modifica: 28/12/2026
 * Progetto: SafeBoard | Scopo: elenco del test nell'ordine del Registro (funzione pura). */
import { chiaveNome } from "@/features/alunni/anagrafica";

export type Posto = {
  id: string;
  seat_id: string;
  participant_token: string;
  student_name: string;
  state?: string | null;
};
export type Riga = { nome: string; cf?: string | null; alias?: string };
export type Voce<S> = {
  numero: number | null;
  nome: string;
  cf: string;
  posto: Posto | null;
  scheda: S | null;
  stato: "consegnato" | "attesa_test" | "in_attesa" | "assente";
};

/** `posti`: banchi della seduta, con il nome già ufficiale e il codice fiscale se scelto in Regia. */
export function elencoTest<S extends { participant_token: string; student_name: string }>(
  righe: readonly Riga[],
  posti: readonly (Posto & { cf?: string | null })[],
  schede: readonly S[],
): Voce<S>[] {
  const liberi = new Set(posti);
  const usate = new Set<S>();
  const voce = (numero: number | null, nome: string, cf: string, posto: Posto | null): Voce<S> => {
    const scheda =
      (posto && schede.find((s) => s.participant_token === posto.participant_token)) || null;
    if (scheda) usate.add(scheda);
    const state = posto ? (posto.state ?? "presente") : "assente";
    const stato = scheda
      ? "consegnato"
      : state === "presente"
        ? "attesa_test"
        : state === "attesa"
          ? "in_attesa"
          : "assente";
    return { numero, nome, cf, posto, scheda, stato };
  };
  // Prima chi è collegato per codice fiscale, poi per nome: gli omonimi non si scambiano.
  const scelti = righe.map((r) => posti.find((p) => !!r.cf && p.cf === r.cf));
  scelti.forEach((p) => p && liberi.delete(p));
  const voci = righe.map((r, i) => {
    const nomi = [r.nome, r.alias ?? r.nome].map(chiaveNome);
    const posto =
      scelti[i] ??
      [...liberi].find((p) => !p.cf && nomi.includes(chiaveNome(p.student_name))) ??
      null;
    if (posto) liberi.delete(posto as (typeof posti)[number]);
    return voce(i + 1, r.nome, r.cf ?? "", posto);
  });
  // Nessuno si perde: banchi e schede senza riga in Registro vanno in fondo, senza numero.
  const extra = [...liberi].map((p) => voce(null, p.student_name, p.cf ?? "", p));
  const orfane = schede
    .filter((s) => !usate.has(s))
    .map((s): Voce<S> => ({
      numero: null,
      nome: s.student_name,
      cf: "",
      posto: null,
      scheda: s,
      stato: "consegnato",
    }));
  return [...voci, ...extra, ...orfane];
}
