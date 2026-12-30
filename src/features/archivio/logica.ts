/* File: logica.ts | Percorso: src/features/archivio/logica.ts | 30/12/2026
 * Scopo: corsi svolti, assenti da recuperare e storia di ogni persona. Solo calcolo. */
import { chiaveNome } from "@/features/alunni/anagrafica";
import { seduteDelCorso } from "@/features/registro/use-sedute";
import type { CorsoKind } from "@/features/registro/corsi";
import type { Session as Base } from "@/lib/safeboard";

/** Sessione con la data di archiviazione (colonna di docs/sql/archivio.sql). */
export type Session = Base & { archived_at?: string | null };

export type Iscritto = { session_id: string; last_name: string; first_name: string; class_name: string; absent?: boolean | null };
export type Presenza = { session_id: string; student_name: string };
export type Dati = { sessioni: Session[]; iscritti: Iscritto[]; presenze: Presenza[] };
export type Voce = { nome: string; classe: string; sessione: Session; esito: "presente" | "assente" | "recuperato" | "da fare" };

export const idCorso = (s: Session) => s.first_session_id ?? s.id;
/** Tutte le sedute (non nel Cestino) dello stesso corso. */
export const sedute = (s: Session, tutte: readonly Session[]) =>
  tutte.filter((x) => !x.deleted_at && idCorso(x) === idCorso(s));

const svolta = (s: Session, d: Dati) => !!s.held_date || d.presenze.some((p) => p.session_id === s.id);

/** Archiviabile solo se tutte le sedute previste esistono e sono svolte. */
export function corsoSvolto(s: Session, d: Dati) {
  const gruppo = sedute(s, d.sessioni);
  const previste = s.course_kind ? seduteDelCorso(s.course_kind as CorsoKind) : 1;
  return gruppo.length >= previste && gruppo.every((x) => svolta(x, d));
}

export function storia(d: Dati): Voce[] {
  const vive = new Map(d.sessioni.filter((s) => !s.deleted_at).map((s) => [s.id, s]));
  const presenti = new Set<string>();
  const altrove = new Map<string, Set<string>>();
  const tipo = (s: Session) => `${s.course_kind}|${s.sitting ?? 1}`;
  for (const p of d.presenze) {
    const s = vive.get(p.session_id);
    if (!s) continue;
    const nome = chiaveNome(p.student_name);
    presenti.add(`${s.id}|${nome}`);
    const k = `${tipo(s)}|${nome}`;
    altrove.set(k, (altrove.get(k) ?? new Set()).add(s.id));
  }
  const visti = new Set<string>();
  const voci: Voce[] = [];
  for (const i of d.iscritti) {
    const s = vive.get(i.session_id);
    if (!s) continue;
    const nome = `${i.last_name} ${i.first_name}`;
    const k = chiaveNome(nome);
    visti.add(`${s.id}|${k}`);
    const esito = presenti.has(`${s.id}|${k}`) && !i.absent ? "presente"
      : !svolta(s, d) ? "da fare"
      : [...(altrove.get(`${tipo(s)}|${k}`) ?? [])].some((id) => id !== s.id) ? "recuperato" : "assente";
    voci.push({ nome, classe: i.class_name, sessione: s, esito });
  }
  // Presenti che non erano in elenco.
  for (const p of d.presenze) {
    const s = vive.get(p.session_id);
    if (s && !visti.has(`${s.id}|${chiaveNome(p.student_name)}`))
      voci.push({ nome: p.student_name, classe: s.class_name ?? "", sessione: s, esito: "presente" });
  }
  return voci;
}

export const daRecuperare = (s: Session, d: Dati) =>
  storia(d).filter((v) => v.esito === "assente" && idCorso(v.sessione) === idCorso(s));
