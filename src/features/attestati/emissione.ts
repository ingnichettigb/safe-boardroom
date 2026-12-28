/* ==========================================================================
 * Titolo:         emissione.ts
 * Data revisione: 28/12/2026
 * Percorso:       src/features/attestati/emissione.ts
 * Scopo:          Emissione definitiva: la prima volta si memorizza tutto l'attestato,
 *                 le ristampe riproducono l'originale.
 * Modifiche:      28/12/2026 - Conteggio delle stampe e avviso di ristampa.
 * ========================================================================== */
import { dataIso, ruolo, type Voce } from "./dati";
import type { CorsoAttestato } from "./PaginaAttestato";

/** Ciò che serve per ristampare. L'immagine dell'intestazione è salvata a parte, una volta sola. */
export type Emissione = {
  il: string;
  corso: Omit<CorsoAttestato, "intestazione" | "emessoIl">;
  voce: Pick<Voce, "nome" | "classe" | "posizione" | "totale" | "scheda" | "consegna" | "ruolo">;
  img: string;
  /** Quante volte è stata avviata la stampa; manca finché non si stampa. */
  stampe?: number;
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

const volte = (n: number) => (n === 1 ? "1 volta" : `${n} volte`);

/** "Stampato 2 volte", oppure vuoto se non è mai stato stampato. */
export function etichettaStampe(e: Pick<Emissione, "stampe"> | undefined): string {
  return e?.stampe ? `Stampato ${volte(e.stampe)}` : "";
}

/** Domanda di conferma prima di ristampare; null se nessuno della lista è già stato stampato. */
export function avvisoRistampa(lista: readonly { nome: string; stampe: number }[]): string | null {
  const gia = lista.filter((x) => x.stampe > 0);
  if (!gia.length) return null;
  const fine = "Vuoi stampare comunque?";
  if (gia.length === 1 && lista.length === 1)
    return `Hai già stampato l'attestato di ${gia[0]!.nome} ${volte(gia[0]!.stampe)}.\n${fine}`;
  const righe = gia.slice(0, 15).map((x) => `${x.nome}: ${volte(x.stampe)}`);
  if (gia.length > 15) righe.push(`… e altri ${gia.length - 15}`);
  return [`Hai già stampato ${gia.length} di questi ${lista.length} attestati:`, ...righe, fine].join("\n");
}

/** Una stampa in più per ogni codice fiscale indicato. */
export function conStampa(emessi: Emessi, chiavi: readonly string[]): Emessi {
  const out = { ...emessi };
  for (const k of chiavi) {
    const e = out[k];
    if (e) out[k] = { ...e, stampe: (e.stampe ?? 0) + 1 };
  }
  return out;
}
