/* ==========================================================================
 * Titolo:         email-assenti.ts
 * Revisione:      02
 * Data revisione: 29/12/2026
 * Percorso:       src/lib/email-assenti.ts
 * Progetto:       SafeBoard (ingnichettigb/safe-boardroom)
 * Modifiche:      Aggiunta chiusura "Cordialmente," e firma "Ing. Nichetti GB" in fondo all'email.
 * ========================================================================== */
/** Email con gli assenti: testo proposto (il formatore lo può cambiare) e controllo dei campi. */
import { z } from "zod";

export const DESTINATARIO = "ingnichettigb@gmail.com";
export const emailAssenti = z.object({
  sessionId: z.string().uuid(),
  to: z.string().trim().email().max(200),
  subject: z.string().trim().min(1).max(200),
  text: z.string().trim().min(1).max(20000),
});

type Corso = { code: string; title: string | null; class_name: string | null };
type Nome = { last_name: string; first_name: string; class_name: string };

export function bozzaAssenti(s: Corso, assenti: readonly Nome[], data: Date) {
  const giorno = data.toLocaleDateString("it-IT", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
  const elenco = [...assenti]
    .sort(
      (a, b) =>
        a.last_name.localeCompare(b.last_name, "it") ||
        a.first_name.localeCompare(b.first_name, "it"),
    )
    .map((a, i) => `${i + 1}. ${a.last_name} ${a.first_name} (${a.class_name})`);
  const corso = senzaRipetizioni([s.title, s.class_name, s.code]);
  const intro =
    assenti.length === 1 ? "risulta assente:" : `risultano assenti ${assenti.length} alunni:`;
  const chi = assenti.length === 1 ? "all'alunno" : "agli alunni";
  const corpo = assenti.length
    ? `il ${giorno} ${intro}\n\n${elenco.join("\n")}\n\nCorso: ${corso}\n\n${TITOLO_DATE}\n\nVi prego di inoltrare al coordinatore di classe: se non ci sono compiti in classe o interrogazioni, può proporre ${chi} entrambe le date, altrimenti solo quella libera.`
    : `il ${giorno} non risultano assenti.\n\nCorso: ${corso}`;
  return {
    subject: `Assenti ${giorno} - ${corso}`.slice(0, 200),
    text: `Gentile segreteria,\n${corpo}\n\nCordialmente,\nIng. Nichetti GB\n`,
  };
}

export const TITOLO_DATE = "Date per il recupero:";

/** Toglie le parti già contenute in un'altra (per esempio la classe scritta anche nel titolo). */
function senzaRipetizioni(parti: (string | null)[]) {
  const piene = parti.filter((p): p is string => !!p?.trim());
  const k = piene.map((p) => ` ${p.replace(/\s+/g, " ").trim().toLowerCase()} `);
  return piene
    .filter(
      (_, i) =>
        !k.some((altra, j) => j !== i && altra.includes(k[i]!) && (altra !== k[i] || j < i)),
    )
    .join(" - ");
}
