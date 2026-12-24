/* ==========================================================================
 * Titolo:         ordine.ts
 * Revisione:      02
 * Data revisione: 24/12/2026
 * Percorso:       src/features/registro/ordine.ts
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Modifiche:      Foglio assenti con il numero di posizione nel registro.
 * ========================================================================== */
/** Registro presenze: ordine delle righe, ore spuntate ed esiti. Funzioni pure. */
import { chiaveNome, chiaveTesto } from "@/features/alunni/anagrafica";

export type Iscritto = { cf: string; nome: string; classe: string };
export type Presenza = { student_name: string; student_class?: string | null };
export type RigaReg = { key: string; nome: string; classe: string | null; iscritto: boolean; giorno: number };
export type Scelta = "presente" | "assente" | "parziale";
export type Salvato = {
  confermati?: number;
  righe?: RigaReg[];
  ore?: Record<string, Record<string, boolean[]>>;
  esiti?: Record<string, { scelta: Scelta; giorni?: boolean[] }>;
  sostituzioni?: { esce: Iscritto; entra: string }[];
  blocchi?: unknown;
  attestati?: unknown;
};

const alfabetico = (a: RigaReg, b: RigaReg) => a.nome.localeCompare(b.nome, "it", { sensitivity: "base" });

/** `base` è l'ordine senza subentri (quello che si salva); `righe` è quello che si stampa. */
export function ordinaRegistro(iscritti: readonly Iscritto[], giorni: readonly (readonly Presenza[])[], s: Salvato) {
  const confermati = s.confermati ?? 0;
  const sost = s.sostituzioni ?? [];
  const base = (s.righe ?? []).filter((r) => r.giorno < confermati);
  const entrati = new Set(sost.map((x) => chiaveNome(x.entra)));
  const elenco = [...iscritti, ...sost.map((x) => x.esce).filter((e) => !iscritti.some((i) => i.cf === e.cf))];
  const nomiIscritti = new Set(elenco.map((i) => chiaveNome(i.nome)));
  const gia = (nome: string) => base.some((r) => chiaveNome(r.nome) === chiaveNome(nome));

  for (let g = confermati; g < Math.max(giorni.length, confermati + 1); g++) {
    const nuovi: RigaReg[] = g === confermati
      ? elenco.filter((i) => !base.some((r) => r.key === i.cf) && !gia(i.nome) && !entrati.has(chiaveNome(i.nome)))
          .map((i) => ({ key: i.cf, nome: i.nome, classe: i.classe || null, iscritto: true, giorno: g }))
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
    const omonimi = righe.filter((x) => chiaveNome(x.nome) === chiaveNome(r.nome)).length > 1;
    const ore = indici.map((g) => {
      const presente = (giorni[g] ?? []).some((p) => chiaveNome(p.student_name) === chiaveNome(r.nome)
        && (!omonimi || chiaveTesto(p.student_class ?? "") === chiaveTesto(r.classe ?? "")));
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
  return { esiti, svolti, assenti };
}
