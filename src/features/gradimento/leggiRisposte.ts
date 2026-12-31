/* File: src/features/gradimento/leggiRisposte.ts | File di Google Moduli o celle incollate. */
export type Riga = { voce: string; answers: number[]; reasons: Record<string, string> };

const s = (x: unknown) => String(x ?? "").trim();
/** «3 - Abbastanza», «3» oppure lettera del foglio su carta (A = 4, D = 1). */
const voto = (x: unknown) => {
  const m = s(x).match(/^([1-4]|[A-D])(\s*$|\s*-)/i)?.[1]?.toUpperCase();
  return !m ? 0 : "ABCD".includes(m) ? 4 - "ABCD".indexOf(m) : Number(m);
};

export function leggiRisposte(tabella: unknown[][], quante: number): Riga[] {
  const [testa = [], ...righe] = tabella.filter((r) => r.some((c) => s(c)));
  const titoli = Array.from(testa, (t) => s(t).toLowerCase());
  const col = (t: string) => titoli.findIndex((x) => x.includes(t));
  const email = col("mail");
  const cognome = titoli.indexOf("cognome");
  const nome = titoli.indexOf("nome");
  if (email < 0 && cognome < 0) throw new Error("Manca la colonna dell'email o del cognome.");
  const voti = titoli.flatMap((t, i) =>
    t !== "punteggio" && righe.length && righe.every((r) => voto(r[i])) ? [i] : []);
  if (voti.length !== quante)
    throw new Error(`Trovate ${voti.length} colonne di voti complete, ne servono ${quante}.`);
  return righe.map((r) => ({
    voce: email >= 0 ? s(r[email]) : `${s(r[cognome])} ${s(r[nome])}`,
    answers: voti.map((i) => voto(r[i])),
    reasons: Object.fromEntries(voti.flatMap((i, n) => {
      const testo = voti.includes(i + 1) ? "" : s(r[i + 1]).slice(0, 500);
      return testo && voto(r[i]) <= 2 ? [[String(n + 1), testo]] : [];
    })),
  }));
}
