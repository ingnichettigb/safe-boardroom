/* ==========================================================================
 * Titolo:         emissione.ts
 * Data revisione: 27/12/2026
 * Percorso:       src/features/attestati/emissione.ts
 * Scopo:          Emissione definitiva: la prima volta si memorizza tutto l'attestato,
 *                 le ristampe riproducono l'originale.
 * Modifiche:      Memorizza il ruolo al momento dell'emissione.
 * ========================================================================== */
import { dataIso, ruolo, type Voce } from "./dati";
import type { CorsoAttestato } from "./PaginaAttestato";

/** Ciò che serve per ristampare. L'immagine dell'intestazione è salvata a parte, una volta sola. */
export type Emissione = {
  il: string;
  corso: Omit<CorsoAttestato, "intestazione" | "emessoIl">;
  voce: Pick<Voce, "nome" | "classe" | "posizione" | "totale" | "scheda" | "consegna" | "ruolo">;
  img: string;
};
export type Emessi = Record<string, Emissione>;

const pulito = (cf: string) => cf.replace(/\s+/g, "").toUpperCase();

/** Codice fiscale sotto cui l'alunno ha un attestato emesso, se c'è. */
export function chiaveEmessa(v: Pick<Voce, "nome" | "scheda">, emessi: Emessi): string | null {
  if (v.scheda) return emessi[pulito(v.scheda.fiscal_code)] ? pulito(v.scheda.fiscal_code) : null;
  return Object.keys(emessi).find((k) => emessi[k]!.voce.nome === v.nome) ?? null;
}

/** Mai prima del giorno del test ("gg/mm/aaaa" in ingresso, ora italiana). */
export function primaDelTest(oggiIso: string, consegna: Voce["consegna"]): boolean {
  return !!consegna && dataIso(oggiIso) < dataIso(consegna.submitted_at);
}

/** Chiave breve e stabile per non ripetere la stessa immagine in ogni attestato. */
export function chiaveImmagine(s: string): string {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (Math.imul(h, 31) + s.charCodeAt(i)) | 0;
  return s ? `i${h >>> 0}_${s.length}` : "";
}

export function nuovaEmissione(
  corso: CorsoAttestato,
  v: Voce,
  il: string,
  caricata: string,
): [string, Emissione] {
  const { intestazione: _i, emessoIl: _e, ...resto } = corso;
  const { nome, classe, posizione, totale, scheda, consegna } = v;
  return [
    pulito(scheda!.fiscal_code),
    {
      il,
      corso: resto,
      voce: {
        nome,
        classe,
        posizione,
        totale,
        scheda,
        consegna,
        ruolo: ruolo(corso.kind, v.qualifica ?? classe),
      },
      img: chiaveImmagine(caricata),
    },
  ];
}
