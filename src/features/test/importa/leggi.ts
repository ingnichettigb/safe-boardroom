/* File: src/features/test/importa/leggi.ts | Confronta il file di Google Moduli con le domande del programma. */
export type RigaTest = { voce: string; nome: string; answers: number[] };
type Quesito = { testo: string; opzioni: readonly string[] };
/** Risposta del file scritta diversamente: `scelta` è la risposta del programma (da 1), 0 se da scegliere. */
export type Dubbio = { id: string; domanda: number; testo: string; scelta: number };

const parole = (x: string) => x.normalize("NFD").toLowerCase().match(/[a-z0-9]{2,}/g) ?? [];
/** Propone solo se una sola risposta contiene quasi tutte le parole del file. */
const proposta = (testo: string, opzioni: readonly string[]) => {
  const p = parole(testo);
  const punti = opzioni.map((o) => { const q = new Set(parole(o)); return p.filter((w) => q.has(w)).length / (p.length || 1); });
  const max = Math.max(...punti);
  return max >= 0.8 && punti.filter((x) => x === max).length === 1 ? punti.indexOf(max) + 1 : 0;
};

const s = (x: unknown) => String(x ?? "").trim();
/** Solo lettere e cifre, senza il prefisso «7 [4]». */
const chiave = (x: unknown) =>
  s(x).replace(/^\d+\s*\[\d+\]\s*/, "").normalize("NFD").toLowerCase().replace(/[^a-z0-9]/g, "");

export function leggiTest(tabella: unknown[][], domande: readonly Quesito[], scelte: Record<string, number> = {}) {
  const [testa = [], ...righe] = tabella.filter((r) => r.some((c) => s(c)));
  const titoli = Array.from(testa, chiave);
  const email = titoli.findIndex((t) => t.includes("mail"));
  const nome = titoli.findIndex((t) => t.includes("cognome"));
  if (email < 0 && nome < 0) throw new Error("Manca la colonna dell'email o del nome.");
  const colonne = domande.map((d) => titoli.indexOf(chiave(d.testo)));
  const assenti = colonne.flatMap((c, i) => (c < 0 ? [i + 1] : []));
  if (assenti.length) throw new Error(`Nel file non trovo le domande n. ${assenti.join(", ")} del programma.`);
  const dubbi = new Map<string, Dubbio>();
  const lette: RigaTest[] = righe.map((r) => ({
    voce: s(r[email >= 0 ? email : nome]),
    nome: s(r[nome >= 0 ? nome : email]),
    answers: domande.map((d, i) => {
      const testo = s(r[colonne[i]!]);
      const data = chiave(testo);
      if (!data) return 0;
      const n = d.opzioni.findIndex((o) => chiave(o) === data) + 1;
      if (n) return n;
      const id = `${i}|${data}`;
      const scelta = scelte[id] ?? proposta(testo, d.opzioni);
      dubbi.set(id, { id, domanda: i, testo, scelta });
      return scelta;
    }),
  }));
  return { righe: lette, dubbi: [...dubbi.values()] };
}
