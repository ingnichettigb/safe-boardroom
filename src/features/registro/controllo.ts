/* ==========================================================================
 * Titolo:         controllo.ts
 * Revisione:      02
 * Data revisione: 24/12/2026
 * Percorso:       src/features/registro/controllo.ts
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Modifiche:      Usa la persona scelta in Regia tra gli omonimi.
 * ========================================================================== */
import { alunniDellaClasse, chiaveClasse, chiaveNome, nomeCompleto } from "@/features/alunni/anagrafica";
import type { Iscritto, Presenza, RigaReg } from "./ordine";

export type SchedaAnagrafica = {
  id: string; class_name: string; last_name: string; first_name: string;
  fiscal_code: string; birth_place: string | null; birth_date: string | null;
};

const chiaveDi = (a: SchedaAnagrafica) => chiaveNome(`${a.last_name} ${a.first_name}`);

/** Schede possibili per un nome: prima la classe scritta, poi quella del corso, poi tutto l'anno. */
export function candidati<T extends SchedaAnagrafica>(anagrafica: readonly T[], nome: string, classeScritta?: string | null, classeCorso?: string | null): T[] {
  const k = chiaveNome(nome);
  const tutti = anagrafica.filter((a) => chiaveDi(a) === k);
  if (tutti.length < 2) return tutti;
  for (const classe of [classeScritta, classeCorso]) {
    const c = chiaveClasse(classe ?? "");
    const nella = c ? tutti.filter((a) => chiaveClasse(a.class_name) === c) : [];
    if (nella.length) return nella;
  }
  return tutti;
}

/** "Tutta la classe": la chiave resta il nome (spunte già salvate); solo gli omonimi usano il codice fiscale. */
export function riservaClasse(anagrafica: readonly SchedaAnagrafica[], classe: string): Iscritto[] {
  const elenco = alunniDellaClasse(anagrafica, classe);
  return elenco.map((a) => ({
    cf: elenco.filter((x) => chiaveDi(x) === chiaveDi(a)).length > 1 ? a.fiscal_code : chiaveDi(a),
    nome: nomeCompleto(a),
    classe: a.class_name,
  }));
}

/** Prepara iscritti e presenze con i nomi ufficiali e aggiunge una riga per ogni omonimo non in Partecipanti. */
export function conAnagrafica(iscritti: readonly Iscritto[], giorni: readonly (readonly Presenza[])[], anagrafica: readonly SchedaAnagrafica[], classeCorso: string) {
  const ufficiali: Iscritto[] = iscritti.map((i) => {
    const trovati = candidati(anagrafica, i.nome, i.classe, classeCorso);
    const scheda = anagrafica.find((a) => a.fiscal_code === i.cf) ?? (trovati.length === 1 ? trovati[0] : undefined);
    if (!scheda) return i;
    const nome = nomeCompleto(scheda);
    return chiaveNome(nome) === chiaveNome(i.nome) ? { ...i, nome } : { ...i, nome, alias: i.nome };
  });
  const noti = new Set(ufficiali.flatMap((i) => [i.nome, ...(i.alias ? [i.alias] : [])].map(chiaveNome)));
  const possibili = new Map<string, Map<string, SchedaAnagrafica>>();
  const collegati = new Map<string, SchedaAnagrafica>();
  const presenze = giorni.map((giorno) => giorno.map((p) => {
    const k = chiaveNome(p.student_name);
    const scelta = p.cf ? anagrafica.find((a) => a.fiscal_code === p.cf) : undefined;
    const trovati = scelta ? [scelta] : candidati(anagrafica, p.student_name, p.student_class, classeCorso);
    // La persona scelta in Regia ha sempre la sua riga, anche se l'omonimo è già nei Partecipanti.
    if (scelta && anagrafica.filter((a) => chiaveDi(a) === chiaveDi(scelta)).length > 1) {
      if (!ufficiali.some((i) => i.cf === scelta.fiscal_code)) collegati.set(scelta.fiscal_code, scelta);
    } else if (trovati.length && !noti.has(k)) {
      const schede = possibili.get(k) ?? new Map<string, SchedaAnagrafica>();
      trovati.forEach((a) => schede.set(a.fiscal_code, a));
      possibili.set(k, schede);
    }
    return trovati.length ? { ...p, student_name: nomeCompleto(trovati[0]!) } : p;
  }));
  const incerti = [...possibili.values()].filter((m) => m.size > 1).flatMap((m) => [...m.values()]);
  const omonimi = [...new Map([...incerti, ...collegati.values()].map((a) => [a.fiscal_code, a])).values()]
    .map((a) => ({ cf: a.fiscal_code, nome: nomeCompleto(a), classe: a.class_name }));
  return { iscritti: [...ufficiali, ...omonimi], presenze };
}

/** La scheda di una riga del registro, oppure le possibili se non si può decidere. */
export function schedeDiRiga<T extends SchedaAnagrafica>(r: RigaReg, anagrafica: readonly T[], classeCorso: string): T[] {
  const certa = anagrafica.find((a) => a.fiscal_code === r.key);
  return certa ? [certa] : candidati(anagrafica, r.nome, r.classe, classeCorso);
}

/** Nome ufficiale e codice fiscale sulle righe, anche quelle già confermate. La chiave non cambia. */
export function righeUfficiali(righe: readonly RigaReg[], anagrafica: readonly SchedaAnagrafica[], classeCorso: string): RigaReg[] {
  return righe.map((r) => {
    const schede = schedeDiRiga(r, anagrafica, classeCorso);
    const scheda = schede.length === 1 ? schede[0]! : null;
    const cfPartecipante = r.iscritto && /^[A-Z0-9]{16}$/.test(r.key) ? r.key : null;
    if (!scheda) return { ...r, cf: cfPartecipante };
    const nome = nomeCompleto(scheda);
    return { ...r, nome, cf: scheda.fiscal_code, ...(chiaveNome(nome) === chiaveNome(r.nome) ? {} : { alias: r.nome }) };
  });
}

const CAMPI = [["last_name", "Cognome"], ["first_name", "Nome"], ["fiscal_code", "Codice fiscale"], ["birth_place", "Luogo di nascita"], ["birth_date", "Data di nascita"]] as const;
export const campiMancanti = (a: SchedaAnagrafica): string[] => CAMPI.filter(([k]) => !a[k]?.trim()).map(([, nome]) => nome);

export type Problema<T> = { riga: RigaReg; scheda: T | null; testo: string; omonimo: boolean };

/** Solo le righe da sistemare. */
export function controlla<T extends SchedaAnagrafica>(righe: readonly RigaReg[], anagrafica: readonly T[], classeCorso: string): Problema<T>[] {
  return righe.flatMap((riga): Problema<T>[] => {
    const schede = schedeDiRiga(riga, anagrafica, classeCorso);
    if (!schede.length) return [{ riga, scheda: null, testo: "Non in anagrafica", omonimo: false }];
    if (schede.length > 1) return [{ riga, scheda: null, testo: "Omonimo: più schede con questo nome", omonimo: true }];
    const mancanti = campiMancanti(schede[0]!);
    return mancanti.length ? [{ riga, scheda: schede[0]!, testo: `Manca: ${mancanti.join(", ")}`, omonimo: false }] : [];
  });
}
