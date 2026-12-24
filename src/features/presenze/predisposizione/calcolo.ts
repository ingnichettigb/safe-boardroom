/* ==========================================================================
 * Titolo:         calcolo.ts
 * Revisione:      01
 * Data revisione: 24/12/2026
 * Percorso:       src/features/presenze/predisposizione/calcolo.ts
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Modifiche:      Presenze: triangolini, tutti presenti/assenti/in attesa, cambio banco da QR.
 * ========================================================================== */
/** Banchi "Previsto": solo calcolo, niente React e niente database. I posti azzurri non si salvano mai. */
import { chiaveNome, chiaveTesto } from "@/features/alunni/anagrafica";
import { isPresente, visibleSeats, type Occupant } from "../aula";

export type Previsto = { fiscal_code: string; last_name: string; first_name: string; class_name: string; absent?: boolean };
type Presente = Pick<Occupant, "id" | "seat_id" | "student_name" | "student_class" | "created_at" | "state">;
/** `elenco` dice se gli iscritti sono cambiati: in quel caso si ridispone da capo. */
export type Memoria = { elenco: string; posti: ReadonlyMap<string, string> };

const it = new Intl.Collator("it", { sensitivity: "base" });
const chiaveDi = (p: Previsto) => chiaveNome(`${p.last_name} ${p.first_name}`);

export function calcolaPosti(iscritti: readonly Previsto[], presenti: readonly Presente[], nascosti: readonly string[], memoria?: Memoria) {
  const ordinati = [...iscritti].sort((a, b) => it.compare(a.last_name, b.last_name) || it.compare(a.first_name, b.first_name));
  const elenco = ordinati.map((p) => p.fiscal_code).sort().join("|");
  const visibili = visibleSeats(nascosti);
  const posti = new Map(memoria?.elenco === elenco ? memoria.posti : ordinati.slice(0, visibili.length).map((p, i) => [p.fiscal_code, visibili[i]!]));

  const verdi = new Set(presenti.map((o) => o.seat_id));
  const azzurro = (banco: string) => [...posti].find(([, b]) => b === banco)?.[0];
  const libero = (banco: string) => visibili.includes(banco) && !verdi.has(banco) && !azzurro(banco);
  const sposta = (cf: string, preferito?: string) => {
    const nuovo = preferito && libero(preferito) ? preferito : visibili.find(libero);
    if (nuovo) posti.set(cf, nuovo); else posti.delete(cf);
  };

  const arrivati = new Set<string>();
  const aggiunti = new Set<string>();
  const doppioni = new Set<string>();
  const presentiCf = new Set<string>();
  for (const o of [...presenti].sort((a, b) => a.created_at.localeCompare(b.created_at))) {
    const chiave = chiaveNome(o.student_name);
    const omonimi = ordinati.filter((p) => chiaveDi(p) === chiave);
    const liberi = omonimi.filter((p) => !arrivati.has(p.fiscal_code));
    const chi = liberi.find((p) => chiaveTesto(p.class_name) === chiaveTesto(o.student_class ?? "")) ?? liberi[0];
    let lasciato: string | undefined;
    if (chi) {
      arrivati.add(chi.fiscal_code);
      if (isPresente(o)) presentiCf.add(chi.fiscal_code);
      lasciato = posti.get(chi.fiscal_code);
      posti.delete(chi.fiscal_code);
    } else if (omonimi.length) {
      // Stesso iscritto registrato due volte: si segnalano entrambe le registrazioni.
      doppioni.add(o.id);
      presenti.filter((x) => chiaveNome(x.student_name) === chiave).forEach((x) => doppioni.add(x.id));
    } else aggiunti.add(o.id);
    const occupante = azzurro(o.seat_id);
    if (occupante) { posti.delete(occupante); sposta(occupante, lasciato); }
  }
  // Banco spento, iscritto senza banco o tornato assente: primo posto libero.
  for (const p of ordinati) {
    if (arrivati.has(p.fiscal_code)) continue;
    const banco = posti.get(p.fiscal_code);
    if (banco && visibili.includes(banco) && !verdi.has(banco)) continue;
    posti.delete(p.fiscal_code);
    sposta(p.fiscal_code);
  }

  const perCf = new Map(ordinati.map((p) => [p.fiscal_code, p]));
  const aggiuntiPresenti = presenti.filter((o) => aggiunti.has(o.id) && isPresente(o)).length;
  return {
    memoria: { elenco, posti } as Memoria,
    previsti: new Map([...posti].map(([cf, banco]) => [banco, perCf.get(cf)!])),
    senzaBanco: ordinati.filter((p) => !arrivati.has(p.fiscal_code) && !posti.has(p.fiscal_code)),
    mancanti: ordinati.filter((p) => !presentiCf.has(p.fiscal_code)),
    aggiunti: ordinati.length ? aggiunti : new Set<string>(),
    doppioni,
    contatori: { iscritti: ordinati.length, presenti: presentiCf.size + aggiuntiPresenti, assenti: ordinati.length - presentiCf.size, aggiunti: ordinati.length ? aggiunti.size : 0 },
  };
}

/** Dove va un presente se si spegne il suo banco: prima un banco vuoto, altrimenti uno azzurro. Null se l'aula è piena. */
export function bancoPerSpostamento(da: string, nascosti: readonly string[], verdi: readonly string[], azzurri: ReadonlySet<string>): string | null {
  const candidati = visibleSeats(nascosti).filter((b) => b !== da && !verdi.includes(b));
  return candidati.find((b) => !azzurri.has(b)) ?? candidati[0] ?? null;
}
