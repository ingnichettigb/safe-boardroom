/**
 * File:        sedute.ts
 * Percorso:    src/features/registro/sedute.ts
 * Ultima mod.: 20/12/2026
 * Scopo:       Corsi a due sedute (Specifico): unione dei presenti delle due sedute, asterisco per chi è presente a una sola, assenti, data della seduta.
 */
import { chiaveNome, nomeCompleto, type AlunnoClasse } from "@/features/alunni/anagrafica";
import { arrivalQuarter } from "@/features/presenze/aula";

const alfabetico = (a: string, b: string) => a.localeCompare(b, "it", { sensitivity: "base" });

export type UnioneSedute = {
  /** Nomi dell'elenco del registro, in ordine alfabetico. */
  nomi: string[];
  /** Nomi presenti a una sola delle due sedute (solo quando le sedute sono due). */
  asterischi: string[];
  /** Assenti di ogni seduta, in ordine alfabetico. */
  assenti: [string[], string[]];
  /** Presenti che non si trovano nell'anagrafica (nome lasciato come scritto). */
  nonAbbinati: string[];
};

/**
 * Unisce i presenti di una o due sedute. Chi è in anagrafica prende il nome ufficiale COGNOME NOME.
 * `classe` vuota = nessuna anagrafica: gli assenti sono allora solo chi era presente all'altra seduta.
 * `tuttaLaClasse` mette in elenco anche chi non è mai stato presente.
 */
export function unisciSedute(seduta1: readonly string[], seduta2: readonly string[] | null, classe: readonly AlunnoClasse[], tuttaLaClasse: boolean): UnioneSedute {
  const ufficiali = new Map<string, string>();
  for (const a of classe) {
    const k = chiaveNome(`${a.last_name} ${a.first_name}`);
    if (!ufficiali.has(k)) ufficiali.set(k, nomeCompleto(a));
  }
  const nonAbbinati: string[] = [];
  const nomiPerChiave = new Map<string, string>(ufficiali);
  const raccogli = (presenti: readonly string[]) => {
    const chiavi = new Set<string>();
    for (const p of presenti) {
      const k = chiaveNome(p);
      if (!k) continue;
      chiavi.add(k);
      if (!ufficiali.has(k) && !nomiPerChiave.has(k)) {
        nomiPerChiave.set(k, p.trim().toUpperCase());
        nonAbbinati.push(p.trim());
      }
    }
    return chiavi;
  };
  const p1 = raccogli(seduta1);
  const p2 = seduta2 ? raccogli(seduta2) : null;

  const inElenco = new Set<string>([...p1, ...(p2 ?? [])]);
  if (tuttaLaClasse) for (const k of ufficiali.keys()) inElenco.add(k);
  const nome = (k: string) => nomiPerChiave.get(k) ?? k.toUpperCase();
  const ordina = (chiavi: Iterable<string>) => [...chiavi].map(nome).sort(alfabetico);

  const universo = new Set<string>([...ufficiali.keys(), ...p1, ...(p2 ?? [])]);
  const assenti = (presenti: Set<string> | null) => (presenti ? ordina([...universo].filter((k) => !presenti.has(k))) : []);
  const asterischi = p2 ? [...inElenco].filter((k) => p1.has(k) !== p2.has(k)) : [];

  return {
    nomi: ordina(inElenco),
    asterischi: ordina(asterischi),
    assenti: [assenti(p1), assenti(p2)],
    nonAbbinati,
  };
}

const due = (n: number) => String(n).padStart(2, "0");
/** Data della seduta "gg/mm/aaaa": il giorno del primo arrivo registrato, altrimenti quello di creazione della sessione. */
export function dataSeduta(arrivi: readonly string[], creataIl: string): string {
  const primo = arrivi.map((a) => arrivalQuarter(a).getTime()).sort((a, b) => a - b)[0];
  const d = new Date(primo ?? creataIl);
  return `${due(d.getDate())}/${due(d.getMonth() + 1)}/${d.getFullYear()}`;
}

/** Testo dell'elenco assenti per il foglio del registro: un nome per riga. */
export const righeAssenti = (nomi: readonly string[]) => nomi.join("\n");

/** "Specifico · seduta 2", "Base" o vuoto per le sessioni senza tipo: la riga che accompagna classe e codice corso. */
export function etichettaCorso(s: { course_kind?: string | null; sitting?: number | null }): string {
  if (s.course_kind === "base") return "Base";
  if (s.course_kind === "evacuazione") return "Evacuazione";
  if (s.course_kind === "specifico") return `Specifico · seduta ${s.sitting === 2 ? 2 : 1}`;
  return "";
}
