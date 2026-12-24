/* ==========================================================================
 * Titolo:         scheda.ts
 * Revisione:      02
 * Data revisione: 24/12/2026
 * Percorso:       src/features/alunni/scheda.ts
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Modifiche:      Luogo e data di nascita obbligatori su richiesta.
 * ========================================================================== */
import { normalizzaAnno } from "./anagrafica";
import { normalizzaClasse } from "./qualifiche/qualifiche";
import { CF_RE, parseData, type AlunnoRiga } from "./importa";

export type SchedaForm = {
  school_year: string;
  class_name: string;
  last_name: string;
  first_name: string;
  fiscal_code: string;
  birth_place: string;
  /** Data nel formato del campo data del browser (aaaa-mm-gg) oppure gg/mm/aaaa. */
  birth_date: string;
  sex: "" | "M" | "F";
};
export type ErroriScheda = Partial<Record<keyof SchedaForm, string>>;

const spazi = (s: string) => s.replace(/\s+/g, " ").trim();

/** `nascitaObbligatoria`: la scheda a mano richiede luogo e data (attestato); l'importazione Excel no. */
export function validaScheda(f: SchedaForm, { nascitaObbligatoria = false } = {}): { ok: true; anno: string; riga: AlunnoRiga } | { ok: false; errori: ErroriScheda } {
  const errori: ErroriScheda = {};
  const anno = normalizzaAnno(f.school_year);
  const cognome = spazi(f.last_name);
  const nome = spazi(f.first_name);
  const classe = normalizzaClasse(spazi(f.class_name));
  const cf = f.fiscal_code.replace(/\s/g, "").toUpperCase();
  const data = f.birth_date.trim() ? parseData(f.birth_date) : null;
  if (!anno) errori.school_year = "Anno scolastico non valido (es. 2026/2027)";
  if (!cognome) errori.last_name = "Scrivi il cognome";
  else if (cognome.length > 80) errori.last_name = "Troppo lungo";
  if (!nome) errori.first_name = "Scrivi il nome";
  else if (nome.length > 80) errori.first_name = "Troppo lungo";
  if (!classe) errori.class_name = "Scrivi la classe";
  else if (classe.length > 30) errori.class_name = "Massimo 30 caratteri";
  if (!CF_RE.test(cf)) errori.fiscal_code = "Servono 16 caratteri (lettere e cifre)";
  if (f.birth_date.trim() && !data) errori.birth_date = "Data non valida";
  if (nascitaObbligatoria && !spazi(f.birth_place)) errori.birth_place = "Scrivi il luogo di nascita";
  if (nascitaObbligatoria && !f.birth_date.trim()) errori.birth_date = "Scrivi la data di nascita";
  if (Object.keys(errori).length || !anno) return { ok: false, errori };
  return {
    ok: true,
    anno,
    riga: {
      class_name: classe,
      last_name: cognome,
      first_name: nome,
      fiscal_code: cf,
      birth_place: spazi(f.birth_place) || null,
      birth_date: data,
      sex: f.sex || null,
      school: null,
    },
  };
}
