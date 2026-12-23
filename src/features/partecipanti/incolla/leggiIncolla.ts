/** Righe incollate da Excel: Cognome, Nome, Classe, Codice fiscale, Luogo di nascita, Data di nascita. */
import { leggiTabella, type AlunnoRiga, type Lettura } from "@/features/alunni/importa";

const COLONNE = ["cognome", "nome", "classe", "codice fiscale", "luogo di nascita", "data di nascita"];

/** Il sesso si ricava dal codice fiscale: per le donne al giorno di nascita si somma 40. */
export function sessoDaCf(cf: string): "M" | "F" | null {
  const giorno = Number(cf.slice(9, 11));
  return giorno >= 1 && giorno <= 31 ? "M" : giorno >= 41 && giorno <= 71 ? "F" : null;
}

const maiuscolo = (a: AlunnoRiga): AlunnoRiga => ({
  ...a,
  last_name: a.last_name.toLocaleUpperCase("it"),
  first_name: a.first_name.toLocaleUpperCase("it"),
  birth_place: a.birth_place?.toLocaleUpperCase("it") ?? null,
  sex: a.sex ?? sessoDaCf(a.fiscal_code),
});

export function leggiIncolla(testo: string): Lettura {
  // Excel separa le celle con la tabulazione; in mancanza si accettano ";" o almeno due spazi.
  const righe = testo.split(/\r?\n/).map((r) => r.split(r.includes("\t") ? "\t" : r.includes(";") ? ";" : / {2,}/));
  const conIntestazione = righe.slice(0, 20).some((r) => r.some((c) => c.trim().toLowerCase() === "cognome"));
  const letto = leggiTabella(conIntestazione ? righe : [COLONNE, ...righe]);
  if (!letto.ok) return letto;
  return {
    ...letto,
    alunni: letto.alunni.map(maiuscolo),
    // Senza intestazioni i numeri di riga devono essere quelli del testo incollato.
    errori: conIntestazione ? letto.errori : letto.errori.map((e) => ({ ...e, riga: e.riga - 1 })),
  };
}
