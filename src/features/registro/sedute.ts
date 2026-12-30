/**
 * File:        sedute.ts
 * Percorso:    src/features/registro/sedute.ts
 * Ultima mod.: 30/12/2026
 * Scopo:       Corsi a due sedute (Specifico): unione dei presenti delle due sedute, asterisco per chi è presente a una sola, assenti, data della seduta.
 * Modifica:    30/12/2026 - Corso specifico 4 ore (specifico_4h).
 *                 28/12/2026 - Corso Integrazione per cambio sede o mansione (FAI004).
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
 * Unisce i presenti di tutte le sedute. Chi è in anagrafica prende il nome ufficiale COGNOME NOME.
 * `classe` vuota = nessuna anagrafica: gli assenti sono allora solo chi era presente all'altra seduta.
 * `tuttaLaClasse` mette in elenco anche chi non è mai stato presente.
 */
export function unisciPresenze(sedute: readonly (readonly string[])[], classe: readonly AlunnoClasse[], tuttaLaClasse: boolean): Omit<UnioneSedute, "assenti"> & { assenti: string[][] } {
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
  const presenze = sedute.map(raccogli);

  const inElenco = new Set<string>(presenze.flatMap((p) => [...p]));
  const universo = new Set<string>([...ufficiali.keys(), ...inElenco]);
  if (tuttaLaClasse) for (const k of ufficiali.keys()) inElenco.add(k);
  const nome = (k: string) => nomiPerChiave.get(k) ?? k.toUpperCase();
  const ordina = (chiavi: Iterable<string>) => [...chiavi].map(nome).sort(alfabetico);
  // Asterisco: presente ad almeno una seduta ma non a tutte.
  const asterischi = [...inElenco].filter((k) => {
    const n = presenze.filter((p) => p.has(k)).length;
    return n > 0 && n < presenze.length;
  });

  return {
    nomi: ordina(inElenco),
    asterischi: ordina(asterischi),
    assenti: presenze.map((p) => ordina([...universo].filter((k) => !p.has(k)))),
    nonAbbinati,
  };
}

export function unisciSedute(seduta1: readonly string[], seduta2: readonly string[] | null, classe: readonly AlunnoClasse[], tuttaLaClasse: boolean): UnioneSedute {
  const u = unisciPresenze(seduta2 ? [seduta1, seduta2] : [seduta1], classe, tuttaLaClasse);
  return { ...u, assenti: [u.assenti[0] ?? [], u.assenti[1] ?? []] };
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
  if (s.course_kind === "specifico_4h") return "Specifico 4 ore";
  if (s.course_kind === "evacuazione") return "Evacuazione";
  if (s.course_kind === "specifico") return `Specifico · seduta ${s.sitting === 2 ? 2 : 1}`;
  if (s.course_kind === "aggiornamento_specifico") return `Aggiornamento specifico · seduta ${s.sitting === 2 ? 2 : 1}`;
  if (s.course_kind === "aggiornamento_preposti") return `Aggiornamento preposti · seduta ${s.sitting === 2 ? 2 : 1}`;
  if (s.course_kind === "integrazione") return "Integrazione sede/mansione";
  if (s.course_kind === "preposti") return `Preposti · seduta ${s.sitting ?? 1}`;
  return "";
}
