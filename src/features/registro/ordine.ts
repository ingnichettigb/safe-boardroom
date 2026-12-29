/* ==========================================================================
 * Titolo:         ordine.ts
 * Revisione:      06
 * Data revisione: 29/12/2026
 * Percorso:       src/features/registro/ordine.ts
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Modifiche:      Il registro salva anche l'esito dell'interrogazione di recupero.
 * ========================================================================== */
/** Registro presenze: ordine delle righe, ore spuntate ed esiti. Funzioni pure. */
import { chiaveClasse, chiaveNome } from "@/features/alunni/anagrafica";

/** `alias`: nome usato prima della correzione in anagrafica, serve ancora a riconoscere le presenze. */
export type Iscritto = { cf: string; nome: string; classe: string; alias?: string };
export type Presenza = { student_name: string; student_class?: string | null; /** Codice fiscale scelto dal formatore (omonimi). */ cf?: string | null };
export type RigaReg = { key: string; nome: string; classe: string | null; iscritto: boolean; giorno: number; alias?: string; cf?: string | null };
export type Scelta = "presente" | "assente" | "parziale";
export type Salvato = {
  confermati?: number;
  righe?: RigaReg[];
  ore?: Record<string, Record<string, boolean[]>>;
  esiti?: Record<string, { scelta: Scelta; giorni?: boolean[] }>;
  sostituzioni?: { esce: Iscritto; entra: string }[];
  blocchi?: unknown;
  attestati?: unknown;
  /** Attestati emessi (per codice fiscale) e immagini di intestazione usate. */
  emessi?: unknown;
  intestazioniEmesse?: Record<string, string>;
  /** Testi degli argomenti scritti per questo corso. */
  testiArgomenti?: Record<string, string>;
  elencoArgomenti?: number;
  /** Chi è sotto il 70% al test: deciso dopo l'interrogazione. */
  recupero?: Record<string, "promosso" | "bocciato">;
};

const alfabetico = (a: RigaReg, b: RigaReg) => a.nome.localeCompare(b.nome, "it", { sensitivity: "base" });

/** `base` è l'ordine senza subentri (quello che si salva); `righe` è quello che si stampa. */
export function ordinaRegistro(iscritti: readonly Iscritto[], giorni: readonly (readonly Presenza[])[], s: Salvato) {
  const confermati = s.confermati ?? 0;
  const sost = s.sostituzioni ?? [];
  const base = (s.righe ?? []).filter((r) => r.giorno < confermati);
  const entrati = new Set(sost.map((x) => chiaveNome(x.entra)));
  const elenco = [...iscritti, ...sost.map((x) => x.esce).filter((e) => !iscritti.some((i) => i.cf === e.cf))];
  const nomiIscritti = new Set(elenco.flatMap((i) => [i.nome, ...(i.alias ? [i.alias] : [])].map(chiaveNome)));
  const gia = (nome: string) => base.some((r) => chiaveNome(r.nome) === chiaveNome(nome));

  for (let g = confermati; g < Math.max(giorni.length, confermati + 1); g++) {
    const nuovi: RigaReg[] = g === confermati
      ? elenco.filter((i) => !base.some((r) => r.key === i.cf) && !gia(i.nome) && !(i.alias && gia(i.alias)) && !entrati.has(chiaveNome(i.nome)))
          .map((i) => ({ key: i.cf, nome: i.nome, classe: i.classe || null, iscritto: true, giorno: g, ...(i.alias ? { alias: i.alias } : {}) }))
      : [];
    const aggiunti: RigaReg[] = [];
    for (const p of giorni[g] ?? []) {
      const k = chiaveNome(p.student_name);
      if (!k || nomiIscritti.has(k) || entrati.has(k) || gia(p.student_name) || aggiunti.some((r) => r.key === k)) continue;
      aggiunti.push({ key: k, nome: p.student_name.trim().toUpperCase(), classe: p.student_class ?? null, iscritto: false, giorno: g });
    }
    // Primo giorno: iscritti e poi aggiunti. Nei giorni dopo i nuovi vanno tutti in coda, in ordine alfabetico.
    if (g === 0) base.push(...nuovi.sort(alfabetico), ...aggiunti.sort(alfabetico));
    else base.push(...[...nuovi, ...aggiunti].sort(alfabetico));
  }

  const righe = [...base];
  for (const { esce, entra } of sost) {
    const i = righe.findIndex((r) => r.key === esce.cf);
    if (i < 0) continue;
    const classe = giorni.flat().find((p) => chiaveNome(p.student_name) === chiaveNome(entra))?.student_class ?? null;
    righe[i] = { key: chiaveNome(entra), nome: entra, classe, iscritto: false, giorno: righe[i]!.giorno };
  }
  return { base, righe };
}

export const oreGiorno = (oreCorso: number, g: number) => Math.max(0, Math.min(4, oreCorso - g * 4));

export type EsitoRiga = {
  ore: boolean[][];
  perse: number;
  frequentate: number;
  /** Oltre il 10% di assenze: decide il formatore. */
  oltre: boolean;
  esito: Scelta | "da_decidere";
  asterisco: boolean;
  giorniRiconosciuti: boolean[];
  oreRiconosciute: number;
};

export function valuta(righe: readonly RigaReg[], giorni: readonly (readonly Presenza[])[], nGiorni: number, oreCorso: number, s: Salvato, perGiorno?: readonly number[]) {
  const indici = Array.from({ length: nGiorni }, (_, g) => g);
  const svolti = indici.map((g) => (giorni[g]?.length ?? 0) > 0 || Object.values(s.ore ?? {}).some((o) => o[g]?.some(Boolean)));
  const esiti = righe.map((r): EsitoRiga => {
    const gemelli = righe.filter((x) => chiaveNome(x.nome) === chiaveNome(r.nome));
    const chiavi = [r.nome, ...(r.alias ? [r.alias] : [])].map(chiaveNome);
    const classe = chiaveClasse(r.classe ?? "");
    const classiDiverse = new Set(gemelli.map((x) => chiaveClasse(x.classe ?? ""))).size > 1;
    // Omonimi: nessuno è presente in automatico finché le registrazioni sono meno delle persone possibili.
    const quanti = classiDiverse ? gemelli.filter((x) => chiaveClasse(x.classe ?? "") === classe).length : gemelli.length;
    const ore = indici.map((g) => {
      const trovate = (giorni[g] ?? []).filter((p) => chiavi.includes(chiaveNome(p.student_name)));
      const mio = r.cf ?? r.key;
      const assegnate = new Set(gemelli.map((x) => x.cf ?? x.key));
      // Chi è stato scelto in Regia vale solo per la sua riga; le altre presenze restano da attribuire.
      const libere = trovate.filter((p) => !(p.cf && assegnate.has(p.cf))
        && (!classiDiverse || chiaveClasse(p.student_class ?? "") === classe)).length;
      const occupati = gemelli.filter((x) => (!classiDiverse || chiaveClasse(x.classe ?? "") === classe)
        && trovate.some((p) => p.cf === (x.cf ?? x.key))).length;
      const presente = trovate.some((p) => p.cf === mio) || (libere > 0 && libere >= quanti - occupati);
      return Array.from({ length: perGiorno?.[g] ?? oreGiorno(oreCorso, g) }, (_, k) => s.ore?.[r.key]?.[g]?.[k] ?? presente);
    });
    const fatte = ore.map((o) => o.filter(Boolean).length);
    const frequentate = fatte.reduce((a, b) => a + b, 0);
    const perse = indici.reduce((a, g) => a + (svolti[g] ? ore[g]!.length - fatte[g]! : 0), 0);
    const mai = svolti.some(Boolean) && frequentate === 0;
    const oltre = !mai && perse > oreCorso * 0.1 + 1e-9;
    const scelta = s.esiti?.[r.key];
    const esito = mai ? "assente" : oltre ? (scelta?.scelta ?? "da_decidere") : "presente";
    // Attestato parziale: si riconoscono giornate intere (di partenza quelle complete).
    const giorniRiconosciuti = indici.map((g) => esito === "presente" ? !!svolti[g]
      : esito === "parziale" ? (scelta?.giorni?.[g] ?? (!!svolti[g] && fatte[g] === ore[g]!.length)) : false);
    const oreRiconosciute = esito === "presente" ? oreCorso
      : indici.reduce((a, g) => a + (giorniRiconosciuti[g] ? ore[g]!.length : 0), 0);
    const nSvolti = svolti.filter(Boolean).length;
    const nPresente = indici.filter((g) => svolti[g] && fatte[g]! > 0).length;
    return { ore, perse, frequentate, oltre, esito, asterisco: nPresente > 0 && nPresente < nSvolti, giorniRiconosciuti, oreRiconosciute };
  });
  const assenti = indici.map((g) => righe.flatMap((r, i) => (svolti[g] && !esiti[i]!.ore[g]!.some(Boolean) ? [`${i + 1}. ${r.nome}`] : [])));
  for (const x of s.sostituzioni ?? []) assenti[0]?.push(`${x.esce.nome} (mai presentato, sostituito da ${x.entra})`);
  // Omonimi ancora da risolvere: meno righe spuntate che registrazioni con quel nome.
  const omonimiAperti = [...new Set(righe.map((r) => chiaveNome(r.nome)))].flatMap((k) => {
    const posti = righe.flatMap((r, i) => (chiaveNome(r.nome) === k ? [i] : []));
    if (posti.length < 2) return [];
    const aperto = indici.some((g) => {
      const registrati = (giorni[g] ?? []).filter((p) => chiaveNome(p.student_name) === k).length;
      const spuntati = posti.filter((i) => esiti[i]!.ore[g]!.some(Boolean)).length;
      return spuntati < Math.min(registrati, posti.length);
    });
    return aperto ? [{ nome: righe[posti[0]!]!.nome, posti }] : [];
  });
  return { esiti, svolti, assenti, omonimiAperti };
}
