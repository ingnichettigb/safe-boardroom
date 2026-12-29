/* ==========================================================================
 * Titolo:         test-corso.ts
 * Revisione:      02
 * Data revisione: 29/12/2026
 * Percorso:       src/features/registro/test-corso.ts
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Descrizione:    Test di tutte le sedute per il PDF del Registro (solo calcoli).
 * Modifiche:      Restituisce anche la consegna migliore di ogni persona, per il superamento.
 * ========================================================================== */
import { chiaveNome } from "@/features/alunni/anagrafica";
import type { Scheda } from "@/features/test/db";
import type { PersonaTest } from "./superamento";

export type Posto = { session_id: string; participant_token: string; student_name: string };
export type Identita = { session_id: string; participant_token: string; fiscal_code: string };
export type TestCorso = { schede: Scheda[]; mancanti: string[]; persone: PersonaTest[] };

type Persona = {
  cf: string | undefined;
  nomi: Set<string>;
  /** seduta → telefono: nella stessa seduta due telefoni sono due persone (omonimi). */
  telefoni: Map<string, string>;
  nome: string;
  schede: Scheda[];
};

const voto = (s: Scheda) => s.score / (s.correct.length || 1);
/** La consegna migliore; a parità vale la più recente. */
const migliore = (a: Scheda, b: Scheda) =>
  voto(b) - voto(a) || b.submitted_at.localeCompare(a.submitted_at);
const alfabetico = (a: string, b: string) => a.localeCompare(b, "it", { sensitivity: "base" });

/**
 * Una riga per persona: la consegna migliore fra tutte le sedute, oppure il nome fra i
 * mancanti se era presente e non ha consegnato. La persona si riconosce dal telefono nella
 * seduta, poi dal codice fiscale; senza codice fiscale, dal nome fra sedute diverse.
 */
export function testDelCorso(
  schede: readonly Scheda[],
  presenti: readonly Posto[],
  identita: readonly Identita[],
): TestCorso {
  const telefono = (x: { session_id: string; participant_token: string }) =>
    `${x.session_id}|${x.participant_token}`;
  const cfDi = new Map(identita.map((i) => [telefono(i), i.fiscal_code.trim().toUpperCase()]));
  const persone: Persona[] = [];

  const registra = (x: Posto): Persona => {
    const cf = cfDi.get(telefono(x)) || undefined;
    const nome = chiaveNome(x.student_name);
    const libera = (p: Persona) => {
      const t = p.telefoni.get(x.session_id);
      return t === undefined || t === x.participant_token;
    };
    const p =
      persone.find((q) => q.telefoni.get(x.session_id) === x.participant_token) ??
      (cf ? persone.find((q) => q.cf === cf) : undefined) ??
      persone.find((q) => (!cf || !q.cf) && q.nomi.has(nome) && libera(q));
    const persona: Persona = p ?? {
      cf,
      nomi: new Set<string>(),
      telefoni: new Map<string, string>(),
      nome: x.student_name,
      schede: [],
    };
    if (!p) persone.push(persona);
    persona.cf ??= cf;
    persona.nomi.add(nome);
    persona.telefoni.set(x.session_id, x.participant_token);
    return persona;
  };

  for (const s of schede) registra(s).schede.push(s);
  // Prima i posti di chi ha consegnato: portano il nome eventualmente corretto in Presenze.
  const consegnati = new Set(schede.map(telefono));
  for (const p of presenti) if (consegnati.has(telefono(p))) registra(p);
  for (const p of presenti) if (!consegnati.has(telefono(p))) registra(p);

  return {
    persone: persone
      .filter((p) => p.schede.length)
      .map((p) => {
        const s = [...p.schede].sort(migliore)[0]!;
        return { cf: p.cf, nomi: [...p.nomi], score: s.score, domande: s.correct.length };
      }),
    schede: persone
      .flatMap((p) => [...p.schede].sort(migliore).slice(0, 1))
      .sort((a, b) => alfabetico(a.student_name, b.student_name)),
    mancanti: persone
      .filter((p) => !p.schede.length)
      .map((p) => p.nome)
      .sort(alfabetico),
  };
}
